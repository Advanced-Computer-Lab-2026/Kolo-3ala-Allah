export function SymbolIcon({ name, className = "text-xl" }: { name: string; className?: string }) {
  return (
    <span
      className={`inline-block shrink-0 font-symbols leading-none font-normal tracking-normal whitespace-nowrap not-italic normal-case [font-feature-settings:'liga'] ${className}`}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}
