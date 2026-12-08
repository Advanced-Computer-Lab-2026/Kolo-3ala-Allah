import mongoose from "mongoose";
import { loadApiEnvironment } from "../src/infrastructure/database.js";
import {
  previewDemoLectureHalls,
  provisionDemoLectureHalls,
} from "../src/domains/rooms/demo-lecture-halls.js";

const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== "--apply"))
  throw new Error("Use no arguments for preview, or --apply to provision demo halls.");
loadApiEnvironment();
if (process.env.NODE_ENV === "production")
  throw new Error("Demo hall provisioning cannot run in production.");
const uri = process.env.MONGODB_URI;
if (!uri)
  throw new Error("Set MONGODB_URI to the intended demo database, or configure apps/api/.env.");
try {
  await mongoose.connect(uri, {
    autoCreate: false,
    autoIndex: false,
    serverSelectionTimeoutMS: 5000,
  });
  const result =
    args[0] === "--apply" ? await provisionDemoLectureHalls() : await previewDemoLectureHalls();
  console.log(
    JSON.stringify(
      {
        database: mongoose.connection.name,
        mode: args[0] === "--apply" ? "provision" : "preview-only",
        ...result,
      },
      null,
      2,
    ),
  );
} finally {
  await mongoose.disconnect();
}
