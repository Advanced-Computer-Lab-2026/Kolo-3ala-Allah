import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { type ClientSession } from "mongoose";
import { parse } from "csv-parse/sync";
import { createCourseSchema, type CreateCourseInput } from "./contract.js";
import { Course } from "./model.js";
import { withCourseCatalogueMutation } from "./mutation.js";

export const courseCsvHeaders = [
  "code",
  "name",
  "creditHours",
  "courseType",
  "faculty",
  "majors",
  "recommendedSemesters",
  "offeringSeasons",
  "prerequisites",
] as const;
export const courseCsvTemplate = `${courseCsvHeaders.join(",")}\n`;
export const maxCourseCsvBytes = 100_000;
export const maxCourseCsvRows = 500;

export type ImportIssue = { row: number; field: string; message: string };
export type ImportRow = {
  row: number;
  code: string;
  action: "create" | "update";
  changes: { field: string; before: unknown; after: unknown }[];
};
export type ImportPreview = {
  valid: boolean;
  createCount: number;
  updateCount: number;
  rows: ImportRow[];
  errors: ImportIssue[];
  previewToken: string | null;
};

export class ImportRequestError extends Error {
  constructor(
    public readonly status: 400 | 409 | 503,
    message: string,
  ) {
    super(message);
  }
}

type Stored = {
  _id: { toString(): string };
  code: string;
  updatedAt?: Date;
  name: string;
  creditHours: number | null;
  courseType: string;
  faculty: string;
  majors: string[];
  recommendedSemesters: number[];
  offeringSeasons: string[];
  prerequisites: string[];
};
type ParsedRow = { row: number; value: CreateCourseInput };
const normalizeCode = (code: string) => {
  const spaced = code.trim().replace(/\s+/g, " ");
  const standard = /^([a-z]+)\s*(\d+)$/i.exec(spaced);
  return standard ? `${standard[1]!.toUpperCase()} ${standard[2]}` : spaced;
};
const identity = (code: string) => normalizeCode(code).toLocaleLowerCase("en");
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

