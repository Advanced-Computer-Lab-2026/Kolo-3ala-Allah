import { CourseOffering } from "./model.js";
import { withOfferingMutation } from "./mutation.js";

/** Run before serving reads so old assignments participate in current capacity checks. */
export async function initializeScheduleSeatAccounting() {
  const termIds = await CourseOffering.distinct("academicTermId");
  for (const termId of termIds) {
    await withOfferingMutation(termId, async () => {});
  }
}
