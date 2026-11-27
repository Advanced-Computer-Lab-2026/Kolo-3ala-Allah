import { useSyncExternalStore } from "react";

/**
 * Small per-user lists kept only in this browser so Home can offer a way back to
 * recent work. Scoped to the signed-in user and cleared on sign-out.
 */
const root = "chronos.recent.";
const changed = "chronos:recent";

function createRecentList<T extends { viewedAt: string }>(
  name: string,
  limit: number,
  keyOf: (entry: T) => string,
  isEntry: (value: unknown) => value is T,
) {
  const prefix = `${root}${name}.`;
  const empty: T[] = [];
  let cache: { key: string; raw: string | null; value: T[] } | null = null;

  function read(userId: string): T[] {
    const key = prefix + userId;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return empty;
    }
    if (cache && cache.key === key && cache.raw === raw) return cache.value;
    let value = empty;
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) value = parsed.filter(isEntry);
    } catch {
      value = empty;
    }
    cache = { key, raw, value };
    return value;
  }

  function remember(userId: string, entry: Omit<T, "viewedAt">) {
    const next = { ...entry, viewedAt: new Date().toISOString() } as T;
    const list = [next, ...read(userId).filter((item) => keyOf(item) !== keyOf(next))].slice(
      0,
      limit,
    );
    try {
      localStorage.setItem(prefix + userId, JSON.stringify(list));
    } catch {
      return;
    }
    window.dispatchEvent(new Event(changed));
  }

  function useList(userId: string | undefined) {
    return useSyncExternalStore(
      subscribe,
      () => (userId ? read(userId) : empty),
      () => empty,
    );
  }

  return { remember, useList };
}

function subscribe(listener: () => void) {
  window.addEventListener(changed, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener("storage", listener);
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export type RecentStudent = {
  id: string;
  fullName: string;
  studentId: string | null;
  studentType: "normal-student" | "advising-student";
  viewedAt: string;
};

/** Students whose details were loaded, so places can show a name instead of an id. */
const students = createRecentList<RecentStudent>(
  "students",
  30,
  (entry) => entry.id,
  (value): value is RecentStudent =>
    isRecord(value) && typeof value.id === "string" && typeof value.fullName === "string",
);

export type RecentPlace = {
  /** Path and query string, exactly as visited. */
  path: string;
  /** Set when the place is about one student, such as their timetable or details. */
  studentUserId?: string;
  /** "details" marks the student drawer, which has no URL of its own. */
  kind?: "page" | "details";
  viewedAt: string;
};

/** Pages visited, keyed by pathname (or pathname and student) so filters update in place. */
const places = createRecentList<RecentPlace>(
  "places",
  8,
  (entry) => `${entry.kind ?? "page"}|${entry.path.split("?")[0]}|${entry.studentUserId ?? ""}`,
  (value): value is RecentPlace => isRecord(value) && typeof value.path === "string",
);

export const rememberStudent = students.remember;
export const useRecentStudents = students.useList;
export const rememberPlace = places.remember;
export const useRecentPlaces = places.useList;

export function forgetRecentStudents() {
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(root) || key.startsWith("chronos.recent-students."))
        localStorage.removeItem(key);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(changed));
}
