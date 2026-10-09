import { createApp } from "./app.js";
import { connectDatabase } from "./infrastructure/database.js";
import { createAuth } from "./infrastructure/auth.js";
import { Course } from "./domains/courses/model.js";

const connection = await connectDatabase();
await Course.init();

const port = Number(process.env.PORT ?? 4000);

createApp(createAuth(connection)).listen(port, () => {
  console.log(`Chronos API listening on http://localhost:${port}`);
});
