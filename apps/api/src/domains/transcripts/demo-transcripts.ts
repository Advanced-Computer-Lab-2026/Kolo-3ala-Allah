import type { Auth } from "../../infrastructure/auth.js";
import { Types } from "mongoose";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { campusTeachingRoomLabel } from "../../infrastructure/demo-room-labels.js";
import { Course } from "../courses/model.js";
import { createCourseCodeReferenceLookup } from "../courses/service.js";
import { components } from "../offerings/contract.js";
import { CourseOffering } from "../offerings/model.js";
import { StandardScheduleTemplate, StudentSchedule } from "../schedules/model.js";
import { AcademicTerm } from "../terms/model.js";
import { CourseAttemptResult, StudentTermAttendance } from "./model.js";

const historicalTerms = [
  {
    academicYear: "2024/2025",
    season: "winter",
    name: "Winter 2024",
    start: "2024-09-01",
    end: "2025-01-31",
  },
  {
    academicYear: "2025/2026",
    season: "winter",
    name: "Winter 2025",
    start: "2025-09-01",
    end: "2026-01-31",
  },
  {
    academicYear: "2025/2026",
    season: "spring",
    name: "Spring 2026",
    start: "2026-02-01",
    end: "2026-06-30",
  },
  {
    academicYear: "2025/2026",
    season: "summer",
    name: "Summer 2026",
    start: "2026-07-01",
    end: "2026-08-31",
  },
] as const;

const obsoleteSummerCourses = [
  { code: "DEMO-CSEN 299", results: ["A", "B", "C", "D"] },
  { code: "DEMO-SUMMER 101", results: ["Pass", "Fail"] },
] as const;
const summerCourseCodes = ["MATH 501", "CSEN 501"] as const;

type MakeupFixture = { attempt: "first" | "second"; examinationDate: Date; result: string };
type ResultFixture = { result: string; makeups?: MakeupFixture[] };
type ExtraResultFixture = ResultFixture & {
  season: "winter" | "spring" | "summer";
  courseCode: string;
};
type StudentVariant = {
  winter: ResultFixture;
  spring: ResultFixture;
  summer?: { courseCode: (typeof summerCourseCodes)[number]; result: string };
  extras: ExtraResultFixture[];
};

const makeup = (attempt: MakeupFixture["attempt"], day: string, result: string): MakeupFixture => ({
  attempt,
  examinationDate: new Date(`${day}T09:00:00Z`),
  result,
});
const legacyWinterMakeups = [
  makeup("first", "2026-02-15", "F"),
  makeup("second", "2026-09-10", "C"),
];

const studentVariants: Record<string, StudentVariant> = {
  "advising-student": {
    winter: { result: "F", makeups: legacyWinterMakeups },
    spring: { result: "B" },
    extras: [],
  },
  "advising-student-2": {
    winter: { result: "B" },
    spring: { result: "A" },
    summer: { courseCode: "CSEN 501", result: "B" },
    extras: [{ season: "winter", courseCode: "CSEN 501", result: "F" }],
  },
  "advising-student-3": {
    winter: { result: "F", makeups: [makeup("first", "2026-02-16", "C")] },
    spring: { result: "B" },
    extras: [{ season: "spring", courseCode: "CSEN 602", result: "A" }],
  },
  "advising-student-4": {
    winter: { result: "A" },
    spring: { result: "F", makeups: [makeup("first", "2026-07-15", "B")] },
    extras: [],
  },
  "advising-student-5": {
    winter: { result: "F" },
    spring: { result: "C" },
    summer: { courseCode: "MATH 501", result: "B" },
    extras: [{ season: "winter", courseCode: "DMET 501", result: "A" }],
  },
  "advising-student-6": {
    winter: { result: "F" },
    spring: { result: "A" },
    summer: { courseCode: "MATH 501", result: "A" },
    extras: [{ season: "spring", courseCode: "CSEN 602", result: "B" }],
  },
  "advising-student-7": {
    winter: {
      result: "F",
      makeups: [makeup("first", "2026-02-18", "F"), makeup("second", "2026-09-12", "D")],
    },
    spring: { result: "C" },
    extras: [],
  },
  "advising-student-8": {
    winter: { result: "B" },
    spring: { result: "C" },
    extras: [
      { season: "winter", courseCode: "CSEN 501", result: "A" },
      { season: "spring", courseCode: "CSEN 602", result: "B" },
    ],
  },
  "advising-student-9": {
    winter: { result: "C" },
    spring: { result: "F", makeups: [makeup("first", "2026-07-17", "C")] },
    extras: [],
  },
  "advising-student-10": {
    winter: { result: "A" },
    spring: { result: "B" },
    extras: [
      {
        season: "spring",
        courseCode: "CSEN 602",
        result: "F",
        makeups: [makeup("first", "2026-07-19", "B")],
      },
    ],
  },
  "advising-student-12": {
    winter: { result: "C" },
    spring: { result: "B" },
    extras: [],
  },
  "advising-student-15": {
    winter: { result: "D" },
    spring: { result: "F" },
    extras: [],
  },
  "advising-student-16": {
    winter: { result: "F" },
    spring: { result: "D" },
    extras: [],
  },
  "advising-student-17": {
    winter: { result: "F" },
    spring: { result: "F" },
    extras: [],
  },
};

