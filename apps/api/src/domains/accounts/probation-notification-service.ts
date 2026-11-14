
import { createProbationWarningMailer } from "../../infrastructure/mail.js";
import { ProbationWarningOutbox } from "./probation-notification-model.js";

type ProbationWarningMailer = (
  email: string,
  fullName: string,
) => Promise<void>;

export async function deliverPendingProbationWarnings(
  sendEmail: ProbationWarningMailer,
  limit = 20,
) {
  const now = new Date();

  const pending = await ProbationWarningOutbox.find({
    status: "pending",
    nextAttemptAt: { $lte: now },
  })
    .sort({ createdAt: 1 })
    .limit(limit)
    .lean();

  for (const notification of pending) {
    const claimed = await ProbationWarningOutbox.findOneAndUpdate(
      {
        _id: notification._id,
        status: "pending",
        nextAttemptAt: { $lte: now },
      },
      {
        $inc: { attempts: 1 },
        $set: {
          nextAttemptAt: new Date(now.getTime() + 30_000),
        },
      },
      { returnDocument: "after" },
    ).lean();

    if (!claimed) continue;

    const claimFilter = {
      _id: claimed._id,
      status: "pending" as const,
      attempts: claimed.attempts,
    };

    let renewalInFlight: Promise<void> | undefined;

    const renewal = setInterval(() => {
      if (renewalInFlight) return;

      renewalInFlight = ProbationWarningOutbox.updateOne(claimFilter, {
        $set: {
          nextAttemptAt: new Date(Date.now() + 30_000),
        },
      })
        .then(
          () => {},
          (error: unknown) => {
            console.error(
              "Unable to renew probation notification claim",
              error,
            );
          },
        )
        .finally(() => {
          renewalInFlight = undefined;
        });
    }, 10_000);

    renewal.unref();

    let failure: unknown;
    let failed = false;

    try {
      await sendEmail(claimed.recipientEmail, claimed.fullName);
    } catch (error) {
      failed = true;
      failure = error;
    } finally {
      clearInterval(renewal);
      await renewalInFlight;
    }

    if (!failed) {
      await ProbationWarningOutbox.updateOne(claimFilter, {
        $set: {
          status: "sent",
          sentAt: new Date(),
          lastError: null,
        },
      });
    } else {
      const backoffMs = Math.min(
        60 * 60_000,
        30_000 * 2 ** Math.min(claimed.attempts, 7),
      );

      await ProbationWarningOutbox.updateOne(claimFilter, {
        $set: {
          nextAttemptAt: new Date(Date.now() + backoffMs),
          lastError:
            failure instanceof Error
              ? failure.message.slice(0, 500)
              : "Email delivery failed",
        },
      });
    }
  }
}

export async function retryProbationWarnings(
  sendEmail: ProbationWarningMailer = createProbationWarningMailer(),
) {
  await deliverPendingProbationWarnings(sendEmail);
}

export function startProbationWarningWorker() {
  const sendEmail = createProbationWarningMailer();

  const timer = setInterval(() => {
    void retryProbationWarnings(sendEmail).catch((error) => {
      console.error(
        "Unable to process probation warning outbox",
        error,
      );
    });
  }, 15_000);

  timer.unref();
}
