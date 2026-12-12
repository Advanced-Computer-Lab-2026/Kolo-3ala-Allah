const reference = String.raw`\b(?:REQ(?:S|UIREMENTS?)?)\.?[ \t]*(?:[-_–—][ \t\r\n]*)?(?:#[ \t]*)?\d+\b`;
const number = String.raw`#?\d+\b`;
const references = String.raw`${reference}(?:[ \t]*(?:[,/;–—-]|\band\b|&|\bthrough\b)[ \t]*(?:${reference}|${number}))*(?:\+)?`;
const citation = new RegExp(
  String.raw`[ \t]*(?:\(${references}\)|\[${references}\](?:\([^\r\n)]*\))?|\*\*${references}\*\*|__${references}__|` +
    "`" +
    references +
    "`" +
    String.raw`|${references}|\bREQS?\b)`,
  "gi",
);

export function removeRequirementReferences(text: string): string {
  return text.replace(citation, (match: string, offset: number) => {
    const next = text[offset + match.length];
    return /^[ \t]/.test(match) && next && !/[\s.,:;!?]/.test(next) ? " " : "";
  });
}
