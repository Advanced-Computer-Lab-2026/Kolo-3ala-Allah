export type RosterFilterParams = {
  search?: string | undefined;
  studentType?: "normal-student" | "advising-student" | undefined;
  assignedAdvisor?: string | undefined;
  major?: string | undefined;
  currentSemester?: number | undefined;
  academicStanding?: "good-academic-standing" | "probation" | undefined;
  workflowStatus?: string | undefined;
  blockingStep?: string | undefined;
  accountStatus?: "active" | "inactive" | undefined;
};

export function buildRosterQueryParams(
  filters?: string | RosterFilterParams | undefined,
): Record<string, string | number> {
  const queryParams: Record<string, string | number> = {};
  if (!filters) return queryParams;

  if (typeof filters === "string") {
    const trimmed = filters.trim();
    if (trimmed) queryParams.search = trimmed;
    return queryParams;
  }

  if (filters.search?.trim()) {
    queryParams.search = filters.search.trim();
  }
  if (filters.studentType && (filters.studentType as string) !== "all") {
    queryParams.studentType = filters.studentType;
  }
  if (filters.assignedAdvisor && filters.assignedAdvisor !== "all") {
    queryParams.assignedAdvisor = filters.assignedAdvisor;
  }
  if (filters.major && filters.major !== "all") {
    queryParams.major = filters.major;
  }
  if (filters.currentSemester !== undefined && filters.currentSemester !== null) {
    if ((filters.currentSemester as unknown as string) !== "all") {
      queryParams.currentSemester = Number(filters.currentSemester);
    }
  }
  if (filters.academicStanding && (filters.academicStanding as string) !== "all") {
    queryParams.academicStanding = filters.academicStanding;
  }
  if (filters.workflowStatus && filters.workflowStatus !== "all") {
    queryParams.workflowStatus = filters.workflowStatus;
  }
  if (filters.blockingStep && filters.blockingStep !== "all") {
    queryParams.blockingStep = filters.blockingStep;
  }
  if (filters.accountStatus && (filters.accountStatus as string) !== "all") {
    queryParams.accountStatus = filters.accountStatus;
  }

  return queryParams;
}
