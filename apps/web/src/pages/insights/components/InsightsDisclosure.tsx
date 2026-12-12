import type { ReactNode } from "react";
import { Icon } from "../../../shared/ui/Icon";

export function InsightsDisclosure({
  title,
  summary,
  name,
  children,
}: {
  title: string;
  summary?: string | undefined;
  name?: string;
  children: ReactNode;
}) {
  return (
    <details name={name} className="group min-w-0">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-4 py-3 transition-colors duration-150 hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-ink">{title}</span>
          {summary && <span className="mt-1 block text-sm text-muted">{summary}</span>}
        </span>
        <Icon
          name="chevronRight"
          className="size-4 shrink-0 text-secondary transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <div className="min-w-0 space-y-4 border-t border-line px-4 py-4 sm:px-5">{children}</div>
    </details>
  );
}
