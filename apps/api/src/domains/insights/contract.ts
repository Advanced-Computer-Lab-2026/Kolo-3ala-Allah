import { z } from "zod";
import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";

const mongoIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Expected a 24-character hex ID.");

export const insightsStaffRoles = ["advisor", "coordinator", "administrator"] as const;
export type InsightsStaffRole = (typeof insightsStaffRoles)[number];

export const insightsScopeTypes = ["advisor-assigned", "all-students", "university"] as const;
export type InsightsScopeType = (typeof insightsScopeTypes)[number];

export const insightsStudentTypes = ["normal-student", "advising-student"] as const;
export type InsightsStudentType = (typeof insightsStudentTypes)[number];

export const insightsSummaryIds = [
  "probation-current",
  "moved-onto-probation",
  "repeated-course-failures",
  "multiple-failed-courses",
  "behind-expected-hours",
  "missing-bachelor-sem1-6",
  "missing-bachelor-english-rpw",
  "advising-blocked",
  "unassigned-advising",
] as const;
export type InsightsSummaryId = (typeof insightsSummaryIds)[number];

export const insightsFilterQuerySchema = z.object({
  major: z.string().trim().min(1).max(40).optional(),
  semester: z.coerce.number().int().min(1).max(12).optional(),
  studentType: z.enum(insightsStudentTypes).optional(),
  academicTermId: mongoIdSchema.optional(),
});
export type InsightsFilterQuery = z.infer<typeof insightsFilterQuerySchema>;

export const insightsFilterBodySchema = z.strictObject({
  major: z.string().trim().min(1).max(40).optional(),
  semester: z.number().int().min(1).max(12).optional(),
  studentType: z.enum(insightsStudentTypes).optional(),
  academicTermId: mongoIdSchema.optional(),
});
export type InsightsFilterBody = z.infer<typeof insightsFilterBodySchema>;

export const normalizedInsightsFiltersSchema = z.object({
  major: z.string().nullable(),
  semester: z.number().int().nullable(),
  studentType: z.enum(insightsStudentTypes).nullable(),
  academicTermId: z.string().nullable(),
});
export type NormalizedInsightsFilters = z.infer<typeof normalizedInsightsFiltersSchema>;

export const insightsTermRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  academicYear: z.string(),
  season: z.enum(["winter", "spring", "summer"]),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
});
export type InsightsTermRef = z.infer<typeof insightsTermRefSchema>;

export const insightsScopeViewSchema = z.object({
  role: z.enum(insightsStaffRoles),
  scopeType: z.enum(insightsScopeTypes),
  label: z.string(),
  studentCount: z.number().int().min(0),
  totalScopeStudentCount: z.number().int().min(0),
  filters: normalizedInsightsFiltersSchema,
  termCount: z.number().int().min(0),
  termsCovered: z.array(insightsTermRefSchema),
});
export type InsightsScopeView = z.infer<typeof insightsScopeViewSchema>;

export const gpaTrendPointSchema = z.object({
  academicTermId: z.string(),
  termName: z.string(),
  academicYear: z.string(),
  season: z.enum(["winter", "spring", "summer"]),
  startsAt: z.iso.datetime(),
  averageGpa: z.number().nullable(),
  studentCount: z.number().int().min(0),
  probationCount: z.number().int().min(0),
  goodStandingCount: z.number().int().min(0),
});
export type GpaTrendPoint = z.infer<typeof gpaTrendPointSchema>;

export const standingTransitionPointSchema = z.object({
  academicTermId: z.string(),
  termName: z.string(),
  academicYear: z.string(),
  season: z.enum(["winter", "spring", "summer"]),
  probationCount: z.number().int().min(0),
  goodStandingCount: z.number().int().min(0),
  movedOntoProbation: z.number().int().min(0),
  movedOffProbation: z.number().int().min(0),
  stayedOnProbation: z.number().int().min(0),
});
export type StandingTransitionPoint = z.infer<typeof standingTransitionPointSchema>;

export const courseTrendRateSchema = z.object({
  academicTermId: z.string(),
  termName: z.string(),
  courseCode: z.string(),
  courseName: z.string(),
  totalAttempts: z.number().int().min(0),
  passedCount: z.number().int().min(0),
  failedCount: z.number().int().min(0),
  makeupCount: z.number().int().min(0),
  makeupPassCount: z.number().int().min(0),
  passRate: z.number().nullable(),
  failRate: z.number().nullable(),
  makeupRate: z.number().nullable(),
});
export type CourseTrendRate = z.infer<typeof courseTrendRateSchema>;

