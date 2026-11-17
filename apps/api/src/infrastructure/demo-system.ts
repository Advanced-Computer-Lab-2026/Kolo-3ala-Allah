import { provisionDemoSlotChangeRequests } from "../domains/requests/demo-requests.js";
import type { Auth } from "./auth.js";
import { provisionDemoReq117 } from "../domains/notifications/demo-req117.js";
import { provisionDemoUsers } from "./demo-users.js";
import { provisionDemoProfiles } from "../domains/accounts/demo-profiles.js";
import { getReferencedAcademicTermIds } from "../domains/accounts/service.js";
import { provisionDemoNotifications } from "../domains/notifications/demo-notifications.js";
import {
  deleteDemoReq119Notifications,
  initDemoReq119Notifications,
} from "../domains/notifications/demo-req119.js";
import { provisionDemoTerm } from "../domains/terms/demo-terms.js";
import { provisionDemoCourses } from "../domains/courses/demo-courses.js";
import {
  provisionDemoOfferings,
  getRetainedOfferingCourseCodes,
  getRetainedOfferingTermIds,
} from "../domains/offerings/demo-offerings.js";
import {
  provisionDemoSchedules,
  getProtectedDemoReferences,
} from "../domains/schedules/demo-schedules.js";
import {
  provisionDemoTranscripts,
  deleteDemoTranscriptRecords,
  deleteDemoTranscriptTerms,
  getRetainedTranscriptReferences,
} from "../domains/transcripts/demo-transcripts.js";
import { provisionDemoWallets } from "../domains/finance/demo-wallet.js";
import {
  getRetainedAdvisingCourseCodes,
  provisionDemoAdvisingRecords,
} from "../domains/advising/demo-records.js";
import { provisionDemoReq120 } from "../domains/notifications/demo-req120.js";

export async function provisionDemoSystem(
  auth: Auth,
  mode: "create" | "delete",
  password?: string,
) {
  if (process.env.NODE_ENV === "production")
    throw new Error("Demo initialization cannot run in production.");

  // Create identities first so profiles can reference the demo advisor.
  // Cleanup needs those same identities to locate only our tagged fixtures.
  if (mode === "create") await provisionDemoUsers(auth, mode, password);
  else await deleteDemoTranscriptRecords();
  if (mode === "delete") await deleteDemoReq119Notifications(auth);
  // REQ-117 cleanup reads demo profiles, so it runs before profiles are removed.
  if (mode === "delete") await provisionDemoReq117(auth, mode);
  await provisionDemoAdvisingRecords(auth, mode);
  await provisionDemoProfiles(auth, mode);
  await provisionDemoNotifications(auth, mode);
  await provisionDemoWallets(auth, mode);
  if (mode === "create") {
    const term = await provisionDemoTerm(mode);
    await provisionDemoCourses(mode);
    const offerings = await provisionDemoOfferings(mode, term?._id.toString());
    await provisionDemoTranscripts(auth);
    await provisionDemoSchedules(auth, mode, term?._id.toString(), offerings);
    await provisionDemoSlotChangeRequests(auth);
    await initDemoReq119Notifications(auth);
    await provisionDemoReq117(auth, mode);
    await provisionDemoReq120(auth, mode);
  } else {
    await provisionDemoSchedules(auth, mode);
    const protectedReferences = await getProtectedDemoReferences();
    const transcriptReferences = await getRetainedTranscriptReferences();
    const termIds = [
      ...protectedReferences.termIds,
      ...transcriptReferences.termIds,
      ...(await getReferencedAcademicTermIds()),
      ...(await getRetainedOfferingTermIds()),
    ];
    const offeringCodes = await getRetainedOfferingCourseCodes(termIds);
    await provisionDemoOfferings(mode, undefined, termIds);
    await deleteDemoTranscriptTerms(termIds);
    await provisionDemoTerm(mode, termIds);
    await provisionDemoCourses(mode, [
      ...protectedReferences.courseCodes,
      ...transcriptReferences.courseCodes,
      ...offeringCodes,
      ...(await getRetainedAdvisingCourseCodes()),
    ]);
  }
  if (mode === "delete") await provisionDemoReq120(auth, mode);
  if (mode === "delete") await provisionDemoUsers(auth, mode);
}
