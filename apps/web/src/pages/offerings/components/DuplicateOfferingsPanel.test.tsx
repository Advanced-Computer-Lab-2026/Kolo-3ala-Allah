// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "../../../shared/api/client";
import type { AcademicTerm } from "../../terms/term-form";
import { DuplicateOfferingsPanel } from "./DuplicateOfferingsPanel";

const source: AcademicTerm = {
  id: "a10000000000000000000001",
  name: "Winter 2025",
  academicYear: "2025/2026",
  season: "winter",
  timezone: "Africa/Cairo",
  startsAt: "2025-09-01T00:00:00.000Z",
  endsAt: "2026-01-15T00:00:00.000Z",
  teachingStartsAt: "2025-09-08T00:00:00.000Z",
  teachingEndsAt: "2026-01-08T00:00:00.000Z",
  advisingDeadline: "2025-09-20T00:00:00.000Z",
  swapDeadline: "2025-10-01T00:00:00.000Z",
};
const target: AcademicTerm = {
  ...source,
  id: "b20000000000000000000002",
  name: "Spring 2026",
  academicYear: "2025/2026",
  season: "spring",
  startsAt: "2026-02-01T00:00:00.000Z",
};

const success = {
  sourceTerm: {
    id: source.id,
    name: source.name,
    academicYear: source.academicYear,
    season: "winter" as const,
  },
  targetTerm: {
    id: target.id,
    name: target.name,
    academicYear: target.academicYear,
    season: "spring" as const,
  },
  copied: [
    {
      offeringId: "c30000000000000000000003",
      courseCode: "CSEN 501",
      conflicts: [
        {
          kind: "room" as const,
          message:
            "CSEN 501 lecture group 1: room H1 is already scheduled at this time (CSEN 502, 09:00-10:00).",
          courseCode: "CSEN 501",
          slotId: "slot-a",
          component: "lecture" as const,
          groupNumber: "1",
          conflictingCourseCode: "CSEN 502",
          conflictingSlotId: "slot-b",
          conflictingComponent: "lecture" as const,
          conflictingGroupNumber: "1",
        },
        {
          kind: "instructor" as const,
          message:
            "MATH 501 has instructor dr. shared already scheduled at this time (CSEN 503, 12:00-13:00).",
          courseCode: "MATH 501",
          slotId: "slot-c",
          component: "tutorial" as const,
          groupNumber: "2",
          conflictingCourseCode: "CSEN 503",
          conflictingSlotId: "slot-d",
          conflictingComponent: "tutorial" as const,
          conflictingGroupNumber: "2",
        },
      ],
    },
    {
      offeringId: "d40000000000000000000004",
      courseCode: "MATH 501",
      conflicts: [],
    },
  ],
  skipped: [{ courseCode: "DMET 501", reason: "already-exists" as const }],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderPanel() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const onCompleted = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <DuplicateOfferingsPanel terms={[source, target]} onCompleted={onCompleted} />
    </QueryClientProvider>,
  );
  return { invalidate, onCompleted };
}

function chooseDifferentTerms() {
  fireEvent.change(screen.getByLabelText("Source academic year"), {
    target: { value: "2025/2026" },
  });
  fireEvent.change(screen.getByLabelText("Source season"), { target: { value: "winter" } });
  fireEvent.change(screen.getByLabelText("Target academic term"), { target: { value: target.id } });
}

it("shows the source year, source season and target term controls", () => {
  renderPanel();
  expect(
    screen.getByRole("heading", { name: "Duplicate offerings from a previous term" }),
  ).toBeTruthy();
  expect(screen.getByLabelText("Source academic year")).toBeTruthy();
  expect(screen.getByLabelText("Source season")).toBeTruthy();
  expect(screen.getByLabelText("Target academic term")).toBeTruthy();
  expect(screen.getByRole("option", { name: "Winter" })).toBeTruthy();
  expect(screen.getByRole("option", { name: "Spring" })).toBeTruthy();
  expect(screen.getByRole("option", { name: "Summer" })).toBeTruthy();
  expect(screen.getByRole("option", { name: "Spring 2026 · 2025/2026 · Spring" })).toBeTruthy();
  expect(
    (screen.getByRole("button", { name: "Duplicate offerings" }) as HTMLButtonElement).disabled,
  ).toBe(true);
});