export const progressBucketSchema = z.object({
  status: z.enum(["on-track", "slightly-behind", "significantly-behind", "no-data"]),
  label: z.string(),
  studentCount: z.number().int().min(0),
});

export const progressOverviewSchema = z.object({
  evaluatedStudentCount: z.number().int().min(0),
  missingDataCount: z.number().int().min(0),
  onTrackCount: z.number().int().min(0),
  behindCount: z.number().int().min(0),
  averageCompletedHours: z.number().nullable(),
  averageExpectedHours: z.number().nullable(),
  buckets: z.array(progressBucketSchema),
});
export type ProgressOverview = z.infer<typeof progressOverviewSchema>;

export const bachelorEligibilityOverviewSchema = z.object({
  evaluatedStudentCount: z.number().int().min(0),
  eligibleCount: z.number().int().min(0),
  ineligibleCount: z.number().int().min(0),
  notApplicableCount: z.number().int().min(0),
  missingSem1To6Count: z.number().int().min(0),
  missingEnglishRpwCount: z.number().int().min(0),
  failedLimitExceededCount: z.number().int().min(0),
});
export type BachelorEligibilityOverview = z.infer<typeof bachelorEligibilityOverviewSchema>;

export const advisingOverviewSchema = z.object({
  advisingStudentCount: z.number().int().min(0),
  reasonBreakdown: z.array(
    z.object({
      reason: z.string(),
      count: z.number().int().min(0),
    }),
  ),
  workflowStatuses: z.array(
    z.object({
      status: z.string(),
      count: z.number().int().min(0),
      averageHoursInStatus: z.number().nullable(),
    }),
  ),
  blockingSteps: z.array(
    z.object({
      blockingStep: z.string(),
      count: z.number().int().min(0),
    }),
  ),
});
export type AdvisingOverview = z.infer<typeof advisingOverviewSchema>;

export const flaggedSummarySchema = z.object({
  id: z.enum(insightsSummaryIds),
  category: z.enum([
    "gpa-probation",
    "course-failures",
    "progress",
    "bachelor-eligibility",
    "advising",
  ]),
  title: z.string(),
  description: z.string(),
  count: z.number().int().min(0),
  severity: z.enum(["info", "warning", "critical"]),
});
export type FlaggedSummary = z.infer<typeof flaggedSummarySchema>;

export const insightsTrendsResponseSchema = z.object({
  scope: insightsScopeViewSchema,
  filterOptions: z.object({
    majors: z.array(z.string()),
    semesters: z.array(z.number().int()),
    terms: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        academicYear: z.string(),
        season: z.enum(["winter", "spring", "summer"]),
      }),
    ),
    studentTypes: z.array(z.enum(insightsStudentTypes)),
  }),
  gpaTrend: z.array(gpaTrendPointSchema),
  standingTransitions: z.array(standingTransitionPointSchema),
  courseRates: z.array(courseTrendRateSchema),
  progress: progressOverviewSchema,
  bachelorEligibility: bachelorEligibilityOverviewSchema,
  advising: advisingOverviewSchema,
  summaries: z.array(flaggedSummarySchema),
  latestRecordAt: z.iso.datetime().nullable(),
});
export type InsightsTrendsResponse = z.infer<typeof insightsTrendsResponseSchema>;

export const summaryParamsSchema = z.object({
  summaryId: z.enum(insightsSummaryIds),
});

export const flaggedSummaryStudentSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  studentId: z.string().nullable(),
  studentType: z.enum(insightsStudentTypes),
  major: z.string().nullable(),
  currentSemester: z.number().int().nullable(),
  academicStanding: z.enum(["good-academic-standing", "probation"]).nullable(),
  reason: z.string(),
});
export type FlaggedSummaryStudent = z.infer<typeof flaggedSummaryStudentSchema>;

export const expandableSummaryDetailSchema = z.object({
  id: z.enum(insightsSummaryIds),
  title: z.string(),
  description: z.string(),
  scope: z.object({
    role: z.enum(insightsStaffRoles),
    scopeType: z.enum(insightsScopeTypes),
    label: z.string(),
  }),
  count: z.number().int().min(0),
  students: z.array(flaggedSummaryStudentSchema),
});
export type ExpandableSummaryDetail = z.infer<typeof expandableSummaryDetailSchema>;

export const groupConclusionSchema = z.object({
  text: z.string(),
  citedMetric: z.string(),
  isHypothesis: z.boolean(),
});

