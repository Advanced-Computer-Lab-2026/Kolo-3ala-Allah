import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { ChronosKnowledgeBase, KnowledgeChunk, RequirementRecord } from "./types.js";

const REQUIREMENTS_REL_PATH = path.join(".agent", "requirements", "requirements.md");

const POLICY_DOC_FILES = [
  "schedules.md",
  "profiles.md",
  "notifications.md",
  "google-calendar.md",
  "authentication.md",
  "assistant-feature-guide.md",
] as const;

const STAKEHOLDER_ROLE_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bnormal\s+student\b/i, "normal-student"],
  [/\badvising\s+student\b/i, "advising-student"],
  [/\badvisor\b/i, "advisor"],
  [/\bcoordinator\b/i, "coordinator"],
  [/\badministrator\b/i, "administrator"],
];

const KEYWORD_STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "has",
  "have",
  "in",
  "is",
  "it",
  "its",
  "may",
  "must",
  "my",
  "not",
  "of",
  "on",
  "only",
  "or",
  "should",
  "that",
  "the",
  "their",
  "this",
  "to",
  "when",
  "with",
]);

let cachedKnowledgeBase: ChronosKnowledgeBase | null = null;

function getModuleDir(): string {
  if (typeof import.meta.dirname === "string" && import.meta.dirname.length > 0) {
    return import.meta.dirname;
  }
  return path.dirname(fileURLToPath(import.meta.url));
}

export function resolveWorkspaceRoot(): string {
  const candidates: string[] = [];
  const seen = new Set<string>();

  const addCandidate = (dir: string): void => {
    const resolved = path.resolve(dir);
    if (!seen.has(resolved)) {
      seen.add(resolved);
      candidates.push(resolved);
    }
  };

  addCandidate(process.cwd());
  addCandidate(path.resolve(process.cwd(), ".."));
  addCandidate(path.resolve(process.cwd(), "../.."));
  addCandidate(path.resolve(process.cwd(), "../../.."));

  let current = getModuleDir();
  for (let depth = 0; depth < 8; depth += 1) {
    addCandidate(current);
    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, REQUIREMENTS_REL_PATH))) {
      return candidate;
    }
  }

  throw new Error(
    `Unable to locate Chronos workspace root containing ${REQUIREMENTS_REL_PATH}. Checked: ${candidates.join(", ")}`,
  );
}

export function mapStakeholdersToRoles(stakeholders: string): string[] {
  const roles: string[] = [];
  const parts = stakeholders
    .split(/[/,]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  for (const part of parts) {
    for (const [pattern, slug] of STAKEHOLDER_ROLE_MAP) {
      if (pattern.test(part) && !roles.includes(slug)) {
        roles.push(slug);
      }
    }
  }

  if (roles.length === 0) {
    for (const [pattern, slug] of STAKEHOLDER_ROLE_MAP) {
      if (pattern.test(stakeholders) && !roles.includes(slug)) {
        roles.push(slug);
      }
    }
  }

  return roles;
}

function cleanMarkdownCell(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractStoredFormulaValue(raw: string): string {
  const match = /Stored formula result:\s*([^\r\n]+)/i.exec(raw);
  if (match && match[1]) {
    return match[1].trim();
  }
  return cleanMarkdownCell(raw);
}

function extractKeywords(text: string, extras: string[] = []): string[] {
  const tokens = new Set<string>();
  for (const extra of extras) {
    const normalized = extra.trim().toLowerCase();
    if (normalized.length > 0) {
      tokens.add(normalized);
    }
  }

  const words = text.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? [];
  for (const word of words) {
    if (word.length < 2 || KEYWORD_STOPWORDS.has(word)) {
      continue;
    }
    tokens.add(word);
  }

  return Array.from(tokens).slice(0, 64);
}

function sliceSection(markdown: string, heading: string, nextHeading?: string): string {
  const startMarker = `## ${heading}`;
  const startIdx = markdown.indexOf(startMarker);
  if (startIdx === -1) {
    return "";
  }
  const bodyStart = startIdx + startMarker.length;
  if (!nextHeading) {
    return markdown.slice(bodyStart);
  }
  const nextMarker = `## ${nextHeading}`;
  const endIdx = markdown.indexOf(nextMarker, bodyStart);
  return endIdx === -1 ? markdown.slice(bodyStart) : markdown.slice(bodyStart, endIdx);
}

function parseBoldFields(block: string): Map<string, string> {
  const fields = new Map<string, string>();
  const normalized = block.replace(/\r\n/g, "\n");
  const headerRe = /^\*\*([^*]+)\*\*\s*$/gm;
  const matches: Array<{ header: string; start: number; end: number }> = [];

  let match: RegExpExecArray | null;
  while ((match = headerRe.exec(normalized)) !== null) {
    const headerText = match[1];
    if (headerText) {
      matches.push({
        header: headerText.trim(),
        start: match.index,
        end: match.index + match[0].length,
      });
    }
  }

  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i];
    if (!current) {
      continue;
    }
    const next = matches[i + 1];
    const valueSlice = normalized.slice(current.end, next ? next.start : normalized.length);
    fields.set(current.header, valueSlice.trim());
  }

  return fields;
}

