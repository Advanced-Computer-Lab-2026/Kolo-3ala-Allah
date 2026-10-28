const paths: Record<string, string> = {
  key: "M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM10 11v10m0-4h4m-4-3h3",
  restart_alt: "M3 10a9 9 0 1 1 2 8M3 3v7h7",
  mail: "M3 5h18v14H3zM3 5l9 7 9-7",
  lock: "M6 10V7a6 6 0 0 1 12 0v3M4 10h16v12H4zM12 14v4",
  visibility: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  visibility_off:
    "M3 3l18 18M9 5a11 11 0 0 1 3 0c6 0 10 7 10 7a20 20 0 0 1-3 4M6 6a20 20 0 0 0-4 6s4 7 10 7a11 11 0 0 0 5-1",
  arrow_forward: "M4 12h16m-6-6 6 6-6 6",
  arrow_back: "M20 12H4m6-6-6 6 6 6",
  check_circle: "m7 12 3 3 7-7M22 12a10 10 0 1 1-3-7",
};
export function SymbolIcon({ name, className = "size-5" }: { name: string; className?: string }) {
  return (
    <svg
      className={className + " inline-block size-5 shrink-0"}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] ?? paths.arrow_forward} />
    </svg>
  );
}
