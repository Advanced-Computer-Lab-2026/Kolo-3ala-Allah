import type { ClientSession } from "mongoose";
import { getDemoLectureRequirements } from "../offerings/demo-lecture-requirements.js";
import { withCourseCatalogueMutation } from "../courses/mutation.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { Room } from "./model.js";
import { buildDemoHallPlan } from "./demo-hall-plan.js";

async function plan(session: ClientSession | null = null) {
  const lectures = await getDemoLectureRequirements(session);
  const inventory = await Room.find({})
    .select("code locationType seedTag active capacity aliases aliasKeys openingHours")
    .session(session)
    .lean();
  return buildDemoHallPlan(lectures, inventory);
}
export const previewDemoLectureHalls = () => plan();
export async function provisionDemoLectureHalls() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Demo hall provisioning cannot run in production.");
  await Room.init();
  return withCourseCatalogueMutation(async (session) => {
    const preview = await plan(session);
    const created = preview.newHalls.length
      ? await Room.insertMany(
          preview.newHalls.map((hall) => ({
            ...hall,
            locationType: "lecture-hall",
            seedTag: demoSeedTag,
            building: "Fictional lecture halls",
            facilities: [],
            aliases: [hall.code],
            aliasKeys: [hall.code.toLowerCase()],
            active: true,
            bookable: false,
            reviewedAt: null,
            reviewedBy: null,
          })),
          { session },
        )
      : [];
    return {
      ...preview,
      created: created.map((hall) => ({
        id: hall.id as string,
        code: hall.code,
        capacity: hall.capacity,
      })),
    };
  });
}
