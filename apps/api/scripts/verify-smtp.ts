import { loadApiEnvironment } from "../src/infrastructure/database.js";
import { verifyMailTransport } from "../src/infrastructure/mail.js";

loadApiEnvironment();
try {
  await verifyMailTransport();
  console.log("SMTP connection and authentication verified; no message was sent.");
} catch {
  console.error("SMTP verification failed. Check the server, TLS mode, and credentials.");
  process.exitCode = 1;
}
