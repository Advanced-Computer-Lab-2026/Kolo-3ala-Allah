import { describe, expect, it } from "vitest";
import { countStudentsNeedingAction, relevantTerm } from "./home-work";
import { describePlace, studentDestinations } from "./components/RecentWork";

describe("recent work", () => {
  const advising = {
    id: "s/1",
    fullName: "Fictional Student",
    studentId: "64-1",
    studentType: "advising-student" as const,
    viewedAt: "2026-11-27T10:00:00Z",
  };
  it("links only to record pages the role may open", () => {
    expect(studentDestinations(advising, "advisor").map((d) => d.label)).toEqual([
      "Timetable",
      "Graduation plan",
      "Transcript",
      "Academic history",
    ]);
    expect(studentDestinations(advising, "administrator").map((d) => d.to)).toEqual([
      "/timetable?student=s%2F1",
      "/schedule-history?studentUserId=s%2F1",
    ]);
    expect(studentDestinations(advising, "normal-student")).toEqual([]);
  });
  it("describes a visited page by its filters and student", () => {
    const place = describePlace(
      {
        path: "/schedule-history?action=reopened&from=2026-11-21&to=2026-11-27&search=sala&studentUserId=s%2F1",
        studentUserId: "s/1",
        kind: "page",
        viewedAt: "2026-11-27T10:00:00Z",
      },
      "coordinator",
      new Map([["s/1", advising]]),
    );
    expect(place.title).toBe("Schedule activity history");
    expect(place.details).toEqual([
      "Fictional Student (64-1)",
      "21 Nov – 27 Nov",
      "Reopened",
      "“sala”",
    ]);
    expect(place.to).toContain("action=reopened");
  });
  it("labels student details opened without a URL of their own", () => {
    const place = describePlace(
      { path: "/roster", studentUserId: "s/1", kind: "details", viewedAt: "2026-11-27T10:00:00Z" },
      "coordinator",
      new Map([["s/1", advising]]),
    );
    expect(place).toMatchObject({ title: "Fictional Student (64-1)", to: "/roster" });
    expect(place.details).toEqual(["Details opened from Students"]);
  });
});

describe("relevantTerm", () => {
  const terms = [
    { id: "past", startsAt: "2026-02-01T00:00:00Z", endsAt: "2026-06-30T00:00:00Z" },
    { id: "later", startsAt: "2027-09-01T00:00:00Z", endsAt: "2028-01-31T00:00:00Z" },
    { id: "next", startsAt: "2027-02-01T00:00:00Z", endsAt: "2027-06-30T00:00:00Z" },
    { id: "now", startsAt: "2026-09-01T00:00:00Z", endsAt: "2027-01-31T00:00:00Z" },
  ];
  it("prefers the running term", () => {
    expect(relevantTerm(terms, new Date("2026-11-27T10:00:00Z"))).toEqual({
      term: terms[3],
      current: true,
    });
  });
  it("falls back to the next term to start, then to none", () => {
    expect(relevantTerm(terms, new Date("2026-08-01T00:00:00Z"))?.term.id).toBe("now");
    expect(relevantTerm(terms.slice(0, 1), new Date("2026-08-01T00:00:00Z"))).toBeNull();
    expect(relevantTerm(terms, new Date("2027-07-15T00:00:00Z"))).toEqual({
      term: terms[1],
      current: false,
    });
  });
});

it("counts students with an open request or a blocking step", () => {
  expect(
    countStudentsNeedingAction([
      { requests: [], schedule: { blockingStep: null } },
      { requests: [{}], schedule: { blockingStep: null } },
      { requests: [], schedule: { blockingStep: "Advisor approval" } },
    ]),
  ).toBe(2);
});
