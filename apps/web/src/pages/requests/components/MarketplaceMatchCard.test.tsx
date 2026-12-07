// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type {
  MarketplaceMatchView,
  MarketplaceParticipantView,
} from "../../../shared/api/marketplace";
import { MarketplaceMatchCard } from "./MarketplaceMatchCard";

const now = Date.parse("2026-10-10T10:00:00Z");

function participant(
  label: string,
  current: string,
  destination: string,
  overrides: Partial<MarketplaceParticipantView> = {},
): MarketplaceParticipantView {
  return {
    anonymousLabel: label,
    currentGroup: current,
    destinationGroup: destination,
    confirmationStatus: "Pending",
    confirmedAt: null,
    isViewer: false,
    destinationTemplateId: `template-${destination}`,
    scheduleRevision: 1,
    destinationTimetable: null,
    ...overrides,
  };
}

function match(overrides: Partial<MarketplaceMatchView> = {}): MarketplaceMatchView {
  return {
    id: "match-1",
    academicTermId: "term-1",
    academicTermName: "Fall 2026",
    academicYear: "2026-2027",
    season: "Fall",
    matchType: "direct",
    status: "AwaitingConfirmation",
    proposedAt: "2026-10-09T10:00:00Z",
    expiresAt: "2026-10-12T10:00:00Z",
    executedAt: null,
    terminalReason: null,
    confirmedCount: 0,
    participantCount: 2,
    viewerConfirmationStatus: "Pending",
    participants: [
      participant("Student A", "3", "5", { isViewer: true }),
      participant("Student B", "5", "3"),
    ],
    canConfirm: true,
    canDecline: true,
    ...overrides,
  };
}

const circular = match({
  matchType: "circular",
  participantCount: 3,
  confirmedCount: 1,
  participants: [
    participant("Student A", "3", "5", {
      isViewer: true,
      confirmationStatus: "Confirmed",
    }),
    participant("Student B", "5", "7", { confirmationStatus: "Confirmed" }),
    participant("Student C", "7", "3"),
  ],
  viewerConfirmationStatus: "Confirmed",
  canConfirm: false,
});

afterEach(cleanup);

function renderCard(
  value: MarketplaceMatchView,
  handlers: {
    onConfirm?: () => Promise<unknown>;
    onDecline?: () => Promise<unknown>;
  } = {},
) {
  return render(
    <MarketplaceMatchCard
      match={value}
      now={now}
      onConfirm={handlers.onConfirm ?? vi.fn().mockResolvedValue(undefined)}
      onDecline={handlers.onDecline ?? vi.fn().mockResolvedValue(undefined)}
    />,
  );
}

it("shows a direct exchange as a two-way swap with the viewer's move", () => {
  renderCard(match());

  expect(screen.getByRole("heading", { name: "Direct exchange" })).toBeTruthy();
  expect(screen.getByText("Awaiting confirmation")).toBeTruthy();
  expect(screen.getByText(/Your move:/).textContent).toContain("Group 3 → Group 5");
  const diagram = screen.getByRole("figure", {
    name: /direct exchange between 2 students/i,
  });
  const steps = within(diagram).getAllByRole("listitem");
  expect(steps).toHaveLength(2);
  expect(within(steps[0]!).getByText(/Student A \(you\)/)).toBeTruthy();
  expect(within(steps[1]!).getByText("Student B")).toBeTruthy();
  expect(within(diagram).queryByText(/Back to/)).toBeNull();
});

it("shows a circular exchange that returns to the first participant", () => {
  renderCard(circular);

  expect(screen.getByRole("heading", { name: "3-student circular exchange" })).toBeTruthy();
  const diagram = screen.getByRole("figure", {
    name: /circular exchange between 3 students/i,
  });
  expect(within(diagram).getAllByRole("listitem")).toHaveLength(3);
  expect(within(diagram).getByText(/Back to/).parentElement?.textContent).toContain("Student A");
});

it("reports confirmation progress in text and to assistive technology", () => {
  renderCard(circular);

  expect(screen.getByText("1 of 3 confirmed")).toBeTruthy();
  const progress = screen.getByRole("progressbar");
  expect(progress.getAttribute("aria-valuenow")).toBe("1");
  expect(progress.getAttribute("aria-valuemax")).toBe("3");
  expect(screen.getByText(/You confirmed\. Waiting for 2 more students/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /confirm exchange/i })).toBeNull();
});

it("shows Cairo-time expiry while the match is open", () => {
  renderCard(match());

  // 2026-10-12 10:00 UTC is 13:00 in Cairo (UTC+3 on that date).
  expect(screen.getByText(/Expires 12 Oct 2026, 13:00 \(Cairo time\)/)).toBeTruthy();
});

it("treats a match past its deadline as expired and removes the actions", () => {
  renderCard(match({ expiresAt: "2026-10-10T09:00:00Z" }));

  expect(screen.getByText("Expired")).toBeTruthy();
  expect(screen.getByText(/before the deadline, so no schedule changed/i)).toBeTruthy();
  expect(screen.queryByText(/Expires/)).toBeNull();
  expect(screen.queryByRole("button", { name: /confirm exchange/i })).toBeNull();
  expect(screen.queryByRole("button", { name: "Decline" })).toBeNull();
});

it("shows the server's reason for a declined or invalidated match", () => {
  const { unmount } = renderCard(
    match({
      status: "Declined",
      terminalReason: "Student C declined.",
      canConfirm: false,
      canDecline: false,
    }),
  );
  expect(screen.getByText("Declined", { selector: "span" })).toBeTruthy();
  expect(screen.getByText("Student C declined.")).toBeTruthy();
  unmount();

  renderCard(match({ status: "Invalidated", canConfirm: false, canDecline: false }));
  expect(screen.getByText("No longer valid")).toBeTruthy();
  expect(screen.getByText(/changed after this match was proposed/i)).toBeTruthy();
});

