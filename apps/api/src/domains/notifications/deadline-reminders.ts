import mongoose from "mongoose";
import { findReminderRecipients } from "../accounts/service.js";
import { listOpenAdvisingSchedules } from "../schedules/service.js";
import { findTermsNearAdvisingDeadline } from "../terms/service.js";
import { notifications } from "./service.js";

export async function sendAdvisingDeadlineReminders(now = new Date()) {
  const terms = await findTermsNearAdvisingDeadline(now);
  for (const term of terms) {
    const termId = term._id.toString();
    const schedules = await listOpenAdvisingSchedules(termId);
    for (const schedule of schedules) {
      // Eligibility and publication share a snapshot. Retry competing unique inserts.
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await mongoose.connection.transaction(async (session) => {
            const currentTerms = await findTermsNearAdvisingDeadline(now, session);
            const currentTerm = currentTerms.find(
              (candidate) => candidate._id.toString() === termId,
            );
            if (
              !currentTerm ||
              currentTerm.advisingDeadline.getTime() !== term.advisingDeadline.getTime()
            )
              return;
            const currentSchedules = await listOpenAdvisingSchedules(termId, session);
            if (!currentSchedules.some((candidate) => candidate.scheduleId === schedule.scheduleId))
              return;
            const recipients = await findReminderRecipients(
              schedule.studentUserId,
              termId,
              session,
            );
            if (!recipients) return;
            for (const recipientUserId of recipients.recipientIds) {
              await notifications.publish(
                {
                  eventId: `advising-deadline:${schedule.scheduleId}:${currentTerm.advisingDeadline.toISOString()}`,
                  recipientUserId,
                  type: "advising.deadline-reminder",
                  title: "Advising deadline approaching",
                  body: `${recipients.studentName.slice(0, 150)} (${recipients.studentId}) has an open advising schedule for ${currentTerm.name.slice(0, 150)}. Deadline: ${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" }).format(currentTerm.advisingDeadline)} Cairo time.`,
                  actionUrl: "/roster",
                  occurredAt: now.toISOString(),
                  source: { area: "schedules", entityId: schedule.scheduleId },
                },
                { session },
              );
            }
          });
          break;
        } catch (error) {
          if (
            attempt === 2 ||
            !(error instanceof Error) ||
            !("code" in error) ||
            error.code !== 11000
          )
            throw error;
        }
      }
    }
  }
}

export function startAdvisingDeadlineReminderWorker() {
  const run = () =>
    void sendAdvisingDeadlineReminders().catch((error) =>
      console.error("Unable to send advising deadline reminders", error),
    );
  run();
  const timer = setInterval(run, 60_000);
  timer.unref();
  return () => clearInterval(timer);
}