const legacyResults = new Map<string, ResultFixture>([
  ["winter:MATH 501", { result: "F", makeups: legacyWinterMakeups }],
  ["spring:CSEN 601", { result: "B", makeups: [] }],
]);

const previousSummerRetakeResults = new Map([
  ["advising-student-2:winter:CSEN 501", "C"],
  ["advising-student-5:winter:MATH 501", "C"],
  ["advising-student-6:winter:MATH 501", "D"],
]);

async function provisionSummerOfferings(academicTermId: string, now: Date) {
  await CourseOffering.init();
  for (const [courseIndex, code] of summerCourseCodes.entries()) {
    const course = await Course.findOne({ code }).lean();
    if (!course?.requiredSessions)
      throw new Error(`Summer demo course ${code} is missing from the catalog.`);
    let meeting = 0;
    const slots = components.flatMap((component) =>
      Array.from({ length: course.requiredSessions![component] }, (_, index) => {
        const day = [0, 1, 2, 3, 4, 6][courseIndex * 3 + meeting++]!;
        return {
          id: `${component}-1-${index + 1}`,
          component,
          groupNumber: "1",
          sessionNumber: index + 1,
          day,
          startTime: "09:00",
          endTime: "11:00",
          room: campusTeachingRoomLabel(component, courseIndex + 1),
          instructor: "Dr. Manal Youssef",
          maximumCapacity: 40,
          assignedStudentCount: 0,
        };
      }),
    );
    const offering = await CourseOffering.findOneAndUpdate(
      { academicTermId, courseCode: code },
      {
        $setOnInsert: {
          academicTermId,
          courseCode: code,
          revision: 1,
          published: true,
          instructors: [`Demo summer instructor — ${code}`],
          eligibleGroups: course.majors.map((major) => ({ major, semester: 5 })),
          slots,
          seedTag: demoSeedTag,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true, returnDocument: "after", runValidators: true, timestamps: false },
    ).lean();
    if (offering?.seedTag !== demoSeedTag)
      throw new Error(`Summer demo offering for ${code} conflicts with an existing offering.`);
  }
}

export async function provisionDemoTranscripts(auth: Auth) {
  await Promise.all([
    AcademicTerm.init(),
    Course.init(),
    StudentTermAttendance.init(),
    CourseAttemptResult.init(),
  ]);
  const students = (await getTaggedDemoUsers(auth)).filter(
    (entry) =>
      entry.fixture.role === "advising-student" &&
      !entry.fixture.scheduleScenario &&
      !entry.fixture.key.startsWith("finance-demo-student-"),
  );
  if (students.length === 0) return;

  const now = new Date();
  const terms = new Map<string, string>();
  for (const fixture of historicalTerms) {
    const { start: startText, end: endText, ...identity } = fixture;
    const start = new Date(`${startText}T00:00:00Z`);
    const end = new Date(`${endText}T23:59:59Z`);
    const term = await AcademicTerm.findOneAndUpdate(
      { academicYear: fixture.academicYear, season: fixture.season },
      {
        $setOnInsert: {
          ...identity,
          startsAt: start,
          endsAt: end,
          teachingStartsAt: start,
          teachingEndsAt: end,
          advisingDeadline: end,
          swapDeadline: end,
          seedTag: demoSeedTag,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true, returnDocument: "after", runValidators: true, timestamps: false },
    ).lean();
    if (!term) throw new Error("Unable to initialize demo transcript term.");
    terms.set(`${fixture.academicYear}:${fixture.season}`, term._id.toString());
  }

  const emptyTerm = terms.get("2024/2025:winter")!;
  const termIds = {
    winter: terms.get("2025/2026:winter")!,
    spring: terms.get("2025/2026:spring")!,
  };
  const summerTermId = terms.get("2025/2026:summer")!;
  await provisionSummerOfferings(summerTermId, now);
  for (const { fixture, user } of students) {
    const variant = studentVariants[fixture.key];
    if (!variant) throw new Error(`Missing demo transcript variant for ${fixture.key}.`);
    for (const { code, results } of obsoleteSummerCourses) {
      await CourseAttemptResult.deleteOne({
        studentUserId: user.id,
        academicTermId: summerTermId,
        courseCode: code,
        seedTag: demoSeedTag,
        result: { $in: [...results] },
        makeups: { $size: 0 },
      });
    }
    if (
      !variant.summer &&
      !(await CourseAttemptResult.exists({
        studentUserId: user.id,
        academicTermId: summerTermId,
      }))
    ) {
      await StudentTermAttendance.deleteOne({
        studentUserId: user.id,
        academicTermId: summerTermId,
        seedTag: demoSeedTag,
      });
    }
    for (const academicTermId of [
      emptyTerm,
      termIds.winter,
      termIds.spring,
      ...(variant.summer ? [summerTermId] : []),
    ]) {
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
    const attempts: ExtraResultFixture[] = [
      { season: "winter", courseCode: "MATH 501", ...variant.winter },
      { season: "spring", courseCode: "CSEN 601", ...variant.spring },
      ...(variant.summer ? [{ season: "summer" as const, ...variant.summer }] : []),
      ...variant.extras,
    ];
    for (const attempt of attempts) {
      const academicTermId = attempt.season === "summer" ? summerTermId : termIds[attempt.season];
      const identity = { studentUserId: user.id, academicTermId, courseCode: attempt.courseCode };
      const makeups = attempt.makeups ?? [];
      const previousSummerRetakeResult = previousSummerRetakeResults.get(
        `${fixture.key}:${attempt.season}:${attempt.courseCode}`,
      );
      if (previousSummerRetakeResult) {
        await CourseAttemptResult.updateOne(
          {
            ...identity,
            seedTag: demoSeedTag,
            result: previousSummerRetakeResult,
            makeups: { $size: 0 },
          },
          { $set: { result: attempt.result, updatedAt: now } },
          { runValidators: true, timestamps: false },
        );
      }
      const previous = legacyResults.get(`${attempt.season}:${attempt.courseCode}`);
      if (
        previous &&
        JSON.stringify({ result: previous.result, makeups: previous.makeups }) !==
          JSON.stringify({ result: attempt.result, makeups })
      ) {
        await CourseAttemptResult.updateOne(
          { ...identity, seedTag: demoSeedTag, result: previous.result, makeups: previous.makeups },
          { $set: { result: attempt.result, makeups, updatedAt: now } },
          { runValidators: true, timestamps: false },
        );
      }
      await CourseAttemptResult.updateOne(
        identity,
        {
          $setOnInsert: {
            ...identity,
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
  }
  const findCourseReference = createCourseCodeReferenceLookup();
  for (const { code } of obsoleteSummerCourses) {
    const courseReferenced =
      (await CourseAttemptResult.exists({ courseCode: code })) ||
      (await Course.exists({ prerequisites: code })) ||
      (await findCourseReference(code));
    if (!courseReferenced) await Course.deleteOne({ code, seedTag: demoSeedTag });
  }
}

export async function deleteDemoTranscriptRecords() {
  await CourseAttemptResult.deleteMany({ seedTag: demoSeedTag });
  await StudentTermAttendance.deleteMany({ seedTag: demoSeedTag });
  const summer = await AcademicTerm.findOne({ academicYear: "2025/2026", season: "summer" }).lean();
  if (!summer) return;
  const academicTermId = summer._id.toString();
  for (const courseCode of summerCourseCodes) {
    const usedByOtherRecords =
      (await CourseAttemptResult.exists({
        seedTag: { $ne: demoSeedTag },
        academicTermId,
        courseCode,
      })) ||
      (await StudentSchedule.exists({
        seedTag: { $ne: demoSeedTag },
        academicTermId,
        $or: [{ requiredCourseCodes: courseCode }, { "assignments.courseCode": courseCode }],
      })) ||
      (await StandardScheduleTemplate.exists({
        seedTag: { $ne: demoSeedTag },
        academicTermId,
        "assignments.courseCode": courseCode,
      }));
    if (!usedByOtherRecords)
      await CourseOffering.deleteOne({ academicTermId, courseCode, seedTag: demoSeedTag });
  }
}

export async function getRetainedTranscriptReferences() {
  const [attendance, results] = await Promise.all([
    StudentTermAttendance.find().select("academicTermId").lean(),
    CourseAttemptResult.find().select("academicTermId courseCode").lean(),
  ]);
  return {
    termIds: [...new Set([...attendance, ...results].map((record) => record.academicTermId))],
    courseCodes: [...new Set(results.map((record) => record.courseCode))],
  };
}

export async function deleteDemoTranscriptTerms(protectedTermIds: readonly string[]) {
  const validTermIds = protectedTermIds.filter((id) => Types.ObjectId.isValid(id));
  await AcademicTerm.deleteMany({
    seedTag: demoSeedTag,
    $or: historicalTerms.map(({ academicYear, season }) => ({ academicYear, season })),
    _id: { $nin: validTermIds },
  });
}
