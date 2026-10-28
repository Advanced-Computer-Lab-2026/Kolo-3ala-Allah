import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AccountIdentity, StudentProfile } from "../accounts/model.js";
import { StudentSchedule, ScheduleWorkflow } from "../schedules/model.js";
import { AcademicTerm } from "../terms/model.js";
import { Notification } from "./model.js";
import { sendAdvisingDeadlineReminders } from "./deadline-reminders.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)("deadline reminder integration", () => {
  const databaseName = `chronos_reminder_test_${randomUUID().replaceAll("-", "")}`;
  const now = new Date("2026-10-28T12:00:00Z");
  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_TEST_URI!, { dbName: databaseName });
    await Notification.init();
  });
  beforeEach(async () => {
    for (const collection of await mongoose.connection.db!.collections())
      await collection.deleteMany({});
  });
  afterAll(async () => {
    if (
      mongoose.connection.name !== databaseName ||
      !/^chronos_reminder_test_[a-f\d]{32}$/.test(databaseName)
    )
      throw new Error("Refusing to drop non-test database");
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  async function fixture() {
    const student = new mongoose.Types.ObjectId();
    const advisor = new mongoose.Types.ObjectId();
    const coordinator = new mongoose.Types.ObjectId();
    const term = await AcademicTerm.create({
      name: "Winter",
      academicYear: "2026-27",
      season: "winter",
      startsAt: now,
      endsAt: new Date("2027-02-01"),
      teachingStartsAt: now,
      teachingEndsAt: new Date("2027-01-01"),
      advisingDeadline: new Date("2026-10-29T12:00:00Z"),
      swapDeadline: now,
    });
    await AccountIdentity.collection.insertMany([
      {
        _id: student,
        name: "Fictional Student " + "Long ".repeat(500),
        role: "advising-student",
        active: true,
      },
      { _id: advisor, role: "advisor", active: true },
      { _id: coordinator, role: "coordinator", active: true },
      { _id: new mongoose.Types.ObjectId(), role: "coordinator", active: false },
    ]);
    await StudentProfile.create({
      userId: student.toString(),
      studentId: "12-3456",
      faculty: "Engineering",
      currentSemester: 1,
      academicStanding: "probation",
      assignedAdvisorId: advisor.toString(),
      currentAcademicTermId: term.id,
    });
    const schedule = await StudentSchedule.create({
      studentUserId: student.toString(),
      academicTermId: term.id,
      kind: "advising",
      revision: 1,
    });
    return { student, advisor, coordinator, term, schedule };
  }
  it("deduplicates concurrent and repeated sends and links both recipients to roster", async () => {
    const { advisor, coordinator } = await fixture();
    await Promise.all(Array.from({ length: 4 }, () => sendAdvisingDeadlineReminders(now)));
    await sendAdvisingDeadlineReminders(now);
    const results = await Notification.find().lean();
    expect(results.map((n) => n.recipientUserId).sort()).toEqual(
      [advisor.toString(), coordinator.toString()].sort(),
    );
    expect(
      results.every(
        (n) =>
          n.actionUrl === "/roster" &&
          n.body.includes("Fictional Student") &&
          n.body.includes("12-3456") &&
          n.body.includes("Cairo"),
      ),
    ).toBe(true);
  });
  it("includes exactly 24 hours, excludes earlier and elapsed instants, and sends again after deadline changes", async () => {
    const { term } = await fixture();
    await sendAdvisingDeadlineReminders(new Date(now.getTime() - 1));
    expect(await Notification.countDocuments()).toBe(0);
    await sendAdvisingDeadlineReminders(now);
    expect(await Notification.countDocuments()).toBe(2);
    await sendAdvisingDeadlineReminders(new Date("2026-10-29T12:00:00Z"));
    expect(await Notification.countDocuments()).toBe(2);
    await AcademicTerm.updateOne(
      { _id: term._id },
      { $set: { advisingDeadline: new Date("2026-10-29T13:00:00Z") } },
    );
    await sendAdvisingDeadlineReminders(new Date("2026-10-28T13:00:00Z"));
    expect(await Notification.countDocuments()).toBe(4);
  });
  it("excludes inactive advisor membership and inactive coordinators", async () => {
    const { advisor, coordinator } = await fixture();
    await AccountIdentity.updateOne({ _id: advisor }, { $set: { advisorMembershipActive: false } });
    await sendAdvisingDeadlineReminders(now);
    expect((await Notification.find().lean()).map((n) => n.recipientUserId)).toEqual([
      coordinator.toString(),
    ]);
  });
  it("requires an active enrolled student in the same term", async () => {
    const { student, term } = await fixture();
    await StudentProfile.updateOne(
      { userId: student.toString() },
      { $set: { currentAcademicTermId: new mongoose.Types.ObjectId().toString() } },
    );
    await sendAdvisingDeadlineReminders(now);
    expect(await Notification.countDocuments()).toBe(0);
    await StudentProfile.updateOne(
      { userId: student.toString() },
      { $set: { currentAcademicTermId: term.id, enrollmentStatus: "inactive" } },
    );
    await sendAdvisingDeadlineReminders(now);
    expect(await Notification.countDocuments()).toBe(0);
    await StudentProfile.updateOne(
      { userId: student.toString() },
      { $set: { enrollmentStatus: "active" } },
    );
    await AccountIdentity.updateOne({ _id: student }, { $set: { active: false } });
    await sendAdvisingDeadlineReminders(now);
    expect(await Notification.countDocuments()).toBe(0);
  });
  it("requires an advising schedule, excludes processed and includes reopened", async () => {
    const { student, coordinator, term, schedule } = await fixture();
    await StudentSchedule.deleteOne({ _id: schedule._id });
    await sendAdvisingDeadlineReminders(now);
    expect(await Notification.countDocuments()).toBe(0);
    await StudentSchedule.create({
      studentUserId: student.toString(),
      academicTermId: term.id,
      kind: "standard",
      revision: 1,
    });
    await sendAdvisingDeadlineReminders(now);
    expect(await Notification.countDocuments()).toBe(0);
    await StudentSchedule.updateOne(
      { studentUserId: student.toString() },
      { $set: { kind: "advising" } },
    );
    const workflow = await ScheduleWorkflow.create({
      studentUserId: student.toString(),
      academicTermId: term.id,
      actions: [
        {
          action: "processed",
          occurredAt: now,
          actorUserId: coordinator.toString(),
          sourceId: "test",
        },
      ],
    });
    await sendAdvisingDeadlineReminders(now);
    expect(await Notification.countDocuments()).toBe(0);
    await ScheduleWorkflow.updateOne(
      { _id: workflow._id },
      {
        $push: {
          actions: {
            action: "reopened",
            occurredAt: now,
            actorUserId: coordinator.toString(),
            sourceId: "test2",
          },
        },
      },
    );
    await sendAdvisingDeadlineReminders(now);
    expect(await Notification.countDocuments()).toBe(2);
  });
});
