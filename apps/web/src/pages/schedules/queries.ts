import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../shared/api/client";
import type { paths } from "../../shared/api/schema";

export type StandardScheduleTemplate =
  paths["/api/schedules/standard-templates"]["get"]["responses"][200]["content"]["application/json"][number];
export type StandardScheduleTemplateUpdate = NonNullable<
  paths["/api/schedules/standard-templates"]["put"]["requestBody"]
>["content"]["application/json"];
export type StandardTemplateCreation = NonNullable<
  paths["/api/schedules/standard-templates"]["post"]["requestBody"]
>["content"]["application/json"];
export type TemplateCreationOptions =
  paths["/api/schedules/standard-templates/creation-options"]["get"]["responses"][200]["content"]["application/json"];
export type TemplateCreationScope = Pick<
  StandardTemplateCreation,
  "academicTermId" | "major" | "semester"
>;
export type StandardGroupAssignment = NonNullable<
  paths["/api/schedules/standard-group"]["put"]["requestBody"]
>["content"]["application/json"];

export function useTemplateCreationOptions(scope?: TemplateCreationScope, enabled = true) {
  return useQuery({
    queryKey: ["template-creation-options", scope?.academicTermId, scope?.major, scope?.semester],
    enabled,
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        "/api/schedules/standard-templates/creation-options",
        { params: { query: scope ?? {} } },
      );
      if (!data || !response.ok)
        throw new Error(error?.message ?? "Could not load template creation choices.");
      return data;
    },
  });
}

export function useCreateStandardScheduleTemplate() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (body: StandardTemplateCreation) => {
      const { data, error, response } = await apiClient.POST("/api/schedules/standard-templates", {
        body,
      });
      if (!data || !response.ok)
        throw new Error(error?.message ?? "Could not create this schedule template.");
      return data;
    },
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["standard-schedule-templates"] });
    },
  });
}

export type StudentScheduleView =
  paths["/api/schedules/my-schedule"]["get"]["responses"][200]["content"]["application/json"];
export type RegisteredCourse =
  paths["/api/schedules/my-schedule/courses/{courseCode}"]["get"]["responses"][200]["content"]["application/json"];
export type ScheduleSlot = NonNullable<RegisteredCourse["lecture"]>;

export async function fetchProcessedSchedule() {
  const { data, response } = await apiClient.GET("/api/schedules/me/export", { cache: "no-store" });
  if (!data || !response.ok)
    throw new Error(
      response.status === 409
        ? "Your schedule must be validated and processed before you can download or print it."
        : response.status === 403
          ? "Only students may export their own processed schedule."
          : "Could not load your processed schedule. Please try again.",
    );
  return data;
}

export function useProcessedSchedule() {
  return useQuery({
    queryKey: ["processed-schedule-export"],
    queryFn: fetchProcessedSchedule,
    retry: false,
    gcTime: 0,
  });
}

export function useMySchedule() {
  return useQuery({
    queryKey: ["my-schedule"],
    queryFn: async () => {
      const { data, response, error } = await apiClient.GET("/api/schedules/my-schedule");
      if (response.status === 403) {
        const body = typeof error === "object" && error !== null ? error : null;
        const message =
          body && "message" in body && typeof body.message === "string"
            ? body.message
            : "Your schedule draft is currently in progress and will become available once marked Ready for Student Review.";
        const code =
          body && "code" in body && typeof body.code === "string" ? body.code : "DRAFT_NOT_READY";
        const err = new Error(message) as Error & { code?: string; status?: number };
        err.code = code;
        err.status = 403;
        throw err;
      }
      if (!data || !response.ok) {
        throw new Error("Could not load your registered schedule. Please try again.");
      }
      return data;
    },
  });
}

