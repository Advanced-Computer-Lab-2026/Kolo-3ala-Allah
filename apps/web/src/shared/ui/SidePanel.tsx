import type { ReactNode } from "react";
import { DialogClose } from "./Dialog";
import { Icon } from "./Icon";

/**
 * Building blocks for `floating` and `drawer` dialogs. The dialog is a full-height
 * column: a fixed header, a body that scrolls on its own and an optional footer, so
 * the title and the close/primary actions never scroll out of reach.
 */
export function PanelHeader({
  titleId,
  title,
  context,
  meta,
  closeLabel = "Close details",
  onClose,
  live = false,
}: {
  titleId: string;
  title: ReactNode;
  /** Short record type shown above the title, such as "Course" or "Student". */
  context?: ReactNode;
  /** One line of identifying detail under the title. */
  meta?: ReactNode;
  closeLabel?: string;
  /** Only for panels rendered outside a Dialog; inside one, the dialog closes itself. */
  onClose?: (() => void) | undefined;
  /** Announce title changes, for panels whose record loads after opening. */
  live?: boolean;
}) {
  const closeClass =
    "-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-[background-color,color,transform] duration-150 ease-out hover:bg-wash hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.94] motion-reduce:transition-none";
  return (
    <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 pt-5 pb-4 sm:px-6">
      <div className="min-w-0">
        {context && <div className="text-xs font-semibold text-muted">{context}</div>}
        <h2
          id={titleId}
          tabIndex={-1}
          aria-live={live ? "polite" : undefined}

          className="mt-0.5 text-xl leading-snug font-semibold tracking-tight text-ink wrap-anywhere focus:outline-none"
        >
          {title}
        </h2>
        {meta && <div className="mt-1 text-sm text-muted wrap-anywhere">{meta}</div>}
      </div>
      {onClose ? (
        <button
          type="button"
          aria-label={closeLabel}
          title={closeLabel}
          className={closeClass}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      ) : (
        <DialogClose aria-label={closeLabel} title={closeLabel} className={closeClass}>
          <Icon name="close" />
        </DialogClose>
      )}
    </header>
  );
}

export function PanelBody({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-6">
      {children}
    </div>
  );
}

export function PanelFooter({ children }: { children: ReactNode }) {
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3 sm:px-6">
      {children}
    </footer>
  );
}

export function PanelSection({
  title,
  description,
  aside,
  label,
  children,
}: {
  title?: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  /** Accessible name when the section has no visible title. */
  label?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title ? undefined : label}
      className="border-t border-line py-5 first:border-t-0"
    >
      {(title || aside) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h3 className="text-sm font-semibold text-ink">{title}</h3>}
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

/** Label/value rows; labels sit beside values and stack on very narrow panels. */
export function DetailRows({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-line text-sm">{children}</dl>;
}

export function DetailRow({
  label,
  id,
  children,
  className = "",
}: {
  label: ReactNode;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 py-2.5 first:pt-0 min-[400px]:grid-cols-[minmax(0,9rem)_minmax(0,1fr)]">
      <dt className="text-muted">{label}</dt>
      <dd id={id} className={`min-w-0 font-medium text-ink wrap-anywhere ${className}`}>
        {children}
      </dd>
    </div>
  );
}
