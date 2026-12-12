import mongoose, { Types } from "mongoose";
import { cairoDay, cairoLocalParts } from "../../infrastructure/cairo-time.js";
import { AccountIdentity } from "../accounts/model.js";
import { notificationActionSchema } from "../notifications/contract.js";
import { Notification } from "../notifications/model.js";
import { notifications } from "../notifications/service.js";
import { AcademicTerm } from "../terms/model.js";
import {
  computeRecordsStalenessSnapshot,
  TermStudentRecommendation,
  type StalenessSnapshot,
} from "./model.js";
import type { InsightsAiService, InsightsTrendsService } from "./types.js";

export type TermSeason = "winter" | "spring" | "summer";

/** Open decision default: Winter and Spring terms only unless explicitly overridden. */
export const DEFAULT_TERM_RECOMMENDATION_SEASONS = ["winter", "spring"] as const;

export const TERM_RECOMMENDATION_NOTIFICATION_TYPE = "insights.term-recommendation" as const;
export const DEFAULT_TERM_RECOMMENDATION_CONCURRENCY = 4;
export const DEFAULT_TERM_RECOMMENDATION_INTERVAL_MS = 5 * 60 * 1000;
const FALLBACK_ACTION_URL = "/schedule";

export function termRecommendationEventId(studentUserId: string, academicTermId: string): string {
  return `insights:term:${studentUserId}:${academicTermId}`;
}

export type CandidateTerm = {
  id: string;
  name: string;
  academicYear: string;
  season: TermSeason;
  startsAt: Date;
  advisingDeadline: Date;
};

export type ActiveStudentRecipient = {
  id: string;
  role: "normal-student" | "advising-student";
};

export type GeneratedTermRecommendation = Awaited<
  ReturnType<InsightsAiService["generateTermRecommendationForStudent"]>
>;

export type PersistTermRecommendationInput = {
  studentUserId: string;
  academicTermId: string;
  termName: string;
  academicYear: string;
  termSeason: TermSeason;
  model: string;
  generatedAt: Date;
  latestRecordAt: Date | null;
  sourceFingerprint: string;
  title: string;
  body: string;
  steps: GeneratedTermRecommendation["steps"];
  actionUrl: string;
  notificationEventId: string;
  notifiedAt: Date;
  recordsUsed: Record<string, unknown>;
};

export type TermRecommendationsServices = {
  trends: Pick<InsightsTrendsService, "buildStudentDossier">;
  ai: Pick<InsightsAiService, "generateTermRecommendationForStudent">;
};

export type TermRecommendationsWorkerDeps = {
  findCandidateTerms: (options: {
    academicTermId?: string;
    seasons: readonly TermSeason[];
    now: Date;
  }) => Promise<CandidateTerm[]>;
  findActiveStudents: () => Promise<ActiveStudentRecipient[]>;
  findExistingRecommendationStudentIds: (
    academicTermId: string,
    studentUserIds: readonly string[],
  ) => Promise<Set<string>>;
  hasExistingRecommendation?: (studentUserId: string, academicTermId: string) => Promise<boolean>;
  computeStaleness: (
    studentUserIds: readonly string[],
    academicTermId?: string | null,
  ) => Promise<StalenessSnapshot>;
  persistAndNotify: (input: PersistTermRecommendationInput) => Promise<"sent" | "duplicate">;
  logError: (message: string, error: unknown) => void;
  logInfo: (message: string) => void;
};

export type SendTermRecommendationsOptions = {
  now?: Date;
  academicTermId?: string;
  seasons?: readonly TermSeason[];
  concurrency?: number;
  allowOutsideWindow?: boolean;
  services: TermRecommendationsServices;
  deps?: Partial<TermRecommendationsWorkerDeps>;
};

export type TermRecommendationsRunSummary = {
  termsProcessed: number;
  sent: number;
  skippedExisting: number;
  skippedNoData: number;
  skippedOutsideWindow: number;
  failed: number;
};

export function isDuplicateKeyError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  if ("code" in error && (error as { code?: unknown }).code === 11000) return true;
  if ("cause" in error) return isDuplicateKeyError((error as { cause?: unknown }).cause);
  return false;
}

