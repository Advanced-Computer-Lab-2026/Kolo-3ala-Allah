/** Demo data preparation only; never use this to rewrite request-time room identities. */
export function cleanDemoRoomLabel(label: string) {
  return label
    .trim()
    .replace(/(?:\s*\(G\d+\))+\s*$/i, "")
    .replace(/^Demo Lab (\d+)$/i, "Computing Lab $1")
    .replace(/^Demo (C\d+\.101)$/i, "Classroom $1")
    .trim();
}

export function campusTeachingRoomLabel(component: string, number: number) {
  return component === "lab" ? `Computing Lab ${number}` : `Classroom C${number}.101`;
}
