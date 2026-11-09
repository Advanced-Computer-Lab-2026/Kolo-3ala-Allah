import { ExtraHoursRequest } from "./model.js";

/** Additional hours currently activated for one student in the selected term. */
export async function getActivatedExtraCreditHours(studentUserId: string, academicTermId: string) {
  const requests = await ExtraHoursRequest.find({
    studentUserId,
    academicTermId,
    status: { $in: ["paid", "deferred"] },
  })
    .select("activatedCreditHours")
    .lean();
  return requests.reduce((total, request) => total + (request.activatedCreditHours ?? 0), 0);
}
