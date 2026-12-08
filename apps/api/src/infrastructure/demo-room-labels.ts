/** Demo data preparation only; never use this to rewrite request-time room identities. */
export function cleanDemoRoomLabel(label: string) {
  return label
    .trim()
    .replace(/(?:\s*\(G\d+\))+\s*$/i, "")
    .trim();
}
