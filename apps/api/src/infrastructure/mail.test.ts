import { createServer } from "node:net";
import { afterEach, expect, it, vi } from "vitest";
import { createMailer } from "./mail.js";

afterEach(() => vi.unstubAllEnvs());

it("delivers a reset code through the configured SMTP transport", async () => {
  let message = "";
  let recipient = "";
  const server = createServer((socket) => {
    socket.setEncoding("utf8");
    socket.write("220 localhost SMTP ready\r\n");
    let pending = "";
    let data = false;
    socket.on("data", (chunk) => {
      pending += chunk;
      while (pending.includes("\r\n")) {
        const end = pending.indexOf("\r\n");
        const line = pending.slice(0, end);
        pending = pending.slice(end + 2);
        if (data && line !== ".") {
          message += `${line}\r\n`;
          continue;
        }
        if (data) {
          data = false;
          socket.write("250 Message accepted\r\n");
        } else if (line.startsWith("EHLO")) socket.write("250-localhost\r\n250 8BITMIME\r\n");
        else if (line === "DATA") {
          data = true;
          socket.write("354 Send message\r\n");
        } else if (line === "QUIT") socket.end("221 Goodbye\r\n");
        else {
          if (line.startsWith("RCPT TO:")) recipient = line;
          socket.write("250 OK\r\n");
        }
      }
    });
  });
  server.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  vi.stubEnv("SMTP_HOST", "127.0.0.1");
  vi.stubEnv("SMTP_PORT", String(typeof address === "object" && address ? address.port : 0));
  vi.stubEnv("SMTP_SECURE", "false");
  vi.stubEnv("SMTP_USER", "");
  vi.stubEnv("SMTP_FROM", "Chronos <no-reply@guc.edu.eg>");
  try {
    await createMailer()("advisor@guc.edu.eg", "123456");
    expect(recipient).toBe("RCPT TO:<advisor@guc.edu.eg>");
    expect(message).toContain("Subject: Reset your Chronos password");
    expect(message).toContain("123456");
    expect(message).toContain("5 minutes");
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
