import { createApp } from "./app.js";
import { connectDatabase } from "./infrastructure/database.js";
import { createAuth } from "./infrastructure/auth.js";

const connection = await connectDatabase();

const port = Number(process.env.PORT ?? 4000);

createApp(createAuth(connection)).listen(port, () => {
  console.log(`Chronos API listening on http://localhost:${port}`);
});
