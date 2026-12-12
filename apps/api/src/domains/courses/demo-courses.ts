import { Course } from "./model.js";
import { curriculumFixtures } from "./curriculum-fixtures.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";

export const demoElectiveFixtures = [
  "Cloud Application Engineering",
  "Data Visualization",
  "Mobile Systems Design",
  "Applied Cryptography",
  "Interactive Media Design",
  "Distributed Computing",
  "Software Quality Engineering",
  "Digital Audio Processing",
  "Computer Graphics Applications",
  "Human–Computer Interaction",
].map((name, i) => ({
  code: `MET ${921 + i}`,
  name,
  creditHours: 4,
  courseType: "elective" as const,
  faculty: "MET",
  majors: ["CS", "DMET"] as ("CS" | "DMET")[],
  recommendedSemesters: [9, 10],
  offeringSeasons: ["winter", "spring"] as ("winter" | "spring")[],
  prerequisites: [] as string[],
  requiredSessions: { lecture: 1, tutorial: 1, lab: 0 },
  sourceRows: [] as number[],
}));

export async function provisionDemoCourses(
  mode: "create" | "delete",
  protectedCodes: readonly string[] = [],
) {
  if (mode === "delete") {
    const retained = new Set(protectedCodes);
    const courses = await Course.find().select("code prerequisites seedTag").lean();
    for (const course of courses) if (course.seedTag !== demoSeedTag) retained.add(course.code);
    // Retained real courses may depend on demo curriculum records transitively.
    let added = true;
    while (added) {
      added = false;
      for (const course of courses.filter((c) => retained.has(c.code))) {
        for (const prerequisite of course.prerequisites) {
          if (!retained.has(prerequisite)) {
            retained.add(prerequisite);
            added = true;
          }
        }
      }
    }
    await Course.deleteMany({ seedTag: demoSeedTag, code: { $nin: [...retained] } });
    return;
  }
  await Course.init();
  for (const course of [...curriculumFixtures, ...demoElectiveFixtures]) {
    await Course.updateOne(
      { code: course.code },
      { $setOnInsert: { ...course, seedTag: demoSeedTag } },
      { upsert: true, runValidators: true },
    );
  }
}