/**
 * Checks whether an academic term is eligible to trigger per-semester student
 * recommendations at `now`.
 *
 * - Season must be in `allowedSeasons` (Winter and Spring by default).
 * - Term start is interpreted on the `Africa/Cairo` calendar date of `term.startsAt`.
 * - Catch-up runs are permitted only strictly before `term.advisingDeadline`.
 */
export function isTermInRecommendationWindow(
  term: Pick<CandidateTerm, "season" | "startsAt" | "advisingDeadline">,
  now: Date,
  allowedSeasons: readonly TermSeason[] = DEFAULT_TERM_RECOMMENDATION_SEASONS,
): boolean {
  if (
    !Number.isFinite(now.getTime()) ||
    !Number.isFinite(term.startsAt.getTime()) ||
    !Number.isFinite(term.advisingDeadline.getTime())
  ) {
    return false;
  }
  if (!allowedSeasons.includes(term.season)) return false;
  if (now.getTime() >= term.advisingDeadline.getTime()) return false;

  const termStartDateCairo = cairoLocalParts(term.startsAt).date;
  const termCairoDayStart = cairoDay(termStartDateCairo).startsAt;
  const nowDateCairo = cairoLocalParts(now).date;

  return nowDateCairo >= termStartDateCairo && now.getTime() >= termCairoDayStart.getTime();
}

function describeWindowSkipReason(
  term: CandidateTerm,
  now: Date,
  allowedSeasons: readonly TermSeason[],
): string {
  if (!allowedSeasons.includes(term.season)) {
    return `season "${term.season}" is excluded (allowed seasons: ${allowedSeasons.join(", ")})`;
  }
  if (now.getTime() >= term.advisingDeadline.getTime()) {
    return `advising deadline (${term.advisingDeadline.toISOString()}) has already passed`;
  }
  const startDateCairo = cairoLocalParts(term.startsAt).date;
  return `term has not started yet in Africa/Cairo (starts on ${startDateCairo})`;
}

function normalizeNotificationContent(input: { title: string; body: string; actionUrl: string }): {
  title: string;
  body: string;
  actionUrl: string;
} {
  const title = input.title.trim().slice(0, 160);
  const body = input.body.trim().slice(0, 2000);
  if (!title) throw new Error("Generated term recommendation title cannot be empty.");
  if (!body) throw new Error("Generated term recommendation body cannot be empty.");
  const parsedActionUrl = notificationActionSchema.safeParse(input.actionUrl);
  const actionUrl = parsedActionUrl.success ? parsedActionUrl.data : FALLBACK_ACTION_URL;
  return { title, body, actionUrl };
}

function toCandidateTerm(doc: {
  _id: Types.ObjectId | string;
  name: string;
  academicYear: string;
  season: TermSeason;
  startsAt: Date;
  advisingDeadline: Date;
}): CandidateTerm {
  return {
    id: typeof doc._id === "string" ? doc._id : doc._id.toString(),
    name: doc.name,
    academicYear: doc.academicYear,
    season: doc.season,
    startsAt: new Date(doc.startsAt),
    advisingDeadline: new Date(doc.advisingDeadline),
  };
}

