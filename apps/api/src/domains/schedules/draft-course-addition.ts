import { getEligibleCourses, getScheduleStudent, getStudentProfile } from "../accounts/service.js";
import { calculateCreditHourAllowance } from "../accounts/academic-policy.js";
import { maximumTotalHours } from "../finance/extra-credit-hours.js";
import { ExtraHoursRequest } from "../finance/model.js";
import { hasAcceptedGraduationPlan } from "../graduation/service.js";
import { getCoursesByCodes } from "../courses/service.js";
import { getMandatoryCourseCandidates, normalizeCourseCode } from "../advising/service.js";
import {
  getTermOfferings,
  getPublishedOfferingForStudent,
  moveScheduleGroupSeats,
  OfferingScheduleCapacityError,
  withOfferingMutation,
} from "../offerings/service.js";
import { calendarService } from "./calendar-service.js";
import { ScheduleWorkflow, StudentSchedule } from "./model.js";
import { canViewScheduleStudent, scheduleStage } from "./visibility.js";
import type { WeeklySchedule } from "./calendar-contract.js";

export class DraftCourseAdditionError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "DraftCourseAdditionError";
  }
}

export async function getAdvisingDraftCourseSlots(
  actor: { id: string; role: string },
  studentUserId: string,
  courseCode: string,
) {
  if (!actorCanEdit(actor))
    throw new DraftCourseAdditionError("Advisor or Coordinator access required.", 403);

  const student = await getScheduleStudent(studentUserId);
  if (!student) throw new DraftCourseAdditionError("Advising student not found.", 404);
  if (student.studentType !== "advising-student")
    throw new DraftCourseAdditionError("Only an advising student's draft can be viewed.", 400);
  if (!canViewScheduleStudent(actor.role, actor.id, student.id, student.studentType))
    throw new DraftCourseAdditionError(
      "This student's schedule is outside your permitted scope.",
      403,
    );
  if (!student.currentAcademicTermId || !student.major || !student.currentSemester)
    throw new DraftCourseAdditionError("The student's term or academic group is unavailable.", 404);

  const normalizedCode = normalizeCourseCode(courseCode);
  if (!normalizedCode) throw new DraftCourseAdditionError("Course code is required.", 400);

  const academicTermId = student.currentAcademicTermId;
  const [schedule, workflow] = await Promise.all([
    StudentSchedule.findOne({ studentUserId: student.id, academicTermId }).lean(),
    ScheduleWorkflow.findOne({ studentUserId: student.id, academicTermId }).lean(),
  ]);
  if (!schedule)
    throw new DraftCourseAdditionError("No draft schedule exists for this advising student.", 404);
  const stage = scheduleStage(
    schedule.kind,
    schedule._id.toString(),
    schedule.revision,
    workflow?.actions ?? [],
  );
  if (schedule.kind !== "advising" || stage !== "draft")
    throw new DraftCourseAdditionError("Only a draft advising schedule can be viewed.", 409);
  const chosenCode = [
    ...schedule.assignments.map((assignment) => assignment.courseCode),
    ...schedule.requiredCourseCodes,
  ].find((code) => normalizeCourseCode(code) === normalizedCode);
  if (!chosenCode)
    throw new DraftCourseAdditionError(
      "Choose a course already on the student's draft schedule.",
      409,
    );

  const offering = await getPublishedOfferingForStudent(
    academicTermId,
    chosenCode,
    student.major,
    student.currentSemester,
  );
  if (!offering)
    throw new DraftCourseAdditionError(
      "No published offering is available for this course in the selected term.",
      404,
    );
  return offering;
}

function actorCanEdit(actor: { id: string; role: string }) {
  return actor.role === "advisor" || actor.role === "coordinator";
}

