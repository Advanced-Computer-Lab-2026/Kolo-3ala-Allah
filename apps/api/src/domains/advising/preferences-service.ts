import { getScheduleStudent } from "../accounts/service.js";
import { getAcademicTerm, isBeforeTermDeadline } from "../terms/service.js";
import { getPublishedPreferenceGroups } from "../offerings/service.js";
import { SchedulingPreferences } from "./preferences-model.js";
import {
  schedulingPreferencesInputSchema,
  schedulingPreferenceSchema,
  type SchedulingPreferencesInput,
  type SchedulingPreferencesView,
} from "./preferences-contract.js";

export class SchedulingPreferencesError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}
type Actor = { id: string; role: string };
export function createSchedulingPreferencesService(
  dependencies = {
    getStudent: getScheduleStudent,
    getTerm: getAcademicTerm,
    getGroups: getPublishedPreferenceGroups,
    model: SchedulingPreferences,
    now: () => new Date(),
  },
) {
  async function context(actor: Actor) {
    if (actor.role !== "advising-student")
      throw new SchedulingPreferencesError(
        403,
        "Only advising students can manage scheduling preferences.",
      );
    const student = await dependencies.getStudent(actor.id);
    if (!student || student.studentType !== "advising-student")
      throw new SchedulingPreferencesError(403, "Advising student required.");
    const term = student.currentAcademicTermId
      ? await dependencies.getTerm(student.currentAcademicTermId)
      : null;
    if (!term)
      throw new SchedulingPreferencesError(
        404,
        "Your current academic term is unavailable. Contact your advisor.",
      );
    const groups = await dependencies.getGroups(
      student.currentAcademicTermId!,
      student.major,
      student.currentSemester,
    );
    return {
      term,
      groups,
      filter: { studentUserId: actor.id, academicTermId: student.currentAcademicTermId! },
    };
  }
  type Context = Awaited<ReturnType<typeof context>>;
  type Record = NonNullable<Awaited<ReturnType<typeof dependencies.model.findOne>>>;
  function view({ term, groups }: Context, record: Record | null): SchedulingPreferencesView {
    return {
      academicTerm: {
        id: term._id.toString(),
        name: term.name,
        advisingDeadline: term.advisingDeadline.toISOString(),
        timezone: "Africa/Cairo",
      },
      revision: record?.revision ?? 0,
      preferences: (record?.preferences ?? []).map((entry) => {
        // Return only the fields belonging to the preference variant.
        const { kind, direction, day, startTime, endTime, offeringId, component, groupNumber } =
          entry;
        const data =
          kind === "day"
            ? { kind, direction, day }
            : kind === "day-off"
              ? { kind, day }
              : kind === "time"
                ? { kind, direction, day, startTime, endTime }
                : { kind, offeringId, component, groupNumber };
        return schedulingPreferenceSchema.parse(data);
      }),
      note: record?.note ?? "",
      updatedAt: record?.updatedAt?.toISOString() ?? null,
      canEdit: isBeforeTermDeadline(term, "advising", dependencies.now()),
      groups,
    };
  }
  return {
    async get(actor: Actor) {
      const ctx = await context(actor);
      return view(ctx, await dependencies.model.findOne(ctx.filter));
    },
    async getForStudent(actor: Actor, studentId: string) {
      if (actor.role !== "advisor" && actor.role !== "coordinator")
        throw new SchedulingPreferencesError(
          403,
          "Only advisors and coordinators can view student scheduling preferences.",
        );
      const student = await dependencies.getStudent(studentId);
      if (!student || student.studentType !== "advising-student")
        throw new SchedulingPreferencesError(404, "Advising student not found.");
      const term = student.currentAcademicTermId
        ? await dependencies.getTerm(student.currentAcademicTermId)
        : null;
      if (!term)
        throw new SchedulingPreferencesError(404, "Student current academic term is unavailable.");
      const groups = await dependencies.getGroups(
        student.currentAcademicTermId!,
        student.major,
        student.currentSemester,
      );
      const filter = { studentUserId: studentId, academicTermId: student.currentAcademicTermId! };
      return view({ term, groups, filter }, await dependencies.model.findOne(filter));
    },
    async save(actor: Actor, input: SchedulingPreferencesInput) {
      const parsed = schedulingPreferencesInputSchema.safeParse(input);
      if (!parsed.success)
        throw new SchedulingPreferencesError(
          400,
          parsed.error.issues[0]?.message ?? "Invalid preferences.",
        );
      const validated = parsed.data;
      const ctx = await context(actor);
      if (ctx.filter.academicTermId !== validated.academicTermId)
        throw new SchedulingPreferencesError(
          409,
          "Your current academic term changed. Reload before saving.",
        );
      if (!isBeforeTermDeadline(ctx.term, "advising", dependencies.now()))
        throw new SchedulingPreferencesError(
          403,
          "The advising deadline for this term has passed.",
        );
      for (const preference of validated.preferences) {
        if (
          preference.kind === "group" &&
          !ctx.groups.some(
            (group) =>
              group.offeringId === preference.offeringId &&
              group.component === preference.component &&
              group.groupNumber === preference.groupNumber,
          )
        )
          throw new SchedulingPreferencesError(
            400,
            "Choose a group from a published offering available to your major and semester.",
          );
      }
      // One document per student and term: conditional revision updates avoid lost edits.
      const changes = { preferences: validated.preferences, note: validated.note };
      try {
        const record =
          validated.revision === 0
            ? await dependencies.model.create({ ...ctx.filter, ...changes, revision: 1 })
            : await dependencies.model.findOneAndUpdate(
                { ...ctx.filter, revision: validated.revision },
                { $set: changes, $inc: { revision: 1 } },
                { returnDocument: "after", runValidators: true },
              );
        if (!record)
          throw new SchedulingPreferencesError(
            409,
            "Your preferences changed in another session. Reload before saving.",
          );
        // Preferences never modify assignments, capacity, or academic approvals.
        return view(ctx, record);
      } catch (error) {
        if ((error as { code?: number }).code === 11000)
          throw new SchedulingPreferencesError(
            409,
            "Your preferences changed in another session. Reload before saving.",
          );
        throw error;
      }
    },
  };
}
export const schedulingPreferencesService = createSchedulingPreferencesService();
