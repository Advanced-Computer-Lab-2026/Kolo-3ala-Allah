import type { Auth } from "../../infrastructure/auth.js";
import { findTaggedDemoUser } from "../../infrastructure/demo-users.js";
import { StudentSchedule, ScheduleWorkflow } from "./model.js";

const seedTag = "chronos-auth-demo-v1";
const defaultTerm = "2024-2025-spring";

export async function provisionDemoSchedules(auth: Auth, mode: "create" | "delete") {
  if (mode === "create") {
    await StudentSchedule.init();
    await ScheduleWorkflow.init();
  }

  const normalStudent = await findTaggedDemoUser(auth, "normal-student");
  const advisingStudent = await findTaggedDemoUser(auth, "advising-student");

  if (mode === "delete") {
    await StudentSchedule.deleteMany({ seedTag });
    if (normalStudent) {
      await ScheduleWorkflow.deleteOne({
        studentUserId: normalStudent.id,
        academicTermId: defaultTerm,
      });
    }
    if (advisingStudent) {
      await ScheduleWorkflow.deleteOne({
        studentUserId: advisingStudent.id,
        academicTermId: defaultTerm,
      });
    }
    return;
  }

  if (normalStudent) {
    await ScheduleWorkflow.updateOne(
      { studentUserId: normalStudent.id, academicTermId: defaultTerm },
      {
        $set: {
          actions: [
            {
              action: "schedule-assigned",
              occurredAt: new Date("2026-09-30T10:00:00Z"),
              actorUserId: "coordinator-seed",
              sourceId: "demo-seed",
            },
          ],
        },
      },
      { upsert: true },
    );

    await StudentSchedule.updateOne(
      { studentUserId: normalStudent.id, academicTermId: defaultTerm },
      {
        $set: {
          studentUserId: normalStudent.id,
          academicTermId: defaultTerm,
          scheduleGroupId: "CS-MET 04 (Tutorial C)",
          seedTag,
          courses: [
            {
              courseCode: "CSEN 601",
              courseTitle: "Computer Architecture",
              creditHours: 4,
              courseType: "core",
              lecture: {
                type: "lecture",
                groupNumber: "LEC 02",
                day: "Sunday",
                startTime: "08:30",
                endTime: "10:00",
                room: "C7.02",
                instructor: "Dr. Tamer Abdelrahman",
              },
              tutorial: {
                type: "tutorial",
                groupNumber: "T-04",
                day: "Tuesday",
                startTime: "10:15",
                endTime: "11:45",
                room: "C3.104",
                instructor: "Eng. Ahmed Hassan",
              },
              lab: {
                type: "lab",
                groupNumber: "Lab 02",
                day: "Tuesday",
                startTime: "12:00",
                endTime: "13:30",
                room: "C3.104",
                instructor: "Eng. Sarah Nabil",
              },
            },
            {
              courseCode: "CSEN 602",
              courseTitle: "Database Systems",
              creditHours: 5,
              courseType: "core",
              lecture: {
                type: "lecture",
                groupNumber: "LEC 01",
                day: "Monday",
                startTime: "10:15",
                endTime: "11:45",
                room: "H14",
                instructor: "Dr. Mohamed Salah",
              },
              tutorial: {
                type: "tutorial",
                groupNumber: "T-04",
                day: "Wednesday",
                startTime: "08:30",
                endTime: "10:00",
                room: "B4.102",
                instructor: "Eng. Mona Aly",
              },
              lab: {
                type: "lab",
                groupNumber: "Lab 12",
                day: "Wednesday",
                startTime: "10:15",
                endTime: "11:45",
                room: "D-Wing Hall 12",
                instructor: "Eng. Youssef Fayed",
              },
            },
            {
              courseCode: "CSEN 603",
              courseTitle: "Software Engineering",
              creditHours: 5,
              courseType: "core",
              lecture: {
                type: "lecture",
                groupNumber: "LEC 03",
                day: "Tuesday",
                startTime: "08:30",
                endTime: "10:00",
                room: "H14",
                instructor: "Dr. Hany Mostafa",
              },
              tutorial: {
                type: "tutorial",
                groupNumber: "T-04",
                day: "Thursday",
                startTime: "10:15",
                endTime: "11:45",
                room: "C3.104",
                instructor: "Eng. Dina Ezzat",
              },
              lab: null,
            },
            {
              courseCode: "MATH 501",
              courseTitle: "Discrete Mathematics",
              creditHours: 4,
              courseType: "core",
              lecture: {
                type: "lecture",
                groupNumber: "LEC 01",
                day: "Sunday",
                startTime: "10:15",
                endTime: "11:45",
                room: "C5.201",
                instructor: "Dr. Noha Farouk",
              },
              tutorial: {
                type: "tutorial",
                groupNumber: "T-04",
                day: "Monday",
                startTime: "12:00",
                endTime: "13:30",
                room: "C5.201",
                instructor: "Eng. Kareem Adel",
              },
              lab: null,
            },
          ],
        },
      },
      { upsert: true },
    );
  }

  if (advisingStudent) {
    await ScheduleWorkflow.updateOne(
      { studentUserId: advisingStudent.id, academicTermId: defaultTerm },
      {
        $set: {
          actions: [
            {
              action: "draft",
              occurredAt: new Date("2026-09-28T09:00:00Z"),
              actorUserId: "advisor-seed",
              sourceId: "demo-seed",
            },
            {
              action: "ready-for-student-review",
              occurredAt: new Date("2026-09-30T10:00:00Z"),
              actorUserId: "advisor-seed",
              sourceId: "demo-seed",
            },
          ],
        },
      },
      { upsert: true },
    );

    await StudentSchedule.updateOne(
      { studentUserId: advisingStudent.id, academicTermId: defaultTerm },
      {
        $set: {
          studentUserId: advisingStudent.id,
          academicTermId: defaultTerm,
          scheduleGroupId: "DMET-02",
          seedTag,
          courses: [
            {
              courseCode: "CSEN 601",
              courseTitle: "Computer Architecture",
              creditHours: 4,
              courseType: "core",
              lecture: {
                type: "lecture",
                groupNumber: "LEC 01",
                day: "Sunday",
                startTime: "08:30",
                endTime: "10:00",
                room: "C7.02",
                instructor: "Dr. Tamer Abdelrahman",
              },
              tutorial: {
                type: "tutorial",
                groupNumber: "T-02",
                day: "Tuesday",
                startTime: "10:15",
                endTime: "11:45",
                room: "C3.102",
                instructor: "Eng. Ahmed Hassan",
              },
              lab: {
                type: "lab",
                groupNumber: "Lab 01",
                day: "Tuesday",
                startTime: "12:00",
                endTime: "13:30",
                room: "C3.102",
                instructor: "Eng. Sarah Nabil",
              },
            },
            {
              courseCode: "CSEN 602",
              courseTitle: "Database Systems",
              creditHours: 5,
              courseType: "core",
              lecture: {
                type: "lecture",
                groupNumber: "LEC 02",
                day: "Monday",
                startTime: "10:15",
                endTime: "11:45",
                room: "H14",
                instructor: "Dr. Mohamed Salah",
              },
              tutorial: {
                type: "tutorial",
                groupNumber: "T-02",
                day: "Wednesday",
                startTime: "08:30",
                endTime: "10:00",
                room: "B4.102",
                instructor: "Eng. Mona Aly",
              },
              lab: {
                type: "lab",
                groupNumber: "Lab 02",
                day: "Wednesday",
                startTime: "10:15",
                endTime: "11:45",
                room: "D-Wing Hall 12",
                instructor: "Eng. Youssef Fayed",
              },
            },
            {
              courseCode: "MATH 501",
              courseTitle: "Discrete Mathematics",
              creditHours: 4,
              courseType: "core",
              lecture: {
                type: "lecture",
                groupNumber: "LEC 01",
                day: "Sunday",
                startTime: "10:15",
                endTime: "11:45",
                room: "C5.201",
                instructor: "Dr. Noha Farouk",
              },
              tutorial: {
                type: "tutorial",
                groupNumber: "T-02",
                day: "Monday",
                startTime: "12:00",
                endTime: "13:30",
                room: "C5.201",
                instructor: "Eng. Kareem Adel",
              },
              lab: null,
            },
          ],
        },
      },
      { upsert: true },
    );
  }
}