export const groupRecommendedActionSchema = z.object({
  title: z.string(),
  detail: z.string(),
  citedMetric: z.string(),
  priority: z.enum(["high", "medium", "low"]),
});

export const groupAiAnalysisPayloadSchema = z.object({
  summary: z.string(),
  conclusions: z.array(groupConclusionSchema),
  recommendedActions: z.array(groupRecommendedActionSchema),
});
export type GroupAiAnalysisPayload = z.infer<typeof groupAiAnalysisPayloadSchema>;

export const cachedGroupAnalysisViewSchema = groupAiAnalysisPayloadSchema.extend({
  scopeKey: z.string(),
  model: z.string(),
  generatedAt: z.iso.datetime(),
  latestRecordAt: z.iso.datetime().nullable(),
  isStale: z.boolean(),
  staleReason: z.string().nullable(),
  advisoryNotice: z.string(),
});
export type CachedGroupAnalysisView = z.infer<typeof cachedGroupAnalysisViewSchema>;

export const cachedGroupAnalysisResponseSchema = z.object({
  scope: z.object({
    role: z.enum(insightsStaffRoles),
    scopeType: z.enum(insightsScopeTypes),
    label: z.string(),
    studentCount: z.number().int().min(0),
    filters: normalizedInsightsFiltersSchema,
  }),
  canRegenerate: z.boolean(),
  analysis: cachedGroupAnalysisViewSchema.nullable(),
});
export type CachedGroupAnalysisResponse = z.infer<typeof cachedGroupAnalysisResponseSchema>;

export const studentInsightsParamsSchema = z.object({
  studentId: z.string().trim().min(1).max(64),
});

export const studentRulesEligibleCourseSchema = z.object({
  code: z.string(),
  name: z.string(),
  creditHours: z.number().nullable(),
  offeringSeasons: z.array(z.enum(["winter", "spring", "summer"])),
  isMandatory: z.boolean(),
});
export type StudentRulesEligibleCourse = z.infer<typeof studentRulesEligibleCourseSchema>;

export const studentRulesContextSchema = z.object({
  targetTerm: z
    .object({
      id: z.string(),
      name: z.string(),
      season: z.enum(["winter", "spring", "summer"]),
      academicYear: z.string(),
    })
    .nullable(),
  creditHourAllowance: z
    .object({
      standardHours: z.number(),
      allowedHours: z.number(),
      reductionPercent: z.union([z.literal(0), z.literal(25)]),
    })
    .nullable(),
  eligibleCourses: z.array(studentRulesEligibleCourseSchema),
  bachelorEligibility: z
    .object({
      eligible: z.boolean(),
      missingCourses: z.array(z.string()),
      failedCourses: z.array(z.string()),
      englishComplete: z.boolean(),
    })
    .nullable(),
  workflowStatus: z.string(),
  blockingStep: z.string().nullable(),
});
export type StudentRulesContext = z.infer<typeof studentRulesContextSchema>;

export const studentNextStepSchema = z.object({
  title: z.string(),
  detail: z.string(),
  citedFact: z.string(),
  category: z.enum(["course-plan", "advising-focus", "eligibility", "follow-up"]),
  recommendedCourses: z.array(z.string()),
});

export const studentAiRecommendationPayloadSchema = z.object({
  assessment: z.string(),
  nextSteps: z.array(studentNextStepSchema),
});
export type StudentAiRecommendationPayload = z.infer<typeof studentAiRecommendationPayloadSchema>;

export const cachedStudentRecommendationViewSchema = studentAiRecommendationPayloadSchema.extend({
  scopeKey: z.string(),
  model: z.string(),
  generatedAt: z.iso.datetime(),
  latestRecordAt: z.iso.datetime().nullable(),
  isStale: z.boolean(),
  staleReason: z.string().nullable(),
  advisoryNotice: z.string(),
});
export type CachedStudentRecommendationView = z.infer<typeof cachedStudentRecommendationViewSchema>;

export const termRecommendationStepSchema = z.object({
  summary: z.string(),
  detail: z.string(),
  factBasis: z.string(),
  actionUrl: z.string(),
});
export type TermRecommendationStep = z.infer<typeof termRecommendationStepSchema>;

export const termRecommendationItemSchema = z.object({
  id: z.string(),
  academicTermId: z.string(),
  termName: z.string(),
  academicYear: z.string(),
  termSeason: z.enum(["winter", "spring", "summer"]),
  title: z.string(),
  body: z.string(),
  steps: z.array(termRecommendationStepSchema),
  actionUrl: z.string(),
  model: z.string(),
  generatedAt: z.iso.datetime(),
  latestRecordAt: z.iso.datetime().nullable(),
  notifiedAt: z.iso.datetime().nullable(),
  isStale: z.boolean(),
  advisoryNotice: z.string(),
});
export type TermRecommendationItem = z.infer<typeof termRecommendationItemSchema>;

