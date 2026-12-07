import { SwapMarketplaceRematchJob } from "./match-model.js";

const REMATCH_RETRY_MS = 15_000;
const REMATCH_CLAIM_RENEW_MS = 30_000;
let rematchInFlight = false;
let scanImpl: ((academicTermId: string) => Promise<unknown>) | null = null;

/** Register the scan implementation after the marketplace service is constructed. */
export function bindMarketplaceRematchScanner(scan: (academicTermId: string) => Promise<unknown>) {
  scanImpl = scan;
}

/**
 * Enqueue a coalesced rematch for a term after the business transaction commits.
 * Concurrent callers for the same term collapse into one pending job row.
 */
export async function enqueueMarketplaceRematch(academicTermId: string, now = new Date()) {
  if (!academicTermId) return;
  await SwapMarketplaceRematchJob.findOneAndUpdate(
    { academicTermId },
    {
      $set: {
        status: "pending",
        nextAttemptAt: now,
        lastError: null,
      },
      $setOnInsert: {
        academicTermId,
        attempts: 0,
      },
    },
    { upsert: true },
  );
}

export async function processMarketplaceRematchJobs(limit = 10) {
  if (!scanImpl || rematchInFlight) return;
  rematchInFlight = true;
  try {
    const now = new Date();
    const pending = await SwapMarketplaceRematchJob.find({
      status: "pending",
      nextAttemptAt: { $lte: now },
    })
      .sort({ nextAttemptAt: 1, _id: 1 })
      .limit(limit)
      .lean();

    for (const job of pending) {
      const claimed = await SwapMarketplaceRematchJob.findOneAndUpdate(
        {
          _id: job._id,
          status: "pending",
          nextAttemptAt: { $lte: now },
        },
        {
          $set: {
            status: "processing",
            nextAttemptAt: new Date(now.getTime() + REMATCH_CLAIM_RENEW_MS),
          },
          $inc: { attempts: 1 },
        },
        { returnDocument: "after" },
      ).lean();
      if (!claimed) continue;

      try {
        await scanImpl(claimed.academicTermId);
        // Mark idle rather than delete so the unique term key remains stable.
        await SwapMarketplaceRematchJob.updateOne(
          { _id: claimed._id, status: "processing" },
          {
            $set: {
              status: "pending",
              nextAttemptAt: new Date("9999-01-01T00:00:00.000Z"),
              lastError: null,
            },
          },
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error("Marketplace rematch failed", claimed.academicTermId, error);
        await SwapMarketplaceRematchJob.updateOne(
          { _id: claimed._id },
          {
            $set: {
              status: "pending",
              lastError: message.slice(0, 500),
              nextAttemptAt: new Date(Date.now() + REMATCH_RETRY_MS),
            },
          },
        );
      }
    }
  } finally {
    rematchInFlight = false;
  }
}

export function startMarketplaceRematchWorker() {
  const timer = setInterval(() => {
    void processMarketplaceRematchJobs().catch((error) => {
      console.error("Unable to process marketplace rematch jobs", error);
    });
  }, 5_000);
  timer.unref();
  return timer;
}
