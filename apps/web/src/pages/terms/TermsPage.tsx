import { useRef, useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { notify } from "../../shared/ui/messages";
import { formatInstant, humanize } from "../../shared/ui/labels";
import { QueryState } from "../../shared/ui/QueryState";
import {
  eyebrow,
  glassButton,
  glassPanel,
  pageIntro,
  pageSubtitle,
  pageTitle,
} from "../../shared/ui/styles";
import { useCreateTerm, useTerms, useUpdateTerm } from "./queries";
import {
  canCreateTerms,
  deadlineFields,
  emptyTermForm,
  seasons,
  termPeriodFields,
  termToFormValues,
  toCreateTermBody,
  type AcademicTerm,
  type TermFormValues,
} from "./term-form";

const labelClass = "mb-2 block text-xs font-semibold";
const inputClass =
  "w-full rounded-xl border border-white bg-white/70 px-4 py-3 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10 disabled:opacity-55";
const fieldsetClass = "m-0 min-w-0 border-0 p-0";

export function TermsPage() {
  const account = useAccount();
  const isAdministrator = canCreateTerms(account.data?.role);
  const terms = useTerms(isAdministrator);
  const create = useCreateTerm();
  const update = useUpdateTerm();
  const [values, setValues] = useState<TermFormValues>(emptyTermForm);
  const [editing, setEditing] = useState<AcademicTerm | null>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  if (!isAdministrator) return <Navigate to="/" replace />;

  const pending = create.isPending || update.isPending;
  const set = (name: keyof TermFormValues) => (value: string) =>
    setValues((current) => ({ ...current, [name]: value }));
  function startEditing(term: AcademicTerm) {
    setEditing(term);
    setValues(termToFormValues(term));
    formHeading.current?.focus();
  }
  function startCreating() {
    setEditing(null);
    setValues(emptyTermForm);
    formHeading.current?.focus();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!event.currentTarget.checkValidity()) {
      const invalid = event.currentTarget.querySelector<HTMLInputElement | HTMLSelectElement>(
        "input:invalid, select:invalid",
      );
      notify.error(invalid?.validationMessage || "Please check the form fields.");
      invalid?.focus();
      return;
    }
    const result = toCreateTermBody(values);
    if ("error" in result) {
      notify.error(result.error);
      return;
    }
    if (editing)
      update.mutate(
        { termId: editing.id, body: result.body },
        {
          onSuccess: (term) => {
            setEditing(term);
            setValues(termToFormValues(term));
          },
        },
      );
    else create.mutate(result.body, { onSuccess: () => setValues(emptyTermForm) });
  }

  return (
    <div className="mx-auto w-full max-w-[960px]">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Academic calendar</p>
          <h1 className={pageTitle}>Academic terms</h1>
          <p className={pageSubtitle}>
            Define the term, teaching period and advising-season deadlines. Times are in Cairo.
          </p>
        </div>
      </div>
      <section className={`${glassPanel} mb-6 p-6`} aria-labelledby="existing-terms-heading">
        <h2 id="existing-terms-heading" className={eyebrow}>
          Existing terms
        </h2>
        <QueryState pending={terms.isPending} error={terms.isError} retry={() => terms.refetch()} />
        {terms.data?.length === 0 && (
          <p className="text-xs text-muted">No academic terms yet. Create the first one below.</p>
        )}
        {terms.data && terms.data.length > 0 && (
          <ul className="grid gap-2.5">
            {terms.data.map((term) => {
              const selected = editing?.id === term.id;
              return (
                <li
                  key={term.id}
                  aria-current={selected ? "true" : undefined}
                  className={`flex items-center justify-between gap-4 rounded-2xl border border-white/80 px-4 py-3 max-[650px]:flex-col max-[650px]:items-start ${selected ? "bg-white/93 shadow-[0_3px_10px_#090a0f0a]" : "bg-white/60"}`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {term.name}{" "}
                      <span className="font-normal text-muted">
                        · {term.academicYear} · {humanize(term.season)}
                      </span>
                    </p>
                    <p className="text-[11px] text-muted">
                      {formatInstant(term.startsAt)} – {formatInstant(term.endsAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={glassButton}
                    disabled={pending}
                    aria-label={`Edit ${term.name} (${term.academicYear})`}
                    onClick={() => startEditing(term)}
                  >
                    {selected ? "Editing" : "Edit"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <form className={`${glassPanel} grid gap-8 p-6`} onSubmit={submit} noValidate>
        <div className="flex items-start justify-between gap-4 max-[650px]:flex-col">
          <div>
            <h2
              ref={formHeading}
              tabIndex={-1}
              className="text-lg font-semibold tracking-[-0.02em] focus:outline-none"
            >
              {editing ? `Edit ${editing.name}` : "Create academic term"}
            </h2>
            <p className="text-xs text-muted">
              {editing
                ? `Changes are saved to the existing ${editing.academicYear} ${humanize(editing.season)} term.`
                : "A new academic term will be added."}
            </p>
          </div>
          {editing && (
            <button
              type="button"
              className={glassButton}
              disabled={pending}
              onClick={startCreating}
            >
              Create a new term instead
            </button>
          )}
        </div>
        <fieldset className={fieldsetClass} disabled={pending}>
          <legend className={eyebrow}>Term</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="term-name">
                Term name
              </label>
              <input
                id="term-name"
                className={inputClass}
                required
                maxLength={100}
                placeholder="Winter 2026"
                value={values.name}
                onChange={(event) => set("name")(event.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="term-academic-year">
                Academic year
              </label>
              <input
                id="term-academic-year"
                className={inputClass}
                required
                pattern="\d{4}/\d{4}"
                title="Use the format 2026/2027."
                placeholder="2026/2027"
                value={values.academicYear}
                onChange={(event) => set("academicYear")(event.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="term-season">
                Season
              </label>
              <select
                id="term-season"
                className={inputClass}
                required
                value={values.season}
                onChange={(event) => set("season")(event.target.value)}
              >
                <option value="">Select a season</option>
                {seasons.map((season) => (
                  <option key={season} value={season}>
                    {humanize(season)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>
        <fieldset className={fieldsetClass} disabled={pending}>
          <legend className={eyebrow}>Term and teaching dates</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {termPeriodFields.map((field) => (
              <div key={field.name}>
                <label className={labelClass} htmlFor={`term-${field.name}`}>
                  {field.label}
                </label>
                <input
                  id={`term-${field.name}`}
                  className={inputClass}
                  type="datetime-local"
                  required
                  value={values[field.name]}
                  onChange={(event) => set(field.name)(event.target.value)}
                />
              </div>
            ))}
          </div>
        </fieldset>
        <fieldset className={fieldsetClass} disabled={pending}>
          <legend className={eyebrow}>Advising-season deadlines</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {deadlineFields.map((field) => (
              <div key={field.name}>
                <label className={labelClass} htmlFor={`term-${field.name}`}>
                  {field.label}
                </label>
                <input
                  id={`term-${field.name}`}
                  className={inputClass}
                  type="datetime-local"
                  required
                  aria-describedby={`term-${field.name}-hint`}
                  value={values[field.name]}
                  onChange={(event) => set(field.name)(event.target.value)}
                />
                <p id={`term-${field.name}-hint`} className="mt-1.5 text-[11px] text-muted">
                  {field.hint}
                </p>
              </div>
            ))}
          </div>
        </fieldset>
        <div className="flex justify-end">
          <button type="submit" className={glassButton} disabled={pending} aria-busy={pending}>
            {editing
              ? update.isPending
                ? "Saving changes…"
                : "Save changes"
              : create.isPending
                ? "Creating term…"
                : "Create term"}
          </button>
        </div>
      </form>
    </div>
  );
}