export const studentInsightsResponseSchema = z.object({
  student: z.object({
    id: z.string(),
    studentId: z.string().nullable(),
    fullName: z.string(),
    studentType: z.enum(insightsStudentTypes),
    major: z.string().nullable(),
    currentSemester: z.number().int().nullable(),
    academicStanding: z.enum(["good-academic-standing", "probation"]).nullable(),
  }),
  canRegenerate: z.boolean(),
  rulesContext: studentRulesContextSchema,
  recommendation: cachedStudentRecommendationViewSchema.nullable(),
  semesterHistory: z.array(termRecommendationItemSchema),
});
export type StudentInsightsResponse = z.infer<typeof studentInsightsResponseSchema>;

export const myTermRecommendationsResponseSchema = z.object({
  latest: termRecommendationItemSchema.nullable(),
  history: z.array(termRecommendationItemSchema),
});
export type MyTermRecommendationsResponse = z.infer<typeof myTermRecommendationsResponseSchema>;

export const ADVISORY_NOTICE =
  "AI-generated advisory guidance. It does not change academic records, statuses, schedules, or workflows.";

export function registerInsightsOpenApi(registry: OpenAPIRegistry) {
  const json = (schema: z.ZodType) => ({ "application/json": { schema } });
  const errorResponses = {
    400: { description: "Invalid insights query or parameters" },
    401: { description: "Authentication required" },
    403: { description: "Forbidden for this role, scope, or untrusted origin" },
    404: { description: "Student or summary not found" },
  };
  const aiErrorResponses = {
    ...errorResponses,
    502: { description: "AI provider error" },
    503: { description: "AI service unavailable or not configured" },
  };

  registry.registerPath({
    method: "get",
    path: "/api/insights/trends",
    summary: "View scoped per-term academic trends and expandable flagged summaries",
    request: { query: insightsFilterQuerySchema },
    responses: {
      200: {
        description: "Scoped academic trends and summary counts",
        content: json(insightsTrendsResponseSchema),
      },
      ...errorResponses,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/insights/summaries/{summaryId}",
    summary: "Expand a flagged insights summary into the scoped list of matching students",
    request: {
      params: summaryParamsSchema,
      query: insightsFilterQuerySchema,
    },
    responses: {
      200: {
        description: "Scoped student list behind the flagged summary",
        content: json(expandableSummaryDetailSchema),
      },
      ...errorResponses,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/insights/group-analysis",
    summary: "Read the cached AI group analysis for the caller's current scope and filters",
    request: { query: insightsFilterQuerySchema },
    responses: {
      200: {
        description: "Cached group AI analysis and freshness metadata",
        content: json(cachedGroupAnalysisResponseSchema),
      },
      ...errorResponses,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/insights/group-analysis/regenerate",
    summary: "Generate or refresh the AI group analysis for the caller's current scope and filters",
    request: {
      body: { required: false, content: json(insightsFilterBodySchema) },
    },
    responses: {
      200: {
        description: "Freshly generated group AI analysis",
        content: json(cachedGroupAnalysisResponseSchema),
      },
      ...aiErrorResponses,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/insights/students/{studentId}/recommendations",
    summary:
      "Read a scoped student's rule constraints, cached AI recommendation, and per-semester notification history",
    request: { params: studentInsightsParamsSchema },
    responses: {
      200: {
        description: "Scoped student recommendations and semester history",
        content: json(studentInsightsResponseSchema),
      },
      ...errorResponses,
    },
  });

  registry.registerPath({
    method: "post",
    path: "/api/insights/students/{studentId}/recommendations/regenerate",
    summary: "Generate or refresh an AI recommendation for a student within the caller's scope",
    request: { params: studentInsightsParamsSchema },
    responses: {
      200: {
        description: "Freshly generated per-student AI recommendation",
        content: json(studentInsightsResponseSchema),
      },
      ...aiErrorResponses,
    },
  });

  registry.registerPath({
    method: "get",
    path: "/api/insights/me/term-recommendations",
    summary: "Read the signed-in student's own per-semester AI recommendations",
    responses: {
      200: {
        description: "Student's latest and historical per-semester recommendations",
        content: json(myTermRecommendationsResponseSchema),
      },
      ...errorResponses,
    },
  });
}
