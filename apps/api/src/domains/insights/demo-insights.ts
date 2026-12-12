import { Types } from "mongoose";
import type { Auth } from "../../infrastructure/auth.js";
import { demoSeedTag, demoUsers, type DemoUser } from "../../infrastructure/demo-fixtures.js";
import { getTaggedDemoUsers, provisionDemoUsers } from "../../infrastructure/demo-users.js";
import type { AdvisingReason } from "../accounts/contract.js";
import { StudentProfile } from "../accounts/model.js";
import { AcademicStandingHistory } from "../accounts/probation-model.js";
import { ProbationWarningOutbox } from "../accounts/probation-notification-model.js";
import { AcademicCourseRecord, MandatoryCourseRemovalRequest } from "../advising/model.js";
import { curriculumFixtures } from "../courses/curriculum-fixtures.js";
import { Notification } from "../notifications/model.js";
import type { ScheduleAction } from "../schedules/contract.js";
import { ScheduleWorkflow, StudentSchedule } from "../schedules/model.js";
import { demoTermId, provisionDemoTerm } from "../terms/demo-terms.js";
import { AcademicTerm } from "../terms/model.js";
import { CourseAttemptResult, StudentTermAttendance } from "../transcripts/model.js";
import { InsightAnalysisCache, TermStudentRecommendation } from "./model.js";

export type InsightsHistoricalTermKey =
  | "winter-2023"
  | "spring-2024"
  | "winter-2025"
  | "spring-2026";

export type InsightsHistoricalTermFixture = {
  key: InsightsHistoricalTermKey;
  academicYear: string;
  season: "winter" | "spring";
  name: string;
  start: string;
  end: string;
};

// Uses 2023/2024 (Winter 2023 & Spring 2024) ahead of demo-probation's Winter 2024 → Winter 2025
// window so repeated `pnpm demo:init` runs never insert an unrecorded regular term into that run.
export const insightsHistoricalTerms: readonly InsightsHistoricalTermFixture[] = [
  {
    key: "winter-2023",
    academicYear: "2023/2024",
    season: "winter",
    name: "Winter 2023",
    start: "2023-09-01",
    end: "2024-01-31",
  },
  {
    key: "spring-2024",
    academicYear: "2023/2024",
    season: "spring",
    name: "Spring 2024",
    start: "2024-02-01",
    end: "2024-06-30",
  },
  {
    key: "winter-2025",
    academicYear: "2025/2026",
    season: "winter",
    name: "Winter 2025",
    start: "2025-09-01",
    end: "2026-01-31",
  },
  {
    key: "spring-2026",
    academicYear: "2025/2026",
    season: "spring",
    name: "Spring 2026",
    start: "2026-02-01",
    end: "2026-06-30",
  },
] as const;

export const insightsDemoAdvisors = [
  {
    key: "insights-advisor-a",
    role: "advisor" as const,
    name: "Dr. Sherif Mansour",
  },
  {
    key: "insights-advisor-b",
    role: "advisor" as const,
    name: "Dr. Laila Abdelrahman",
  },
] as const;

export type InsightsAdvisorKey = (typeof insightsDemoAdvisors)[number]["key"];

export type InsightsMakeupFixture = {
  attempt: "first" | "second";
  examinationDate: string;
  result: string;
};

export type InsightsCourseAttemptFixture = {
  termKey: InsightsHistoricalTermKey;
  courseCode: string;
  result: string;
  makeups?: readonly InsightsMakeupFixture[];
};

export type InsightsStandingFixture = {
  termKey: InsightsHistoricalTermKey;
  standing: "good-academic-standing" | "probation";
};

export type InsightsWorkflowStepFixture = {
  action: ScheduleAction;
  occurredAt: string;
};

export type InsightsAcademicRecordFixture = {
  courseCode: string;
  status: "failed" | "unattended";
  grade: string | null;
  academicTermLabel: string;
  attemptedAt: string;
};

export type InsightsScenarioArchetype =
  | "consistently-strong"
  | "probation-recovered"
  | "newly-on-probation"
  | "repeated-course-fail"
  | "behind-expected-hours"
  | "missing-rpw-english"
  | "normal-on-track"
  | "no-results"
  | "cohort-member";

export type InsightsStudentScenario = {
  key: string;
  role: "advising-student" | "normal-student";
  name: string;
  studentId: string;
  archetype: InsightsScenarioArchetype;
  major: "CS" | "DMET";
  currentSemester: number;
  academicStanding: "good-academic-standing" | "probation";
  gpa: number | null;
  studyGroup: string | null;
  assignedAdvisorKey: InsightsAdvisorKey | null;
  advisingReasons: readonly AdvisingReason[];
  completedStrategy:
    | "none"
    | "behind-hours"
    | "all-sem1-6"
    | "all-sem1-6-except-rpw"
    | "partial-sem1-6";
  excludedCompletedCourses?: readonly string[];
  attempts: readonly InsightsCourseAttemptFixture[];
  standings: readonly InsightsStandingFixture[];
  workflowSteps?: readonly InsightsWorkflowStepFixture[];
  failedAcademicRecords?: readonly InsightsAcademicRecordFixture[];
};

const makeup = (
  attempt: InsightsMakeupFixture["attempt"],
  day: string,
  result: string,
): InsightsMakeupFixture => ({
  attempt,
  examinationDate: `${day}T09:00:00.000Z`,
  result,
});

