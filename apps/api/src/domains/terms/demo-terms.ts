import { AcademicTerm } from "./model.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";

export const demoTermId = "c31000000000000000000001";
export async function provisionDemoTerm(
  mode: "create" | "delete",
  protectedTermIds: readonly string[] = [],
) {
  if (mode === "delete") {
    if (!protectedTermIds.includes(demoTermId))
      await AcademicTerm.deleteOne({ seedTag: demoSeedTag, _id: demoTermId });
    return null;
  }
  await AcademicTerm.init();
  const term = await AcademicTerm.findOneAndUpdate(
    { academicYear: "2026/2027", season: "winter" },
    {
      $setOnInsert: {
        _id: demoTermId,
        name: "Winter 2026",
        academicYear: "2026/2027",
        season: "winter",
        timezone: "Africa/Cairo",
        startsAt: new Date("2026-09-19T00:00:00+03:00"),
        endsAt: new Date("2027-02-01T00:00:00+02:00"),
        teachingStartsAt: new Date("2026-09-26T00:00:00+03:00"),
        teachingEndsAt: new Date("2027-01-15T00:00:00+02:00"),
        advisingDeadline: new Date("2027-01-31T23:59:59+02:00"),
        swapDeadline: new Date("2027-01-31T23:59:59+02:00"),
        seedTag: demoSeedTag,
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true },
  ).lean();
  if (term?.seedTag !== demoSeedTag) return null;
  return AcademicTerm.findOneAndUpdate(
    { _id: demoTermId, seedTag: demoSeedTag },
    {
      $set: {
        advisingDeadline: new Date("2027-01-31T23:59:59+02:00"),
        swapDeadline: new Date("2027-01-31T23:59:59+02:00"),
      },
    },
    { returnDocument: "after", runValidators: true },
  ).lean();
}
