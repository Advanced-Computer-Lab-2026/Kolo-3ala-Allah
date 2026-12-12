import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountIdentity } from "../accounts/model.js";
import {
  DEFAULT_TERM_RECOMMENDATION_SEASONS,
  isTermInRecommendationWindow,
  sendTermStudentRecommendations,
  startTermRecommendationsWorker,
  termRecommendationEventId,
  type ActiveStudentRecipient,
  type CandidateTerm,
  type GeneratedTermRecommendation,
  type PersistTermRecommendationInput,
  type TermRecommendationsServices,
  type TermRecommendationsWorkerDeps,
} from "./term-recommendations-worker.js";
import type { AnonymizedStudentAcademicRecord } from "./types.js";

function makeTerm(overrides: Partial<CandidateTerm> = {}): CandidateTerm {
  return {
    id: "66f000000000000000000001",
    name: "Winter 2026/2027",
    academicYear: "2026/2027",
    season: "winter",
    // 2026-09-19 00:00:00 Africa/Cairo (UTC+3 during Egypt DST) = 2026-09-18T21:00:00Z
    startsAt: new Date("2026-09-19T00:00:00+03:00"),
    advisingDeadline: new Date("2026-10-05T23:59:59+03:00"),
    ...overrides,
  };
}

function makeAnonymizedRecord(
  studentType: "normal-student" | "advising-student" = "advising-student",
): AnonymizedStudentAcademicRecord {
  return {
    studentType,
    major: "CSEN",
    currentSemester: 5,
    academicStanding: "good-academic-standing",
    cumulativeGpa: 1.85,
    advisingReasons: studentType === "advising-student" ? ["probation-recovery"] : [],
    completedCreditHours: 84,
    expectedCreditHours: 90,
    termResults: [
      {
        termName: "Spring 2025/2026",
        academicYear: "2025/2026",
        season: "spring",
        termGpa: 1.85,
        courses: [
          {
            courseCode: "CSEN 401",
            courseName: "Computer Programming Lab",
            creditHours: 4,
            initialResult: "B+",
            finalResult: "B+",
            makeupCount: 0,
          },
        ],
      },
    ],
    remainingRequiredCourses: [],
    rulesContext: {
      targetTerm: {
        id: "66f000000000000000000001",
        name: "Winter 2026/2027",
        season: "winter",
        academicYear: "2026/2027",
      },
      creditHourAllowance: {
        standardHours: 28,
        allowedHours: 28,
        reductionPercent: 0,
      },
      eligibleCourses: [
        {
          code: "CSEN 501",
          name: "Databases I",
          creditHours: 4,
          offeringSeasons: ["winter"],
          isMandatory: true,
        },
      ],
      bachelorEligibility: null,
      workflowStatus: "draft",
      blockingStep: null,
    },
  };
}

function makeGeneratedRecommendation(
  overrides: Partial<GeneratedTermRecommendation> = {},
): GeneratedTermRecommendation {
  return {
    model: "gemini-2.5-flash",
    title: "Your Winter 2026/2027 course recommendations",
    body: "You are eligible for CSEN 501 this Winter and have a 28 credit hour allowance.",
    steps: [
      {
        summary: "Prioritize CSEN 501 this Winter",
        detail: "CSEN 501 is mandatory, offered in Winter, and fits your 28-hour allowance.",
        factBasis: "Eligible mandatory Winter course under 28-hour allowance.",
        actionUrl: "/schedule",
      },
    ],
    actionUrl: "/schedule",
    recordsUsed: { completedTermsCount: 1, termGpa: 1.85 },
    ...overrides,
  };
}