const defaultDeps: TermRecommendationsWorkerDeps = {
  async findCandidateTerms({ academicTermId, seasons, now }) {
    if (academicTermId) {
      if (!Types.ObjectId.isValid(academicTermId)) return [];
      const term = await AcademicTerm.findById(academicTermId)
        .select("_id name academicYear season startsAt advisingDeadline")
        .lean();
      return term ? [toCandidateTerm(term)] : [];
    }

    const terms = await AcademicTerm.find({
      season: { $in: [...seasons] },
      advisingDeadline: { $gt: now },
    })
      .select("_id name academicYear season startsAt advisingDeadline")
      .sort({ startsAt: 1, _id: 1 })
      .lean();
    return terms.map(toCandidateTerm);
  },

  async findActiveStudents() {
    const users = await AccountIdentity.find({
      role: { $in: ["normal-student", "advising-student"] },
      active: true,
    })
      .select("_id role")
      .sort({ _id: 1 })
      .lean();
    return users.map((user) => ({
      id: user._id.toString(),
      role: user.role as "normal-student" | "advising-student",
    }));
  },

  async findExistingRecommendationStudentIds(academicTermId, studentUserIds) {
    if (studentUserIds.length === 0) return new Set();
    const existing = await TermStudentRecommendation.find({
      academicTermId,
      studentUserId: { $in: [...studentUserIds] },
    })
      .select("studentUserId")
      .lean();
    return new Set(existing.map((doc) => doc.studentUserId));
  },

  computeStaleness(studentUserIds, academicTermId) {
    return computeRecordsStalenessSnapshot(studentUserIds, academicTermId);
  },

  async persistAndNotify(input) {
    await Promise.all([TermStudentRecommendation.init(), Notification.init()]);
    const { title, body, actionUrl } = normalizeNotificationContent({
      title: input.title,
      body: input.body,
      actionUrl: input.actionUrl,
    });

    try {
      await mongoose.connection.transaction(async (session) => {
        const [doc] = await TermStudentRecommendation.create(
          [
            {
              studentUserId: input.studentUserId,
              academicTermId: input.academicTermId,
              termName: input.termName,
              academicYear: input.academicYear,
              termSeason: input.termSeason,
              model: input.model,
              generatedAt: input.generatedAt,
              latestRecordAt: input.latestRecordAt,
              sourceFingerprint: input.sourceFingerprint,
              title,
              body,
              steps: input.steps,
              actionUrl,
              notificationEventId: input.notificationEventId,
              notifiedAt: input.notifiedAt,
              recordsUsed: input.recordsUsed,
            },
          ],
          { session },
        );

        if (!doc) {
          throw new Error("Failed to persist term student recommendation.");
        }

        await notifications.publish(
          {
            eventId: input.notificationEventId,
            recipientUserId: input.studentUserId,
            type: TERM_RECOMMENDATION_NOTIFICATION_TYPE,
            title,
            body,
            actionUrl,
            occurredAt: input.notifiedAt.toISOString(),
            source: {
              area: "insights",
              entityId: doc._id.toString(),
            },
          },
          { session },
        );
      });
      return "sent";
    } catch (error) {
      if (isDuplicateKeyError(error)) return "duplicate";
      throw error;
    }
  },

  logError(message, error) {
    console.error(message, error);
  },

  logInfo(message) {
    console.info(message);
  },
};

async function runWithConcurrency<T>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0) return;
  const limit = Math.max(1, Math.floor(concurrency));
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex++;
      await worker(items[currentIndex]!);
    }
  });
  await Promise.all(workers);
}

/**
 * Runs one cycle of per-semester AI student recommendation notifications.
 *
 * - Processes eligible terms that have started in `Africa/Cairo` and whose
 *   `advisingDeadline` has not yet passed.
 * - Sends at most one recommendation per active student per term.
 * - Skips students with no completed-term results without invoking the AI.
 * - Isolates failures per student so one error never halts the batch and the
 *   next cycle retries until `advisingDeadline`.
 */