export function useRegisteredCourseDetails(courseCode: string | null) {
  return useQuery({
    queryKey: ["my-course-details", courseCode],
    enabled: Boolean(courseCode),
    queryFn: async () => {
      if (!courseCode) return null;
      const { data, response } = await apiClient.GET(
        "/api/schedules/my-schedule/courses/{courseCode}",
        { params: { path: { courseCode } } },
      );
      if (!data || !response.ok) {
        throw new Error(`Could not load details for course ${courseCode}.`);
      }
      return data;
    },
  });
}

export function useStandardScheduleTemplates(enabled: boolean) {
  return useQuery({
    queryKey: ["standard-schedule-templates"],
    enabled,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/schedules/standard-templates");
      if (!data || !response.ok) throw new Error("Could not load standard schedule templates.");
      return data;
    },
  });
}

export function useUpdateStandardScheduleTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (update: StandardScheduleTemplateUpdate) => {
      const { data, response } = await apiClient.PUT("/api/schedules/standard-templates", {
        body: update,
      });
      if (!data || !response.ok)
        throw new Error("Could not update the standard schedule template.");
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["standard-schedule-templates"] });
    },
  });
}

export function useScheduleStudents(enabled: boolean) {
  return useQuery({
    queryKey: ["schedule-assignment-students"],
    enabled,
    queryFn: async () => {
      const { data, response } = await apiClient.GET("/api/schedules/students");
      if (!data || !response.ok)
        throw new Error("Could not load students for schedule assignment.");
      return data;
    },
  });
}

export function useAssignStandardScheduleGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: StandardGroupAssignment) => {
      const { data, error, response } = await apiClient.PUT("/api/schedules/standard-group", {
        body,
      });
      if (!data || !response.ok)
        throw new Error(error?.message ?? "Could not assign this standard schedule group.");
      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["schedule-assignment-students"] }),
        queryClient.invalidateQueries({ queryKey: ["my-schedule"] }),
        queryClient.invalidateQueries({ queryKey: ["weekly-schedule"] }),
      ]);
    },
  });
}

function removalMessage(error: unknown) {
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message
  )
    return error.message;
  return "Could not remove this course from the draft schedule.";
}

export function useRemoveAdvisingDraftCourse(studentId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { courseCode: string; expectedRevision: number }) => {
      if (!studentId) throw new Error("Select an advising student first.");
      const { data, error, response } = await apiClient.DELETE(
        "/api/schedules/students/{studentId}/draft-courses/{courseCode}",
        {
          params: { path: { studentId, courseCode: input.courseCode } },
          body: { expectedRevision: input.expectedRevision },
        },
      );
      if (!data || !response.ok) throw new Error(removalMessage(error));
      return data;
    },
    onSuccess: (schedule) => {
      queryClient.setQueryData(["weekly-schedule", studentId], schedule);
    },
  });
}

export function useEligibleAdvisingDraftCourses(studentId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["eligible-draft-courses", studentId],
    enabled: enabled && Boolean(studentId),
    queryFn: async () => {
      const { data, response } = await apiClient.GET(
        "/api/schedules/students/{studentId}/eligible-draft-courses",
        { params: { path: { studentId: studentId! } } },
      );
      if (!data || !response.ok)
        throw new Error("Could not load eligible courses. Please try again.");
      return data;
    },
  });
}

export function useAdvisingDraftCourseSlots(
  studentId: string | null,
  courseCode: string,
  scheduleRevision: number | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["advising-draft-course-slots", studentId, scheduleRevision, courseCode],
    enabled: enabled && Boolean(studentId) && Boolean(courseCode),
    queryFn: async () => {
      const { data, error, response } = await apiClient.GET(
        "/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots",
        { params: { path: { studentId: studentId!, courseCode } } },
      );
      if (!data || !response.ok)
        throw new Error(
          error && typeof error === "object" && "message" in error
            ? String(error.message)
            : "Could not load published course slots.",
        );
      return data;
    },
  });
}

