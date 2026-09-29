import { connectDatabase, loadApiEnvironment } from "../apps/api/src/infrastructure/database.js";
import { createAuth } from "../apps/api/src/infrastructure/auth.js";
import { provisionDemoUsers } from "../apps/api/src/domains/accounts/demo-users.js";

export async function manageUsers(mode: "create" | "delete") {
  loadApiEnvironment();
  if (process.env.NODE_ENV === "production")
    throw new Error("Demo user scripts cannot run in production.");
  const connection = await connectDatabase();
  try {
    await provisionDemoUsers(createAuth(connection), mode, process.env.SEED_USER_PASSWORD);
  } finally {
    await connection.close();
  }
}
