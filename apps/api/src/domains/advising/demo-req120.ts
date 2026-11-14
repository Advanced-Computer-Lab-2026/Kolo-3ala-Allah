import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { AcademicCourseRecord, MandatoryCourseRemovalRequest } from "./model.js";

// REQ-120 demo support. Hana Khaled (advising-student-8) gets one failed,
// Spring-only course so a pending exit-exam request can be seeded for her
// without using Dina Hossam, whose exit-exam request stays available to perform
// live. Removed with the other tagged advising records on demo cleanup.
export const req120DemoExitExamStudentKey = "advising-student-8";
export const req120DemoExitExamCourseCode = "CSEN 603";
const failedRecordKey = "req120-student8-csen603-failed";

export async function provisionReq120DemoAdvisingRecords(
  studentUserId: string,
  mode: "create" | "delete",
) {
  if (mode === "delete") {
    await AcademicCourseRecord.deleteMany({ seedTag: demoSeedTag, demoRecordKey: failedRecordKey });
    return;
  }
  await AcademicCourseRecord.updateOne(
    { seedTag: demoSeedTag, demoRecordKey: failedRecordKey },
    {
      $setOnInsert: {
        studentUserId,
        courseCode: req120DemoExitExamCourseCode,
        status: "failed",
        grade: "F",
        academicTermLabel: "Demo historical attempt",
        attemptedAt: new Date("2026-02-06T09:00:00.000Z"),
        seedTag: demoSeedTag,
        demoRecordKey: failedRecordKey,
      },
    },
    { upsert: true, runValidators: true },
  );
}

/** The seeded pending mandatory-course removal used for the REQ-120 example notice. */
export async function findReq120DemoPendingRemoval() {
  const request = await MandatoryCourseRemovalRequest.findOne({
    seedTag: demoSeedTag,
    demoRecordKey: "primary-csen401-pending-removal",
    status: "pending",
  }).lean();
  return request
    ? {
        id: request._id.toString(),
        studentUserId: request.studentUserId,
        advisorUserId: request.advisorUserId ?? null,
        courseCode: request.courseCode,
        reason: request.reason ?? "",
        requestedAt: request.createdAt,
      }
    : null;
}
