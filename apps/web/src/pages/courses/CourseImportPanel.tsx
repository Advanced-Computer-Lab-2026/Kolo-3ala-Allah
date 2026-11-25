import {
  badge,
  cellSecondary,
  glassButton,
  iconLift,
  iconTurn,
  primaryButton,
  spinner,
  table,
  tableBody,
  tableCell,
  tableHead,
  tableRow,
  tableWrap,
} from "../../shared/ui/styles";
import { useState, type ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Icon } from "../../shared/ui/Icon";
import { notify } from "../../shared/ui/messages";
import { importCourseCsv, previewCourseCsv } from "./queries";

type Preview = Awaited<ReturnType<typeof previewCourseCsv>>;

const columns = [
  [
    "code",
    "Unique course code; matching codes update existing courses. For example, csen301 becomes CSEN 301.",
  ],
  ["name", "Course name"],
  ["creditHours", "Number from 0 to 30."],
  ["courseType", "core, elective, or huma."],
  ["faculty", "Faculty name."],
  ["majors", "One or more major names, separated with |."],
  ["recommendedSemesters", "Semesters 1 to 10, separated with |."],
  ["offeringSeasons", "winter, spring, or summer; separate multiple with |."],
  [
    "prerequisites",
    "Existing or same-file course codes separated with |; leave blank for none. Compact codes such as csen301 are corrected to the catalogue spelling.",
  ],
] as const;

const fieldLabels: Record<string, string> = {
  file: "CSV file",
  code: "Course code",
  name: "Course name",
  creditHours: "Credit hours",
  courseType: "Course type",
  faculty: "Faculty",
  majors: "Majors",
  recommendedSemesters: "Recommended semesters",
  offeringSeasons: "Offering seasons",
  prerequisites: "Prerequisites",
};

