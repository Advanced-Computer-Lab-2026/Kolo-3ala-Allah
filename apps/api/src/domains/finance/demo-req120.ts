import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { getCurrentTermCreditLoad } from "../schedules/service.js";
import { extraCreditHoursService } from "./extra-credit-hours.js";
import { ExtraHoursRequest } from "./model.js";

// REQ-120 demo record: one pending extra-hours request awaiting the Coordinator.
// The course quote comes from the real REQ-83 context, so the request satisfies
// the same eligibility and pricing rules a Coordinator approval re-checks.
const demoKey = "req120-pending-extra-hours";
const exampleRequestedAt = new Date("2026-11-12T09:00:00.000Z");

export async function provisionReq120DemoExtraHoursRequest(student: {
  userId: string;
  advisorUserId: string;
}) {
  const existing = await ExtraHoursRequest.findOne({ seedTag: demoSeedTag, demoKey }).lean();
  if (existing) return existing;
  const advisor = { role: "advisor", id: student.advisorUserId };
  const [context, load] = await Promise.all([
    extraCreditHoursService.getContext(advisor, student.userId),
    getCurrentTermCreditLoad(student.userId),
  ]);
  if (context.blockedReason || context.maximumTotalHours == null || !load.academicTermId) {
    console.log("Skipped REQ-120 demo extra-hours request: the student is not eligible.");
    return null;
  }
  const room = context.maximumTotalHours - context.currentCreditHours;
  const course = context.courses.find((option) => option.creditHours <= room);
  if (!course) return null;
  await ExtraHoursRequest.updateOne(
    { seedTag: demoSeedTag, demoKey },
    {
      $setOnInsert: {
        studentUserId: student.userId,
        advisorUserId: student.advisorUserId,
        academicTermId: load.academicTermId,
        status: "pending",
        courses: [course],
        requestedHours: course.creditHours,
        totalCost: course.subtotal,
        seedTag: demoSeedTag,
        demoKey,
        createdAt: exampleRequestedAt,
        updatedAt: exampleRequestedAt,
      },
    },
    { upsert: true, runValidators: true, timestamps: false },
  );
  return ExtraHoursRequest.findOne({ seedTag: demoSeedTag, demoKey }).lean();
}

export async function deleteReq120DemoExtraHoursRequest() {
  await ExtraHoursRequest.deleteMany({ seedTag: demoSeedTag, demoKey });
}
