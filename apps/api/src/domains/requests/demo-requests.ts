import type { Auth } from "../../infrastructure/auth.js";
import { comparisonDemoStudent, demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { getStudentProfile } from "../accounts/service.js";
import { calendarService } from "../schedules/calendar-service.js";
import { demoTermId } from "../terms/demo-terms.js";
import { getAcademicTerm, isBeforeTermDeadline } from "../terms/service.js";
import { SlotChangeRequest } from "./model.js";
import { requestsService } from "./service.js";

/** Add missing examples through REQ-40; never rewrite a request or repair a schedule. */
export async function provisionDemoSlotChangeRequests(auth: Auth) {
  const [entry] = await getTaggedDemoUsers(auth, [comparisonDemoStudent]);
  if (!entry) return;
  const caller = { ...entry.user, role: "advising-student" as const };
  const profile = await getStudentProfile(caller.id);
  if (!profile || profile.seedTag !== demoSeedTag || profile.currentAcademicTermId !== demoTermId)
    return;
  const term = await getAcademicTerm(demoTermId);
  if (!term || !isBeforeTermDeadline(term, "advising", new Date())) return;
  const weekly = await calendarService.getWeeklySchedule(caller, caller.id);
  if (
    weekly.availability !== "available" ||
    weekly.schedule?.stage !== "review-ready" ||
    weekly.schedule.workflow.status !== "ready-for-student-review" ||
    weekly.schedule.blockingIssues.length
  )
    return;
  for (const component of ["lab", "lecture"] as const) {
    if (
      await SlotChangeRequest.exists({
        requester: profile._id,
        academicTermId: demoTermId,
        courseCode: "CSEN 501",
        componentType: component,
      })
    )
      continue;
    const slot = weekly.schedule.sessions.find(
      (meeting) => meeting.courseCode === "CSEN 501" && meeting.component === component,
    );
    if (!slot) continue;
    await requestsService.createSlotChangeRequest(caller, {
      courseCode: slot.courseCode,
      componentType: component,
      currentSlotId: slot.id,
      preferenceNote:
        component === "lab"
          ? "Demo comparison: inspect the available alternative lab group."
          : "Demo comparison: inspect the alternative lecture's timetable clash.",
    });
  }
}