export const insightsStudentScenarios: readonly InsightsStudentScenario[] = [
  {
    key: "insights-strong",
    role: "advising-student",
    name: "Nourhan El-Masry",
    studentId: "64-9001",
    archetype: "consistently-strong",
    major: "CS",
    currentSemester: 7,
    academicStanding: "good-academic-standing",
    gpa: 0.96,
    studyGroup: "1",
    assignedAdvisorKey: "insights-advisor-a",
    advisingReasons: ["transfer"],
    completedStrategy: "all-sem1-6",
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "A+" },
      { termKey: "winter-2023", courseCode: "MATH 301", result: "A" },
      { termKey: "winter-2023", courseCode: "ELCT 301", result: "A" },
      { termKey: "spring-2024", courseCode: "CSEN 401", result: "A+" },
      { termKey: "spring-2024", courseCode: "MATH 401", result: "A" },
      { termKey: "spring-2024", courseCode: "CSIS 402", result: "A-" },
      { termKey: "winter-2025", courseCode: "CSEN 501", result: "A+" },
      { termKey: "winter-2025", courseCode: "MATH 501", result: "A" },
      { termKey: "winter-2025", courseCode: "CSEN 502", result: "A" },
      { termKey: "winter-2025", courseCode: "CSEN 503", result: "A-" },
      { termKey: "spring-2026", courseCode: "CSEN 601", result: "A+" },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "A" },
      { termKey: "spring-2026", courseCode: "CSEN 603", result: "A" },
      { termKey: "spring-2026", courseCode: "CSEN 604", result: "A-" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "good-academic-standing" },
      { termKey: "winter-2025", standing: "good-academic-standing" },
      { termKey: "spring-2026", standing: "good-academic-standing" },
    ],
    workflowSteps: [
      { action: "draft", occurredAt: "2026-09-20T09:00:00.000Z" },
      { action: "ready-for-student-review", occurredAt: "2026-09-21T11:00:00.000Z" },
      { action: "processed", occurredAt: "2026-09-22T15:00:00.000Z" },
    ],
  },
  {
    key: "insights-recovered",
    role: "advising-student",
    name: "Tarek El-Gendy",
    studentId: "64-9002",
    archetype: "probation-recovered",
    major: "CS",
    currentSemester: 7,
    academicStanding: "good-academic-standing",
    gpa: 2.15,
    studyGroup: "1",
    assignedAdvisorKey: "insights-advisor-a",
    advisingReasons: ["failed-courses"],
    completedStrategy: "partial-sem1-6",
    excludedCompletedCourses: ["CSEN 503", "CSEN 604", "DMET 602"],
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "B" },
      { termKey: "winter-2023", courseCode: "MATH 301", result: "B-" },
      { termKey: "winter-2023", courseCode: "ELCT 301", result: "C+" },
      { termKey: "spring-2024", courseCode: "CSEN 401", result: "D" },
      { termKey: "spring-2024", courseCode: "MATH 401", result: "F" },
      { termKey: "spring-2024", courseCode: "CSIS 402", result: "D" },
      {
        termKey: "winter-2025",
        courseCode: "CSEN 501",
        result: "F",
        makeups: [makeup("first", "2026-02-14", "D")],
      },
      { termKey: "winter-2025", courseCode: "MATH 501", result: "D" },
      { termKey: "winter-2025", courseCode: "CSEN 503", result: "F" },
      {
        termKey: "spring-2026",
        courseCode: "CSEN 601",
        result: "F",
        makeups: [makeup("first", "2026-07-14", "B")],
      },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "B+" },
      { termKey: "spring-2026", courseCode: "MATH 401", result: "B" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "probation" },
      { termKey: "winter-2025", standing: "probation" },
      { termKey: "spring-2026", standing: "good-academic-standing" },
    ],
    workflowSteps: [
      { action: "draft", occurredAt: "2026-09-21T08:30:00.000Z" },
      { action: "ready-for-student-review", occurredAt: "2026-09-23T14:30:00.000Z" },
    ],
    failedAcademicRecords: [
      {
        courseCode: "CSEN 503",
        status: "failed",
        grade: "F",
        academicTermLabel: "Winter 2025",
        attemptedAt: "2026-01-20T09:00:00.000Z",
      },
    ],
  },
  {
    key: "insights-new-probation",
    role: "advising-student",
    name: "Yasmine Barakat",
    studentId: "64-9003",
    archetype: "newly-on-probation",
    major: "CS",
    currentSemester: 7,
    academicStanding: "probation",
    gpa: 3.95,
    studyGroup: "2",
    assignedAdvisorKey: "insights-advisor-a",
    advisingReasons: ["probation", "failed-courses"],
    completedStrategy: "partial-sem1-6",
    excludedCompletedCourses: ["CSEN 601", "CSEN 603", "CSEN 604"],
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "B+" },
      { termKey: "winter-2023", courseCode: "MATH 301", result: "B" },
      { termKey: "winter-2023", courseCode: "ELCT 301", result: "B-" },
      { termKey: "spring-2024", courseCode: "CSEN 401", result: "B" },
      { termKey: "spring-2024", courseCode: "MATH 401", result: "C+" },
      { termKey: "spring-2024", courseCode: "CSIS 402", result: "B-" },
      { termKey: "winter-2025", courseCode: "CSEN 501", result: "C+" },
      { termKey: "winter-2025", courseCode: "MATH 501", result: "C" },
      { termKey: "winter-2025", courseCode: "CSEN 503", result: "C-" },
      {
        termKey: "spring-2026",
        courseCode: "CSEN 601",
        result: "F",
        makeups: [makeup("first", "2026-07-16", "F")],
      },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "D" },
      { termKey: "spring-2026", courseCode: "CSEN 603", result: "F" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "good-academic-standing" },
      { termKey: "winter-2025", standing: "good-academic-standing" },
      { termKey: "spring-2026", standing: "probation" },
    ],
    workflowSteps: [
      { action: "draft", occurredAt: "2026-09-22T09:00:00.000Z" },
      { action: "ready-for-student-review", occurredAt: "2026-09-24T09:00:00.000Z" },
      { action: "pending-approval", occurredAt: "2026-09-25T15:00:00.000Z" },
    ],
    failedAcademicRecords: [
      {
        courseCode: "CSEN 601",
        status: "failed",
        grade: "F",
        academicTermLabel: "Spring 2026",
        attemptedAt: "2026-06-18T09:00:00.000Z",
      },
      {
        courseCode: "CSEN 603",
        status: "failed",
        grade: "F",
        academicTermLabel: "Spring 2026",
        attemptedAt: "2026-06-21T09:00:00.000Z",
      },
    ],
  },
  {
    key: "insights-repeat-fail",
    role: "advising-student",
    name: "Mostafa Hegazy",
    studentId: "64-9004",
    archetype: "repeated-course-fail",
    major: "CS",
    currentSemester: 6,
    academicStanding: "probation",
    gpa: 3.85,
    studyGroup: "2",
    assignedAdvisorKey: "insights-advisor-b",
    advisingReasons: ["probation", "failed-courses"],
    completedStrategy: "partial-sem1-6",
    excludedCompletedCourses: [
      "CSEN 401",
      "CSEN 501",
      "CSEN 502",
      "CSEN 503",
      "DMET 502",
      "CSEN 603",
      "CSEN 604",
      "DMET 602",
      "MNGT 601",
    ],
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "B" },
      {
        termKey: "winter-2023",
        courseCode: "CSEN 501",
        result: "F",
        makeups: [makeup("first", "2024-02-15", "F")],
      },
      { termKey: "winter-2023", courseCode: "MATH 501", result: "B-" },
      {
        termKey: "spring-2024",
        courseCode: "CSEN 401",
        result: "F",
        makeups: [makeup("first", "2024-07-14", "F")],
      },
      { termKey: "spring-2024", courseCode: "CSIS 402", result: "B-" },
      { termKey: "spring-2024", courseCode: "CSEN 403", result: "C+" },
      {
        termKey: "winter-2025",
        courseCode: "CSEN 501",
        result: "F",
        makeups: [makeup("first", "2026-02-15", "F"), makeup("second", "2026-09-08", "F")],
      },
      { termKey: "winter-2025", courseCode: "DMET 501", result: "D+" },
      { termKey: "winter-2025", courseCode: "CSEN 605", result: "D" },
      { termKey: "spring-2026", courseCode: "CSEN 401", result: "F" },
      { termKey: "spring-2026", courseCode: "CSEN 601", result: "D" },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "D+" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "good-academic-standing" },
      { termKey: "winter-2025", standing: "probation" },
      { termKey: "spring-2026", standing: "probation" },
    ],
    workflowSteps: [{ action: "draft", occurredAt: "2026-09-23T10:00:00.000Z" }],
    failedAcademicRecords: [
      {
        courseCode: "CSEN 501",
        status: "failed",
        grade: "F",
        academicTermLabel: "Winter 2023",
        attemptedAt: "2024-01-19T09:00:00.000Z",
      },
      {
        courseCode: "CSEN 501",
        status: "failed",
        grade: "F",
        academicTermLabel: "Winter 2025",
        attemptedAt: "2026-01-19T09:00:00.000Z",
      },
      {
        courseCode: "CSEN 401",
        status: "failed",
        grade: "F",
        academicTermLabel: "Spring 2024",
        attemptedAt: "2024-06-17T09:00:00.000Z",
      },
      {
        courseCode: "CSEN 401",
        status: "failed",
        grade: "F",
        academicTermLabel: "Spring 2026",
        attemptedAt: "2026-06-17T09:00:00.000Z",
      },
    ],
  },
  {
    key: "insights-behind-hours",
    role: "advising-student",
    name: "Ziad El-Kholy",
    studentId: "64-9005",
    archetype: "behind-expected-hours",
    major: "DMET",
    currentSemester: 6,
    academicStanding: "good-academic-standing",
    gpa: 2.65,
    studyGroup: "3",
    assignedAdvisorKey: "insights-advisor-b",
    advisingReasons: ["unattended-courses", "failed-courses"],
    completedStrategy: "behind-hours",
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "C+" },
      { termKey: "winter-2023", courseCode: "ELCT 301", result: "C" },
      { termKey: "spring-2024", courseCode: "CSEN 401", result: "F" },
      {
        termKey: "spring-2024",
        courseCode: "CSIS 402",
        result: "F",
        makeups: [makeup("first", "2024-07-18", "F")],
      },
      { termKey: "winter-2025", courseCode: "MATH 501", result: "C" },
      { termKey: "winter-2025", courseCode: "DMET 501", result: "B-" },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "C" },
      { termKey: "spring-2026", courseCode: "MNGT 601", result: "B" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "probation" },
      { termKey: "winter-2025", standing: "good-academic-standing" },
      { termKey: "spring-2026", standing: "good-academic-standing" },
    ],
    workflowSteps: [
      { action: "draft", occurredAt: "2026-09-21T10:00:00.000Z" },
      { action: "ready-for-student-review", occurredAt: "2026-09-22T10:00:00.000Z" },
      { action: "change-request-pending", occurredAt: "2026-09-24T12:00:00.000Z" },
    ],
    failedAcademicRecords: [
      {
        courseCode: "CSEN 401",
        status: "failed",
        grade: "F",
        academicTermLabel: "Spring 2024",
        attemptedAt: "2024-06-15T09:00:00.000Z",
      },
      {
        courseCode: "CSIS 402",
        status: "unattended",
        grade: null,
        academicTermLabel: "Spring 2024",
        attemptedAt: "2024-06-20T09:00:00.000Z",
      },
    ],
  },
  {
    key: "insights-missing-rpw",
    role: "advising-student",
    name: "Habiba El-Shazly",
    studentId: "64-9006",
    archetype: "missing-rpw-english",
    major: "CS",
    currentSemester: 7,
    academicStanding: "good-academic-standing",
    gpa: 1.65,
    studyGroup: "3",
    assignedAdvisorKey: null,
    advisingReasons: ["transfer"],
    completedStrategy: "all-sem1-6-except-rpw",
    excludedCompletedCourses: ["RPW 401"],
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "A-" },
      { termKey: "winter-2023", courseCode: "MATH 301", result: "B+" },
      { termKey: "winter-2023", courseCode: "ELCT 301", result: "A-" },
      { termKey: "spring-2024", courseCode: "CSEN 401", result: "A" },
      { termKey: "spring-2024", courseCode: "MATH 401", result: "B+" },
      { termKey: "spring-2024", courseCode: "CSIS 402", result: "A-" },
      { termKey: "winter-2025", courseCode: "CSEN 501", result: "A-" },
      { termKey: "winter-2025", courseCode: "MATH 501", result: "B+" },
      { termKey: "winter-2025", courseCode: "CSEN 502", result: "B+" },
      { termKey: "winter-2025", courseCode: "CSEN 503", result: "A" },
      { termKey: "spring-2026", courseCode: "CSEN 601", result: "B+" },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "A" },
      { termKey: "spring-2026", courseCode: "CSEN 603", result: "A-" },
      { termKey: "spring-2026", courseCode: "CSEN 604", result: "B+" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "good-academic-standing" },
      { termKey: "winter-2025", standing: "good-academic-standing" },
      { termKey: "spring-2026", standing: "good-academic-standing" },
    ],
    workflowSteps: [{ action: "draft", occurredAt: "2026-09-24T08:00:00.000Z" }],
  },
  {
    key: "insights-normal-ontrack",
    role: "normal-student",
    name: "Seif El-Din Nassar",
    studentId: "64-9007",
    archetype: "normal-on-track",
    major: "CS",
    currentSemester: 7,
    academicStanding: "good-academic-standing",
    gpa: 1.35,
    studyGroup: "1",
    assignedAdvisorKey: null,
    advisingReasons: [],
    completedStrategy: "all-sem1-6",
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "A" },
      { termKey: "winter-2023", courseCode: "MATH 301", result: "A-" },
      { termKey: "winter-2023", courseCode: "ELCT 301", result: "B+" },
      { termKey: "spring-2024", courseCode: "CSEN 401", result: "A" },
      { termKey: "spring-2024", courseCode: "MATH 401", result: "A-" },
      { termKey: "spring-2024", courseCode: "CSIS 402", result: "B+" },
      { termKey: "winter-2025", courseCode: "CSEN 501", result: "A" },
      { termKey: "winter-2025", courseCode: "MATH 501", result: "A-" },
      { termKey: "winter-2025", courseCode: "CSEN 502", result: "B+" },
      { termKey: "winter-2025", courseCode: "CSEN 503", result: "A" },
      { termKey: "spring-2026", courseCode: "CSEN 601", result: "A-" },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "A" },
      { termKey: "spring-2026", courseCode: "CSEN 603", result: "B+" },
      { termKey: "spring-2026", courseCode: "CSEN 604", result: "A" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "good-academic-standing" },
      { termKey: "winter-2025", standing: "good-academic-standing" },
      { termKey: "spring-2026", standing: "good-academic-standing" },
    ],
  },
  {
    key: "insights-no-results",
    role: "advising-student",
    name: "Malak Abdelaziz",
    studentId: "64-9008",
    archetype: "no-results",
    major: "CS",
    currentSemester: 1,
    academicStanding: "good-academic-standing",
    gpa: null,
    studyGroup: "4",
    assignedAdvisorKey: null,
    advisingReasons: ["undeclared-major"],
    completedStrategy: "none",
    attempts: [],
    standings: [],
  },
  {
    key: "insights-extra-a1",
    role: "advising-student",
    name: "Kareem El-Sawy",
    studentId: "64-9009",
    archetype: "cohort-member",
    major: "DMET",
    currentSemester: 7,
    academicStanding: "good-academic-standing",
    gpa: 2.25,
    studyGroup: "1",
    assignedAdvisorKey: "insights-advisor-a",
    advisingReasons: ["failed-courses"],
    completedStrategy: "all-sem1-6",
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "B" },
      { termKey: "winter-2023", courseCode: "MATH 301", result: "C+" },
      { termKey: "winter-2023", courseCode: "ELCT 301", result: "B-" },
      {
        termKey: "spring-2024",
        courseCode: "CSEN 401",
        result: "F",
        makeups: [makeup("first", "2024-07-16", "B-")],
      },
      { termKey: "spring-2024", courseCode: "MATH 401", result: "C+" },
      { termKey: "spring-2024", courseCode: "CSIS 402", result: "B" },
      { termKey: "spring-2024", courseCode: "COMM 401", result: "B-" },
      { termKey: "winter-2025", courseCode: "CSEN 501", result: "B-" },
      {
        termKey: "winter-2025",
        courseCode: "MATH 501",
        result: "F",
        makeups: [makeup("first", "2026-02-17", "C")],
      },
      { termKey: "winter-2025", courseCode: "DMET 501", result: "B+" },
      { termKey: "winter-2025", courseCode: "DMET 502", result: "B" },
      { termKey: "spring-2026", courseCode: "CSEN 601", result: "B-" },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "B+" },
      { termKey: "spring-2026", courseCode: "DMET 601", result: "A-" },
      { termKey: "spring-2026", courseCode: "DMET 603", result: "B" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "good-academic-standing" },
      { termKey: "winter-2025", standing: "good-academic-standing" },
      { termKey: "spring-2026", standing: "good-academic-standing" },
    ],
    workflowSteps: [
      { action: "draft", occurredAt: "2026-09-20T12:00:00.000Z" },
      { action: "ready-for-student-review", occurredAt: "2026-09-21T16:00:00.000Z" },
      { action: "processed", occurredAt: "2026-09-23T10:00:00.000Z" },
    ],
  },
  {
    key: "insights-extra-b1",
    role: "advising-student",
    name: "Salma El-Banna",
    studentId: "64-9010",
    archetype: "cohort-member",
    major: "CS",
    currentSemester: 7,
    academicStanding: "probation",
    gpa: 3.82,
    studyGroup: "2",
    assignedAdvisorKey: "insights-advisor-b",
    advisingReasons: ["probation", "failed-courses"],
    completedStrategy: "partial-sem1-6",
    excludedCompletedCourses: ["CSEN 601", "CSEN 602", "CSEN 604"],
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "C+" },
      { termKey: "winter-2023", courseCode: "MATH 301", result: "C" },
      { termKey: "winter-2023", courseCode: "ELCT 301", result: "C-" },
      { termKey: "spring-2024", courseCode: "CSEN 401", result: "C" },
      {
        termKey: "spring-2024",
        courseCode: "MATH 401",
        result: "F",
        makeups: [makeup("first", "2024-07-19", "C-")],
      },
      { termKey: "spring-2024", courseCode: "CSIS 402", result: "C" },
      {
        termKey: "winter-2025",
        courseCode: "CSEN 501",
        result: "F",
        makeups: [makeup("first", "2026-02-16", "F"), makeup("second", "2026-09-10", "C-")],
      },
      { termKey: "winter-2025", courseCode: "MATH 501", result: "C-" },
      { termKey: "winter-2025", courseCode: "CSEN 503", result: "D+" },
      {
        termKey: "spring-2026",
        courseCode: "CSEN 601",
        result: "F",
        makeups: [makeup("first", "2026-07-18", "F")],
      },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "F" },
      { termKey: "spring-2026", courseCode: "CSEN 603", result: "D" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "good-academic-standing" },
      { termKey: "winter-2025", standing: "good-academic-standing" },
      { termKey: "spring-2026", standing: "probation" },
    ],
    workflowSteps: [
      { action: "draft", occurredAt: "2026-09-20T08:00:00.000Z" },
      { action: "ready-for-student-review", occurredAt: "2026-09-21T08:00:00.000Z" },
      { action: "processed", occurredAt: "2026-09-22T08:00:00.000Z" },
      { action: "reopened", occurredAt: "2026-09-24T16:00:00.000Z" },
    ],
    failedAcademicRecords: [
      {
        courseCode: "CSEN 601",
        status: "failed",
        grade: "F",
        academicTermLabel: "Spring 2026",
        attemptedAt: "2026-06-18T09:00:00.000Z",
      },
      {
        courseCode: "CSEN 602",
        status: "failed",
        grade: "F",
        academicTermLabel: "Spring 2026",
        attemptedAt: "2026-06-20T09:00:00.000Z",
      },
    ],
  },
  {
    key: "insights-extra-b2",
    role: "advising-student",
    name: "Omar El-Sherbiny",
    studentId: "64-9011",
    archetype: "cohort-member",
    major: "DMET",
    currentSemester: 7,
    academicStanding: "good-academic-standing",
    gpa: 1.55,
    studyGroup: "2",
    assignedAdvisorKey: "insights-advisor-b",
    advisingReasons: ["transfer"],
    completedStrategy: "all-sem1-6",
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "A-" },
      { termKey: "winter-2023", courseCode: "MATH 301", result: "B+" },
      { termKey: "winter-2023", courseCode: "ELCT 301", result: "A-" },
      { termKey: "spring-2024", courseCode: "CSEN 401", result: "B+" },
      { termKey: "spring-2024", courseCode: "MATH 401", result: "A-" },
      { termKey: "spring-2024", courseCode: "CSIS 402", result: "A-" },
      { termKey: "spring-2024", courseCode: "COMM 401", result: "B+" },
      { termKey: "winter-2025", courseCode: "CSEN 501", result: "A-" },
      { termKey: "winter-2025", courseCode: "MATH 501", result: "A" },
      { termKey: "winter-2025", courseCode: "DMET 501", result: "A" },
      { termKey: "winter-2025", courseCode: "DMET 502", result: "B+" },
      { termKey: "spring-2026", courseCode: "CSEN 601", result: "A-" },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "A-" },
      { termKey: "spring-2026", courseCode: "DMET 601", result: "A" },
      { termKey: "spring-2026", courseCode: "DMET 603", result: "B+" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "good-academic-standing" },
      { termKey: "winter-2025", standing: "good-academic-standing" },
      { termKey: "spring-2026", standing: "good-academic-standing" },
    ],
    workflowSteps: [
      { action: "draft", occurredAt: "2026-09-21T09:00:00.000Z" },
      { action: "ready-for-student-review", occurredAt: "2026-09-22T15:00:00.000Z" },
      { action: "awaiting-payment-choice", occurredAt: "2026-09-24T11:00:00.000Z" },
    ],
  },
  {
    key: "insights-normal-dmet",
    role: "normal-student",
    name: "Jana El-Naggar",
    studentId: "64-9012",
    archetype: "cohort-member",
    major: "DMET",
    currentSemester: 7,
    academicStanding: "good-academic-standing",
    gpa: 1.72,
    studyGroup: "2",
    assignedAdvisorKey: null,
    advisingReasons: [],
    completedStrategy: "all-sem1-6",
    attempts: [
      { termKey: "winter-2023", courseCode: "CSEN 301", result: "B+" },
      { termKey: "winter-2023", courseCode: "MATH 301", result: "A-" },
      { termKey: "winter-2023", courseCode: "ELCT 301", result: "B+" },
      { termKey: "spring-2024", courseCode: "CSEN 401", result: "A-" },
      { termKey: "spring-2024", courseCode: "MATH 401", result: "B+" },
      { termKey: "spring-2024", courseCode: "CSIS 402", result: "A-" },
      { termKey: "spring-2024", courseCode: "COMM 401", result: "B+" },
      { termKey: "winter-2025", courseCode: "CSEN 501", result: "B+" },
      { termKey: "winter-2025", courseCode: "MATH 501", result: "A-" },
      { termKey: "winter-2025", courseCode: "DMET 501", result: "A-" },
      { termKey: "winter-2025", courseCode: "DMET 502", result: "A-" },
      { termKey: "spring-2026", courseCode: "CSEN 601", result: "B+" },
      { termKey: "spring-2026", courseCode: "CSEN 602", result: "A-" },
      { termKey: "spring-2026", courseCode: "DMET 601", result: "A-" },
      { termKey: "spring-2026", courseCode: "DMET 603", result: "A-" },
    ],
    standings: [
      { termKey: "winter-2023", standing: "good-academic-standing" },
      { termKey: "spring-2024", standing: "good-academic-standing" },
      { termKey: "winter-2025", standing: "good-academic-standing" },
      { termKey: "spring-2026", standing: "good-academic-standing" },
    ],
  },
];

