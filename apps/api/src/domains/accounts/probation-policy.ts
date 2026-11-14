
export type SemesterStanding = {
  semester: number;
  standing: "good-academic-standing" | "probation";
};

export function hasTwoConsecutiveProbationSemesters(
  history: SemesterStanding[],
): boolean {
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

export function hasConsecutiveTermProbation(
  history: AcademicTermStanding[],
  allTerms: ProbationAcademicTerm[],
): boolean {
  const regularTerms = allTerms
    .filter((term) => term.season !== "summer")
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const standings = new Map(
    history.map((record) => [record.academicTermId, record.standing]),
  );

  const recordedTerms = regularTerms.filter((term) => standings.has(term.id));

  if (recordedTerms.length < 2) return false;

  const latest = recordedTerms[recordedTerms.length - 1];
  const previous = recordedTerms[recordedTerms.length - 2];

  if (!latest || !previous) return false;

  const latestIndex = regularTerms.findIndex((term) => term.id === latest.id);
  const previousIndex = regularTerms.findIndex((term) => term.id === previous.id);

  return (
    latestIndex === previousIndex + 1 &&
    standings.get(latest.id) === "probation" &&
    standings.get(previous.id) === "probation"
  );
}
