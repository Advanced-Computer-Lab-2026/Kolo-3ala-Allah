import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { createApp } from "../src/app.js";
import { createAuth } from "../src/infrastructure/auth.js";
import { createRoomDemoData } from "./room-demo-data.js";

if (process.env.NODE_ENV === "production") throw new Error("Room demo cannot run in production.");
// Do not load .env or accept MONGODB_URI: this process can only use its own disposable replica set.
process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("hex");
process.env.BETTER_AUTH_URL = "http://localhost:4000";
process.env.WEB_ORIGIN = "http://localhost:5173";
const mongo = await MongoMemoryReplSet.create({
  replSet: { count: 1, storageEngine: "wiredTiger" },
});
let server: ReturnType<ReturnType<typeof createApp>["listen"]> | undefined;
async function stop() {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
  await mongoose.disconnect();
  await mongo.stop();
}
try {
  await mongoose.connect(mongo.getUri(), {
    dbName: `chronos_rooms_demo_${randomBytes(6).toString("hex")}`,
  });
  const auth = createAuth(mongoose.connection, async () => {
    throw new Error("Demo email delivery is disabled.");
  });
  const password = randomBytes(18).toString("base64url");
  const data = await createRoomDemoData(auth, password);
  server = createApp(auth).listen(4000, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server!.once("listening", resolve);
    server!.once("error", reject);
  });
  console.log(
    `Disposable room demo API: http://localhost:4000\nBrowser: http://localhost:5173\nDemo date (Cairo): ${data.date}\nTemporary password: ${password}`,
  );
  for (const user of data.users) console.log(`${user.role}: ${user.email}`);
  console.log(
    "Start the web app separately. Ctrl+C removes this disposable database; never reuse these fictional credentials.",
  );
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => {
      void stop().then(() => process.exit(0));
    });
} catch (error) {
  await stop();
  throw error;
}
