import { Types } from "mongoose";
import { SlotChangeRequest, SwapRequest } from "./model.js";

export async function initRequestFixtureModels() {
  const { SwapMarketplaceMatch, SwapMatchReservation, SwapMatchSuppression } =
    await import("./match-model.js");
  await Promise.all([
    SwapRequest.init(),
    SlotChangeRequest.init(),
    SwapMarketplaceMatch.init(),
    SwapMatchReservation.init(),
    SwapMatchSuppression.init(),
  ]);
}

function slotSnapshot(courseCode: string, slotId: string) {
  return {
    id: slotId,
    courseCode,
    courseName: courseCode,
    component: "lecture" as const,
    groupNumber: "1",
    sessionNumber: 1,
    day: 1,
    startTime: "09:00",
    endTime: "10:30",
    room: "H12",
    instructor: "Dr. Lecture",
  };
}

/** Test fixture only: one open swap request and one pending slot-change request in a term. */
export async function createTermRequestFixtures(input: {
  academicTermId: string;
  courseCode: string;
  slotId: string;
}) {
  const slot = slotSnapshot(input.courseCode, input.slotId);
  const swap = await SwapRequest.create({
    requester: new Types.ObjectId(),
    academicTermId: input.academicTermId,
    currentGroup: "1",
    currentGroupTemplateId: null,
    currentSchedule: {
      scheduleId: new Types.ObjectId().toString(),
      revision: 3,
      sessions: [slot],
      daysOff: [5],
    },
    desiredGroups: ["2"],
    desiredGroupTemplateIds: [],
    status: "Open",
  });
  const change = await SlotChangeRequest.create({
    requester: new Types.ObjectId(),
    academicTermId: input.academicTermId,
    scheduleId: new Types.ObjectId().toString(),
    scheduleRevision: 2,
    courseCode: input.courseCode,
    componentType: "lecture",
    currentSlot: slot,
    preferenceNote: "Keep the morning session.",
    status: "Pending",
  });
  return { swapId: swap._id.toString(), changeId: change._id.toString() };
}

export async function readTermRequestFixtures(academicTermId: string) {
  const [swaps, changes] = await Promise.all([
    SwapRequest.find({ academicTermId }).sort({ _id: 1 }).lean(),
    SlotChangeRequest.find({ academicTermId }).sort({ _id: 1 }).lean(),
  ]);
  return { swaps, changes };
}