export function CourseImportPanel({ onClose }: { onClose: () => void }) {
  const cache = useQueryClient();
  const [fileName, setFileName] = useState("");
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<"reading" | "preview" | "import" | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setPreview(null);
    setSuccess("");
    setError("");
    setCsv("");
    setFileName(file?.name ?? "");
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Choose a CSV file ending in .csv.");
      return;
    }
    if (file.size > 100_000) {
      setError("This file is too large. Choose a CSV under 100 KB.");
      return;
    }
    setBusy("reading");
    try {
      setCsv(await file.text());
    } catch {
      setError("Could not read this file.");
    } finally {
      setBusy(null);
    }
  }

  async function runPreview() {
    setBusy("preview");
    setError("");
    setSuccess("");
    try {
      setPreview(await previewCourseCsv(csv));
    } catch (cause) {
      setPreview(null);
      setError(cause instanceof Error ? cause.message : "Could not preview this CSV.");
    } finally {
      setBusy(null);
    }
  }

  async function confirmImport() {
    if (!preview?.valid || !preview.previewToken) return;
    setBusy("import");
    setError("");
    try {
      const result = await importCourseCsv(csv, preview.previewToken);
      setSuccess(`Imported ${result.created} new and ${result.updated} updated courses.`);
      setPreview(null);
      notify.success("Course catalogue import completed.");
      await cache.invalidateQueries({ queryKey: ["courses"] });
    } catch (cause) {
      const status = (cause as { status?: number }).status;
      setError(
        status === 409
          ? "The catalogue or preview changed. Preview the file again."
          : cause instanceof Error
            ? cause.message
            : "Import failed.",
      );
      setPreview(null);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      className="mb-8 border-y border-line py-6 motion-safe:animate-fade-in"
      aria-label="Import courses from CSV"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">Import Courses from CSV</h2>
        <button type="button" onClick={onClose} className={glassButton}>
          Close
        </button>
      </div>
      <div className="mb-5 flex flex-wrap gap-3">
        <a
          href="/api/courses/import/template"
          download="course-import-template.csv"
          className={glassButton}
        >
          <Icon name="download" className={iconLift} />
          Download CSV Template
        </a>
      </div>
      <details className="group mb-5 border-y border-line py-3" open>
        <summary className="flex cursor-pointer items-center justify-between gap-2 text-sm font-semibold text-ink">
          CSV Format Guide
          <Icon name="chevronRight" className={`${iconTurn} size-4 rotate-90 text-muted`} />
        </summary>
        <p className="mt-2 text-sm text-muted">
          UTF-8 comma-delimited CSV with all nine headers in any order. Every column except
          prerequisites needs a value. Use standard double quotes around a value containing a comma;
          double a quote within quoted text. New codes create courses; existing codes update them. A
          single invalid row prevents the entire import. Headers, course types, seasons and course
          code references are not case-sensitive. Extra spaces around values are ignored, and
          repeated spaces inside course codes are treated as one space. Compact codes such as
          csen301 are corrected to CSEN 301.
        </p>
        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
          {columns.map(([name, description]) => (
            <div key={name} className="text-sm">
              <dt className="font-semibold text-ink">
                {name}
                {name !== "prerequisites" ? " *" : ""}
              </dt>
              <dd className="text-muted">{description}</dd>
            </div>
          ))}
        </dl>
      </details>
      <label className="block text-sm font-semibold text-ink" htmlFor="course-import-file">
        CSV file
      </label>
      <input
        id="course-import-file"
        type="file"
        accept=".csv,text/csv"
        onChange={chooseFile}
        disabled={!!busy}
        className="mt-2 block w-full max-w-full rounded-lg border border-line bg-white p-2 text-sm text-ink file:mr-4 file:cursor-pointer file:rounded-md file:border-0 file:bg-accent file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-white file:shadow-sm file:transition-colors file:duration-150 hover:file:bg-secondary disabled:opacity-50"
      />
      {fileName && <p className="mt-2 text-sm text-muted">{fileName}</p>}
      <button
        type="button"
        onClick={runPreview}
        disabled={!csv || !!busy}
        className={`${primaryButton} mt-4`}
      >
        {busy === "preview" && <span aria-hidden="true" className={spinner} />}
        {busy === "preview" ? "Checking..." : "Preview import"}
      </button>
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-700 motion-safe:animate-rise">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="mt-4 text-sm text-green-700 motion-safe:animate-rise">
          {success}
        </p>
      )}
      {preview && (
        <div className="mt-6 motion-safe:animate-fade-in">
          <h3 className="text-base font-semibold text-ink">
            Preview: {preview.createCount} new, {preview.updateCount}{" "}
            {preview.updateCount === 1 ? "update" : "updates"}
          </h3>
          {preview.errors.length > 0 && (
            <div role="alert" className="mt-3">
              <p className="text-sm font-medium text-red-800">
                Fix these errors, then preview again:
              </p>
              <ul className="mt-2 grid gap-1.5 text-sm text-red-800">
                {preview.errors.map((issue, index) => (
                  <li
                    key={`${issue.row}-${issue.field}-${index}`}
                    className="rounded-lg bg-red-50 px-3 py-2"
                  >
                    Row {issue.row}, {fieldLabels[issue.field] ?? issue.field}: {issue.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {preview.rows.length > 0 && (
            <div className={`${tableWrap} mt-4 max-h-80 overflow-y-auto border-y border-line`}>
              <table className={`${table} min-w-[600px]`}>
                <thead className={tableHead}>
                  <tr>
                    <th scope="col">Row</th>
                    <th scope="col">Course</th>
                    <th scope="col">Action</th>
                    <th scope="col">Proposed changes</th>
                  </tr>
                </thead>
                <tbody className={tableBody}>
                  {preview.rows.map((row) => (
                    <tr key={row.row} className={`${tableRow} align-top`}>
                      <td className={`${tableCell} text-muted tabular-nums`}>{row.row}</td>
                      <td className={`${tableCell} font-semibold`}>{row.code}</td>
                      <td className={tableCell}>
                        <span
                          className={`${row.action === "create" ? badge.success : badge.accent} capitalize`}
                        >
                          {row.action}
                        </span>
                      </td>
                      <td className={`${tableCell} ${cellSecondary} mt-0`}>
                        {row.changes.length
                          ? row.changes.map((change) => (
                              <div key={change.field}>
                                <strong>{change.field}</strong>:{" "}
                                {JSON.stringify(change.before) ?? "(none)"} →{" "}
                                {JSON.stringify(change.after)}
                              </div>
                            ))
                          : "No field changes"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <button
            type="button"
            onClick={confirmImport}
            disabled={!preview.valid || !preview.previewToken || !!busy}
            className={`${primaryButton} mt-4`}
          >
            {busy === "import" && <span aria-hidden="true" className={spinner} />}
            {busy === "import" ? "Importing..." : "Confirm import"}
          </button>
        </div>
      )}
    </section>
  );
}
