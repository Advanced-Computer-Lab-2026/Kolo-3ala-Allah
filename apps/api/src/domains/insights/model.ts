import { createHash } from "node:crypto";
import mongoose, { Schema } from "mongoose";
import { insightsStaffRoles } from "./contract.js";
import { StudentProfile } from "../accounts/model.js";
import { AcademicStandingHistory } from "../accounts/probation-model.js";
import { AcademicCourseRecord, MandatoryCourseRemovalRequest } from "../advising/model.js";
import { ExtraHoursRequest } from "../finance/model.js";
import { SlotChangeRequest } from "../requests/model.js";
import { ScheduleWorkflow, StudentSchedule } from "../schedules/model.js";
import { CourseAttemptResult } from "../transcripts/model.js";

const insightAnalysisCacheSchema = new Schema(
  {
    kind: { type: String, enum: ["group", "student"], required: true },
    scopeKey: { type: String, required: true },
    ownerRole: { type: String, enum: insightsStaffRoles, required: true },
    ownerUserId: { type: String, default: null },
    studentUserId: { type: String, default: null },
    filters: {
      major: { type: String, default: null },
      semester: { type: Number, default: null },
      studentType: { type: String, default: null },
      academicTermId: { type: String, default: null },
    },
    model: { type: String, required: true },
    generatedAt: { type: Date, required: true },
    latestRecordAt: { type: Date, default: null },
    sourceFingerprint: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);

insightAnalysisCacheSchema.index({ kind: 1, scopeKey: 1 }, { unique: true });
insightAnalysisCacheSchema.index({ kind: 1, studentUserId: 1 });
insightAnalysisCacheSchema.index({ seedTag: 1 });

export const InsightAnalysisCache = mongoose.model(
  "InsightAnalysisCache",
  insightAnalysisCacheSchema,
);

const termRecommendationStepSubschema = new Schema(
  {
    summary: { type: String, required: true },
    detail: { type: String, required: true },
    factBasis: { type: String, required: true },
    actionUrl: { type: String, required: true },
  },
  { _id: false },
);

const termStudentRecommendationSchema = new Schema(
  {
    studentUserId: { type: String, required: true, immutable: true },
    academicTermId: { type: String, required: true, immutable: true },
    termName: { type: String, required: true },
    academicYear: { type: String, required: true },
    termSeason: { type: String, enum: ["winter", "spring", "summer"], required: true },
    model: { type: String, required: true },
    generatedAt: { type: Date, required: true },
    latestRecordAt: { type: Date, default: null },
    sourceFingerprint: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    steps: { type: [termRecommendationStepSubschema], default: [] },
    actionUrl: { type: String, required: true },
    notificationEventId: { type: String, required: true },
    notifiedAt: { type: Date, default: null },
    recordsUsed: { type: Schema.Types.Mixed, default: null },
    seedTag: { type: String, default: null },
  },
  { timestamps: true },
);

termStudentRecommendationSchema.index({ studentUserId: 1, academicTermId: 1 }, { unique: true });
termStudentRecommendationSchema.index({ academicTermId: 1 });
termStudentRecommendationSchema.index({ seedTag: 1 });

export const TermStudentRecommendation = mongoose.model(
  "TermStudentRecommendation",
  termStudentRecommendationSchema,
);

export type StalenessSnapshot = {
  latestRecordAt: Date | null;
  sourceFingerprint: string;
};

export type StalenessEvaluation = {
  isStale: boolean;
  staleReason: string | null;
};

/**
 * Pure comparison between a cached entry's recorded generation metadata and the
 * current underlying record snapshot.
 */
export function evaluateCacheStaleness(
  cached: {
    generatedAt: Date;
    latestRecordAt: Date | null;
    sourceFingerprint: string;
  },
  current: StalenessSnapshot,
): StalenessEvaluation {
  if (current.latestRecordAt && current.latestRecordAt.getTime() > cached.generatedAt.getTime()) {
    return {
      isStale: true,
      staleReason:
        "Underlying academic or advising records changed after this analysis was generated.",
    };
  }
  if (
    current.latestRecordAt &&
    (!cached.latestRecordAt || current.latestRecordAt.getTime() > cached.latestRecordAt.getTime())
  ) {
    return {
      isStale: true,
      staleReason: "Newer academic or advising records exist than those used for this analysis.",
    };
  }
  if (cached.sourceFingerprint !== current.sourceFingerprint) {
    return {
      isStale: true,
      staleReason:
        "The student set or underlying records changed after this analysis was generated.",
    };
  }
  return { isStale: false, staleReason: null };
}

function maxDate(dates: Array<Date | null | undefined>): Date | null {
  let latest: Date | null = null;
  for (const candidate of dates) {
    if (!candidate) continue;
    if (!latest || candidate.getTime() > latest.getTime()) latest = candidate;
  }
  return latest;
}

/**
 * Computes the latest relevant record timestamp and a deterministic fingerprint
 * for a set of student user IDs so any change in results, makeups, standing,
 * semester, advisor assignment, mandatory removals, or workflow status invalidates cache.
 */
export async function computeRecordsStalenessSnapshot(
  studentUserIds: readonly string[],
  academicTermId?: string | null,
): Promise<StalenessSnapshot> {
  const sortedIds = [...new Set(studentUserIds)].sort();
  if (sortedIds.length === 0) {
    const fingerprint = createHash("sha256")
      .update(JSON.stringify({ ids: [], term: academicTermId ?? null }))
      .digest("hex");
    return { latestRecordAt: null, sourceFingerprint: fingerprint };
  }

  const termFilter = academicTermId ? { academicTermId } : {};

  // Cross-term collections (CourseAttemptResult, AcademicStandingHistory) always span all terms
  // because trend transitions, repeated failures, progress, and bachelor eligibility depend on prior terms.
  const [
    profiles,
    attempts,
    standings,
    academicRecords,
    removals,
    workflows,
    schedules,
    extraHours,
  ] = await Promise.all([
    StudentProfile.find({ userId: { $in: sortedIds } })
      .select(
        "_id userId major updatedAt currentSemester academicStanding gpa assignedAdvisorId advisorHistory advisingReasons completedCourses",
      )
      .lean(),
    CourseAttemptResult.find({ studentUserId: { $in: sortedIds } })
      .select("studentUserId academicTermId courseCode result makeups updatedAt")
      .lean(),
    AcademicStandingHistory.find({ studentUserId: { $in: sortedIds } })
      .select("studentUserId academicTermId academicStanding updatedAt")
      .lean(),
    AcademicCourseRecord.find({ studentUserId: { $in: sortedIds } })
      .select("studentUserId courseCode status grade updatedAt")
      .lean(),
    MandatoryCourseRemovalRequest.find({ studentUserId: { $in: sortedIds } })
      .select("studentUserId courseCode status updatedAt")
      .lean(),
    ScheduleWorkflow.find({ studentUserId: { $in: sortedIds }, ...termFilter })
      .select("studentUserId academicTermId actions updatedAt")
      .lean(),
    StudentSchedule.find({ studentUserId: { $in: sortedIds }, ...termFilter })
      .select("studentUserId academicTermId revision updatedAt")
      .lean(),
    ExtraHoursRequest.find({ studentUserId: { $in: sortedIds }, ...termFilter })
      .select("studentUserId academicTermId status updatedAt")
      .lean(),
  ]);

  const profileIds = profiles.map((p) => p._id);
  const slotChanges =
    profileIds.length > 0
      ? await SlotChangeRequest.find({ requester: { $in: profileIds }, ...termFilter })
          .select("requester academicTermId status updatedAt")
          .lean()
      : [];

  const dates: Array<Date | null | undefined> = [];
  for (const p of profiles) {
    dates.push(p.updatedAt);
    for (const hist of p.advisorHistory ?? []) dates.push(hist.changedAt);
  }
  for (const a of attempts) {
    // Use attempt.updatedAt rather than makeup.examinationDate (a future exam date would cause false staleness).
    dates.push(a.updatedAt);
  }
  for (const s of standings) dates.push(s.updatedAt);
  for (const r of academicRecords) dates.push(r.updatedAt);
  for (const rem of removals) dates.push(rem.updatedAt);
  for (const w of workflows) {
    dates.push(w.updatedAt);
    for (const act of w.actions ?? []) dates.push(act.occurredAt);
  }
  for (const sc of schedules) dates.push(sc.updatedAt);
  for (const eh of extraHours) dates.push(eh.updatedAt);
  for (const sr of slotChanges) dates.push(sr.updatedAt);

  const latestRecordAt = maxDate(dates);

  const digestPayload = {
    ids: sortedIds,
    term: academicTermId ?? null,
    latestMs: latestRecordAt?.getTime() ?? null,
    profiles: profiles
      .map((p) => ({
        u: p.userId,
        maj: p.major ?? null,
        sem: p.currentSemester,
        st: p.academicStanding,
        gpa: p.gpa,
        adv: p.assignedAdvisorId ?? null,
        advHistLen: (p.advisorHistory ?? []).length,
        reasons: [...(p.advisingReasons ?? [])].sort(),
        comp: [...(p.completedCourses ?? [])].map((c) => `${c.courseCode}:${c.grade}`).sort(),
        ts: p.updatedAt?.getTime() ?? null,
      }))
      .sort((a, b) => a.u.localeCompare(b.u)),
    attemptsDigest: attempts
      .map(
        (a) =>
          `${a.studentUserId}|${a.academicTermId}|${a.courseCode}|${a.result ?? ""}|${(
            a.makeups ?? []
          )
            .map((m) => `${m.attempt}:${m.result}`)
            .sort()
            .join(",")}|${a.updatedAt?.getTime() ?? 0}`,
      )
      .sort(),
    standingsDigest: standings
      .map(
        (s) =>
          `${s.studentUserId}|${s.academicTermId}|${s.academicStanding}|${s.updatedAt?.getTime() ?? 0}`,
      )
      .sort(),
    academicRecordsDigest: academicRecords
      .map(
        (r) =>
          `${r.studentUserId}|${r.courseCode}|${r.status}|${r.grade ?? ""}|${r.updatedAt?.getTime() ?? 0}`,
      )
      .sort(),
    removalsDigest: removals
      .map(
        (rem) =>
          `${rem.studentUserId}|${rem.courseCode}|${rem.status}|${rem.updatedAt?.getTime() ?? 0}`,
      )
      .sort(),
    workflowsDigest: workflows
      .map(
        (w) =>
          `${w.studentUserId}|${w.academicTermId}|${w.actions?.at(-1)?.action ?? ""}|${w.actions?.length ?? 0}|${w.updatedAt?.getTime() ?? 0}`,
      )
      .sort(),
    schedulesDigest: schedules
      .map(
        (sc) =>
          `${sc.studentUserId}|${sc.academicTermId}|${sc.revision}|${sc.updatedAt?.getTime() ?? 0}`,
      )
      .sort(),
    requestsDigest: {
      extraHours: extraHours
        .map(
          (eh) =>
            `${eh.studentUserId}|${eh.academicTermId}|${eh.status}|${eh.updatedAt?.getTime() ?? 0}`,
        )
        .sort(),
      slotChanges: slotChanges
        .map(
          (sr) =>
            `${sr.requester.toString()}|${sr.academicTermId}|${sr.status}|${sr.updatedAt?.getTime() ?? 0}`,
        )
        .sort(),
    },
  };

  const sourceFingerprint = createHash("sha256")
    .update(JSON.stringify(digestPayload))
    .digest("hex");

  return { latestRecordAt, sourceFingerprint };
}
