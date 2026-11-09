import { getScheduleStudent, getStudentProfile } from "../accounts/service.js";
import { calculateBachelorProjectEligibility } from "../accounts/academic-policy.js";
import { withOfferingMutation } from "../offerings/service.js";
import { calendarService } from "./calendar-service.js";
import { ScheduleWorkflow, StudentSchedule } from "./model.js";
import { canViewScheduleStudent } from "./visibility.js";

export class BachelorProjectError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "BachelorProjectError";
  }
}

export async function addBachelorProjectToAdvisingSchedule(
  actor: { id: string; role: string },
  studentUserId: string,
  selectedTerm: "winter" | "spring",
  expectedRevision: number,
) {
  if (actor.role !== "advisor" && actor.role !== "coordinator") {
    throw new BachelorProjectError("Advisor or Coordinator access required.", 403);
  }

  if (selectedTerm !== "winter" && selectedTerm !== "spring") {
    throw new BachelorProjectError("Select Winter or Spring.", 400);
  }

  if (!Number.isInteger(expectedRevision) || expectedRevision < 1) {
    throw new BachelorProjectError("A valid schedule revision is required.", 400);
  }

  const student = await getScheduleStudent(studentUserId);

  if (!student || student.studentType !== "advising-student") {
    throw new BachelorProjectError("Advising student not found.", 404);
  }

  if (!canViewScheduleStudent(actor.role, actor.id, student.id, student.studentType)) {
    throw new BachelorProjectError("This student's schedule is outside your permitted scope.", 403);
  }

  if (!student.currentAcademicTermId) {
    throw new BachelorProjectError("Student has no current academic term.", 404);
  }

  const profile = await getStudentProfile(student.id);

  if (!profile) {
    throw new BachelorProjectError("Student academic profile not found.", 404);
  }

  const eligibility = calculateBachelorProjectEligibility(
    profile.major,
    profile.completedCourses ?? [],
  );

  if (!eligibility?.eligible) {
    throw new BachelorProjectError(
      "Student has not completed all required courses for the bachelor project.",
      409,
    );
  }

  const academicTermId = student.currentAcademicTermId;

  await withOfferingMutation(academicTermId, async (session) => {
    const schedule = await StudentSchedule.findOne({
      studentUserId: student.id,
      academicTermId,
      kind: "advising",
    }).session(session);

    if (!schedule) {
      throw new BachelorProjectError("Create the student's advising draft schedule first.", 404);
    }

    if (schedule.revision !== expectedRevision) {
      throw new BachelorProjectError(
        "Schedule revision changed. Refresh before trying again.",
        409,
      );
    }

    if (schedule.bachelorProject?.selectedTerm) {
      throw new BachelorProjectError(
        "Bachelor project has already been added to this schedule.",
        409,
      );
    }

    schedule.bachelorProject = {
      selectedTerm,
      addedBy: actor.id,
      addedAt: new Date(),
    };

    schedule.revision += 1;
    schedule.validation = {
      revision: null,
      checkedAt: null,
      checkedBy: null,
      blockingIssues: ["Schedule must be revalidated after adding the bachelor project."],
    };

    await schedule.save({ session });

    await ScheduleWorkflow.findOneAndUpdate(
      {
        studentUserId: student.id,
        academicTermId,
      },
      {
        $push: {
          actions: {
            action: "draft",
            occurredAt: new Date(),
            actorUserId: actor.id,
            actorRole: actor.role as "advisor" | "coordinator",
            sourceId: schedule._id.toString(),
            revision: schedule.revision,
          },
        },
      },
      {
        upsert: true,
        session,
      },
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
