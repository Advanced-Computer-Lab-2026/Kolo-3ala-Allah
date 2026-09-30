import { connectDatabase, loadApiEnvironment } from "../apps/api/src/infrastructure/database.js";
import { createAuth } from "../apps/api/src/infrastructure/auth.js";
import { provisionDemoUsers } from "../apps/api/src/domains/accounts/demo-users.js";
import { provisionDemoProfiles } from "../apps/api/src/domains/accounts/demo-profiles.js";
import { provisionDemoNotifications } from "../apps/api/src/domains/notifications/demo-notifications.js";

export async function manageUsers(mode: "create" | "delete") {
  loadApiEnvironment();
  if (process.env.NODE_ENV === "production")
    throw new Error("Demo user scripts cannot run in production.");
  const connection = await connectDatabase();
  try {
    const auth = createAuth(connection);
    if (mode === "create") await provisionDemoUsers(auth, mode, process.env.SEED_USER_PASSWORD);
    await provisionDemoProfiles(auth, mode);
    await provisionDemoNotifications(auth, mode);
    if (mode === "delete") await provisionDemoUsers(auth, mode);
  } finally {
    await connection.close();
  }
}
