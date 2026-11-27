export type SemesterStanding = {
  semester: number;
  standing: "good-academic-standing" | "probation";
};

export function hasTwoConsecutiveProbationSemesters(history: SemesterStanding[]): boolean {
  const sorted = [...history].sort((a, b) => a.semester - b.semester);

  if (sorted.length < 2) return false;

  const latest = sorted[sorted.length - 1];
  const previous = sorted[sorted.length - 2];

  if (!latest || !previous) return false;

  return (
    latest.standing === "probation" &&
    previous.standing === "probation" &&
    latest.semester === previous.semester + 1
  );
}

export type AcademicTermStanding = {
  academicTermId: string;
  standing: "good-academic-standing" | "probation";
};

export type ProbationAcademicTerm = {
  id: string;
  startsAt: Date;
  season: "winter" | "spring" | "summer";
};

// Returns the regular terms that complete a warning: the second term of each run of
// consecutive probation semesters. Runs are built from regular terms only (summer is
// skipped), and an unrecorded regular term breaks a run. The result depends only on the
// recorded standings, not on the order in which they were recorded. A third or later
// consecutive probation term is never returned.
export function probationWarningTermIds(
  history: AcademicTermStanding[],
  allTerms: ProbationAcademicTerm[],
): string[] {
  const regularTerms = allTerms
    .filter((term) => term.season !== "summer")
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const standings = new Map(history.map((record) => [record.academicTermId, record.standing]));

  const warningTermIds: string[] = [];
  let runLength = 0;

  for (const term of regularTerms) {
    if (standings.get(term.id) !== "probation") {
      runLength = 0;
      continue;
    }

    runLength += 1;

    if (runLength === 2) warningTermIds.push(term.id);
  }

  return warningTermIds;
}
