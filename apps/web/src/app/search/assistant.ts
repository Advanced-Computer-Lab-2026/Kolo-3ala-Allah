import type { AiSuggestedPage } from "../../shared/api/ai";
import type { SearchEntry } from "./feature-index";
import { searchFeatures } from "./match";

/**
 * Chronos AI answer helpers. Maps backend-suggested pages back onto the signed-in role's
 * permitted search index so every link preserves its icon and stays role-safe.
 */
export type AssistantAnswer = {
  text: string;
  sources: SearchEntry[];
};

const stopwords = new Set(
  "a an and are can could do does for from get have how i in into is it me my of on or see show the this to want what when where which who why will with you your".split(
    " ",
  ),
);

/** Ranks entries by how many of the question's meaningful words they match. */
export function relatedEntries(entries: SearchEntry[], question: string, limit = 4) {
  const words = question
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 1 && !stopwords.has(word));
  const scores = new Map<string, { entry: SearchEntry; score: number }>();
  for (const word of words) {
    const result = searchFeatures(entries, word);
    for (const { entry } of [...result.pages, ...result.requirements]) {
      if (entry.unavailable) continue;
      const current = scores.get(entry.key);
      const weight = entry.kind === "page" ? 1.2 : 1;
      scores.set(entry.key, { entry, score: (current?.score ?? 0) + weight });
    }
  }
  return [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.entry);
}

/**
 * Resolves backend-suggested pages against the user's permitted `SearchEntry` list,
 * preserving icons and ensuring role-safe navigation.
 */
export function resolveSuggestedPages(
  entries: SearchEntry[],
  suggestedPages: AiSuggestedPage[],
): SearchEntry[] {
  if (suggestedPages.length === 0) return [];
  const available = entries.filter((entry) => !entry.unavailable);
  const seen = new Set<string>();
  const resolved: SearchEntry[] = [];

  for (const suggested of suggestedPages) {
    const normalizedTo = suggested.to.trim();
    if (!normalizedTo) continue;

    const exactReq =
      suggested.requirementId !== undefined
        ? available.find(
            (entry) => entry.requirementId === suggested.requirementId && entry.to === normalizedTo,
          )
        : undefined;
    const byReqId =
      exactReq ??
      (suggested.requirementId !== undefined
        ? available.find((entry) => entry.requirementId === suggested.requirementId)
        : undefined);
    const byPagePath =
      byReqId ??
      available.find((entry) => entry.kind === "page" && entry.to === normalizedTo) ??
      available.find((entry) => entry.to === normalizedTo);

    if (!byPagePath) continue;

    const dedupeKey = `${byPagePath.to}#${suggested.requirementId ?? byPagePath.requirementId ?? ""}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const requirementId = suggested.requirementId ?? byPagePath.requirementId;
    resolved.push({
      ...byPagePath,
      key: `ai-page:${dedupeKey}`,
      title: suggested.title?.trim() || byPagePath.title,
      description: suggested.description?.trim() || byPagePath.description,
      ...(requirementId !== undefined ? { requirementId } : {}),
    });
  }

  return resolved;
}

export async function answerQuestion(
  entries: SearchEntry[],
  question: string,
): Promise<AssistantAnswer> {
  const sources = relatedEntries(entries, question);
  if (sources.length === 0)
    return {
      text: "I couldn't match that to a page you can open. Try naming the task, such as a swap, extra hours or a graduation plan, or a requirement number.",
      sources: [],
    };
  const [first] = sources;
  return {
    text:
      sources.length === 1
        ? `You can do that from ${first?.title}.`
        : `${first?.title} is the closest match. These are the places in Chronos that cover it:`,
    sources,
  };
}
