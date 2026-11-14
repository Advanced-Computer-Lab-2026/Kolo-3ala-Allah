import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordSemesterAcademicStanding } from "./probation-service.js";

type Standing = "good-academic-standing" | "probation";

type HistoryRecord = {
  studentUserId: string;
  academicTermId: string;
  academicStanding: Standing;
};

const mocks = vi.hoisted(() => ({
  history: [] as HistoryRecord[],
  warnings: [] as string[],
  terms: [
    {
      _id: "winter-2025",
      season: "winter",
      startsAt: new Date("2025-01-01"),
      endsAt: new Date("2025-03-01"),
    },
    {
      _id: "spring-2025",
      season: "spring",
      startsAt: new Date("2025-04-01"),
      endsAt: new Date("2025-07-01"),
    },
    {
      _id: "summer-2025",
      season: "summer",
      startsAt: new Date("2025-08-01"),
      endsAt: new Date("2025-09-01"),
    },
  ],
}));

vi.mock("./probation-model.js", () => ({
  AcademicStandingHistory: {
    find: vi.fn(() => ({
      lean: async () => [...mocks.history],
    })),
    findOne: vi.fn((filter: { studentUserId: string; academicTermId: string }) => ({
      lean: async () =>
        mocks.history.find(
          (record) =>
            record.studentUserId === filter.studentUserId &&
            record.academicTermId === filter.academicTermId,
        ) ?? null,
    })),
    updateOne: vi.fn(
      async (
        filter: { studentUserId: string; academicTermId: string },
        update: { $setOnInsert: HistoryRecord },
      ) => {
        if (
          !mocks.history.some(
            (record) =>
              record.studentUserId === filter.studentUserId &&
              record.academicTermId === filter.academicTermId,
          )
        ) {
          mocks.history.push({ ...update.$setOnInsert });
        }
      },
    ),
  },
}));

vi.mock("../terms/model.js", () => ({
  AcademicTerm: {
    findById: vi.fn((id: string) => ({
      lean: async () => mocks.terms.find((term) => term._id === id) ?? null,
    })),
    find: vi.fn(() => ({
      lean: async () => mocks.terms,
    })),
  },
}));

vi.mock("./model.js", () => ({
  AccountIdentity: {
    findById: vi.fn(() => ({
      select: () => ({
        lean: async () => ({
          role: "advising-student",
          email: "student@student.guc.edu.eg",
          name: "Test Student",
        }),
      }),
    })),
  },
}));

vi.mock("./probation-notification-model.js", () => ({
  ProbationWarningOutbox: {
    updateOne: vi.fn(async (filter: { academicTermId: string }) => {
      if (mocks.warnings.includes(filter.academicTermId)) {
        return { upsertedCount: 0 };
      }
      mocks.warnings.push(filter.academicTermId);
      return { upsertedCount: 1 };
    }),
  },
}));

beforeEach(() => {
  mocks.history = [];
  mocks.warnings = [];
});

describe("REQ-118: Semester academic-standing recording", () => {
  it("does not warn after the first probation semester", async () => {
    const queued = await recordSemesterAcademicStanding("student-1", "winter-2025", "probation");

    expect(queued).toBe(false);
    expect(mocks.history).toHaveLength(1);
    expect(mocks.warnings).toHaveLength(0);
  });

  it("queues a warning after two consecutive probation semesters", async () => {
    await recordSemesterAcademicStanding("student-1", "winter-2025", "probation");

    const queued = await recordSemesterAcademicStanding("student-1", "spring-2025", "probation");

    expect(queued).toBe(true);
    expect(mocks.history).toHaveLength(2);
    expect(mocks.warnings).toEqual(["spring-2025"]);
  });

  it("rejects summer semester records", async () => {
    await expect(
      recordSemesterAcademicStanding("student-1", "summer-2025", "probation"),
    ).rejects.toThrow("Academic standing cannot be recorded for summer terms.");

    expect(mocks.history).toHaveLength(0);
    expect(mocks.warnings).toHaveLength(0);
  });

  it("does not queue duplicate warnings", async () => {
    await recordSemesterAcademicStanding("student-1", "winter-2025", "probation");
    await recordSemesterAcademicStanding("student-1", "spring-2025", "probation");

    const queuedAgain = await recordSemesterAcademicStanding(
      "student-1",
      "spring-2025",
      "probation",
    );

    expect(queuedAgain).toBe(false);
    expect(mocks.warnings).toHaveLength(1);
  });

  it("rejects conflicting standing records", async () => {
    await recordSemesterAcademicStanding("student-1", "winter-2025", "probation");

    await expect(
      recordSemesterAcademicStanding("student-1", "winter-2025", "good-academic-standing"),
    ).rejects.toThrow("Academic standing has already been recorded differently");

    expect(mocks.history[0]?.academicStanding).toBe("probation");
  });
});
