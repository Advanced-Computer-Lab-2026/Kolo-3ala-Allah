import { describe, expect, it } from "vitest";
import { PENDING_ACTION_TTL_MS, createPendingActionStore } from "./pending-actions.js";

const action = {
  toolName: "set_user_account_status",
  label: "Set user account status",
  description: "Deactivate the account of user user-9",
  args: { userId: "user-9", active: false },
};

describe("pending action store", () => {
  it("returns a proposal once, only to the user who received it", () => {
    const store = createPendingActionStore();
    const view = store.propose("admin-1", action);

    expect(store.take("admin-2", view.id)).toBeNull();
    expect(store.take("admin-1", view.id)).toMatchObject({
      toolName: action.toolName,
    });
    expect(store.take("admin-1", view.id)).toBeNull();
  });

  it("expires proposals after the confirmation window", () => {
    let now = 1_000;
    const store = createPendingActionStore(() => now);
    const view = store.propose("admin-1", action);

    now += PENDING_ACTION_TTL_MS;
    expect(store.take("admin-1", view.id)).toBeNull();
  });

  it("keeps only the user's newest proposal and lets them discard it", () => {
    const store = createPendingActionStore();
    const first = store.propose("admin-1", action);
    const second = store.propose("admin-1", {
      ...action,
      args: { userId: "user-7" },
    });

    expect(store.take("admin-1", first.id)).toBeNull();
    store.discard("admin-1");
    expect(store.take("admin-1", second.id)).toBeNull();
  });

  it("stores a copy of the arguments shown to the user", () => {
    const store = createPendingActionStore();
    const args = { userId: "user-9", active: false };
    const view = store.propose("admin-1", { ...action, args });
    args.userId = "someone-else";

    expect(store.take("admin-1", view.id)?.args).toEqual({
      userId: "user-9",
      active: false,
    });
  });
});
