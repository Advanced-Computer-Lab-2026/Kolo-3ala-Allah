import type { paths } from "../../shared/api/schema";

export type AdvisingStudentsQuery = NonNullable<
  paths["/api/advising/students"]["get"]["parameters"]["query"]
>;
/** Selected filters; an undefined filter means "All". */
export type AdvisingStudentFilters = {
  [K in Exclude<keyof AdvisingStudentsQuery, "q">]?: AdvisingStudentsQuery[K] | undefined;
};
export type AdvisingStudentFilterOptions =
  paths["/api/advising/student-filter-options"]["get"]["responses"][200]["content"]["application/json"];

export const advisingStudentFilterKeys = [
  "assignedAdvisorId",
  "major",
  "advisingReason",
  "scheduleStatus",
  "pendingRequestType",
] as const satisfies readonly (keyof AdvisingStudentFilters)[];

export function advisingStudentsQuery(
  search: string,
  filters: AdvisingStudentFilters,
): AdvisingStudentsQuery {
  const query: AdvisingStudentsQuery = search ? { q: search } : {};
  for (const key of advisingStudentFilterKeys) {
    const value = filters[key];
    if (value) Object.assign(query, { [key]: value });
  }
  return query;
}

export function hasAdvisingStudentFilters(filters: AdvisingStudentFilters) {
  return advisingStudentFilterKeys.some((key) => Boolean(filters[key]));
}

/** The signed-in Advisor is offered first as "My assigned students"; every other Advisor follows by name. */
export function advisorFilterChoices(
  advisors: AdvisingStudentFilterOptions["advisors"],
  currentAdvisorId: string | undefined,
) {
  const others = advisors
    .filter((advisor) => advisor.id !== currentAdvisorId)
    .map((advisor) => ({ value: advisor.id, label: advisor.fullName }));
  return currentAdvisorId
    ? [{ value: currentAdvisorId, label: "My assigned students" }, ...others]
    : others;
}