function findFieldValue(fields: Map<string, string>, prefix: string): string {
  const lowerPrefix = prefix.toLowerCase();
  for (const [key, value] of fields.entries()) {
    if (key.toLowerCase().startsWith(lowerPrefix)) {
      return cleanMarkdownCell(value);
    }
  }
  return "";
}

function parseFunctionalRequirements(markdown: string): {
  requirements: Map<number, RequirementRecord>;
  requirementChunks: Map<number, KnowledgeChunk>;
  chunks: KnowledgeChunk[];
} {
  const section = sliceSection(markdown, "Functional Requirements", "Non-functional Requirements");
  const requirements = new Map<number, RequirementRecord>();
  const requirementChunks = new Map<number, KnowledgeChunk>();
  const chunks: KnowledgeChunk[] = [];

  const normalized = section.replace(/\r\n/g, "\n");
  const blockRe = /^### Requirement (\d+)\s*$/gm;
  const headers: Array<{ id: number; start: number; end: number }> = [];

  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(normalized)) !== null) {
    const idStr = match[1];
    if (idStr) {
      headers.push({
        id: Number.parseInt(idStr, 10),
        start: match.index,
        end: match.index + match[0].length,
      });
    }
  }

  for (let i = 0; i < headers.length; i += 1) {
    const current = headers[i];
    if (!current) {
      continue;
    }
    const next = headers[i + 1];
    let body = normalized.slice(current.end, next ? next.start : normalized.length);

    // Trim trailing workbook summary rows (e.g., "### Source row 130")
    const trailingSourceRowIdx = body.search(/^### Source row \d+/m);
    if (trailingSourceRowIdx !== -1) {
      body = body.slice(0, trailingSourceRowIdx);
    }

    const fields = parseBoldFields(body);
    const id = current.id;
    const dependsOn = findFieldValue(fields, "Depends on") || "—";
    const stakeholders = findFieldValue(fields, "As a");
    const allowedRoles = mapStakeholdersToRoles(stakeholders);
    const action = findFieldValue(fields, "I should be able to");
    const comments = findFieldValue(fields, "Extra comments");
    const sprint = findFieldValue(fields, "Sprint");

    const record: RequirementRecord = {
      id,
      dependsOn,
      stakeholders,
      allowedRoles,
      action,
      comments,
      sprint,
    };
    requirements.set(id, record);

    const contentLines = [
      `Requirement ${id} (REQ-${id})`,
      `Stakeholders: ${stakeholders} (roles: ${allowedRoles.join(", ")})`,
      `Action: ${action}`,
    ];
    if (comments.length > 0) {
      contentLines.push(`Advising rules / notes: ${comments}`);
    }
    if (dependsOn.length > 0 && dependsOn !== "—") {
      contentLines.push(`Depends on: ${dependsOn}`);
    }
    if (sprint.length > 0) {
      contentLines.push(`Sprint: ${sprint}`);
    }

    const chunk: KnowledgeChunk = {
      id: `req-${id}`,
      category: "requirement",
      title: `REQ-${id}: ${action}`,
      content: contentLines.join("\n"),
      source: `.agent/requirements/requirements.md#requirement-${id}`,
      requirementId: id,
      allowedRoles,
      keywords: extractKeywords(`${action} ${comments} ${stakeholders}`, [
        `req-${id}`,
        `req ${id}`,
        `requirement ${id}`,
        ...allowedRoles,
      ]),
    };

    requirementChunks.set(id, chunk);
    chunks.push(chunk);
  }

  return { requirements, requirementChunks, chunks };
}

