import { useState, type FormEvent } from "react";
import type { AcademicTerm } from "../../terms/term-form";
import { seasons } from "../../terms/term-form";
import { humanize } from "../../../shared/ui/labels";
import {
  eyebrow,
  fieldInput,
  filterGrid,
  glassPanel,
  primaryButton,
  spinner,
} from "../../../shared/ui/styles";
import { useDuplicateOfferings, type DuplicateOfferingsResult } from "../queries";

const conflictLabel = {
  room: "Room conflict",
  instructor: "Instructor conflict",
  group: "Group conflict",
} as const;

export function DuplicateOfferingsPanel({
  terms,
  onCompleted,
}: {
  terms: readonly AcademicTerm[];
  onCompleted: (result: DuplicateOfferingsResult) => void;
}) {
  const duplicate = useDuplicateOfferings();
  const years = [...new Set(terms.map((term) => term.academicYear))].sort();
  const [sourceYear, setSourceYear] = useState("");
  const [sourceSeason, setSourceSeason] = useState<AcademicTerm["season"] | "">("");
  const [targetTermId, setTargetTermId] = useState("");
  const [result, setResult] = useState<DuplicateOfferingsResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = duplicate.isPending;
  const target = terms.find((term) => term.id === targetTermId);
  const sameTerm = Boolean(
    target &&
    sourceYear &&
    sourceSeason &&
    target.academicYear === sourceYear &&
    target.season === sourceSeason,
  );
  const canSubmit = Boolean(sourceYear && sourceSeason && targetTermId && !sameTerm && !pending);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || !sourceSeason) return;
    setResult(null);
    setError(null);
    duplicate.mutate(
      {
        sourceAcademicYear: sourceYear,
        sourceSeason,
        targetAcademicTermId: targetTermId,
      },
      {
        onSuccess: (next) => {
          setError(null);
          setResult(next);
          onCompleted(next);
        },
        onError: (failure) => {
          setResult(null);
          setError(failure.message);
        },
      },
    );
  }

  const conflicts = result?.copied.flatMap((offering) =>
    offering.conflicts.map((conflict) => ({ ...conflict, offeringId: offering.offeringId })),
  );

  return (
    <form
      className={`${glassPanel} mb-6 grid gap-4 p-5`}
      aria-busy={pending}
      onSubmit={submit}
      aria-labelledby="duplicate-offerings-heading"
    >
      <div>
        <h2 id="duplicate-offerings-heading" className="text-lg font-semibold tracking-[-0.02em]">
          Duplicate offerings from a previous term
        </h2>
        <p className="text-xs text-muted">
          Copies are unpublished drafts. Courses that already exist in the target term are skipped.
          Review and publish each copy before scheduling uses it.
        </p>
      </div>
      <fieldset className="m-0 min-w-0 border-0 p-0" disabled={pending}>
        <legend className={eyebrow}>Source and target</legend>
        <div className={filterGrid}>
          <div>
            <label className="mb-2 block text-xs font-semibold" htmlFor="duplicate-source-year">
              Source academic year
            </label>
            <select
              id="duplicate-source-year"
              className={fieldInput}
              value={sourceYear}
              disabled={pending}
              onChange={(event) => setSourceYear(event.target.value)}
            >
              <option value="">Select a year</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold" htmlFor="duplicate-source-season">
              Source season
            </label>
            <select
              id="duplicate-source-season"
              className={fieldInput}
              value={sourceSeason}
              disabled={pending}
              onChange={(event) =>
                setSourceSeason(event.target.value as AcademicTerm["season"] | "")
              }
            >
              <option value="">Select a season</option>
              {seasons.map((season) => (
                <option key={season} value={season}>
                  {humanize(season)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold" htmlFor="duplicate-target-term">
              Target academic term
            </label>
            <select
              id="duplicate-target-term"
              className={fieldInput}
              value={targetTermId}
              disabled={pending}
              onChange={(event) => setTargetTermId(event.target.value)}
            >
              <option value="">Select a target term</option>
              {terms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.name} · {term.academicYear} · {humanize(term.season)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>
      {sameTerm && (
        <p className="text-sm text-ink">
          Choose a different target term. Offerings cannot be duplicated into the same term.
        </p>
      )}
      <div>
        <button type="submit" className={primaryButton} disabled={!canSubmit}>
          {pending && <span aria-hidden="true" className={spinner} />}
          {pending ? "Duplicating offerings" : "Duplicate offerings"}
        </button>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 motion-safe:animate-rise"
        >
          {error}
        </p>
      )}
      {result && (
        <div
          role="status"
          aria-live="polite"
          className="grid gap-3 text-sm motion-safe:animate-rise"
        >
          <p>
            Copied {result.copied.length} unpublished{" "}
            {result.copied.length === 1 ? "offering" : "offerings"}. Review{" "}
            {result.copied.length === 1 ? "it" : "them"} in {result.targetTerm.name} and publish
            each copy before scheduling uses it.
          </p>
          {result.copied.length > 0 && (
            <ul className="grid gap-1">
              {result.copied.map((offering) => (
                <li key={offering.offeringId}>
                  Copied {offering.courseCode} as an unpublished draft.
                </li>
              ))}
            </ul>
          )}
          {result.skipped.length > 0 && (
            <div>
              <p>
                Skipped {result.skipped.length} because{" "}
                {result.skipped.length === 1 ? "it already exists" : "they already exist"} in the
                target term.
              </p>
              <ul className="mt-1 grid gap-1">
                {result.skipped.map((offering) => (
                  <li key={offering.courseCode}>
                    Skipped {offering.courseCode}. It already has an offering in the target term.
                  </li>
                ))}
              </ul>
            </div>
          )}
          {conflicts && conflicts.length > 0 && (
            <ul className="grid gap-2">
              {conflicts.map((conflict) => (
                <li
                  key={`${conflict.kind}-${conflict.courseCode}-${conflict.slotId}-${conflict.conflictingCourseCode}-${conflict.conflictingSlotId}`}
                  role="alert"
                  className="rounded-lg border border-line bg-wash p-3 text-ink"
                >
                  {conflictLabel[conflict.kind]}: {conflict.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
