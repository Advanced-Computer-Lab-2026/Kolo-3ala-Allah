import { SwapRequest } from "./model.js";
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