function createInMemoryHarness(config: {
  terms: CandidateTerm[];
  students: ActiveStudentRecipient[];
  completedTermsByStudent?: Record<string, number>;
  aiGenerator?: TermRecommendationsServices["ai"]["generateTermRecommendationForStudent"];
  persistOverride?: TermRecommendationsWorkerDeps["persistAndNotify"];
}) {
  const storedByKey = new Map<string, PersistTermRecommendationInput>();
  const notificationsSent: PersistTermRecommendationInput[] = [];
  const errorsLogged: Array<{ message: string; error: unknown }> = [];
  const infoLogged: string[] = [];

  const keyFor = (studentUserId: string, academicTermId: string) =>
    `${studentUserId}:${academicTermId}`;

  const buildStudentDossier = vi.fn(async (studentUserId: string) => {
    const completedTermsCount = config.completedTermsByStudent?.[studentUserId] ?? 1;
    const student = config.students.find((s) => s.id === studentUserId);
    return {
      anonymizedRecord: makeAnonymizedRecord(student?.role ?? "normal-student"),
      rulesContext: makeAnonymizedRecord(student?.role ?? "normal-student").rulesContext,
      completedTermsCount,
    };
  });

  const generateTermRecommendationForStudent = vi.fn(
    config.aiGenerator ?? (async () => makeGeneratedRecommendation()),
  );

  const services: TermRecommendationsServices = {
    trends: { buildStudentDossier },
    ai: { generateTermRecommendationForStudent },
  };

  const deps: TermRecommendationsWorkerDeps = {
    async findCandidateTerms({ academicTermId }) {
      if (academicTermId) {
        return config.terms.filter((term) => term.id === academicTermId);
      }
      return config.terms;
    },
    async findActiveStudents() {
      return config.students;
    },
    async findExistingRecommendationStudentIds(academicTermId, studentUserIds) {
      const existing = new Set<string>();
      for (const studentId of studentUserIds) {
        if (storedByKey.has(keyFor(studentId, academicTermId))) {
          existing.add(studentId);
        }
      }
      return existing;
    },
    async computeStaleness(studentUserIds) {
      return {
        latestRecordAt: new Date("2026-09-01T12:00:00Z"),
        sourceFingerprint: `fp:${studentUserIds.join(",")}`,
      };
    },
    async persistAndNotify(input) {
      if (config.persistOverride) return config.persistOverride(input);
      const key = keyFor(input.studentUserId, input.academicTermId);
      if (storedByKey.has(key)) return "duplicate";
      storedByKey.set(key, input);
      notificationsSent.push(input);
      return "sent";
    },
    logError(message, error) {
      errorsLogged.push({ message, error });
    },
    logInfo(message) {
      infoLogged.push(message);
    },
  };

  return {
    services,
    deps,
    storedByKey,
    notificationsSent,
    errorsLogged,
    infoLogged,
    buildStudentDossier,
    generateTermRecommendationForStudent,
  };
}

describe("isTermInRecommendationWindow (Africa/Cairo)", () => {
  it("opens exactly on the term's start calendar date in Africa/Cairo during DST (UTC+3)", () => {
    const term = makeTerm({
      startsAt: new Date("2026-09-19T00:00:00+03:00"), // 2026-09-18T21:00:00Z
      advisingDeadline: new Date("2026-10-05T23:59:59+03:00"),
    });

    // 1 second before Cairo midnight on Sept 19 (still 23:59:59 Sept 18 in Cairo)
    expect(isTermInRecommendationWindow(term, new Date("2026-09-18T20:59:59Z"))).toBe(false);
    // Exact Cairo midnight on Sept 19
    expect(isTermInRecommendationWindow(term, new Date("2026-09-18T21:00:00Z"))).toBe(true);
    // 1 second after Cairo midnight on Sept 19
    expect(isTermInRecommendationWindow(term, new Date("2026-09-18T21:00:01Z"))).toBe(true);
  });

  it("opens on the term's start calendar date in Africa/Cairo during standard time (UTC+2)", () => {
    const springTerm = makeTerm({
      season: "spring",
      startsAt: new Date("2027-02-01T00:00:00+02:00"), // 2027-01-31T22:00:00Z
      advisingDeadline: new Date("2027-02-15T23:59:59+02:00"),
    });

    expect(isTermInRecommendationWindow(springTerm, new Date("2027-01-31T21:59:59Z"))).toBe(false);
    expect(isTermInRecommendationWindow(springTerm, new Date("2027-01-31T22:00:01Z"))).toBe(true);
  });

  it("triggers on the Cairo start date even if startsAt has a mid-day Cairo timestamp", () => {
    const term = makeTerm({
      startsAt: new Date("2026-09-19T09:00:00+03:00"),
      advisingDeadline: new Date("2026-10-05T23:59:59+03:00"),
    });

    expect(isTermInRecommendationWindow(term, new Date("2026-09-18T20:59:59Z"))).toBe(false);
    expect(isTermInRecommendationWindow(term, new Date("2026-09-18T21:00:01Z"))).toBe(true);
  });

  it("allows catch-up strictly before advisingDeadline and stops at or after advisingDeadline", () => {
    const deadline = new Date("2026-10-05T20:59:59.000Z"); // 23:59:59 Cairo
    const term = makeTerm({
      startsAt: new Date("2026-09-19T00:00:00+03:00"),
      advisingDeadline: deadline,
    });

    // 1 ms before advisingDeadline -> still eligible for catch-up
    expect(isTermInRecommendationWindow(term, new Date(deadline.getTime() - 1))).toBe(true);
    // Exact advisingDeadline -> cut off
    expect(isTermInRecommendationWindow(term, deadline)).toBe(false);
    // After advisingDeadline -> cut off
    expect(isTermInRecommendationWindow(term, new Date(deadline.getTime() + 1000))).toBe(false);
  });

  it("includes Winter and Spring by default and skips Summer unless explicitly allowed", () => {
    const now = new Date("2026-09-20T10:00:00Z");
    const winterTerm = makeTerm({ season: "winter" });
    const springTerm = makeTerm({ season: "spring" });
    const summerTerm = makeTerm({ season: "summer" });

    expect(DEFAULT_TERM_RECOMMENDATION_SEASONS).toEqual(["winter", "spring"]);
    expect(isTermInRecommendationWindow(winterTerm, now)).toBe(true);
    expect(isTermInRecommendationWindow(springTerm, now)).toBe(true);
    expect(isTermInRecommendationWindow(summerTerm, now)).toBe(false);
    expect(isTermInRecommendationWindow(summerTerm, now, ["winter", "spring", "summer"])).toBe(
      true,
    );
  });
});