function validateBachelorProjectAdditionalCourses(
  existingCourses: { courseType: string; name: string }[],
  newCourse: { courseType: string; name: string },
) {
  const allowedHumanities = [
    "german",
    "seminar",
    "introduction to management",
    "project management",
  ];

  const allCourses = [...existingCourses, newCourse];

  if (allCourses.length > 4) {
    throw new DraftCourseAdditionError(
      "Bachelor project students may take a maximum of four additional courses.",
      409,
    );
  }

  const coreCount = allCourses.filter((course) => course.courseType === "core").length;
  const humanities = allCourses.filter((course) => course.courseType === "huma");

  if (coreCount > 2) {
    throw new DraftCourseAdditionError(
      "Bachelor project students may take a maximum of two core courses.",
      409,
    );
  }

  if (humanities.length > 2) {
    throw new DraftCourseAdditionError(
      "Bachelor project students may take a maximum of two humanities courses.",
      409,
    );
  }

  for (const course of humanities) {
    const name = course.name.toLowerCase().trim();

    if (!allowedHumanities.some((allowed) => name.includes(allowed))) {
      throw new DraftCourseAdditionError(
        "This humanities course is not permitted alongside the bachelor project.",
        409,
      );
    }
  }

  if (allCourses.some((course) => course.courseType === "elective")) {
    throw new DraftCourseAdditionError(
      "Elective courses are not permitted as bachelor-project additional courses.",
      409,
    );
  }
}

type AdditionSlot = {
  id: string;
  component: string;
  groupNumber: string;
  sessionNumber: number;
  day: number;
  startTime: string;
  endTime: string;
  assignedStudentCount: number;
  maximumCapacity: number;
};

export async function listEligibleAdvisingDraftCourses(
  actor: { id: string; role: string },
  studentUserId: string,
) {
  if (!actorCanEdit(actor))
    throw new DraftCourseAdditionError("Advisor or Coordinator access required.", 403);

  const student = await getScheduleStudent(studentUserId);

  if (!student) throw new DraftCourseAdditionError("Advising student not found.", 404);

  if (student.studentType !== "advising-student")
    throw new DraftCourseAdditionError(
      "Only an advising student's draft schedule can be viewed.",
      400,
    );

  if (!canViewScheduleStudent(actor.role, actor.id, student.id, student.studentType))
    throw new DraftCourseAdditionError(
      "This student's schedule is outside your permitted scope.",
      403,
    );

  if (!student.currentAcademicTermId)
    throw new DraftCourseAdditionError(
      "No current academic term is assigned to this student.",
      404,
    );

  const schedule = await StudentSchedule.findOne({
    studentUserId: student.id,
    academicTermId: student.currentAcademicTermId,
  }).lean();

  if (!schedule)
    throw new DraftCourseAdditionError("No draft schedule exists for this advising student.", 404);

  const workflow = await ScheduleWorkflow.findOne({
    studentUserId: student.id,
    academicTermId: student.currentAcademicTermId,
  }).lean();

  const stage = scheduleStage(
    schedule.kind,
    schedule._id.toString(),
    schedule.revision,
    workflow?.actions ?? [],
  );

  if (schedule.kind !== "advising" || stage !== "draft")
    throw new DraftCourseAdditionError("Only a draft advising schedule can be changed.", 409);

  const [eligible, mandatory] = await Promise.all([
    getEligibleCourses(student.id, student.currentAcademicTermId),
    getMandatoryCourseCandidates(student.id),
  ]);

  const mandatoryCodes = new Set(
    (mandatory?.candidates ?? []).map((candidate) => normalizeCourseCode(candidate.courseCode)),
  );

  const draftCodes = new Set(
    [
      ...schedule.assignments.map((assignment) => assignment.courseCode),
      ...schedule.requiredCourseCodes,
    ].map(normalizeCourseCode),
  );

  const remainingMandatory = [...mandatoryCodes].filter((code) => !draftCodes.has(code));

  if (remainingMandatory.length > 0) {
    return [];
  }

  return eligible.filter(
    (course) =>
      !mandatoryCodes.has(normalizeCourseCode(course.code)) &&
      !draftCodes.has(normalizeCourseCode(course.code)),
  );
}