export const insightsDemoUsers: readonly DemoUser[] = [
  ...insightsDemoAdvisors,
  ...insightsStudentScenarios.map(({ key, role, name }) => ({ key, role, name })),
];

const foundationLanguageCodes = new Set(["AS 102", "SM 101"]);

export function effectiveAttemptGrade(attempt: InsightsCourseAttemptFixture): string {
  const makeups = attempt.makeups ?? [];
  return makeups.length > 0 ? makeups[makeups.length - 1]!.result : attempt.result;
}

export function buildInsightsCompletedCourses(
  scenario: InsightsStudentScenario,
): { courseCode: string; grade: string }[] {
  if (scenario.completedStrategy === "none") return [];

  const excluded = new Set(scenario.excludedCompletedCourses ?? []);
  const passedFromAttempts = new Map<string, string>();
  const failedOnlyFromAttempts = new Set<string>();

  for (const attempt of scenario.attempts) {
    const finalGrade = effectiveAttemptGrade(attempt);
    if (finalGrade !== "F") {
      passedFromAttempts.set(attempt.courseCode, finalGrade);
      failedOnlyFromAttempts.delete(attempt.courseCode);
    } else if (!passedFromAttempts.has(attempt.courseCode)) {
      failedOnlyFromAttempts.add(attempt.courseCode);
    }
  }

  const baseCourses = curriculumFixtures.filter((course) => {
    if (!course.majors.includes(scenario.major)) return false;
    if (scenario.completedStrategy === "behind-hours") {
      const minSem = Math.min(...course.recommendedSemesters);
      if (course.courseType === "huma") return foundationLanguageCodes.has(course.code);
      return minSem <= 2;
    }
    return course.recommendedSemesters.some((semester) => semester <= 6);
  });

  const completed = new Map<string, string>();
  const defaultGrades =
    scenario.archetype === "consistently-strong"
      ? ["A+", "A", "A-"]
      : scenario.archetype === "normal-on-track" || scenario.archetype === "missing-rpw-english"
        ? ["A", "A-", "B+"]
        : ["B", "B-", "C+", "C"];

  baseCourses.forEach((course, index) => {
    if (excluded.has(course.code) || failedOnlyFromAttempts.has(course.code)) return;
    completed.set(
      course.code,
      passedFromAttempts.get(course.code) ?? defaultGrades[index % defaultGrades.length]!,
    );
  });

  for (const [courseCode, grade] of passedFromAttempts) {
    if (!excluded.has(courseCode)) completed.set(courseCode, grade);
  }

  return [...completed.entries()].map(([courseCode, grade]) => ({ courseCode, grade }));
}

