import { Types } from "mongoose";
import type { Auth } from "./auth.js";
import { demoSeedTag, type DemoUser } from "./demo-fixtures.js";
import { getTaggedDemoUsers, provisionDemoUsers } from "./demo-users.js";
import { provisionDemoProfiles } from "../domains/accounts/demo-profiles.js";
import { StudentProfile } from "../domains/accounts/model.js";
import { SchedulingPreferences } from "../domains/advising/preferences-model.js";
import { Course } from "../domains/courses/model.js";
import { Notification } from "../domains/notifications/model.js";
import { CourseOffering } from "../domains/offerings/model.js";
import { assignAdvisingDraftCourseSlots } from "../domains/schedules/draft-course-assignment.js";
import { ScheduleWorkflow, StudentSchedule } from "../domains/schedules/model.js";
import { AcademicTerm } from "../domains/terms/model.js";

const builderTermId = "c31000000000000000000003";
const legacyTerm = { name: "Timetable Builder Demo" };
const demoTermFilter = {
  seedTag: demoSeedTag,
  $or: [{ _id: builderTermId }, legacyTerm],
};

const advisor = { key: "builder-advisor", role: "advisor", name: "Dr. Dalia Mounir" } as const;
const coordinator = {
  key: "builder-coordinator",
  role: "coordinator",
  name: "Adel Fawzy",
} as const;
const student = {
  key: "builder-mariam",
  role: "advising-student",
  name: "Mariam Fadel",
  studentId: "64-80101",
  courses: ["CSEN 531", "CSEN 532", "CSEN 533"],
} as const;
const fixtures: readonly DemoUser[] = [advisor, coordinator, student];
const cleanupFixtures: readonly DemoUser[] = [
  ...fixtures,
  {
    key: "builder-omar",
    role: "advising-student",
    name: "Omar Selim",
  },
];

function slot(
  id: string,
  component: "lecture" | "tutorial" | "lab",
  groupNumber: string,
  day: number,
  startTime: string,
  endTime: string,
  room: string,
) {
  return {
    id,
    component,
    groupNumber,
    day,
    startTime,
    endTime,
    room,
    sessionNumber: 1,
    maximumCapacity: 2,
    assignedStudentCount: 0,
  };
}

const courses = [
  {
    code: "CSEN 531",
    name: "Computer Networks",
    requiredSessions: { lecture: 1, tutorial: 1, lab: 0 },
    slots: [
      slot("lecture-1", "lecture", "1", 0, "08:30", "10:30", "B1.101"),
      slot("tutorial-1", "tutorial", "1", 2, "10:00", "12:00", "B1.102"),
      slot("tutorial-2", "tutorial", "2", 3, "12:00", "14:00", "B1.102"),
      slot("tutorial-3", "tutorial", "3", 4, "12:00", "14:00", "B1.102"),
    ],
  },
  {
    code: "CSEN 532",
    name: "Database Systems",
    requiredSessions: { lecture: 1, tutorial: 0, lab: 1 },
    slots: [
      slot("lecture-1", "lecture", "1", 0, "10:30", "12:30", "B1.104"),
      slot("lab-1", "lab", "1", 2, "10:00", "12:00", "Lab C"),
    ],
  },
  {
    code: "CSEN 533",
    name: "Algorithms",
    requiredSessions: { lecture: 1, tutorial: 1, lab: 0 },
    slots: [
      slot("lecture-1", "lecture", "1", 1, "10:00", "12:00", "B1.105"),
      slot("tutorial-1", "tutorial", "1", 3, "14:00", "16:00", "B1.105"),
    ],
  },
  {
    code: "CSEN 534",
    name: "Software Engineering Lab",
    requiredSessions: { lecture: 0, tutorial: 0, lab: 1 },
    slots: [slot("lab-1", "lab", "1", 2, "10:00", "12:00", "Lab D")],
  },
  {
    code: "CSEN 535",
    name: "Systems Programming Lab",
    requiredSessions: { lecture: 0, tutorial: 0, lab: 1 },
    slots: [
      slot("lab-1", "lab", "1", 2, "10:00", "12:00", "Lab E"),
      slot("lab-2", "lab", "2", 1, "12:00", "14:00", "Lab E"),
    ],
  },
  {
    code: "CSEN 536",
    name: "Distributed Systems Lab",
    requiredSessions: { lecture: 0, tutorial: 0, lab: 1 },
    slots: [
      slot("lab-1", "lab", "1", 2, "10:00", "12:00", "Lab F"),
      slot("lab-2", "lab", "2", 4, "12:00", "14:00", "Lab F"),
      slot("lab-3", "lab", "3", 1, "12:00", "14:00", "Lab F"),
    ],
  },
];

async function getOrCreateBuilderTerm() {
  const existing = await AcademicTerm.findById(builderTermId);
  if (existing) return existing;
  const now = new Date();
  const occupied = new Set(await AcademicTerm.distinct("academicYear", { season: "spring" }));
  let year = now.getUTCFullYear();
  while (occupied.has(`${year}/${year + 1}`)) year++;
  const date = (days: number) => new Date(now.getTime() + days * 86_400_000);
  return AcademicTerm.create({
    _id: builderTermId,
    seedTag: demoSeedTag,
    name: `Spring ${year + 1}`,
    academicYear: `${year}/${year + 1}`,
    season: "spring",
    timezone: "Africa/Cairo",
    startsAt: date(-4),
    endsAt: date(90),
    teachingStartsAt: date(16),
    teachingEndsAt: date(83),
    advisingDeadline: date(14),
    swapDeadline: date(22),
  });
}

