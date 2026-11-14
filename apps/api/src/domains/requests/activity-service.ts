import { SlotChangeRequest, SwapRequest } from "./model.js";
import { getStudentProfile } from "../accounts/service.js";

/** Current-term swap records for the coordinator's pending-work view. */
export async function getStudentSwapActivity(userId: string, academicTermId: string | null) {
  if (!academicTermId) return [];
  const profile = await getStudentProfile(userId);
  if (!profile) return [];
  const requests = await SwapRequest.find({ requester: profile._id, academicTermId })
    .sort({ updatedAt: -1, _id: -1 })
    .lean();
  return requests.map((request) => ({
    status: request.status,
    updatedAt: request.updatedAt.toISOString(),
    desiredGroups: request.desiredGroups,
  }));
}

/** Current-term slot-change requests awaiting a staff decision. */
export async function getPendingSlotChangeRequests(userId: string, academicTermId: string | null) {
  if (!academicTermId) return [];
  const profile = await getStudentProfile(userId);
  if (!profile) return [];
  const requests = await SlotChangeRequest.find({
    requester: profile._id,
    academicTermId,
    status: "Pending",
  })
    .sort({ updatedAt: -1, _id: -1 })
    .lean();
  return requests.map((request) => ({
    type: "Slot change",
    status: request.status,
    detail: `${request.courseCode} ${request.componentType} group ${request.currentSlot.groupNumber}`,
    updatedAt: request.updatedAt.toISOString(),
  }));
}
