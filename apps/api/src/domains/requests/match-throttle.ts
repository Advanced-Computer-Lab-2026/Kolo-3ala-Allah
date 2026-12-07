import { SwapMarketplaceScanThrottle } from "./match-model.js";

export const MARKETPLACE_SCAN_WINDOW_MS = 10_000;
export const MARKETPLACE_SCAN_MAX_PER_WINDOW = 3;

type ConsumeResult = { ok: true } | { ok: false; retryAfterMs: number };

/**
 * Atomically consume one student marketplace scan slot.
 * Shared across API instances and survives process restarts.
 * Internal rematching must call scanAndProposeMatches / scanTerm directly and
 * must never go through this gate.
 */
export async function consumeStudentMarketplaceScanSlot(
  userId: string,
  nowMs = Date.now(),
  options: {
    windowMs?: number;
    maxPerWindow?: number;
  } = {},
): Promise<ConsumeResult> {
  if (!userId) return { ok: false, retryAfterMs: MARKETPLACE_SCAN_WINDOW_MS };

  const windowMs = options.windowMs ?? MARKETPLACE_SCAN_WINDOW_MS;
  const maxPerWindow = options.maxPerWindow ?? MARKETPLACE_SCAN_MAX_PER_WINDOW;
  const now = new Date(nowMs);
  const windowStart = new Date(nowMs - windowMs);

  for (let attempt = 0; attempt < 8; attempt++) {
    await SwapMarketplaceScanThrottle.updateOne(
      { userId },
      { $setOnInsert: { userId, timestamps: [] } },
      { upsert: true },
    );

    // Drop stamps outside the active window without relying on TTL deletion timing.
    await SwapMarketplaceScanThrottle.updateOne(
      { userId },
      { $pull: { timestamps: { $lte: windowStart } } },
    );

    const claimed = await SwapMarketplaceScanThrottle.findOneAndUpdate(
      {
        userId,
        $expr: {
          $lt: [{ $size: { $ifNull: ["$timestamps", []] } }, maxPerWindow],
        },
      },
      {
        $push: { timestamps: now },
        $set: { updatedAt: now },
      },
      { returnDocument: "after" },
    ).lean();

    if (claimed) return { ok: true };

    const current = await SwapMarketplaceScanThrottle.findOne({ userId }).lean();
    const stamps = ((current?.timestamps ?? []) as Date[]).filter(
      (stamp) => stamp.getTime() > windowStart.getTime(),
    );
    if (stamps.length < maxPerWindow) {
      // Another writer pruned between our read and claim; retry.
      continue;
    }
    const oldest = stamps.reduce(
      (min, stamp) => (stamp.getTime() < min ? stamp.getTime() : min),
      stamps[0]!.getTime(),
    );
    return {
      ok: false,
      retryAfterMs: Math.max(1_000, windowMs - (nowMs - oldest)),
    };
  }

  return { ok: false, retryAfterMs: windowMs };
}

/** Remove throttle rows whose newest activity is older than the window (plus grace). */
export async function cleanupExpiredMarketplaceScanThrottles(
  nowMs = Date.now(),
  options: { windowMs?: number; graceMs?: number; limit?: number } = {},
) {
  const windowMs = options.windowMs ?? MARKETPLACE_SCAN_WINDOW_MS;
  const graceMs = options.graceMs ?? 60_000;
  const limit = options.limit ?? 500;
  const cutoff = new Date(nowMs - windowMs - graceMs);
  const stale = await SwapMarketplaceScanThrottle.find({ updatedAt: { $lte: cutoff } })
    .select("_id")
    .limit(limit)
    .lean();
  if (stale.length === 0) return { deletedCount: 0 };
  const result = await SwapMarketplaceScanThrottle.deleteMany({
    _id: { $in: stale.map((row) => row._id) },
  });
  return { deletedCount: result.deletedCount ?? 0 };
}

/** Test helper: clear all throttle rows (no-op when MongoDB is disconnected). */
export async function resetMarketplaceScanThrottle() {
  if (SwapMarketplaceScanThrottle.db.readyState !== 1) return;
  await SwapMarketplaceScanThrottle.deleteMany({});
}