export async function sendTermStudentRecommendations(
  options: SendTermRecommendationsOptions,
): Promise<TermRecommendationsRunSummary> {
  const now = options.now ?? new Date();
  const seasons = options.seasons ?? DEFAULT_TERM_RECOMMENDATION_SEASONS;
  const concurrency = options.concurrency ?? DEFAULT_TERM_RECOMMENDATION_CONCURRENCY;
  const allowOutsideWindow = options.allowOutsideWindow ?? false;
  const deps: TermRecommendationsWorkerDeps = {
    ...defaultDeps,
    ...options.deps,
  };

  const summary: TermRecommendationsRunSummary = {
    termsProcessed: 0,
    sent: 0,
    skippedExisting: 0,
    skippedNoData: 0,
    skippedOutsideWindow: 0,
    failed: 0,
  };

  const candidateTerms = await deps.findCandidateTerms({
    ...(options.academicTermId ? { academicTermId: options.academicTermId } : {}),
    seasons,
    now,
  });

  const eligibleTerms: CandidateTerm[] = [];
  for (const term of candidateTerms) {
    if (!allowOutsideWindow && !isTermInRecommendationWindow(term, now, seasons)) {
      summary.skippedOutsideWindow += 1;
      if (options.academicTermId) {
        deps.logInfo(
          `Skipping term "${term.name}" (${term.id}): ${describeWindowSkipReason(term, now, seasons)}.`,
        );
      }
      continue;
    }
    eligibleTerms.push(term);
  }

  if (eligibleTerms.length === 0) return summary;

  const rawStudents = await deps.findActiveStudents();
  const seenStudentIds = new Set<string>();
  const students: ActiveStudentRecipient[] = [];
  for (const student of rawStudents) {
    if (student.role !== "normal-student" && student.role !== "advising-student") continue;
    if (seenStudentIds.has(student.id)) continue;
    seenStudentIds.add(student.id);
    students.push(student);
  }

  for (const term of eligibleTerms) {
    summary.termsProcessed += 1;
    if (students.length === 0) continue;

    const existingIds = await deps.findExistingRecommendationStudentIds(
      term.id,
      students.map((student) => student.id),
    );

    const pendingStudents: ActiveStudentRecipient[] = [];
    for (const student of students) {
      if (existingIds.has(student.id)) {
        summary.skippedExisting += 1;
        continue;
      }
      if (
        deps.hasExistingRecommendation &&
        (await deps.hasExistingRecommendation(student.id, term.id))
      ) {
        summary.skippedExisting += 1;
        continue;
      }
      pendingStudents.push(student);
    }

    await runWithConcurrency(pendingStudents, concurrency, async (student) => {
      try {
        const dossier = await options.services.trends.buildStudentDossier(student.id, {
          targetAcademicTermId: term.id,
        });

        if (dossier.completedTermsCount < 1) {
          summary.skippedNoData += 1;
          return;
        }

        const staleness = await deps.computeStaleness([student.id]);
        const generated = await options.services.ai.generateTermRecommendationForStudent({
          studentUserId: student.id,
          academicTermId: term.id,
          termName: term.name,
          academicYear: term.academicYear,
          termSeason: term.season,
          anonymizedRecord: dossier.anonymizedRecord,
          latestRecordAt: staleness.latestRecordAt,
          sourceFingerprint: staleness.sourceFingerprint,
        });

        const { title, body, actionUrl } = normalizeNotificationContent({
          title: generated.title,
          body: generated.body,
          actionUrl: generated.actionUrl,
        });
        const eventId = termRecommendationEventId(student.id, term.id);

        const persistOutcome = await deps.persistAndNotify({
          studentUserId: student.id,
          academicTermId: term.id,
          termName: term.name,
          academicYear: term.academicYear,
          termSeason: term.season,
          model: generated.model,
          generatedAt: now,
          latestRecordAt: staleness.latestRecordAt,
          sourceFingerprint: staleness.sourceFingerprint,
          title,
          body,
          steps: generated.steps,
          actionUrl,
          notificationEventId: eventId,
          notifiedAt: now,
          recordsUsed: generated.recordsUsed,
        });

        if (persistOutcome === "duplicate") {
          summary.skippedExisting += 1;
        } else {
          summary.sent += 1;
        }
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          summary.skippedExisting += 1;
          return;
        }
        summary.failed += 1;
        deps.logError(
          `Unable to generate or send term recommendation for student ${student.id} in term ${term.id}`,
          error,
        );
      }
    });
  }

  return summary;
}

export function createTermRecommendationsRunner(
  services: TermRecommendationsServices,
  defaultOptions: Omit<SendTermRecommendationsOptions, "services"> = {},
) {
  return (overrides: Omit<SendTermRecommendationsOptions, "services"> = {}) =>
    sendTermStudentRecommendations({
      ...defaultOptions,
      ...overrides,
      services,
      deps: {
        ...defaultOptions.deps,
        ...overrides.deps,
      },
    });
}

export function startTermRecommendationsWorker(
  services: TermRecommendationsServices,
  options: {
    intervalMs?: number;
    seasons?: readonly TermSeason[];
    concurrency?: number;
    deps?: Partial<TermRecommendationsWorkerDeps>;
  } = {},
) {
  const intervalMs = options.intervalMs ?? DEFAULT_TERM_RECOMMENDATION_INTERVAL_MS;
  const logError = options.deps?.logError ?? defaultDeps.logError;
  let running = false;

  const run = () => {
    if (running) return;
    running = true;
    void sendTermStudentRecommendations({
      services,
      ...(options.seasons ? { seasons: options.seasons } : {}),
      ...(options.concurrency !== undefined ? { concurrency: options.concurrency } : {}),
      ...(options.deps ? { deps: options.deps } : {}),
    })
      .catch((error) => {
        logError("Unable to run term student recommendations worker", error);
      })
      .finally(() => {
        running = false;
      });
  };

  run();
  const timer = setInterval(run, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
