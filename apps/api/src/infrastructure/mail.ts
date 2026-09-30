import nodemailer from "nodemailer";

export function createMailer() {
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "127.0.0.1",
    port: Number(process.env.SMTP_PORT ?? 1025),
    secure: process.env.SMTP_SECURE === "true",
    ...(process.env.SMTP_USER
      ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD ?? "" } }
      : {}),
  });
  return async (email: string, otp: string) => {
    await transport.sendMail({
      from: process.env.SMTP_FROM ?? "Chronos <no-reply@guc.edu.eg>",
      to: email,
      subject: "Reset your Chronos password",
      text: `Your Chronos password reset code is ${otp}. It expires in 5 minutes and can be used once. If you did not request this, ignore this email.`,
    });
  };
}