function parseSourceRowCells(block: string): Record<string, string> {
  const fields = parseBoldFields(block);
  const cells: Record<string, string> = {};
  for (const [header, value] of fields.entries()) {
    const colMatch = /^([A-Z]+)\s*\([A-Z]+\d+\)/.exec(header);
    if (colMatch && colMatch[1]) {
      cells[colMatch[1]] = value.trim();
    }
  }
  return cells;
}

function parseNonFunctionalRequirements(markdown: string): KnowledgeChunk[] {
  const section = sliceSection(markdown, "Non-functional Requirements", "MET and DMET Curriculum");
  if (!section) {
    return [];
  }

  const rows = section
    .replace(/\r\n/g, "\n")
    .split(/^### Source row \d+\s*$/m)
    .slice(1);

  const uxItems: string[] = [];
  const uiItems: string[] = [];
  const stabilityItems: string[] = [];
  let mode: "ux" | "ui" | "stability" = "ux";
  let introNote = "";

  for (const row of rows) {
    const cells = parseSourceRowCells(row);
    const colA = cleanMarkdownCell(cells["A"] ?? "");
    const colB = cleanMarkdownCell(cells["B"] ?? "");
    const colC = cleanMarkdownCell(cells["C"] ?? "");
    const colD = cleanMarkdownCell(cells["D"] ?? "");
    const colE = cleanMarkdownCell(cells["E"] ?? "");

    if (!colB || colB.toLowerCase() === "total") {
      continue;
    }

    if (colB.toUpperCase().startsWith("NOTE:")) {
      introNote = colB;
      continue;
    }
    if (colB === "UX") {
      mode = "ux";
      continue;
    }
    if (colB === "UI") {
      mode = "ui";
      continue;
    }

    const parts = [colA ? `${colA}. ${colB}` : colB];
    if (colD) {
      parts.push(`(${colD} marks${colC ? `, Sprint ${colC}` : ""})`);
    }
    if (colE) {
      parts.push(`— ${colE}`);
    }
    const line = parts.join(" ");

    if (/smooth app flow/i.test(colB)) {
      mode = "stability";
      stabilityItems.push(line);
    } else if (mode === "ux") {
      uxItems.push(line);
    } else if (mode === "ui") {
      uiItems.push(line);
    } else {
      stabilityItems.push(line);
    }
  }

  const chunks: KnowledgeChunk[] = [];

  if (uxItems.length > 0) {
    const content = [introNote, ...uxItems].filter(Boolean).join("\n");
    chunks.push({
      id: "nfr-ux",
      category: "non-functional",
      title: "Non-functional Requirements — UX Criteria",
      content,
      source: ".agent/requirements/requirements.md#non-functional-requirements",
      keywords: extractKeywords(content, [
        "non-functional",
        "ux",
        "usability",
        "navigation",
        "learnability",
      ]),
    });
  }

  if (uiItems.length > 0) {
    const content = uiItems.join("\n");
    chunks.push({
      id: "nfr-ui",
      category: "non-functional",
      title: "Non-functional Requirements — UI Criteria",
      content,
      source: ".agent/requirements/requirements.md#non-functional-requirements",
      keywords: extractKeywords(content, ["non-functional", "ui", "interface", "consistency"]),
    });
  }

  if (stabilityItems.length > 0) {
    const content = stabilityItems.join("\n");
    chunks.push({
      id: "nfr-stability",
      category: "non-functional",
      title: "Non-functional Requirements — App Flow & Regression Stability",
      content,
      source: ".agent/requirements/requirements.md#non-functional-requirements",
      keywords: extractKeywords(content, ["non-functional", "stability", "regression", "app-flow"]),
    });
  }

  return chunks;
}

type CurriculumGroup = {
  semester: string;
  major: string;
  courses: string[];
  courseCodes: string[];
};

function parseCurriculum(markdown: string): KnowledgeChunk[] {
  const section = sliceSection(markdown, "MET and DMET Curriculum", "Evaluation DB");
  if (!section) {
    return [];
  }

  const rows = section
    .replace(/\r\n/g, "\n")
    .split(/^### Source row \d+\s*$/m)
    .slice(1);

  const chunks: KnowledgeChunk[] = [];
  const groups = new Map<string, CurriculumGroup>();

  let currentSemester = "General";
  let currentMajor = "Shared";
  let generalNote = "";

  const ensureGroup = (semester: string, major: string): CurriculumGroup => {
    const key = `${semester}::${major}`;
    const existing = groups.get(key);
    if (existing) {
      return existing;
    }
    const created: CurriculumGroup = {
      semester,
      major,
      courses: [],
      courseCodes: [],
    };
    groups.set(key, created);
    return created;
  };

  for (const row of rows) {
    const cells = parseSourceRowCells(row);
    const colA = cleanMarkdownCell(cells["A"] ?? "");
    const colB = cleanMarkdownCell(cells["B"] ?? "");
    const colC = cleanMarkdownCell(cells["C"] ?? "");
    const colD = cleanMarkdownCell(cells["D"] ?? "");
    const colE = cleanMarkdownCell(cells["E"] ?? "");
    const colF = cleanMarkdownCell(cells["F"] ?? "");
    const colG = extractStoredFormulaValue(cells["G"] ?? "");
    const prereqs = [cells["H"], cells["I"], cells["J"]]
      .map((val) => cleanMarkdownCell(val ?? ""))
      .filter((val) => val.length > 0 && val.toUpperCase() !== "X");

    if (colA.startsWith("Note that")) {
      generalNote = colA;
      continue;
    }

    if (
      /^\d+(?:st|nd|rd|th)\s+Semester$/i.test(colA) ||
      /^(?:English|German)\s+courses/i.test(colA)
    ) {
      currentSemester = colA;
      currentMajor = "Shared";
      continue;
    }

    if (colA.toLowerCase() === "course code") {
      continue;
    }

    if (/^For\s+CSEN\s+Major/i.test(colC)) {
      currentMajor = "CSEN Major";
      continue;
    }
    if (/^For\s+DMET\s+Major/i.test(colC)) {
      currentMajor = "DMET Major";
      continue;
    }

    if (!colA || !colC) {
      continue;
    }

    const code = colB ? `${colA} ${colB}` : colA;
    const compactCode = code.replace(/\s+/g, "").toLowerCase();
    const hoursParts: string[] = [];
    if (colG) {
      hoursParts.push(`${colG}h total`);
    }
    if (colD || colE || colF) {
      hoursParts.push(`${colD || "0"}L/${colE || "0"}T/${colF || "0"}Lab`);
    }
    const prereqText = prereqs.length > 0 ? `prereqs: ${prereqs.join(", ")}` : "prereqs: none";

    const courseLine = `${code} — ${colC} (${hoursParts.join(", ")}; ${prereqText})`;
    const group = ensureGroup(currentSemester, currentMajor);
    group.courses.push(courseLine);
    group.courseCodes.push(code.toLowerCase(), compactCode);
  }

  if (generalNote) {
    chunks.push({
      id: "curriculum-overview",
      category: "curriculum",
      title: "MET and DMET Curriculum — Credit & Slot Conventions",
      content: generalNote,
      source: ".agent/requirements/requirements.md#met-and-dmet-curriculum",
      keywords: extractKeywords(generalNote, [
        "curriculum",
        "hours",
        "lecture",
        "tutorial",
        "lab",
        "bachelor",
        "8th semester",
      ]),
    });
  }

  let groupIdx = 0;
  for (const group of groups.values()) {
    if (group.courses.length === 0) {
      continue;
    }
    groupIdx += 1;
    const title = `MET/DMET Curriculum — ${group.semester} (${group.major})`;
    const content = [`${group.semester} — ${group.major}`, ...group.courses].join("\n");

    chunks.push({
      id: `curriculum-${groupIdx}-${group.semester.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${group.major.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      category: "curriculum",
      title,
      content,
      source: ".agent/requirements/requirements.md#met-and-dmet-curriculum",
      keywords: extractKeywords(content, [
        "curriculum",
        group.semester.toLowerCase(),
        group.major.toLowerCase(),
        ...group.courseCodes,
      ]),
    });
  }

  return chunks;
}

function parsePolicyDocs(workspaceRoot: string): KnowledgeChunk[] {
  const chunks: KnowledgeChunk[] = [];
  const docsDir = path.join(workspaceRoot, "docs");

  for (const fileName of POLICY_DOC_FILES) {
    const filePath = path.join(docsDir, fileName);
    if (!fs.existsSync(filePath)) {
      continue;
    }

    const raw = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n").trim();
    if (!raw) {
      continue;
    }

    const slugBase = fileName.replace(/\.md$/i, "");
    const h1Match = /^#\s+(.+)$/m.exec(raw);
    const docTitle = h1Match?.[1]?.trim() ?? slugBase;

    const h2Re = /^##\s+(.+)$/gm;
    const sections: Array<{ heading: string; start: number; end: number }> = [];
    let match: RegExpExecArray | null;
    while ((match = h2Re.exec(raw)) !== null) {
      if (match[1]) {
        sections.push({
          heading: match[1].trim(),
          start: match.index,
          end: match.index + match[0].length,
        });
      }
    }

    if (sections.length === 0) {
      chunks.push({
        id: `doc-${slugBase}-overview`,
        category: "policy-doc",
        title: `${docTitle}`,
        content: raw,
        source: `docs/${fileName}`,
        keywords: extractKeywords(`${docTitle} ${raw}`, [slugBase, "policy"]),
      });
      continue;
    }

    const firstSection = sections[0];
    if (firstSection && firstSection.start > 0) {
      const intro = raw.slice(0, firstSection.start).trim();
      const introWithoutH1 = intro.replace(/^#\s+.+\n*/, "").trim();
      if (introWithoutH1.length >= 40) {
        chunks.push({
          id: `doc-${slugBase}-intro`,
          category: "policy-doc",
          title: `${docTitle} — Overview`,
          content: intro,
          source: `docs/${fileName}`,
          keywords: extractKeywords(`${docTitle} ${intro}`, [slugBase]),
        });
      }
    }

    for (let i = 0; i < sections.length; i += 1) {
      const current = sections[i];
      if (!current) {
        continue;
      }
      const next = sections[i + 1];
      const body = raw.slice(current.end, next ? next.start : raw.length).trim();
      if (!body) {
        continue;
      }

      const headingSlug = current.heading
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      chunks.push({
        id: `doc-${slugBase}-${headingSlug || i + 1}`,
        category: "policy-doc",
        title: `${docTitle} — ${current.heading}`,
        content: `## ${current.heading}\n\n${body}`,
        source: `docs/${fileName}#${headingSlug}`,
        keywords: extractKeywords(`${docTitle} ${current.heading} ${body}`, [slugBase]),
      });
    }
  }

  return chunks;
}

export function loadChronosKnowledgeBase(): ChronosKnowledgeBase {
  if (cachedKnowledgeBase) {
    return cachedKnowledgeBase;
  }

  const workspaceRoot = resolveWorkspaceRoot();
  const requirementsPath = path.join(workspaceRoot, REQUIREMENTS_REL_PATH);
  const requirementsMarkdown = fs.readFileSync(requirementsPath, "utf8");

  const {
    requirements,
    requirementChunks,
    chunks: reqChunks,
  } = parseFunctionalRequirements(requirementsMarkdown);
  const nfrChunks = parseNonFunctionalRequirements(requirementsMarkdown);
  const curriculumChunks = parseCurriculum(requirementsMarkdown);
  const policyDocChunks = parsePolicyDocs(workspaceRoot);

  cachedKnowledgeBase = {
    chunks: [...reqChunks, ...nfrChunks, ...policyDocChunks, ...curriculumChunks],
    requirements,
    requirementChunks,
    loadedFrom: workspaceRoot,
  };

  return cachedKnowledgeBase;
}
