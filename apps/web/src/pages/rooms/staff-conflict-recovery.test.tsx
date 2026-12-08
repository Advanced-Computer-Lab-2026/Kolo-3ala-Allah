// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../shared/api/client";
import { RoomManagementError, roomReservationError } from "../../shared/api/room-conflicts";
import { RoomConflictNotice } from "../../shared/ui/RoomConflictNotice";
import { createOffering, updateOffering, setOfferingPublication } from "../offerings/queries";
import { createTerm, updateTerm } from "../terms/queries";
import { fictionalReservation, fictionalRoom } from "./staff-room-fixtures";

const body = {
  message: "Confirmed reservations prevent this change.",
  conflicts: [
    {
      reservationId: fictionalReservation.id,
      roomId: fictionalRoom.id,
      roomCode: fictionalRoom.code,
      startsAt: fictionalReservation.startsAt,
      endsAt: fictionalReservation.endsAt,
    },
  ],
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("offering and teaching-date reservation conflict recovery", () => {
  it.each([
    ["offering creation", () => createOffering({} as never)],
    [
      "offering editing",
      () => updateOffering({ offeringId: "fictional-offering", body: {} as never }),
    ],
    [
      "offering publication",
      () => setOfferingPublication({ offeringId: "fictional-offering", published: true }),
    ],
    ["term creation", () => createTerm({} as never)],
    [
      "term teaching-date editing",
      () => updateTerm({ termId: "fictional-term", body: {} as never }),
    ],
  ] as const)("preserves actionable booking conflicts from %s", async (_name, run) => {
    const failed = { error: body, response: new Response(null, { status: 409 }) } as never;
    vi.spyOn(apiClient, "POST").mockResolvedValue(failed);
    vi.spyOn(apiClient, "PATCH").mockResolvedValue(failed);
    const failure = await run().catch((error) => error);
    expect(failure).toBeInstanceOf(RoomManagementError);
    expect(failure.conflicts).toEqual(body.conflicts);
    render(
      <MemoryRouter>
        <RoomConflictNotice error={failure} />
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "Review reservation (new tab)" });
    expect(link.getAttribute("href")).toBe(
      `/room-management/reservations?reservation=${fictionalReservation.id}`,
    );
    expect(link.getAttribute("target")).toBe("_blank");
    expect(screen.getByText("Study 101")).toBeTruthy();
    expect(screen.queryByText("Fictional private project")).toBeNull();
    expect(screen.getByText(/Then return to this tab and retry your change/)).toBeTruthy();
  });
  it("does not turn ordinary errors or malformed conflicts into reservation links", () => {
    expect(roomReservationError(409, { message: "Stale revision" })).toBeNull();
    expect(roomReservationError(400, body)).toBeNull();
    expect(
      roomReservationError(409, {
        ...body,
        conflicts: [{ ...body.conflicts[0], reservationId: "javascript:invalid" }],
      }),
    ).toBeNull();
    render(
      <MemoryRouter>
        <RoomConflictNotice error={new Error("Other validation error")} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("link")).toBeNull();
  });
});