export async function provisionTimetableBuilderDemo(auth: Auth, password?: string) {
  await provisionDemoUsers(auth, "create", password, fixtures);
  const users = await getTaggedDemoUsers(auth, fixtures);
  const advisorUser = users.find(({ fixture }) => fixture.key === advisor.key)?.user;
  const studentUser = users.find(({ fixture }) => fixture.key === student.key)?.user;
  if (!advisorUser || !studentUser || users.length !== fixtures.length) {
    console.warn(
      "Skipped the timetable builder scenarios because one of their demo emails is already in use.",
    );
    return;
  }
  const profile = await StudentProfile.findOne({ userId: studentUser.id }).lean();
  if (
    profile &&
    (profile.seedTag !== demoSeedTag || profile.currentAcademicTermId !== builderTermId)
  ) {
    console.warn(
      "The timetable builder profile already belongs to a different seed or term. Run pnpm demo:delete and pnpm demo:init to load the updated scenarios.",
    );
    return;
  }

  const term = await getOrCreateBuilderTerm();
  const academicTermId = term._id.toString();

  for (const { code, name, requiredSessions, slots } of courses) {
    await Course.updateOne(
      { code, seedTag: demoSeedTag },
      {
        $setOnInsert: {
          name,
          requiredSessions,
          faculty: "MET",
          majors: ["CS"],
          courseType: "core",
          creditHours: 4,
          recommendedSemesters: [5],
          offeringSeasons: [term.season],
        },
      },
      { upsert: true, runValidators: true },
    );
    await CourseOffering.updateOne(
      { academicTermId, courseCode: code, seedTag: demoSeedTag },
      {
        $setOnInsert: {
          published: true,
          revision: 1,
          slots,
          eligibleGroups: [{ major: "CS", semester: 5 }],
        },
      },
      { upsert: true, runValidators: true },
    );
  }

  const user = studentUser;
  await StudentProfile.updateOne(
    { userId: user.id, seedTag: demoSeedTag },
    {
      $setOnInsert: {
        studentId: student.studentId,
        faculty: "MET",
        major: "CS",
        currentSemester: 5,
        academicStanding: "good-academic-standing",
        currentAcademicTermId: academicTermId,
        assignedAdvisorId: advisorUser.id,
      },
    },
    { upsert: true, runValidators: true },
  );
  const filter = { studentUserId: user.id, academicTermId };
  const draft = await StudentSchedule.findOneAndUpdate(
    filter,
    {
      $setOnInsert: {
        seedTag: demoSeedTag,
        kind: "advising",
        revision: 1,
        assignments: student.courses.map((courseCode) => ({
          courseCode,
          offeringRevision: 1,
          slotIds: [],
        })),
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true },
  );
  if (draft?.seedTag !== demoSeedTag) return;
  await ScheduleWorkflow.updateOne(
    filter,
    { $setOnInsert: { seedTag: demoSeedTag } },
    { upsert: true, runValidators: true },
  );
  if (draft.revision === 1 && draft.assignments.every(({ slotIds }) => !slotIds.length)) {
    await assignAdvisingDraftCourseSlots(
      { id: advisorUser.id, role: advisor.role },
      user.id,
      "CSEN 531",
      { expectedRevision: 1, offeringRevision: 1, slotIds: ["lecture-1", "tutorial-2"] },
    );
  }
  await SchedulingPreferences.updateOne(
    { studentUserId: user.id, academicTermId },
    { $setOnInsert: { revision: 1, preferences: [{ kind: "day-off", day: 4 }] } },
    { upsert: true, runValidators: true },
  );
  console.log(`${student.name}: /timetable?student=${user.id}`);
}

export async function deleteTimetableBuilderDemoAccounts(auth: Auth) {
  const userIds = (await getTaggedDemoUsers(auth, cleanupFixtures)).map(({ user }) => user.id);
  const termIds = (await AcademicTerm.find(demoTermFilter).select("_id").lean()).map(({ _id }) =>
    _id.toString(),
  );
  const schedules = await StudentSchedule.find({
    studentUserId: { $in: userIds },
    academicTermId: { $in: termIds },
    seedTag: demoSeedTag,
  })
    .select("_id studentUserId academicTermId")
    .lean();
  // Earlier standalone demos could create an untagged workflow when their tagged draft was released.
  if (schedules.length) {
    await ScheduleWorkflow.deleteMany({
      $or: schedules.map(({ studentUserId, academicTermId }) => ({
        studentUserId,
        academicTermId,
      })),
    });
  }
  await Notification.deleteMany({
    $or: [
      { recipientUserId: { $in: userIds } },
      {
        "source.area": "schedules",
        "source.entityId": { $in: schedules.map(({ _id }) => _id.toString()) },
      },
    ],
  });
  await SchedulingPreferences.deleteMany({ studentUserId: { $in: userIds } });
  await provisionDemoProfiles(auth, "delete", cleanupFixtures);
  await provisionDemoUsers(auth, "delete", undefined, cleanupFixtures);
}

export async function deleteTimetableBuilderDemoTerm(protectedTermIds: readonly string[]) {
  const validTermIds = protectedTermIds.filter((id) => Types.ObjectId.isValid(id));
  await AcademicTerm.deleteMany({ ...demoTermFilter, _id: { $nin: validTermIds } });
}
