/**
 * Safe local/demo ExtraHoursRequest eligibility audit + known-fixture backfill.
 *
 * - Backfills known tagged Chronos demo fixtures missing a snapshot
 * - Never deletes requests
 * - Never overwrites an existing eligibilitySnapshot
 * - Never invents eligibility from mutable current student state
 * - Reports unresolved historical/unknown IDs for honest Coordinator display
 *
 * Usage (against a local/dev URI; never production/staging without review):
 *   MONGODB_URI=mongodb://127.0.0.1:27017/chronos tsx scripts/migrate-extra-hours-eligibility.ts
 */
import mongoose from "mongoose";
import {
  findRequestsMissingEligibilitySnapshot,
  migrateLocalDemoExtraHoursEligibility,
} from "../apps/api/src/domains/finance/extra-hours-eligibility-migration.js";
import { ExtraHoursRequest } from "../apps/api/src/domains/finance/model.js";

const uri = process.env.MONGODB_URI ?? process.env.MONGODB_TEST_URI;
if (!uri) {
  console.error("Set MONGODB_URI (or MONGODB_TEST_URI) to a local/dev database.");
  process.exit(1);
}

await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
await ExtraHoursRequest.init();

const before = await findRequestsMissingEligibilitySnapshot();
console.log(`Missing before migration: ${before.length}`);
for (const row of before) {
  console.log(`  - ${row.id} seedTag=${row.seedTag ?? "null"} demoKey=${row.demoKey ?? "null"}`);
}

const result = await migrateLocalDemoExtraHoursEligibility();
console.log(`Backfilled known demo fixtures: ${result.backfilled.length}`);
console.log(`Remaining missing after migration: ${result.remainingMissing.length}`);
for (const row of result.remainingMissing) {
  console.log(`  - ${row.id} seedTag=${row.seedTag ?? "null"} demoKey=${row.demoKey ?? "null"}`);
}
console.log(
  "Unresolved rows remain visible to Coordinators with recorded:false eligibility evidence.",
);

await mongoose.disconnect();
process.exit(0);
