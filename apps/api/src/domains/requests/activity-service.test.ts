import { expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ profile: vi.fn(), find: vi.fn() }));
vi.mock("../accounts/service.js", () => ({ getStudentProfile: mocks.profile }));
vi.mock("./model.js", () => ({ SwapRequest: { find: mocks.find } }));
import { getStudentSwapActivity } from "./activity-service.js";
it("queries swap requests by the student's profile and current term", async () => {
  mocks.profile.mockResolvedValue({ _id: "profile" });
  mocks.find.mockReturnValue({
    sort: () => ({
      lean: async () => [
        { status: "Open", desiredGroups: ["2"], updatedAt: new Date("2026-10-28T00:00:00Z") },
      ],
    }),
  });
  expect(await getStudentSwapActivity("user", "term")).toEqual([
    { status: "Open", desiredGroups: ["2"], updatedAt: "2026-10-28T00:00:00.000Z" },
  ]);
  expect(mocks.find).toHaveBeenCalledWith({ requester: "profile", academicTermId: "term" });
});
