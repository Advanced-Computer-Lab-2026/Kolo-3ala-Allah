import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { emptyIcon, softIcon } from "./styles";

/**
 * A centred empty or no-results state: a soft icon, a short title, one line on
 * what to do next and an optional action. Use inside an existing panel or list
 * area; it adds no container of its own.
 */
export function EmptyState({
  icon,
  title,
  children,
  action,
  compact = false,
}: {
  icon: Parameters<typeof Icon>[0]["name"];
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`mx-auto flex max-w-md flex-col items-center px-5 text-center ${compact ? "py-8" : "py-12"}`}
    >
      <span className={`${softIcon} ${emptyIcon}`} aria-hidden="true">
        <Icon name={icon} />
      </span>
      <p className="mt-3 font-semibold text-ink">{title}</p>
      {children && <p className="mt-1 text-sm leading-relaxed text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
