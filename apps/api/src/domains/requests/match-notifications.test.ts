import { describe, expect, it } from "vitest";
import {
  marketplaceMatchDeclinedNotifications,
  marketplaceMatchExecutedNotifications,
  marketplaceMatchExpiredNotifications,
  marketplaceMatchInvalidatedNotifications,
  marketplaceMatchProposedNotifications,
} from "./match-notifications.js";

describe("marketplace match notifications", () => {
  const occurredAt = new Date("2026-03-01T12:00:00.000Z");

  it("keeps proposed event IDs stable and private per recipient", () => {
    const events = marketplaceMatchProposedNotifications({
      matchId: "match1",
      matchType: "circular",
      participantUserIds: ["u1", "u2", "u3"],
      expiresAt: new Date("2026-03-02T12:00:00.000Z"),
      occurredAt,
    });
    expect(events).toHaveLength(3);
    expect(events.map((event) => event.eventId).sort()).toEqual([
      "requests:marketplace:match1:proposed:u1",
      "requests:marketplace:match1:proposed:u2",
      "requests:marketplace:match1:proposed:u3",
    ]);
    expect(events.every((event) => !event.body.includes("u1"))).toBe(true);
    expect(events.every((event) => event.actionUrl === "/requests")).toBe(true);
  });

  it("describes decline differently for the declining student", () => {
    const events = marketplaceMatchDeclinedNotifications({
      matchId: "match1",
      participantUserIds: ["u1", "u2"],
      declinedByUserId: "u1",
      occurredAt,
    });
    expect(events.find((event) => event.recipientUserId === "u1")?.body).toMatch(/You declined/);
    expect(events.find((event) => event.recipientUserId === "u2")?.body).toMatch(
      /Another participant declined/,
    );
  });

  it("covers expired, invalidated and executed shapes", () => {
    expect(
      marketplaceMatchExpiredNotifications({
        matchId: "m",
        participantUserIds: ["u1"],
        occurredAt,
      })[0]?.type,
    ).toBe("requests.marketplace-match-expired");
    expect(
      marketplaceMatchInvalidatedNotifications({
        matchId: "m",
        participantUserIds: ["u1"],
        reason: "A participant completed a manual whole-schedule swap.",
        occurredAt,
      })[0]?.body,
    ).toMatch(/manual whole-schedule swap/);
    expect(
      marketplaceMatchExecutedNotifications({
        matchId: "m",
        matchType: "direct",
        occurredAt,
        participants: [{ userId: "u1", previousGroup: "1", newGroup: "2" }],
      })[0]?.body,
    ).toMatch(/group 1 to group 2/);
  });
});