async function ensureInsightsTerms(now: Date): Promise<{
  historicalTermIds: Map<InsightsHistoricalTermKey, string>;
  currentTermId: string;
}> {
  const historicalTermIds = new Map<InsightsHistoricalTermKey, string>();

  for (const fixture of insightsHistoricalTerms) {
    const startsAt = new Date(`${fixture.start}T00:00:00Z`);
    const endsAt = new Date(`${fixture.end}T23:59:59Z`);
    const term = await AcademicTerm.findOneAndUpdate(
      { academicYear: fixture.academicYear, season: fixture.season },
      {
        $setOnInsert: {
          name: fixture.name,
          academicYear: fixture.academicYear,
          season: fixture.season,
          timezone: "Africa/Cairo",
          startsAt,
          endsAt,
          teachingStartsAt: startsAt,
          teachingEndsAt: endsAt,
          advisingDeadline: endsAt,
          swapDeadline: endsAt,
          seedTag: demoSeedTag,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true, returnDocument: "after", runValidators: true, timestamps: false },
    ).lean();
    if (!term) throw new Error(`Unable to initialize insights demo term ${fixture.name}.`);
    historicalTermIds.set(fixture.key, term._id.toString());
  }

  const provisionedCurrent = await provisionDemoTerm("create");
  const currentTerm =
    provisionedCurrent ??
    (await AcademicTerm.findOne({ academicYear: "2026/2027", season: "winter" }).lean());
  if (!currentTerm) {
    throw new Error("Unable to resolve current demo term (Winter 2026) for insights demo.");
  }

  return { historicalTermIds, currentTermId: currentTerm._id.toString() };
}

export async function provisionDemoInsights(
  auth: Auth,
  mode: "create" | "delete",
  password?: string,
) {
  if (mode === "delete") {
    await deleteDemoInsights(auth);
    const retainedTermIds = await getRetainedInsightsTermIds();
    await deleteDemoInsightsTerm(retainedTermIds);
    return;
  }

  await Promise.all([
    AcademicTerm.init(),
    StudentProfile.init(),
    StudentTermAttendance.init(),
    CourseAttemptResult.init(),
    AcademicStandingHistory.init(),
    AcademicCourseRecord.init(),
    ScheduleWorkflow.init(),
  ]);

  await provisionDemoUsers(auth, "create", password, insightsDemoUsers);
  const taggedUsers = await getTaggedDemoUsers(auth, insightsDemoUsers);
  const userByKey = new Map(taggedUsers.map(({ fixture, user }) => [fixture.key, user]));

  const advisorA = userByKey.get("insights-advisor-a");
  const advisorB = userByKey.get("insights-advisor-b");
  if (!advisorA || !advisorB) {
    console.warn(
      "Skipped academic insights demo provisioning because one of its advisor emails is already in use.",
    );
    return;
  }

  const now = new Date();
  const { historicalTermIds, currentTermId } = await ensureInsightsTerms(now);

  for (const scenario of insightsStudentScenarios) {
    const user = userByKey.get(scenario.key);
    if (!user) continue;

    const existingProfile = await StudentProfile.findOne({ userId: user.id }).lean();
    if (existingProfile && existingProfile.seedTag !== demoSeedTag) {
      console.warn(
        `Skipped insights demo profile for ${scenario.key} because an untagged profile already exists.`,
      );
      continue;
    }

    const assignedAdvisorId = scenario.assignedAdvisorKey
      ? (userByKey.get(scenario.assignedAdvisorKey)?.id ?? null)
      : null;
    const completedCourses = buildInsightsCompletedCourses(scenario);

    await StudentProfile.updateOne(
      { userId: user.id },
      {
        $setOnInsert: {
          userId: user.id,
          seedTag: demoSeedTag,
          studentId: scenario.studentId,
          faculty: "MET",
          major: scenario.major,
          currentSemester: scenario.currentSemester,
          academicStanding: scenario.academicStanding,
          gpa: scenario.gpa,
          studyGroup: scenario.studyGroup,
          enrollmentStatus: "active",
          assignedAdvisorId,
          advisorHistory: assignedAdvisorId
            ? [{ advisorId: assignedAdvisorId, changedAt: new Date("2026-09-19T09:00:00.000Z") }]
            : [],
          currentAcademicTermId: currentTermId,
          advisingReasons: [...scenario.advisingReasons],
          completedCourses,
        },
      },
      { upsert: true, runValidators: true },
    );

    const attendedTermKeys = new Set(scenario.attempts.map((attempt) => attempt.termKey));
    for (const termKey of attendedTermKeys) {
      const academicTermId = historicalTermIds.get(termKey)!;
      await StudentTermAttendance.updateOne(
        { studentUserId: user.id, academicTermId },
        {
          $setOnInsert: {
            studentUserId: user.id,
            academicTermId,
            seedTag: demoSeedTag,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true, runValidators: true, timestamps: false },
      );
    }

    for (const attempt of scenario.attempts) {
      const academicTermId = historicalTermIds.get(attempt.termKey)!;
      const makeups = (attempt.makeups ?? []).map((entry) => ({
        attempt: entry.attempt,
        examinationDate: new Date(entry.examinationDate),
        result: entry.result,
      }));
      await CourseAttemptResult.updateOne(
        { studentUserId: user.id, academicTermId, courseCode: attempt.courseCode },
        {
          $setOnInsert: {
            studentUserId: user.id,
            academicTermId,
            courseCode: attempt.courseCode,
            result: attempt.result,
            makeups,
            seedTag: demoSeedTag,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true, runValidators: true, timestamps: false },
      );
    }

    for (const standing of scenario.standings) {
      const academicTermId = historicalTermIds.get(standing.termKey)!;
      await AcademicStandingHistory.updateOne(
        { studentUserId: user.id, academicTermId },
        {
          $setOnInsert: {
            studentUserId: user.id,
            academicTermId,
            academicStanding: standing.standing,
          },
        },
        { upsert: true, runValidators: true },
      );
    }

    for (const [index, record] of (scenario.failedAcademicRecords ?? []).entries()) {
      const demoRecordKey = `insights-${scenario.key}-${record.courseCode.replace(/\s+/g, "-").toLowerCase()}-${index + 1}`;
      await AcademicCourseRecord.updateOne(
        { seedTag: demoSeedTag, demoRecordKey },
        {
          $setOnInsert: {
            studentUserId: user.id,
            courseCode: record.courseCode,
            status: record.status,
            grade: record.grade,
            academicTermLabel: record.academicTermLabel,
            attemptedAt: new Date(record.attemptedAt),
            seedTag: demoSeedTag,
            demoRecordKey,
          },
        },
        { upsert: true, runValidators: true },
      );
    }

    if (scenario.workflowSteps && scenario.workflowSteps.length > 0) {
      const actorId = assignedAdvisorId ?? advisorA.id;
      const sourceId = `insights-demo-schedule:${scenario.key}`;
      const reopenReason = "Reopened to review the student's schedule.";
      await ScheduleWorkflow.updateOne(
        { studentUserId: user.id, academicTermId: currentTermId },
        {
          $setOnInsert: {
            studentUserId: user.id,
            academicTermId: currentTermId,
            seedTag: demoSeedTag,
            actions: scenario.workflowSteps.map((step) => ({
              action: step.action,
              occurredAt: new Date(step.occurredAt),
              actorUserId: actorId,
              actorRole: "advisor",
              sourceId,
              revision: step.action === "reopened" ? 2 : 1,
              reason: step.action === "reopened" ? reopenReason : null,
              actorName:
                scenario.assignedAdvisorKey === "insights-advisor-b"
                  ? "Dr. Laila Abdelrahman"
                  : "Dr. Sherif Mansour",
              actorEmail: null,
            })),
          },
        },
        { upsert: true, runValidators: true },
      );
      await ScheduleWorkflow.updateOne(
        { studentUserId: user.id, academicTermId: currentTermId, seedTag: demoSeedTag },
        { $set: { "actions.$[action].reason": reopenReason } },
        {
          arrayFilters: [
            {
              "action.sourceId": sourceId,
              "action.reason": "Reopened for insights demo workflow timing review.",
            },
          ],
          timestamps: false,
        },
      );
    }
  }
}

export async function deleteDemoInsights(auth: Auth) {
  const [insightsTaggedUsers, baseTaggedUsers] = await Promise.all([
    getTaggedDemoUsers(auth, insightsDemoUsers),
    getTaggedDemoUsers(auth, demoUsers),
  ]);

  const insightsUserIds = insightsTaggedUsers.map(({ user }) => user.id);
  const allTaggedUserIds = [
    ...new Set([...insightsUserIds, ...baseTaggedUsers.map(({ user }) => user.id)]),
  ];

  await InsightAnalysisCache.deleteMany({
    $or: [
      { seedTag: demoSeedTag },
      ...(allTaggedUserIds.length > 0
        ? [{ ownerUserId: { $in: allTaggedUserIds } }, { studentUserId: { $in: allTaggedUserIds } }]
        : []),
    ],
  });

  await TermStudentRecommendation.deleteMany({
    $or: [
      { seedTag: demoSeedTag },
      ...(allTaggedUserIds.length > 0 ? [{ studentUserId: { $in: allTaggedUserIds } }] : []),
    ],
  });

  const notificationFilters: Record<string, unknown>[] = [];
  if (insightsUserIds.length > 0) {
    notificationFilters.push({ recipientUserId: { $in: insightsUserIds } });
  }
  if (allTaggedUserIds.length > 0) {
    notificationFilters.push({
      recipientUserId: { $in: allTaggedUserIds },
      type: "insights.term-recommendation",
    });
  }
  if (notificationFilters.length > 0) {
    await Notification.deleteMany({ $or: notificationFilters });
  }

  if (insightsUserIds.length > 0) {
    await Promise.all([
      CourseAttemptResult.deleteMany({ studentUserId: { $in: insightsUserIds } }),
      StudentTermAttendance.deleteMany({ studentUserId: { $in: insightsUserIds } }),
      AcademicStandingHistory.deleteMany({ studentUserId: { $in: insightsUserIds } }),
      ProbationWarningOutbox.deleteMany({ studentUserId: { $in: insightsUserIds } }),
      AcademicCourseRecord.deleteMany({ studentUserId: { $in: insightsUserIds } }),
      MandatoryCourseRemovalRequest.deleteMany({ studentUserId: { $in: insightsUserIds } }),
      ScheduleWorkflow.deleteMany({ studentUserId: { $in: insightsUserIds } }),
      StudentSchedule.deleteMany({ studentUserId: { $in: insightsUserIds } }),
      StudentProfile.deleteMany({ userId: { $in: insightsUserIds }, seedTag: demoSeedTag }),
    ]);
  }

  await provisionDemoUsers(auth, "delete", undefined, insightsDemoUsers);
}

export async function getRetainedInsightsTermIds(): Promise<string[]> {
  const [recommendations, standings, attendance, results, profiles, schedules, workflows] =
    await Promise.all([
      TermStudentRecommendation.distinct("academicTermId"),
      AcademicStandingHistory.distinct("academicTermId"),
      StudentTermAttendance.distinct("academicTermId"),
      CourseAttemptResult.distinct("academicTermId"),
      StudentProfile.distinct("currentAcademicTermId", { currentAcademicTermId: { $ne: null } }),
      StudentSchedule.distinct("academicTermId"),
      ScheduleWorkflow.distinct("academicTermId"),
    ]);

  return [
    ...new Set(
      [
        ...recommendations,
        ...standings,
        ...attendance,
        ...results,
        ...profiles,
        ...schedules,
        ...workflows,
      ].filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  ];
}

export async function deleteDemoInsightsTerm(protectedTermIds: readonly string[]) {
  const validProtectedIds = protectedTermIds.filter((id) => Types.ObjectId.isValid(id));
  await AcademicTerm.deleteMany({
    seedTag: demoSeedTag,
    $or: insightsHistoricalTerms.map(({ academicYear, season }) => ({ academicYear, season })),
    _id: { $nin: validProtectedIds },
  });
  await provisionDemoTerm("delete", protectedTermIds);
}

export { demoTermId as insightsCurrentDemoTermId };