export async function addAdvisingDraftCourse(
  actor: { id: string; role: string },
  studentUserId: string,
  courseCode: string,
  expectedRevision: number,
  mandatoryMode = false,
): Promise<WeeklySchedule> {
  if (!actorCanEdit(actor))
    throw new DraftCourseAdditionError("Advisor or Coordinator access required.", 403);

  const student = await getScheduleStudent(studentUserId);

  if (!student) throw new DraftCourseAdditionError("Advising student not found.", 404);

  if (student.studentType !== "advising-student")
    throw new DraftCourseAdditionError(
      "Only an advising student can have a draft course added.",
      400,
    );

  if (!canViewScheduleStudent(actor.role, actor.id, student.id, student.studentType))
    throw new DraftCourseAdditionError(
      "This student's schedule is outside your permitted scope.",
      403,
    );

  if (!student.currentAcademicTermId)
    throw new DraftCourseAdditionError("No draft schedule exists for this advising student.", 404);

  const academicTermId = student.currentAcademicTermId;
  const target = normalizeCourseCode(courseCode);

  if (!target) throw new DraftCourseAdditionError("Course code is required.", 400);

  if (!Number.isInteger(expectedRevision) || expectedRevision < 1)
    throw new DraftCourseAdditionError("Invalid schedule revision.", 400);

  await withOfferingMutation(academicTermId, async (session) => {
    const [schedule, workflow, eligible, mandatory, profile] = await Promise.all([
      StudentSchedule.findOne({
        studentUserId: student.id,
        academicTermId,
      }).session(session),
      ScheduleWorkflow.findOne({
        studentUserId: student.id,
        academicTermId,
      })
        .session(session)
        .lean(),
      getEligibleCourses(student.id, academicTermId),
      getMandatoryCourseCandidates(student.id),
      getStudentProfile(student.id),
    ]);

    if (!schedule)
      throw new DraftCourseAdditionError(
        "No draft schedule exists for this advising student.",
        404,
      );

    const stage = scheduleStage(
      schedule.kind,
      schedule._id.toString(),
      schedule.revision,
      workflow?.actions ?? [],
    );

    if (schedule.kind !== "advising" || stage !== "draft")
      throw new DraftCourseAdditionError("Only a draft advising schedule can be changed.", 409);

    if (schedule.revision !== expectedRevision)
      throw new DraftCourseAdditionError(
        "This draft schedule changed. Refresh it and try again.",
        409,
      );

    const existingCodes = new Set([
      ...schedule.assignments.map((assignment) => normalizeCourseCode(assignment.courseCode)),
      ...schedule.requiredCourseCodes.map(normalizeCourseCode),
    ]);

    if (existingCodes.has(target))
      throw new DraftCourseAdditionError(
        "This course is already on the student's draft schedule.",
        409,
      );

    const mandatoryCandidates = mandatory?.candidates ?? [];

    const mandatoryCourse = mandatoryCandidates.find(
      (candidate) => normalizeCourseCode(candidate.courseCode) === target,
    );

    if (mandatoryMode && !mandatoryCourse)
      throw new DraftCourseAdditionError(
        "This course is not mandatory for the advising student.",
        409,
      );

    if (!mandatoryMode && mandatoryCourse)
      throw new DraftCourseAdditionError(
        "Mandatory courses must be added through the mandatory-course action.",
        409,
      );

    if (!mandatoryMode) {
      const remainingMandatory = mandatoryCandidates.filter(
        (candidate) => !existingCodes.has(normalizeCourseCode(candidate.courseCode)),
      );

      if (remainingMandatory.length > 0)
        throw new DraftCourseAdditionError(
          "All mandatory courses must be selected before adding other courses.",
          409,
        );
    }

    const eligibleCourse = eligible.find((course) => normalizeCourseCode(course.code) === target);

    if (!mandatoryMode && !eligibleCourse)
      throw new DraftCourseAdditionError(
        "This course is not eligible for the student's selected term.",
        409,
      );

    const [course] = await getCoursesByCodes(
      [mandatoryMode ? target : eligibleCourse!.code],
      session,
    );

    if (!course)
      throw new DraftCourseAdditionError("The course was not found in the catalogue.", 404);

    const canonicalCode = course.code.trim().replace(/\s+/g, " ");

    const existingCourseCodes = [
      ...new Set([
        ...schedule.assignments.map((assignment) => assignment.courseCode),
        ...schedule.requiredCourseCodes,
      ]),
    ];

    const existingCourses = await getCoursesByCodes(existingCourseCodes, session);

    if (schedule.bachelorProject?.selectedTerm) {
      const mandatoryCodes = new Set(
        (mandatory?.candidates ?? []).map((candidate) => normalizeCourseCode(candidate.courseCode)),
      );

      const additionalCourses = existingCourses.filter(
        (existingCourse) => !mandatoryCodes.has(normalizeCourseCode(existingCourse.code)),
      );

      if (!mandatoryCodes.has(normalizeCourseCode(course.code))) {
        validateBachelorProjectAdditionalCourses(additionalCourses, course);
      }
    }

    const existingCourseMap = new Map(
      existingCourses.map((item) => [normalizeCourseCode(item.code), item]),
    );

    let currentCreditHours = 0;

    for (const code of existingCodes) {
      const existingCourse = existingCourseMap.get(code);

      if (!existingCourse)
        throw new DraftCourseAdditionError(
          "A scheduled course could not be found in the catalogue.",
          409,
        );

      if (existingCourse.creditHours == null)
        throw new DraftCourseAdditionError("A scheduled course has no defined credit hours.", 409);

      currentCreditHours += existingCourse.creditHours;
    }

    if (!profile)
      throw new DraftCourseAdditionError("Student academic profile was not found.", 404);

    const allowance = calculateCreditHourAllowance(
      profile.currentSemester,
      profile.academicStanding,
    );

    if (!allowance)
      throw new DraftCourseAdditionError(
        "The student's standard credit-hour allowance is unavailable.",
        409,
      );

    if (course.creditHours == null)
      throw new DraftCourseAdditionError("The selected course has no defined credit hours.", 409);

    const nextCreditHours = currentCreditHours + course.creditHours;

    const isBachelorProjectExtraCourse =
      Boolean(schedule.bachelorProject?.selectedTerm) && !mandatoryMode;

    if (nextCreditHours > allowance.allowedHours || isBachelorProjectExtraCourse) {
      const graduatingWithinOneYear = await hasAcceptedGraduationPlan(student.id);

      const limit = maximumTotalHours({
        semester: profile.currentSemester,
        standing: profile.academicStanding,
        graduatingWithinOneYear,
      });

      if ("blockedReason" in limit) throw new DraftCourseAdditionError(limit.blockedReason, 409);

      if (nextCreditHours > limit.maximumTotalHours)
        throw new DraftCourseAdditionError(
          "Adding this course exceeds the maximum permitted credit hours.",
          409,
        );

      const settledRequests = await ExtraHoursRequest.find({
        studentUserId: student.id,
        academicTermId,
        status: { $in: ["paid", "deferred"] },
      })
        .session(session)
        .lean();

      const covered = settledRequests.some((request) =>
        request.courses.some(
          (item) =>
            normalizeCourseCode(item.courseCode) === target &&
            item.creditHours === course.creditHours,
        ),
      );

      if (!covered)
        throw new DraftCourseAdditionError(
          "Extra credit hours require an approved request with a completed payment choice for this course.",
          409,
        );
    }

    const offerings = await getTermOfferings(
      academicTermId,
      [canonicalCode, ...schedule.assignments.map((a) => a.courseCode)],
      session,
    );

    const offering = offerings.find(
      (item) => normalizeCourseCode(item.courseCode) === target && item.published,
    );

    if (!offering)
      throw new DraftCourseAdditionError(
        "No published offering is available for this course in the selected term.",
        404,
      );

    const required = course.requiredSessions ?? {
      lecture: 0,
      tutorial: 0,
      lab: 0,
    };

    const targetSlots = new Map<string, AdditionSlot[]>();

    for (const slot of offering.slots) {
      if (slot.assignedStudentCount >= slot.maximumCapacity) continue;

      const slots = targetSlots.get(slot.groupNumber) ?? [];
      slots.push(slot as AdditionSlot);
      targetSlots.set(slot.groupNumber, slots);
    }

    let selected: AdditionSlot[] = [];

    const groups = [...new Set(offering.slots.map((slot) => slot.groupNumber))].sort();

    for (const group of groups) {
      const groupSlots = targetSlots.get(group) ?? [];
      const candidate: AdditionSlot[] = [];
      let complete = true;

      for (const component of ["lecture", "tutorial", "lab"] as const) {
        const count = required[component] ?? 0;

        const componentSlots = groupSlots.filter((slot) => slot.component === component);

        const bySession = new Map<number, AdditionSlot>();

        for (const slot of componentSlots)
          if (
            slot.sessionNumber >= 1 &&
            (!bySession.has(slot.sessionNumber) ||
              slot.day < bySession.get(slot.sessionNumber)!.day)
          )
            bySession.set(slot.sessionNumber, slot);

        for (let sessionNumber = 1; sessionNumber <= count; sessionNumber++) {
          const slot = bySession.get(sessionNumber);

          if (!slot) {
            complete = false;
            break;
          }

          candidate.push(slot);
        }

        if (!complete) break;
      }

      if (!complete) continue;

      selected = candidate;
      break;
    }

    if (!selected.length && required.lecture + required.tutorial + required.lab > 0)
      throw new DraftCourseAdditionError(
        "No available teaching group has all required sessions for this course.",
        409,
      );

    const nextAssignments = [
      ...schedule.assignments.map((assignment) => ({
        courseCode: assignment.courseCode,
        offeringRevision: assignment.offeringRevision,
        slotIds: [...assignment.slotIds],
      })),
      {
        courseCode: canonicalCode,
        offeringRevision: offering.revision,
        slotIds: selected.map((slot) => slot.id),
      },
    ];

    const nextRequired = [...schedule.requiredCourseCodes, canonicalCode];

    try {
      await moveScheduleGroupSeats({
        academicTermId,
        from: schedule.assignments,
        to: nextAssignments,
        session,
      });
    } catch (error) {
      if (error instanceof OfferingScheduleCapacityError)
        throw new DraftCourseAdditionError(error.message, 409);

      throw error;
    }

    const updated = await StudentSchedule.findOneAndUpdate(
      {
        _id: schedule._id,
        revision: expectedRevision,
      },
      {
        $set: {
          revision: expectedRevision + 1,
          assignments: nextAssignments,
          requiredCourseCodes: nextRequired,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
        session,
      },
    );

    if (!updated)
      throw new DraftCourseAdditionError(
        "This draft schedule changed. Refresh it and try again.",
        409,
      );
  });

  return calendarService.getWeeklySchedule(
    {
      id: actor.id,
      role: actor.role === "coordinator" ? "coordinator" : "advisor",
      name: "",
      email: "",
    },
    student.id,
  );
}

export async function addMandatoryAdvisingDraftCourse(
  actor: { id: string; role: string },
  studentUserId: string,
  courseCode: string,
  expectedRevision: number,
): Promise<WeeklySchedule> {
  return addAdvisingDraftCourse(actor, studentUserId, courseCode, expectedRevision, true);
}
