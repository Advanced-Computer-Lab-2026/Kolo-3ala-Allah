import mongoose from "mongoose";
import { loadApiEnvironment } from "../src/infrastructure/database.js";
import { previewDemoRoomNames } from "../src/domains/rooms/demo-room-preview.js";

// No apply switch, collection initialization or index creation: reads only.
if (process.argv.slice(2).length)
  throw new Error("This command accepts no arguments and supports preview only.");
loadApiEnvironment();
if (process.env.NODE_ENV === "production")
  throw new Error("Demo naming preview cannot run in production.");
const uri = process.env.MONGODB_URI;
if (!uri)
  throw new Error("Set MONGODB_URI to the intended demo database, or configure apps/api/.env.");
try {
  await mongoose.connect(uri, {
    autoIndex: false,
    autoCreate: false,
    serverSelectionTimeoutMS: 5000,
  });
  console.log(
    JSON.stringify(
      { database: mongoose.connection.name, ...(await previewDemoRoomNames()) },
      null,
      2,
    ),
  );
} finally {
  await mongoose.disconnect();
}
