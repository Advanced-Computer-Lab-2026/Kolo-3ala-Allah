import { connectDatabase, loadApiEnvironment } from "../apps/api/src/infrastructure/database.js";
import { createAuth } from "../apps/api/src/infrastructure/auth.js";
import { provisionDemoSystem } from "../apps/api/src/infrastructure/demo-system.js";

export async function manageUsers(mode: "create" | "delete") {
  loadApiEnvironment();
  if (process.env.NODE_ENV === "production")
    throw new Error("Demo user scripts cannot run in production.");
  const connection = await connectDatabase();
  try {
    const auth = createAuth(connection);
    await provisionDemoSystem(auth, mode, process.env.SEED_USER_PASSWORD, {
      includeTimetableBuilder: true,
      includeInsights: true,
      includeCampusCases: true,
    });
    console.log(
      mode === "create"
        ? "Demo initialization complete: accounts, profiles, notifications, curriculum, offerings, weekly schedules and sample transcripts. Existing records were preserved."
        : "Demo cleanup complete: tagged demo fixtures removed; unrelated records preserved.",
    );
  } finally {
    await connection.close();
  }
}
