import { beforeEach, describe, expect, it, vi } from "vitest";
import { googleCalendar } from "./google-calendar.js";
const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  get: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("googleapis/build/src/apis/calendar/index.js", () => ({
  auth: {
    OAuth2: class {
      setCredentials() {}
    },
  },
  calendar: () => ({
    events: {
      list: mocks.list,
      insert: mocks.insert,
      update: mocks.update,
      get: mocks.get,
      delete: mocks.remove,
    },
  }),
}));
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("GOOGLE_CLIENT_ID", "client");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("GOOGLE_REDIRECT_URI", "http://localhost:4000/api/calendar/google/callback");
  vi.stubEnv("GOOGLE_TOKEN_ENCRYPTION_KEY", "a".repeat(64));
});
describe("Google Calendar adapter", () => {
  it("paginates only Chronos-managed recurrence masters", async () => {
    mocks.list
      .mockResolvedValueOnce({
        data: { items: [{ id: "one" }], nextPageToken: "next" },
      })
      .mockResolvedValueOnce({ data: { items: [{ id: "two" }] } });
    expect(await googleCalendar("refresh").list("calendar")).toEqual([
      { id: "one" },
      { id: "two" },
    ]);
    expect(mocks.list.mock.calls[1]?.[0]).toMatchObject({
      pageToken: "next",
      privateExtendedProperty: ["managedBy=chronos"],
      singleEvents: false,
    });
  });
  it("reconciles a successful insert whose response was lost without another event", async () => {
    mocks.insert.mockRejectedValue({ response: { status: 409 } });
    mocks.get.mockResolvedValue({
      data: { extendedProperties: { private: { managedBy: "chronos" } } },
    });
    await googleCalendar("refresh").put("calendar", { id: "stable", status: "confirmed" }, false);
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: "stable",
        requestBody: { id: "stable", status: "confirmed" },
      }),
    );
  });
  it("does not overwrite unrelated events and tolerates already deleted events", async () => {
    mocks.insert.mockRejectedValue({ response: { status: 409 } });
    mocks.get.mockResolvedValue({ data: {} });
    await expect(
      googleCalendar("refresh").put("calendar", { id: "unrelated" }, false),
    ).rejects.toBeTruthy();
    expect(mocks.update).not.toHaveBeenCalled();
    mocks.remove.mockRejectedValue({ response: { status: 410 } });
    await expect(googleCalendar("refresh").remove("calendar", "removed")).resolves.toBeUndefined();
  });
});