function catalogueDigest(courses: Stored[]) {
  return digest(
    JSON.stringify(
      courses
        .map((course) => ({
          id: course._id.toString(),
          code: course.code,
          updatedAt: course.updatedAt?.toISOString(),
          name: course.name,
          creditHours: course.creditHours,
          courseType: course.courseType,
          faculty: course.faculty,
          majors: course.majors,
          recommendedSemesters: course.recommendedSemesters,
          offeringSeasons: course.offeringSeasons,
          prerequisites: course.prerequisites,
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    ),
  );
}

function secret() {
  const value = process.env.BETTER_AUTH_SECRET;
  if (!value || value.length < 32)
    throw new ImportRequestError(503, "Preview signing is unavailable.");
  return value;
}

function sign(payload: {
  administratorId: string;
  file: string;
  catalogue: string;
  expiresAt: number;
}) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${signature}`;
}

function verify(token: string, administratorId: string, csv: string) {
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra || body.length > 2048)
    throw new ImportRequestError(409, "Preview is invalid. Preview the file again.");
  const expected = createHmac("sha256", secret()).update(body).digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    throw new ImportRequestError(409, "Preview is invalid. Preview the file again.");
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    throw new ImportRequestError(409, "Preview is invalid. Preview the file again.");
  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    throw new ImportRequestError(409, "Preview is invalid. Preview the file again.");
  }
  if (!payload || typeof payload !== "object")
    throw new ImportRequestError(409, "Preview is invalid. Preview the file again.");
  const data = payload as Record<string, unknown>;
  if (
    data.administratorId !== administratorId ||
    data.file !== digest(csv) ||
    typeof data.expiresAt !== "number" ||
    data.expiresAt <= Date.now() ||
    typeof data.catalogue !== "string"
  )
    throw new ImportRequestError(409, "Preview expired or changed. Preview the file again.");
  return data.catalogue;
}

function list(cell: string) {
  return cell.split("|").map((part) => part.trim());
}

function headerKey(value: string) {
  return value.replace(/\s+/g, "").toLocaleLowerCase("en");
}

const fieldGuidance: Record<(typeof courseCsvHeaders)[number], string> = {
  code: "Enter a course code (1-30 characters).",
  name: "Enter a course name (1-120 characters).",
  creditHours: "Enter a number from 0 to 30, such as 3 or 3.5.",
  courseType: "Use core, elective, or huma.",
  faculty: "Enter a faculty name (1-50 characters).",
  majors: "Enter at least one major; separate multiple majors with |.",
  recommendedSemesters: "Use semester numbers 1 to 10, separated with |.",
  offeringSeasons: "Use winter, spring, or summer; separate multiple seasons with |.",
  prerequisites: "Enter course codes separated with |, or leave this cell blank.",
};

function sourceLine(item: { raw: string; info: { lines: number } }) {
  const breaks = item.raw.match(/\r\n|\n|\r/g)?.length ?? 0;
  return item.info.lines - breaks + (/\r\n$|\n$|\r$/.test(item.raw) ? 1 : 0);
}

export function parseCourseCsv(csv: string): { rows: ParsedRow[]; errors: ImportIssue[] } {
  const errors: ImportIssue[] = [];
  if (Buffer.byteLength(csv, "utf8") > maxCourseCsvBytes)
    return {
      rows: [],
      errors: [
        { row: 1, field: "file", message: "This file is too large. Choose a CSV under 100 KB." },
      ],
    };
  let records: { record: string[]; raw: string; info: { lines: number } }[];
  try {
    records = parse(csv, {
      bom: true,
      info: true,
      raw: true,
      skip_empty_lines: true,
      relax_column_count: true,
    }) as unknown as typeof records;
  } catch (error) {
    const line =
      typeof error === "object" &&
      error !== null &&
      "lines" in error &&
      typeof error.lines === "number"
        ? error.lines
        : 1;
    return {
      rows: [],
      errors: [
        {
          row: line,
          field: "file",
          message: "This CSV could not be read. Check commas and quoted text near this line.",
        },
      ],
    };
  }
  if (records.length === 0)
    return {
      rows: [],
      errors: [
        {
          row: 1,
          field: "file",
          message: "This CSV is empty. Add the header row and at least one course.",
        },
      ],
    };
  const rawHeaders = records[0]!.record.map((value) => value.trim());
  const headers = rawHeaders.map(
    (value) => courseCsvHeaders.find((header) => headerKey(header) === headerKey(value)) ?? value,
  );
  for (const header of courseCsvHeaders)
    if (!headers.includes(header))
      errors.push({
        row: 1,
        field: header,
        message: `Required column "${header}" is missing. Add it to the first row.`,
      });
  const seenHeaders = new Set<string>();
  for (const [index, header] of headers.entries()) {
    if (!courseCsvHeaders.includes(header as (typeof courseCsvHeaders)[number]))
      errors.push({
        row: 1,
        field: rawHeaders[index] || "header",
        message: `Column "${rawHeaders[index] || "(blank)"}" is not recognized. Use only the nine columns in the template.`,
      });
    if (seenHeaders.has(headerKey(header)))
      errors.push({
        row: 1,
        field: header,
        message: `Column "${header}" appears more than once. Keep only one.`,
      });
    seenHeaders.add(headerKey(header));
  }
  if (records.length - 1 > maxCourseCsvRows)
    errors.push({
      row: sourceLine(records[maxCourseCsvRows + 1]!),
      field: "file",
      message: "This CSV has more than 500 courses. Split it into smaller files.",
    });
  if (records.length === 1)
    errors.push({
      row: 1,
      field: "file",
      message: "Add at least one course below the header row.",
    });
  if (errors.length > 0) return { rows: [], errors };

  const rows: ParsedRow[] = [];
  for (const item of records.slice(1)) {
    const row = sourceLine(item);
    if (item.record.length !== headers.length) {
      errors.push({
        row,
        field: "file",
        message: `This row has ${item.record.length} cells, but the header has ${headers.length}. Check for a missing comma or quote text containing commas.`,
      });
      continue;
    }
    const values = Object.fromEntries(
      headers.map((header, index) => [header, item.record[index]!.trim()]),
    );
    const input = {
      code: normalizeCode(values.code!),
      name: values.name,
      creditHours: /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(values.creditHours!)
        ? Number(values.creditHours)
        : NaN,
      courseType: values.courseType!.toLocaleLowerCase("en"),
      faculty: values.faculty,
      majors: list(values.majors!),
      recommendedSemesters: list(values.recommendedSemesters!).map((part) =>
        /^\d+$/.test(part) ? Number(part) : NaN,
      ),
      offeringSeasons: list(values.offeringSeasons!).map((season) =>
        season.toLocaleLowerCase("en"),
      ),
      prerequisites:
        values.prerequisites === "" ? [] : list(values.prerequisites!).map(normalizeCode),
    };
    const parsed = createCourseSchema.safeParse(input);
    if (!parsed.success) {
      const reported = new Set<string>();
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? "file");
        const message = fieldGuidance[field as keyof typeof fieldGuidance] ?? issue.message;
        if (!reported.has(`${field}:${message}`)) errors.push({ row, field, message });
        reported.add(`${field}:${message}`);
      }
    } else rows.push({ row, value: parsed.data });
  }
  return { rows, errors };
}

function inspect(csv: string, courses: Stored[]) {
  const parsed = parseCourseCsv(csv);
  const errors = [...parsed.errors];
  const existing = new Map(courses.map((course) => [identity(course.code), course]));
  const incoming = new Map<string, ParsedRow>();
  for (const row of parsed.rows) {
    const key = identity(row.value.code);
    const other = incoming.get(key);
    if (other)
      errors.push({
        row: row.row,
        field: "code",
        message: `This course code is also on row ${other.row}. Keep only one row per course.`,
      });
    else incoming.set(key, row);
  }
  const graph = new Map(
    courses.map((course) => [identity(course.code), course.prerequisites.map(identity)]),
  );
  for (const row of incoming.values())
    graph.set(identity(row.value.code), row.value.prerequisites.map(identity));
  const visit = (code: string, path: Set<string>): boolean => {
    if (path.has(code)) return true;
    path.add(code);
    for (const prerequisite of graph.get(code) ?? []) if (visit(prerequisite, path)) return true;
    path.delete(code);
    return false;
  };
  for (const row of parsed.rows) {
    const key = identity(row.value.code);
    for (const prerequisite of row.value.prerequisites) {
      const reference = identity(prerequisite);
      if (reference === key)
        errors.push({
          row: row.row,
          field: "prerequisites",
          message: `"${row.value.code}" cannot list itself as a prerequisite.`,
        });
      else if (!graph.has(reference))
        errors.push({
          row: row.row,
          field: "prerequisites",
          message: `"${prerequisite}" is not in the catalogue or this file. Add that course or remove it from prerequisites.`,
        });
    }
    if (visit(key, new Set()))
      errors.push({
        row: row.row,
        field: "prerequisites",
        message: `"${row.value.code}" creates a prerequisite loop. Check its prerequisites and related rows.`,
      });
  }
  const canonical = new Map(courses.map((course) => [identity(course.code), course.code]));
  for (const row of parsed.rows)
    if (!canonical.has(identity(row.value.code)))
      canonical.set(identity(row.value.code), row.value.code);
  const normalized = parsed.rows.map(({ row, value }) => ({
    row,
    value: {
      ...value,
      prerequisites: value.prerequisites.map((code) => canonical.get(identity(code)) ?? code),
    },
  }));
  const fields = courseCsvHeaders.filter((header) => header !== "code");
  const rows = normalized.map(({ row, value }) => {
    const current = existing.get(identity(value.code));
    return {
      row,
      code: current?.code ?? value.code,
      action: current ? ("update" as const) : ("create" as const),
      changes: fields.flatMap((field) => {
        const before = current ? current[field] : null;
        const after = value[field];
        return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ field, before, after }];
      }),
    };
  });
  return { parsed: normalized, rows, errors };
}

export async function previewCourseImport(
  csv: string,
  administratorId: string,
): Promise<ImportPreview> {
  const courses = (await Course.find().lean()) as Stored[];
  const result = inspect(csv, courses);
  const valid = result.errors.length === 0;
  return {
    valid,
    createCount: result.rows.filter((r) => r.action === "create").length,
    updateCount: result.rows.filter((r) => r.action === "update").length,
    rows: result.rows,
    errors: result.errors,
    previewToken: valid
      ? sign({
          administratorId,
          file: digest(csv),
          catalogue: catalogueDigest(courses),
          expiresAt: Date.now() + 10 * 60_000,
        })
      : null,
  };
}

export async function commitCourseImport(csv: string, token: string, administratorId: string) {
  const expectedCatalogue = verify(token, administratorId, csv);
  const parsed = parseCourseCsv(csv);
  if (parsed.errors.length)
    throw new ImportRequestError(400, "CSV is invalid. Preview the file again.");
  try {
    await Course.init();
    const indexes = await Course.collection.indexes();
    if (
      !indexes.some(
        (index) =>
          index.name === "code_ci_unique" &&
          index.unique === true &&
          index.collation?.locale === "en" &&
          index.collation?.strength === 2,
      )
    )
      throw new ImportRequestError(503, "Case-insensitive course-code protection is unavailable.");
  } catch (error) {
    if (error instanceof ImportRequestError) throw error;
    throw new ImportRequestError(
      503,
      "Course-code index is unavailable; no courses were imported.",
    );
  }
  return withCourseCatalogueMutation(async (session: ClientSession) => {
    const courses = (await Course.find().session(session).lean()) as Stored[];
    if (catalogueDigest(courses) !== expectedCatalogue)
      throw new ImportRequestError(409, "The catalogue changed. Preview the file again.");
    const result = inspect(csv, courses);
    if (result.errors.length)
      throw new ImportRequestError(400, "CSV is invalid. Preview the file again.");
    const byCode = new Map(courses.map((course) => [identity(course.code), course]));
    for (const { value } of result.parsed) {
      const current = byCode.get(identity(value.code));
      const { code: _code, requiredSessions: _sessions, ...fields } = value;
      if (current) {
        const updated = await Course.updateOne(
          { _id: current._id, updatedAt: current.updatedAt } as never,
          { $set: fields },
          { session, runValidators: true },
        );
        if (updated.matchedCount !== 1)
          throw new ImportRequestError(409, "A course changed. Preview the file again.");
      } else await Course.create([{ ...fields, code: value.code }], { session });
    }
    return {
      created: result.rows.filter((row) => row.action === "create").length,
      updated: result.rows.filter((row) => row.action === "update").length,
    };
  });
}