it("announces a completed exchange with the viewer's new group", () => {
  renderCard(
    match({
      status: "Executed",
      executedAt: "2026-10-10T09:30:00Z",
      confirmedCount: 2,
      viewerConfirmationStatus: "Confirmed",
      canConfirm: false,
      canDecline: false,
    }),
  );

  expect(screen.getByText("Exchange complete", { selector: "span" })).toBeTruthy();
  expect(screen.getByText(/Your schedule now follows Group 5/)).toBeTruthy();
});

it("requires confirmation in a dialog before confirming", async () => {
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  renderCard(match(), { onConfirm });

  fireEvent.click(screen.getByRole("button", { name: "Confirm exchange to Group 5" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText(/You will move Group 3 → Group 5/)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(onConfirm).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Confirm exchange to Group 5" }));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Confirm exchange",
    }),
  );
  await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("requires confirmation before declining and keeps failures visible", async () => {
  const onDecline = vi
    .fn()
    .mockRejectedValue(new Error("This match changed. Refresh to continue."));
  renderCard(match(), { onDecline });

  fireEvent.click(screen.getByRole("button", { name: "Decline" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText(/cancelled for all 2 students/i)).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "Decline exchange" }));

  await waitFor(() =>
    expect(within(screen.getByRole("dialog")).getByRole("alert").textContent).toContain(
      "This match changed",
    ),
  );
  expect(onDecline).toHaveBeenCalledTimes(1);
});

const timetable = {
  groupNumber: "5",
  daysOff: [4],
  sessions: [
    {
      id: "s2",
      courseCode: "CSEN502",
      courseName: "Operating Systems",
      component: "tutorial",
      groupNumber: "5",
      sessionNumber: 1,
      day: 1,
      startTime: "11:00",
      endTime: "12:30",
      room: "C3.101",
      instructor: null,
    },
    {
      id: "s1",
      courseCode: "CSEN501",
      courseName: "Databases",
      component: "lecture",
      groupNumber: "5",
      sessionNumber: 1,
      day: 1,
      startTime: "09:00",
      endTime: "10:30",
      room: "H12",
      instructor: "Dr. Fictional",
    },
  ],
};

function withTimetable(
  value: NonNullable<MarketplaceParticipantView["destinationTimetable"]> | null,
) {
  return match({
    participants: [
      participant("Student A", "3", "5", {
        isViewer: true,
        destinationTimetable: value,
      }),
      participant("Student B", "5", "3"),
    ],
  });
}

it("shows the term name beside the viewer's move", () => {
  renderCard(match());

  expect(screen.getByText(/Fall 2026/).textContent).toContain("Your move: Group 3 → Group 5");
});

it("previews the destination timetable before confirming, ordered by day and time", () => {
  renderCard(withTimetable(timetable));

  const preview = screen.getByText(/Preview Group 5 timetable/).closest("details")!;
  expect(preview.open).toBe(true);
  expect(within(preview).getByText(/You are in/).textContent).toContain(
    "Group 3 now. After a completed exchange you would follow Group 5: 2 sessions across 1 day.",
  );
  expect(within(preview).getByText("Days off: Thursday")).toBeTruthy();
  const monday = within(preview).getByRole("region", { name: "Monday" });
  const rows = within(monday).getAllByRole("listitem");
  expect(rows).toHaveLength(2);
  expect(rows[0]?.textContent).toContain("09:00–10:30");
  expect(rows[0]?.textContent).toContain("CSEN501");
  expect(rows[0]?.textContent).toContain("Lecture · Group 5 · H12");
  expect(rows[1]?.textContent).toContain("Tutorial · Group 5 · C3.101");
});

it("never reveals other participants' schedules or identities in the preview", () => {
  renderCard(withTimetable(timetable));

  const preview = screen.getByText(/Preview Group 5 timetable/).closest("details")!;
  expect(within(preview).queryByText(/Student B/)).toBeNull();
  expect(within(preview).queryByText(/Participant/)).toBeNull();
});

it("explains when the destination timetable is unavailable", () => {
  renderCard(withTimetable(null));

  expect(screen.getByText(/Group 5 timetable isn’t available right now/)).toBeTruthy();
  // Confirming stays possible; the exchange rules are enforced by the server.
  expect(screen.getByRole("button", { name: "Confirm exchange to Group 5" })).toBeTruthy();
});

it("explains when the destination group has no sessions", () => {
  renderCard(withTimetable({ groupNumber: "5", sessions: [], daysOff: [] }));

  expect(screen.getByText("Group 5 has no scheduled sessions yet.")).toBeTruthy();
});

it("collapses the preview when the student has already confirmed", () => {
  renderCard(
    match({
      confirmedCount: 1,
      viewerConfirmationStatus: "Confirmed",
      canConfirm: false,
      participants: [
        participant("Student A", "3", "5", {
          isViewer: true,
          confirmationStatus: "Confirmed",
          destinationTimetable: timetable,
        }),
        participant("Student B", "5", "3"),
      ],
    }),
  );

  const preview = screen.getByText(/Preview Group 5 timetable/).closest("details")!;
  expect(preview.open).toBe(false);
});

it("omits the preview once the match has settled", () => {
  renderCard(
    match({
      status: "Declined",
      canConfirm: false,
      canDecline: false,
      participants: [
        participant("Student A", "3", "5", {
          isViewer: true,
          destinationTimetable: timetable,
        }),
        participant("Student B", "5", "3"),
      ],
    }),
  );

  expect(screen.queryByText(/Preview Group 5 timetable/)).toBeNull();
});
