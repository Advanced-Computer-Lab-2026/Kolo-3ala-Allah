import type { AcademicTermView } from "./contract.js";
import { AcademicTerm } from "./model.js";

export type AcademicTermReference = Pick<
  AcademicTermView,
  "id" | "name" | "academicYear" | "season"
>;

/** Returns only the term fields another domain needs to label an academic record. */
export async function getAcademicTermReferences(ids: string[]): Promise<AcademicTermReference[]> {
  const terms = await AcademicTerm.find({ _id: { $in: ids } })
    .select({ name: 1, academicYear: 1, season: 1 })
    .lean();

  return terms.map((term) => ({
    id: term._id.toString(),
    name: term.name,
    academicYear: term.academicYear,
    season: term.season,
  }));
}
