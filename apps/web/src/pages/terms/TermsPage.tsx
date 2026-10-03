import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { useAccount } from "../accounts/session";
import { notify } from "../../shared/ui/messages";
import { humanize } from "../../shared/ui/labels";
import {
  eyebrow,
  glassButton,
  glassPanel,
  pageIntro,
  pageSubtitle,
  pageTitle,
} from "../../shared/ui/styles";
import { useCreateTerm } from "./queries";
import {
  canCreateTerms,
  deadlineFields,
  emptyTermForm,
  seasons,
  termPeriodFields,
  toCreateTermBody,
  type TermFormValues,
} from "./term-form";

const labelClass = "mb-2 block text-xs font-semibold";
const inputClass =
  "w-full rounded-xl border border-white bg-white/70 px-4 py-3 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10 disabled:opacity-55";
const fieldsetClass = "m-0 min-w-0 border-0 p-0";

export function TermsPage() {
  const account = useAccount();
  const create = useCreateTerm();
  const [values, setValues] = useState<TermFormValues>(emptyTermForm);
  if (!canCreateTerms(account.data?.role)) return <Navigate to="/" replace />;

  const pending = create.isPending;
  const set = (name: keyof TermFormValues) => (value: string) =>
    setValues((current) => ({ ...current, [name]: value }));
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
    create.mutate(result.body, { onSuccess: () => setValues(emptyTermForm) });
  }

  return (
    <div className="mx-auto w-full max-w-[960px]">
      <div className={pageIntro}>
        <div>
          <p className={eyebrow}>Academic calendar</p>
          <h1 className={pageTitle}>Create academic term</h1>
          <p className={pageSubtitle}>
            Define the term, teaching period and advising-season deadlines. Times are in Cairo.
          </p>
        </div>
      </div>
      <form className={`${glassPanel} grid gap-8 p-6`} onSubmit={submit} noValidate>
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
            {pending ? "Creating term…" : "Create term"}
          </button>
        </div>
      </form>
    </div>
  );
}
