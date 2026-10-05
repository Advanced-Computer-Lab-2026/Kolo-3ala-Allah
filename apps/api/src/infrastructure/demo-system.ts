import type { Auth } from "./auth.js";
import { provisionDemoUsers } from "./demo-users.js";
import { provisionDemoProfiles } from "../domains/accounts/demo-profiles.js";
import { provisionDemoNotifications } from "../domains/notifications/demo-notifications.js";
import { provisionDemoSchedules } from "../domains/schedules/demo-schedules.js";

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
  await provisionDemoProfiles(auth, mode);
  await provisionDemoNotifications(auth, mode);
  await provisionDemoSchedules(auth, mode);
  if (mode === "delete") await provisionDemoUsers(auth, mode);
}