export function useAddAdvisingDraftCourse(studentId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { courseCode: string; expectedRevision: number }) => {
      if (!studentId) throw new Error("Select an advising student first.");
      const { data, error, response } = await apiClient.POST(
        "/api/schedules/students/{studentId}/draft-courses",
        {
          params: { path: { studentId } },
          body: {
            courseCode: input.courseCode,
            expectedRevision: input.expectedRevision,
          },
        },
      );
      if (!data || !response.ok) {
        const message =
          error && typeof error === "object" && "message" in (error as object)
            ? String((error as { message?: unknown }).message ?? "")
            : "Could not add this course to the draft schedule.";
        throw new Error(message || "Could not add this course to the draft schedule.");
      }
      return data;
    },
    onSuccess: (schedule) => {
      queryClient.setQueryData(["weekly-schedule", studentId], schedule);
      queryClient.invalidateQueries({ queryKey: ["eligible-draft-courses", studentId] });
    },
  });
}

function creationErrorMessage(error: unknown) {
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message
  )
    return error.message;
  return "Could not create draft schedule for this advising student.";
}

export function useCreateAdvisingDraftSchedule(studentId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!studentId) throw new Error("Select an advising student first.");
      const { data, error, response } = await apiClient.POST(
        "/api/schedules/students/{studentId}/draft",
        {
          params: { path: { studentId } },
        },
      );
      if (!data || !response.ok) throw new Error(creationErrorMessage(error));
      return data;
    },
    onSuccess: (schedule) => {
      queryClient.setQueryData(["weekly-schedule", studentId], schedule);
      queryClient.invalidateQueries({ queryKey: ["weekly-schedule", studentId] });
      queryClient.invalidateQueries({ queryKey: ["advising-students"] });
    },
  });
}

function saveDraftErrorMessage(error: unknown) {
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message
  )
    return error.message;
  return "Could not save draft schedule for this advising student.";
}

export function useSaveAdvisingDraftSchedule(studentId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input?: { expectedRevision?: number }) => {
      if (!studentId) throw new Error("Select an advising student first.");
      const { data, error, response } = await apiClient.PUT(
        "/api/schedules/students/{studentId}/draft",
        {
          params: { path: { studentId } },
          body: input?.expectedRevision ? { expectedRevision: input.expectedRevision } : {},
        },
      );
      if (!data || !response.ok) throw new Error(saveDraftErrorMessage(error));
      return data;
    },
    onSuccess: (schedule) => {
      queryClient.setQueryData(["weekly-schedule", studentId], schedule);
      queryClient.invalidateQueries({ queryKey: ["weekly-schedule", studentId] });
      queryClient.invalidateQueries({ queryKey: ["advising-students"] });
    },
  });
}

export function useMarkAdvisingScheduleReady(studentId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { expectedRevision: number }) => {
      if (!studentId) throw new Error("Select an advising student first.");
      const { data, error, response } = await apiClient.POST(
        "/api/schedules/students/{studentId}/review-ready",
        {
          params: { path: { studentId } },
          body: input,
        },
      );
      if (!data || !response.ok)
        throw new Error(
          error && "message" in error
            ? String(error.message)
            : "Could not release this schedule for student review.",
        );
      return data;
    },
    onSuccess: async (schedule) => {
      queryClient.setQueryData(["weekly-schedule", studentId], schedule);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["weekly-schedule", studentId] }),
        queryClient.invalidateQueries({ queryKey: ["schedule-students"] }),
        queryClient.invalidateQueries({ queryKey: ["advising-students"] }),
      ]);
    },
  });
}

