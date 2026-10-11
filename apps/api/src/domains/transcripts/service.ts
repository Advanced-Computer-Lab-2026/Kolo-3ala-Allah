import type { CurrentAccount } from "../accounts/service.js";
import { getScheduleStudent } from "../accounts/service.js";
import { getCoursesByCodes } from "../courses/service.js";
import { getAcademicTermReferences } from "../terms/public-lookups.js";
import { CourseAttemptResult, StudentTermAttendance } from "./model.js";
import type { Transcript } from "./contract.js";
import { generateTranscriptPdf } from "./pdf.js";

type TranscriptMakeup = Transcript["courses"][number]["makeups"][number];

export class TranscriptAccessError extends Error {
  constructor(
    public readonly status: 403 | 404,
    message: string,
  ) {
    super(message);
  }
}

export function createTranscriptService(
  deps = {
    getStudent: getScheduleStudent,
    getAttendance: async (studentUserId: string) =>
      StudentTermAttendance.find({ studentUserId }).lean(),
    getTerms: getAcademicTermReferences,
    getResults: async (studentUserId: string, ids: string[]) =>
      CourseAttemptResult.find({ studentUserId, academicTermId: { $in: ids } }).lean(),
    getCourses: getCoursesByCodes,
  },
) {
  async function authorizedStudent(caller: CurrentAccount, studentId: string) {
    if (
      caller.role === "administrator" ||
      caller.role === "normal-student" ||
      (caller.role === "advising-student" && caller.id !== studentId)
    )
      throw new TranscriptAccessError(403, "Transcript access denied.");
    const student = await deps.getStudent(studentId);
    if (!student) throw new TranscriptAccessError(404, "Student not found.");
    if (caller.role === "advisor" && student.studentType !== "advising-student")
      throw new TranscriptAccessError(403, "Transcript access denied.");
    return student;
  }

  async function attendedTerms(studentId: string) {
    const attendance = await deps.getAttendance(studentId);
    return deps.getTerms(attendance.map((record) => record.academicTermId));
  }

  const service = {
    async listAcademicYears(caller: CurrentAccount, studentId: string) {
      const student = await authorizedStudent(caller, studentId);
      const terms = await attendedTerms(student.id);
      return [...new Set(terms.map((term) => term.academicYear))].sort().reverse();
    },
    async getTranscript(
      caller: CurrentAccount,
      studentId: string,
      academicYear: string,
    ): Promise<Transcript> {
      const student = await authorizedStudent(caller, studentId);
      const terms = (await attendedTerms(student.id)).filter(
        (term) => term.academicYear === academicYear,
      );
      if (terms.length === 0)
        throw new TranscriptAccessError(404, "Attended academic year not found.");
      const termIds = terms.map((term) => term.id);
      const results = await deps.getResults(student.id, termIds);
      const courses = await deps.getCourses([
        ...new Set(results.map((result) => result.courseCode)),
      ]);
      const courseByCode = new Map(courses.map((course) => [course.code, course]));
      const termById = new Map(terms.map((term) => [term.id, term]));
      const rows: Transcript["courses"] = results.flatMap((result) => {
        const term = termById.get(result.academicTermId);
        if (!term) return [];
        const course = courseByCode.get(result.courseCode);
        return [
          {
            id: result._id.toString(),
            term: {
              id: term.id,
              name: term.name,
              season: term.season,
            },
            courseCode: result.courseCode,
            courseName: course?.name ?? result.courseCode,
            creditHours: course?.creditHours ?? null,
            result: result.result ?? null,
            makeups: result.makeups
              .map(
                (makeup: {
                  attempt: "first" | "second";
                  examinationDate: Date;
                  result: string;
                }) => ({
                  attempt: makeup.attempt,
                  examinationDate: makeup.examinationDate.toISOString(),
                  result: makeup.result,
                }),
              )
              .sort(
                (a: TranscriptMakeup, b: TranscriptMakeup) =>
                  (a.attempt === "first" ? -1 : 1) - (b.attempt === "first" ? -1 : 1),
              ),
          },
        ];
      });
      const seasonOrder = { winter: 0, spring: 1, summer: 2 };
      rows.sort(
        (a, b) =>
          seasonOrder[a.term.season] - seasonOrder[b.term.season] ||
          a.courseCode.localeCompare(b.courseCode),
      );
      return {
        academicYear,
        student: { id: student.id, fullName: student.fullName, studentId: student.studentId },
        courses: rows,
      };
    },
    async getTranscriptPdf(
      caller: CurrentAccount,
      studentId: string,
      academicYear: string,
    ): Promise<Buffer> {
      const transcript = await service.getTranscript(caller, studentId, academicYear);
      return generateTranscriptPdf(transcript);
    },
  };
  return service;
}

export const transcriptService = createTranscriptService();
