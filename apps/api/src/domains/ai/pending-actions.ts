import { randomUUID } from "node:crypto";
import type { AiPendingActionView, AiProposedAction } from "../../infrastructure/ai/index.js";

/** How long a proposed action waits for the user's decision. */
export const PENDING_ACTION_TTL_MS = 10 * 60 * 1000;

type StoredPendingAction = AiProposedAction & {
  id: string;
  userId: string;
  expiresAt: number;
};

export type PendingActionStore = {
  /** Records a proposal and replaces any earlier proposal from the same user. */
  propose(userId: string, action: AiProposedAction): AiPendingActionView;
  /**
   * Removes and returns the user's proposal. Returns null when the ID is unknown,
   * belongs to someone else, or has expired. Each proposal can be taken only once.
   */
  take(userId: string, actionId: string): (AiProposedAction & { id: string }) | null;
  /** Drops the user's open proposal, for example when they send a new message. */
  discard(userId: string): void;
};

export function createPendingActionStore(now: () => number = Date.now): PendingActionStore {
  const byId = new Map<string, StoredPendingAction>();
  const idByUser = new Map<string, string>();

  function remove(id: string) {
    const stored = byId.get(id);
    if (!stored) return;
    byId.delete(id);
    if (idByUser.get(stored.userId) === id) idByUser.delete(stored.userId);
  }

  function sweepExpired() {
    const current = now();
    for (const [id, stored] of byId) {
      if (stored.expiresAt <= current) remove(id);
    }
  }

  return {
    propose(userId, action) {
      sweepExpired();
      const previous = idByUser.get(userId);
      if (previous) remove(previous);

      const stored: StoredPendingAction = {
        ...action,
        args: structuredClone(action.args),
        id: randomUUID(),
        userId,
        expiresAt: now() + PENDING_ACTION_TTL_MS,
      };
      byId.set(stored.id, stored);
      idByUser.set(userId, stored.id);
      return {
        id: stored.id,
        label: stored.label,
        description: stored.description,
        expiresAt: new Date(stored.expiresAt).toISOString(),
      };
    },

    take(userId, actionId) {
      const stored = byId.get(actionId);
      if (!stored || stored.userId !== userId) return null;
      remove(actionId);
      if (stored.expiresAt <= now()) return null;
      return {
        id: stored.id,
        toolName: stored.toolName,
        label: stored.label,
        description: stored.description,
        args: stored.args,
      };
    },

    discard(userId) {
      const id = idByUser.get(userId);
      if (id) remove(id);
    },
  };
}