export function useProcessAdvisingSchedule(studentId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { expectedRevision: number }) => {
      if (!studentId) throw new Error("Select an advising student first.");
      const { data, error, response } = await apiClient.POST(
        "/api/schedules/students/{studentId}/process",
        {
          params: { path: { studentId } },
          body: input,
        },
      );
      if (!data || !response.ok)
        throw new Error(
          error && "message" in error
            ? String(error.message)
            : "Could not process this advising schedule.",
        );
      return data;
    },
    onSuccess: async (schedule) => {
      queryClient.setQueryData(["weekly-schedule", studentId], schedule);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["weekly-schedule", studentId] }),
        queryClient.invalidateQueries({ queryKey: ["schedule-students"] }),
        queryClient.invalidateQueries({ queryKey: ["advising-students"] }),
        queryClient.invalidateQueries({ queryKey: ["my-schedule"] }),
      ]);
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: ["weekly-schedule", studentId] });
    },
  });
}

export function useReopenAdvisingSchedule(studentId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { expectedRevision: number; reason: string }) => {
      if (!studentId) throw new Error("Select an advising student first.");
      const { data, error, response } = await apiClient.POST(
        "/api/schedules/students/{studentId}/reopen",
        {
          params: { path: { studentId } },
          body: input,
        },
      );
      if (!data || !response.ok)
        throw new Error(
          error && "message" in error
            ? String(error.message)
            : "Could not reopen this advising schedule.",
        );
      return data;
    },
    onSuccess: async (schedule) => {
      queryClient.setQueryData(["weekly-schedule", studentId], schedule);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["weekly-schedule", studentId] }),
        queryClient.invalidateQueries({ queryKey: ["schedule-students"] }),
        queryClient.invalidateQueries({ queryKey: ["advising-students"] }),
        queryClient.invalidateQueries({ queryKey: ["my-schedule"] }),
      ]);
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: ["weekly-schedule", studentId] });
    },
  });
}

export function useAssignAdvisingDraftCourseSlots(studentId: string | null, courseCode: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      body: NonNullable<
        paths["/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots"]["post"]["requestBody"]
      >["content"]["application/json"],
    ) => {
      const { data, error, response } = await apiClient.POST(
        "/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots",
        { params: { path: { studentId: studentId!, courseCode } }, body },
      );
      if (!data || !response.ok)
        throw new Error(
          error && "message" in error ? String(error.message) : "Could not assign course slots.",
        );
      return data;
    },
    onSuccess: (schedule) => {
      client.setQueryData(["weekly-schedule", studentId], schedule);
      void client.invalidateQueries({ queryKey: ["advising-draft-course-slots", studentId] });
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: ["advising-draft-course-slots", studentId] });
      void client.invalidateQueries({ queryKey: ["weekly-schedule", studentId] });
    },
  });
}

const timetableBuilderPath = "/api/schedules/students/{studentId}/draft-timetable-builder";
type TimetableBuilderPath = paths[typeof timetableBuilderPath];
type ApplyTimetable = TimetableBuilderPath["post"]["requestBody"]["content"]["application/json"];

export function useTimetableBuilderPreview(studentId: string, revision: number, open: boolean) {
  return useQuery({
    queryKey: ["timetable-builder-preview", studentId, revision],
    enabled: open,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data, error } = await apiClient.GET(timetableBuilderPath, {
        params: { path: { studentId } },
        signal,
        cache: "no-store",
      });
      if (!data)
        throw new Error(
          error && "message" in error ? error.message : "Could not build a timetable.",
        );
      return data;
    },
  });
}

export function useApplyTimetableBuilder(studentId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: ApplyTimetable) => {
      const { data, error } = await apiClient.POST(timetableBuilderPath, {
        params: { path: { studentId } },
        body,
      });
      if (!data)
        throw new Error(
          error && "message" in error ? error.message : "Could not apply the timetable.",
        );
      return data;
    },
    onSuccess: (schedule) => {
      client.setQueryData(["weekly-schedule", studentId], schedule);
      void client.invalidateQueries({ queryKey: ["advising-draft-course-slots", studentId] });
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: ["weekly-schedule", studentId] });
    },
  });
}

