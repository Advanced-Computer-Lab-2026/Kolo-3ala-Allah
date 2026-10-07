import nodemailer from "nodemailer";

function createTransport(options: { connectionTimeout?: number } = {}) {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "127.0.0.1",
    port: Number(process.env.SMTP_PORT ?? 1025),
    secure: process.env.SMTP_SECURE === "true",
    ...(process.env.SMTP_USER
      ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD ?? "" } }
      : {}),
    ...options,
  });
}

export function createMailer() {
  const transport = createTransport();
  return async (email: string, otp: string) => {
    await transport.sendMail({
      from: process.env.SMTP_FROM ?? "Chronos <no-reply@guc.edu.eg>",
      to: email,
      subject: "Reset your Chronos password",
      text: `Your Chronos password reset code is ${otp}. It expires in 5 minutes and can be used once. If you did not request this, ignore this email.`,
    });
  };
}

export type AdvisorSystemChange = "added" | "removed";

export function createAdvisorSystemChangeMailer() {
  const transport = createTransport({ connectionTimeout: 1_000 });
  return async (email: string, fullName: string, change: AdvisorSystemChange) => {
    const added = change === "added";
    const subject = added
      ? "Added to System: Chronos Advisor Access"
      : "Removed from System: Chronos Advisor Access";
    const text = added
      ? `Hello ${fullName},\n\nYou have been added to the Chronos advising system as an advisor. Sign in with your GUC email (${email}) to access advising workflows.\n\nChronos Academic Operations`
      : `Hello ${fullName},\n\nYou have been removed from the Chronos advising system. Your advisor access has been deactivated. If you believe this is a mistake, please contact your coordinator.\n\nChronos Academic Operations`;

    await transport.sendMail({
      from: process.env.SMTP_FROM ?? "Chronos <no-reply@guc.edu.eg>",
      to: email,
      subject,
      text,
    });
  };
}