describe("sendTermStudentRecommendations", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("does not trigger before Cairo term start and triggers once Cairo term start date arrives", async () => {
    const term = makeTerm();
    const harness = createInMemoryHarness({
      terms: [term],
      students: [
        { id: "student-normal-1", role: "normal-student" },
        { id: "student-advising-1", role: "advising-student" },
      ],
    });

    const beforeStart = await sendTermStudentRecommendations({
      now: new Date("2026-09-18T20:59:59Z"), // Sept 18 23:59:59 Cairo
      services: harness.services,
      deps: harness.deps,
    });
    expect(beforeStart).toEqual({
      termsProcessed: 0,
      sent: 0,
      skippedExisting: 0,
      skippedNoData: 0,
      skippedOutsideWindow: 1,
      failed: 0,
    });
    expect(harness.generateTermRecommendationForStudent).not.toHaveBeenCalled();

    const afterStart = await sendTermStudentRecommendations({
      now: new Date("2026-09-18T21:00:01Z"), // Sept 19 00:00:01 Cairo
      services: harness.services,
      deps: harness.deps,
    });
    expect(afterStart).toEqual({
      termsProcessed: 1,
      sent: 2,
      skippedExisting: 0,
      skippedNoData: 0,
      skippedOutsideWindow: 0,
      failed: 0,
    });
    expect(harness.notificationsSent.map((n) => n.studentUserId)).toEqual([
      "student-normal-1",
      "student-advising-1",
    ]);
    expect(harness.notificationsSent[0]!.notificationEventId).toBe(
      termRecommendationEventId("student-normal-1", term.id),
    );
    expect(harness.notificationsSent[0]!.notificationEventId).toBe(
      `insights:term:student-normal-1:${term.id}`,
    );
  });

  it("catches up missed notifications before advisingDeadline and skips terms at/after advisingDeadline", async () => {
    const term = makeTerm({
      startsAt: new Date("2026-09-19T00:00:00+03:00"),
      advisingDeadline: new Date("2026-10-05T23:59:59+03:00"),
    });
    const harness = createInMemoryHarness({
      terms: [term],
      students: [{ id: "student-1", role: "advising-student" }],
    });

    // At advising deadline: skipped even if targeted manually via academicTermId
    const atDeadline = await sendTermStudentRecommendations({
      now: new Date("2026-10-05T23:59:59+03:00"),
      academicTermId: term.id,
      services: harness.services,
      deps: harness.deps,
    });
    expect(atDeadline.termsProcessed).toBe(0);
    expect(atDeadline.sent).toBe(0);
    expect(atDeadline.skippedOutsideWindow).toBe(1);
    expect(harness.infoLogged.length).toBe(1);
    expect(harness.infoLogged[0]).toContain("advising deadline");

    // 10 days after start, still before advising deadline: catch-up succeeds
    const catchUp = await sendTermStudentRecommendations({
      now: new Date("2026-09-29T12:00:00+03:00"),
      services: harness.services,
      deps: harness.deps,
    });
    expect(catchUp.termsProcessed).toBe(1);
    expect(catchUp.sent).toBe(1);
  });

  it("processes Winter and Spring terms by default and skips Summer terms", async () => {
    const winter = makeTerm({
      id: "66f000000000000000000011",
      season: "winter",
      name: "Winter 2026/2027",
    });
    const spring = makeTerm({
      id: "66f000000000000000000012",
      season: "spring",
      name: "Spring 2026/2027",
    });
    const summer = makeTerm({
      id: "66f000000000000000000013",
      season: "summer",
      name: "Summer 2026/2027",
    });

    const harness = createInMemoryHarness({
      terms: [winter, spring, summer],
      students: [{ id: "student-1", role: "normal-student" }],
    });

    const summary = await sendTermStudentRecommendations({
      now: new Date("2026-09-25T10:00:00Z"),
      services: harness.services,
      deps: harness.deps,
    });

    expect(summary).toEqual({
      termsProcessed: 2,
      sent: 2,
      skippedExisting: 0,
      skippedNoData: 0,
      skippedOutsideWindow: 1,
      failed: 0,
    });
    expect(harness.notificationsSent.map((item) => item.termSeason)).toEqual(["winter", "spring"]);
  });

  it("notifies only active normal-student and advising-student accounts, skipping non-student roles", async () => {
    const term = makeTerm();
    const harness = createInMemoryHarness({
      terms: [term],
      students: [
        { id: "normal-1", role: "normal-student" },
        { id: "advising-1", role: "advising-student" },
        // Defensive check: even if a custom provider leaked a staff role, the worker filters it out
        { id: "advisor-1", role: "advisor" as unknown as "normal-student" },
        { id: "coord-1", role: "coordinator" as unknown as "normal-student" },
      ],
    });

    const summary = await sendTermStudentRecommendations({
      now: new Date("2026-09-20T10:00:00Z"),
      services: harness.services,
      deps: harness.deps,
    });

    expect(summary.sent).toBe(2);
    expect(harness.notificationsSent.map((n) => n.studentUserId)).toEqual([
      "normal-1",
      "advising-1",
    ]);
  });

  it("skips students with zero completed-term results without invoking AI or publishing", async () => {
    const term = makeTerm();
    const harness = createInMemoryHarness({
      terms: [term],
      students: [
        { id: "fresh-student", role: "normal-student" },
        { id: "returning-student", role: "advising-student" },
      ],
      completedTermsByStudent: {
        "fresh-student": 0,
        "returning-student": 2,
      },
    });

    const summary = await sendTermStudentRecommendations({
      now: new Date("2026-09-20T10:00:00Z"),
      services: harness.services,
      deps: harness.deps,
    });

    expect(summary).toEqual({
      termsProcessed: 1,
      sent: 1,
      skippedExisting: 0,
      skippedNoData: 1,
      skippedOutsideWindow: 0,
      failed: 0,
    });
    expect(harness.generateTermRecommendationForStudent).toHaveBeenCalledTimes(1);
    expect(harness.generateTermRecommendationForStudent).toHaveBeenCalledWith(
      expect.objectContaining({ studentUserId: "returning-student" }),
    );
    expect(harness.notificationsSent.map((n) => n.studentUserId)).toEqual(["returning-student"]);
  });

  it("is idempotent across retries and handles concurrent duplicate-key races gracefully", async () => {
    const term = makeTerm();
    const harness = createInMemoryHarness({
      terms: [term],
      students: [
        { id: "student-1", role: "normal-student" },
        { id: "student-2", role: "advising-student" },
      ],
    });

    const first = await sendTermStudentRecommendations({
      now: new Date("2026-09-20T10:00:00Z"),
      services: harness.services,
      deps: harness.deps,
    });
    expect(first.sent).toBe(2);

    // Second run for the same term sends nothing and makes zero AI calls
    const second = await sendTermStudentRecommendations({
      now: new Date("2026-09-21T10:00:00Z"),
      services: harness.services,
      deps: harness.deps,
    });
    expect(second).toEqual({
      termsProcessed: 1,
      sent: 0,
      skippedExisting: 2,
      skippedNoData: 0,
      skippedOutsideWindow: 0,
      failed: 0,
    });
    expect(harness.generateTermRecommendationForStudent).toHaveBeenCalledTimes(2);
    expect(harness.notificationsSent).toHaveLength(2);

    // Concurrent MongoDB duplicate-key race (code 11000) during persist is treated as skippedExisting
    const duplicateKeyError = Object.assign(new Error("E11000 duplicate key error"), {
      code: 11000,
    });
    const raceHarness = createInMemoryHarness({
      terms: [term],
      students: [{ id: "student-race", role: "advising-student" }],
      persistOverride: async () => {
        throw duplicateKeyError;
      },
    });
    const raceResult = await sendTermStudentRecommendations({
      now: new Date("2026-09-20T10:00:00Z"),
      services: raceHarness.services,
      deps: raceHarness.deps,
    });
    expect(raceResult).toEqual({
      termsProcessed: 1,
      sent: 0,
      skippedExisting: 1,
      skippedNoData: 0,
      skippedOutsideWindow: 0,
      failed: 0,
    });
    expect(raceHarness.errorsLogged).toHaveLength(0);
  });

  it("isolates AI failures per student and retries failed students on the next run before advisingDeadline", async () => {
    const term = makeTerm();
    let failStudent1 = true;

    const harness = createInMemoryHarness({
      terms: [term],
      students: [
        { id: "student-1", role: "advising-student" },
        { id: "student-2", role: "normal-student" },
        { id: "student-3", role: "advising-student" },
      ],
      aiGenerator: async ({ studentUserId }) => {
        if (studentUserId === "student-1" && failStudent1) {
          throw new Error("Upstream AI provider timeout");
        }
        return makeGeneratedRecommendation({
          title: `Recommendations for ${studentUserId}`,
        });
      },
    });

    const firstRun = await sendTermStudentRecommendations({
      now: new Date("2026-09-20T10:00:00Z"),
      services: harness.services,
      deps: harness.deps,
    });

    expect(firstRun).toEqual({
      termsProcessed: 1,
      sent: 2,
      skippedExisting: 0,
      skippedNoData: 0,
      skippedOutsideWindow: 0,
      failed: 1,
    });
    expect(harness.errorsLogged).toHaveLength(1);
    expect(harness.notificationsSent.map((n) => n.studentUserId).sort()).toEqual([
      "student-2",
      "student-3",
    ]);
    expect(harness.storedByKey.has(`student-1:${term.id}`)).toBe(false);

    // Retry before advisingDeadline: student-2 and student-3 are skipped; student-1 succeeds
    failStudent1 = false;
    const retryRun = await sendTermStudentRecommendations({
      now: new Date("2026-09-21T10:00:00Z"),
      services: harness.services,
      deps: harness.deps,
    });

    expect(retryRun).toEqual({
      termsProcessed: 1,
      sent: 1,
      skippedExisting: 2,
      skippedNoData: 0,
      skippedOutsideWindow: 0,
      failed: 0,
    });
    expect(harness.notificationsSent.map((n) => n.studentUserId).sort()).toEqual([
      "student-1",
      "student-2",
      "student-3",
    ]);
  });

  it("enforces the configured concurrency cap across AI calls", async () => {
    const term = makeTerm();
    const students: ActiveStudentRecipient[] = Array.from({ length: 9 }, (_, i) => ({
      id: `student-${i + 1}`,
      role: i % 2 === 0 ? "normal-student" : "advising-student",
    }));

    let inFlight = 0;
    let maxInFlight = 0;

    const harness = createInMemoryHarness({
      terms: [term],
      students,
      aiGenerator: async () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 15));
        inFlight -= 1;
        return makeGeneratedRecommendation();
      },
    });

    const summary = await sendTermStudentRecommendations({
      now: new Date("2026-09-20T10:00:00Z"),
      concurrency: 2,
      services: harness.services,
      deps: harness.deps,
    });

    expect(summary.sent).toBe(9);
    expect(maxInFlight).toBeLessThanOrEqual(2);
    expect(maxInFlight).toBe(2);
  });

  it("normalizes notification title/body length and falls back on invalid actionUrl", async () => {
    const term = makeTerm();
    const harness = createInMemoryHarness({
      terms: [term],
      students: [{ id: "student-1", role: "normal-student" }],
      aiGenerator: async () =>
        makeGeneratedRecommendation({
          title: `  ${"T".repeat(200)}  `,
          body: `  ${"B".repeat(2500)}  `,
          actionUrl: "https://external.example.com/evil",
        }),
    });

    const summary = await sendTermStudentRecommendations({
      now: new Date("2026-09-20T10:00:00Z"),
      services: harness.services,
      deps: harness.deps,
    });

    expect(summary.sent).toBe(1);
    const saved = harness.notificationsSent[0]!;
    expect(saved.title.length).toBe(160);
    expect(saved.body.length).toBe(2000);
    expect(saved.actionUrl).toBe("/schedule");
  });

  it("queries AccountIdentity with active: true and student roles only by default", async () => {
    const term = makeTerm();
    const lean = vi.fn().mockResolvedValue([
      { _id: "66f000000000000000000101", role: "normal-student" },
      { _id: "66f000000000000000000102", role: "advising-student" },
    ]);
    const sort = vi.fn().mockReturnValue({ lean });
    const select = vi.fn().mockReturnValue({ sort });
    const findSpy = vi.spyOn(AccountIdentity, "find").mockReturnValue({
      select,
    } as unknown as ReturnType<typeof AccountIdentity.find>);

    const harness = createInMemoryHarness({
      terms: [term],
      students: [],
    });
    const { findActiveStudents: _ignored, ...depsWithoutFindActiveStudents } = harness.deps;

    const summary = await sendTermStudentRecommendations({
      now: new Date("2026-09-20T10:00:00Z"),
      services: harness.services,
      deps: depsWithoutFindActiveStudents,
    });

    expect(findSpy).toHaveBeenCalledWith({
      role: { $in: ["normal-student", "advising-student"] },
      active: true,
    });
    expect(summary.sent).toBe(2);
    expect(harness.notificationsSent.map((n) => n.studentUserId)).toEqual([
      "66f000000000000000000101",
      "66f000000000000000000102",
    ]);
  });

  it("allows manual trigger outside window only when allowOutsideWindow is explicitly true", async () => {
    const pastTerm = makeTerm({
      startsAt: new Date("2026-09-19T00:00:00+03:00"),
      advisingDeadline: new Date("2026-10-05T23:59:59+03:00"),
    });
    const harness = createInMemoryHarness({
      terms: [pastTerm],
      students: [{ id: "student-1", role: "normal-student" }],
    });

    const skipped = await sendTermStudentRecommendations({
      now: new Date("2026-10-10T10:00:00Z"),
      academicTermId: pastTerm.id,
      services: harness.services,
      deps: harness.deps,
    });
    expect(skipped.skippedOutsideWindow).toBe(1);
    expect(skipped.sent).toBe(0);

    const forced = await sendTermStudentRecommendations({
      now: new Date("2026-10-10T10:00:00Z"),
      academicTermId: pastTerm.id,
      allowOutsideWindow: true,
      services: harness.services,
      deps: harness.deps,
    });
    expect(forced.skippedOutsideWindow).toBe(0);
    expect(forced.sent).toBe(1);
  });

  it("startTermRecommendationsWorker runs immediately, schedules interval ticks, and logs errors without throwing", async () => {
    vi.useFakeTimers();
    const logError = vi.fn();
    let calls = 0;

    const services: TermRecommendationsServices = {
      trends: {
        buildStudentDossier: vi.fn(),
      },
      ai: {
        generateTermRecommendationForStudent: vi.fn(),
      },
    };

    const stop = startTermRecommendationsWorker(services, {
      intervalMs: 60_000,
      deps: {
        async findCandidateTerms() {
          calls += 1;
          if (calls === 1) throw new Error("Transient DB error");
          return [];
        },
        logError,
      },
    });

    // Let immediate microtasks settle
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toBe(1);
    expect(logError).toHaveBeenCalledTimes(1);

    // Advance one interval
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toBe(2);

    stop();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(calls).toBe(2);
  });
});
