import { ExtraHoursRequest } from "./model.js";

const openStatuses = {
  pending: "Extra hours approval",
  "awaiting-payment-choice": "Extra hours payment choice",
} as const;

/** Current-term extra-hours requests awaiting a Coordinator decision or settlement choice. */
export async function getOpenExtraHoursRequests(
  studentUserId: string,
  academicTermId: string | null,
) {
  if (!academicTermId) return [];
  const requests = await ExtraHoursRequest.find({
    studentUserId,
    academicTermId,
    status: { $in: Object.keys(openStatuses) as (keyof typeof openStatuses)[] },
  })
    .sort({ updatedAt: -1, _id: -1 })
    .lean();
  return requests.map((request) => {
    const hours = request.courses.reduce((total, course) => total + course.creditHours, 0);
    return {
      type: openStatuses[request.status as keyof typeof openStatuses],
      status: request.status,
      detail: `${request.courses.map((course) => course.courseCode).join(", ")} · ${hours} credit hours`,
      updatedAt: request.updatedAt.toISOString(),
    };
  });
}