it("does not submit when the source year and season are the selected target term", () => {
  const post = vi.spyOn(apiClient, "POST");
  renderPanel();
  fireEvent.change(screen.getByLabelText("Source academic year"), {
    target: { value: "2025/2026" },
  });
  fireEvent.change(screen.getByLabelText("Source season"), { target: { value: "winter" } });
  fireEvent.change(screen.getByLabelText("Target academic term"), { target: { value: source.id } });
  expect(screen.getByText(/cannot be duplicated into the same term/)).toBeTruthy();
  expect(
    (screen.getByRole("button", { name: "Duplicate offerings" }) as HTMLButtonElement).disabled,
  ).toBe(true);
  fireEvent.submit(screen.getByRole("button", { name: "Duplicate offerings" }).closest("form")!);
  expect(post).not.toHaveBeenCalled();
});

it("sends the source year, season and target term, then shows copies, skips and conflicts", async () => {
  const post = vi.spyOn(apiClient, "POST").mockResolvedValue({
    data: success,
    response: new Response(null, { status: 200 }),
  } as never);
  const patch = vi.spyOn(apiClient, "PATCH");
  const { invalidate, onCompleted } = renderPanel();
  chooseDifferentTerms();
  fireEvent.click(screen.getByRole("button", { name: "Duplicate offerings" }));

  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(post).toHaveBeenCalledWith("/api/offerings/duplications", {
    body: {
      sourceAcademicYear: "2025/2026",
      sourceSeason: "winter",
      targetAcademicTermId: target.id,
    },
  });
  expect(
    await screen.findByText(
      "Copied 2 unpublished offerings. Review them in Spring 2026 and publish each copy before scheduling uses it.",
    ),
  ).toBeTruthy();
  expect(screen.getByText("Copied CSEN 501 as an unpublished draft.")).toBeTruthy();
  expect(
    screen.getByText("Skipped DMET 501. It already has an offering in the target term."),
  ).toBeTruthy();
  expect(screen.getByText(/Room conflict:/)).toBeTruthy();
  expect(screen.getByText(/Instructor conflict:/)).toBeTruthy();
  expect(screen.getByText(/Copied 2 unpublished/)).toBeTruthy();
  expect(screen.queryByText(/Copied 3/)).toBeNull();
  expect(patch).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["offerings", target.id] }),
  );
  expect(onCompleted).toHaveBeenCalledWith(success);
});

it("disables the controls while duplication is pending and does not submit twice", async () => {
  let finish: (value: unknown) => void = () => {};
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const post = vi.spyOn(apiClient, "POST").mockReturnValue(pending as never);
  renderPanel();
  chooseDifferentTerms();
  fireEvent.click(screen.getByRole("button", { name: "Duplicate offerings" }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(
    (screen.getByRole("button", { name: "Duplicating offerings" }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect((screen.getByLabelText("Source academic year") as HTMLSelectElement).disabled).toBe(true);
  expect((screen.getByLabelText("Source season") as HTMLSelectElement).disabled).toBe(true);
  expect((screen.getByLabelText("Target academic term") as HTMLSelectElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Duplicating offerings" }));
  expect(post).toHaveBeenCalledTimes(1);
  finish({
    data: { ...success, copied: [], skipped: [], conflicts: undefined },
    response: new Response(null, { status: 200 }),
  });
  expect(await screen.findByText(/Copied 0 unpublished offerings/)).toBeTruthy();
});

it("shows the request error and does not keep a successful summary after failure", async () => {
  const patch = vi.spyOn(apiClient, "PATCH");
  const post = vi
    .spyOn(apiClient, "POST")
    .mockResolvedValueOnce({
      data: success,
      response: new Response(null, { status: 200 }),
    } as never)
    .mockResolvedValueOnce({
      data: undefined,
      error: { message: "The selected source term does not exist." },
      response: new Response(null, { status: 400 }),
    } as never);
  renderPanel();
  chooseDifferentTerms();
  fireEvent.click(screen.getByRole("button", { name: "Duplicate offerings" }));
  expect(await screen.findByText(/Copied 2 unpublished offerings/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Duplicate offerings" }));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "The selected source term does not exist.",
  );
  expect(screen.queryByText(/Copied 2 unpublished offerings/)).toBeNull();
  expect(post).toHaveBeenCalledTimes(2);
  expect(patch).not.toHaveBeenCalled();
});
