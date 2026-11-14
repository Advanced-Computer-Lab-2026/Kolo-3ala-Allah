import { AcademicStandingHistory } from "./probation-model.js";
import { AcademicTerm } from "../terms/model.js";
import { hasConsecutiveTermProbation } from "./probation-policy.js";
import { AccountIdentity } from "./model.js";
import { ProbationWarningOutbox } from "./probation-notification-model.js";

export async function getStudentProbationHistory(studentUserId: string) {
  const history = await AcademicStandingHistory.find({
    studentUserId,
  }).lean();

  const termIds = history.map((record) => record.academicTermId);

  const terms = await AcademicTerm.find({
    _id: { $in: termIds },
  }).lean();

  const termById = new Map(terms.map((term) => [term._id.toString(), term]));

  return history
    .filter((record) => termById.has(record.academicTermId))
    .map((record) => ({
      academicTermId: record.academicTermId,
      standing: record.academicStanding,
      startsAt: termById.get(record.academicTermId)!.startsAt,
    }))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

export async function studentNeedsProbationWarning(studentUserId: string): Promise<boolean> {
  const history = await AcademicStandingHistory.find({
    studentUserId,
  }).lean();

  const terms = await AcademicTerm.find().lean();

  return hasConsecutiveTermProbation(
    history.map((record) => ({
      academicTermId: record.academicTermId,
      standing: record.academicStanding,
    })),
    terms.map((term) => ({
      id: term._id.toString(),
      startsAt: term.startsAt,
      season: term.season,
    })),
  );
}

export async function queueProbationWarning(
  studentUserId: string,
  academicTermId: string,
): Promise<boolean> {
  const history = await AcademicStandingHistory.find({
    studentUserId,
  }).lean();

  const terms = await AcademicTerm.find().lean();

  const targetTerm = terms.find((term) => term._id.toString() === academicTermId);

  if (!targetTerm || targetTerm.season === "summer") {
    return false;
  }

  const eligibleTerms = terms
    .filter(
      (term) =>
        term.season !== "summer" && term.startsAt.getTime() <= targetTerm.startsAt.getTime(),
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const targetIndex = eligibleTerms.findIndex((term) => term._id.toString() === academicTermId);

  if (targetIndex < 1) return false;

  const previousTerm = eligibleTerms[targetIndex - 1];

  if (!previousTerm) return false;

  const targetStanding = history.find((record) => record.academicTermId === academicTermId);

  const previousStanding = history.find(
    (record) => record.academicTermId === previousTerm._id.toString(),
  );

  if (
    targetStanding?.academicStanding !== "probation" ||
    previousStanding?.academicStanding !== "probation"
  ) {
    return false;
  }

  const student = await AccountIdentity.findById(studentUserId).select("email name role").lean();

  if (
    !student ||
    student.role !== "advising-student" ||
    !student.email ||
    !student.email.toLowerCase().endsWith("@student.guc.edu.eg")
  ) {
    return false;
  }

  const result = await ProbationWarningOutbox.updateOne(
    {
      studentUserId,
      academicTermId,
    },
    {
      $setOnInsert: {
        studentUserId,
        academicTermId,
        recipientEmail: student.email,
        fullName: student.name ?? "",
        status: "pending",
      },
    },
    { upsert: true },
  );

  return result.upsertedCount === 1;
}

export async function recordSemesterAcademicStanding(
  studentUserId: string,
  academicTermId: string,
  academicStanding: "good-academic-standing" | "probation",
): Promise<boolean> {
  const term = await AcademicTerm.findById(academicTermId).lean();

  if (!term) {
    throw new Error("Academic term not found.");
  }

  if (term.season === "summer") {
    throw new Error("Academic standing cannot be recorded for summer terms.");
  }

  if (term.endsAt.getTime() > Date.now()) {
    throw new Error("Academic standing cannot be recorded before the term ends.");
  }

  const student = await AccountIdentity.findById(studentUserId).select("role").lean();

  if (!student || (student.role !== "advising-student" && student.role !== "normal-student")) {
    throw new Error("Student not found.");
  }

  const existingRecord = await AcademicStandingHistory.findOne({
    studentUserId,
    academicTermId,
  }).lean();

  if (existingRecord && existingRecord.academicStanding !== academicStanding) {
    throw new Error("Academic standing has already been recorded differently for this semester.");
  }

  await AcademicStandingHistory.updateOne(
    {
      studentUserId,
      academicTermId,
    },
    {
      $setOnInsert: {
        studentUserId,
        academicTermId,
        academicStanding,
      },
    },
    { upsert: true },
  );

  return queueProbationWarning(studentUserId, academicTermId);
}
