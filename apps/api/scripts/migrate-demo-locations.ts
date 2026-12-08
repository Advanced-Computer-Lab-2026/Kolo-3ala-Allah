import mongoose from "mongoose";
import { loadApiEnvironment } from "../src/infrastructure/database.js";
import {
  previewDemoLocationChanges,
  applyDemoLocationChanges,
} from "../src/domains/rooms/demo-location-migration.js";
const args = process.argv.slice(2);
const reviewedRoomIds: string[] = [];
let expected: string | undefined;
for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === "--apply" && !expected && /^[a-f0-9]{64}$/.test(args[index + 1] ?? ""))
    expected = args[++index];
  else if (arg === "--catalogue-room" && /^[a-f0-9]{24}$/.test(args[index + 1] ?? ""))
    reviewedRoomIds.push(args[++index]!);
  else
    throw new Error(
      "Use [--catalogue-room ID] for explicit ownership review, and --apply PREVIEW_FINGERPRINT to apply.",
    );
}
loadApiEnvironment();
if (process.env.NODE_ENV === "production")
  throw new Error("Demo location migration cannot run in production.");
if (!process.env.MONGODB_URI)
  throw new Error("Set MONGODB_URI to the intended demo database, or configure apps/api/.env.");
try {
  await mongoose.connect(process.env.MONGODB_URI, {
    autoCreate: false,
    autoIndex: false,
    serverSelectionTimeoutMS: 5000,
  });
  const result = expected
    ? await applyDemoLocationChanges(expected, reviewedRoomIds)
    : await previewDemoLocationChanges(reviewedRoomIds);
  console.log(
    JSON.stringify(
      { database: mongoose.connection.name, mode: expected ? "apply" : "preview-only", ...result },
      null,
      2,
    ),
  );
} finally {
  await mongoose.disconnect();
}