export function useChangeAdvisingDraftCourseSlots(studentId: string | null, courseCode: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      body: NonNullable<
        paths["/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots"]["put"]["requestBody"]
      >["content"]["application/json"],
    ) => {
      if (!studentId) throw new Error("Select an advising student first.");
      const { data, error, response } = await apiClient.PUT(
        "/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots",
        { params: { path: { studentId, courseCode } }, body },
      );
      if (!data || !response.ok)
        throw new Error(
          error && "message" in error ? String(error.message) : "Could not change course slots.",
        );
      return data;
    },
    onSuccess: (schedule) => {
      client.setQueryData(["weekly-schedule", studentId], schedule);
      void client.invalidateQueries({ queryKey: ["advising-draft-course-slots", studentId] });
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: ["advising-draft-course-slots", studentId] });
      void client.invalidateQueries({ queryKey: ["weekly-schedule", studentId] });
    },
  });
}

export function useRemoveAdvisingDraftCourseSlot(studentId: string | null, courseCode: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: NonNullable<
        paths["/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots/{component}"]["delete"]["requestBody"]
      >["content"]["application/json"] & {
        component: paths["/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots/{component}"]["delete"]["parameters"]["path"]["component"];
      },
    ) => {
      if (!studentId) throw new Error("Select an advising student first.");
      const { data, error, response } = await apiClient.DELETE(
        "/api/schedules/students/{studentId}/draft-courses/{courseCode}/slots/{component}",
        {
          params: { path: { studentId, courseCode, component: input.component } },
          body: {
            expectedRevision: input.expectedRevision,
            offeringRevision: input.offeringRevision,
          },
        },
      );
      if (!data || !response.ok)
        throw new Error(
          error && "message" in error
            ? String(error.message)
            : "Could not remove the assigned group.",
        );
      return data;
    },
    onSuccess: (schedule) => {
      client.setQueryData(["weekly-schedule", studentId], schedule);
      void client.invalidateQueries({ queryKey: ["advising-draft-course-slots", studentId] });
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: ["advising-draft-course-slots", studentId] });
      void client.invalidateQueries({ queryKey: ["weekly-schedule", studentId] });
    },
  });
}

export function useAddBachelorProject(studentId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { selectedTerm: "winter" | "spring"; expectedRevision: number }) => {
      if (!studentId) throw new Error("Select an advising student first.");
      const { data, error, response } = await apiClient.POST(
        "/api/schedules/students/{studentId}/bachelor-project",
        {
          params: { path: { studentId } },
          body: input,
        },
      );
      if (!data || !response.ok)
        throw new Error(
          error && "message" in error
            ? String(error.message)
            : "Could not add the bachelor project.",
        );
      return data;
    },
    onSuccess: async (schedule) => {
      queryClient.setQueryData(["weekly-schedule", studentId], schedule);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["weekly-schedule", studentId] }),
        queryClient.invalidateQueries({ queryKey: ["advising-students"] }),
        queryClient.invalidateQueries({ queryKey: ["schedule-students"] }),
      ]);
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: ["weekly-schedule", studentId] });
    },
  });
}

export function useAddMandatoryDraftCourse(studentId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { courseCode: string; expectedRevision: number }) => {
      if (!studentId) throw new Error("Select an advising student first.");

      const { data, error, response } = await apiClient.POST(
        "/api/schedules/students/{studentId}/mandatory-draft-courses",
        {
          params: { path: { studentId } },
          body: input,
        },
      );

      if (!data || !response.ok)
        throw new Error(
          error && typeof error === "object" && "message" in error
            ? String(error.message)
            : "Could not add the mandatory course.",
        );

      return data;
    },
    onSuccess: async (schedule) => {
      queryClient.setQueryData(["weekly-schedule", studentId], schedule);

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["weekly-schedule", studentId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["eligible-draft-courses", studentId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["mandatory-course-candidates", studentId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["advising-students"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["schedule-students"],
        }),
      ]);
    },
    onError: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["weekly-schedule", studentId],
      });
    },
  });
}
