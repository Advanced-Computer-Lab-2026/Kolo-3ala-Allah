import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { dangerButton, glassButton, primaryButton, spinner } from "./styles";

const focusable =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

/**
 * - `center`: decisions, confirmations and forms that need full attention.
 * - `floating`: short read-only details; a full-height card that glides in, inset from the right edge.
 * - `drawer`: long records; a full-height sheet attached to the right edge.
 * Sheet placements are full-height columns; compose them with `shared/ui/SidePanel`.
 * Every placement keeps
 native modality, focus containment and focus restoration.
 */
export type DialogPlacement = "center" | "floating" | "drawer";

const placementStyles: Record<
  DialogPlacement,
  { frame: string; width: string; enter: string; exit: string; sheet: boolean }
> = {
  center: {
    frame:
      "m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] rounded-xl border border-line shadow-xl backdrop:bg-ink/45",
    width: "max-w-2xl",
    enter: "motion-safe:animate-dialog-enter",
    exit: "motion-safe:animate-dialog-exit",
    sheet: false,
  },
  floating: {
    frame:
      "my-2 mr-2 ml-auto h-[calc(100svh-1rem)] max-h-[calc(100svh-1rem)] w-[calc(100%-1rem)] rounded-2xl border border-line shadow-2xl shadow-ink/15 backdrop:bg-ink/20 sm:my-3 sm:mr-3 sm:h-[calc(100svh-1.5rem)] sm:max-h-[calc(100svh-1.5rem)]",
    width: "max-w-md",
    enter: "motion-safe:animate-panel-enter",
    exit: "motion-safe:animate-panel-exit",
    sheet: true,
  },
  drawer: {
    frame:
      "my-0 mr-0 ml-auto h-svh max-h-svh w-full border-l border-line shadow-2xl shadow-ink/20 backdrop:bg-ink/35 sm:w-[calc(100%-3rem)] sm:rounded-l-2xl",
    width: "max-w-2xl",
    enter: "motion-safe:animate-drawer-enter",
    exit: "motion-safe:animate-drawer-exit",
    sheet: true,
  },
};

const DialogDismiss = createContext<(() => void) | null>(null);

export function DialogClose({
  children,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  const dismiss = useContext(DialogDismiss);
  return (
    <button {...props} type="button" onClick={() => dismiss?.()}>
      {children}
    </button>
  );
}

export function Dialog({
  labelledBy,
  onClose,
  children,
  className,
  padding = "default",
  dismissible = true,
  placement = "center",
}: {
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  padding?: "default" | "compact" | "none";
  dismissible?: boolean;
  placement?: DialogPlacement;
}) {
  const styles = placementStyles[placement];
  const ref = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closingRef = useRef(false);
  const [closing, setClosing] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;

  function finishClose() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    closingRef.current = false;
    close.current();
    setClosing(false);
  }

  function requestClose() {
    if (!dismissible || closingRef.current) return;
    const duration = ref.current ? parseFloat(getComputedStyle(ref.current).animationDuration) : 0;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || !(duration > 0)) {
      close.current();
      return;
    }
    closingRef.current = true;
    setClosing(true);
    // Keep native modality and focus containment until the shared exit finishes.
    timer.current = setTimeout(finishClose, Math.max(180, duration * 1000));
  }
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first =
      element.querySelector<HTMLElement>("[data-dialog-initial-focus]") ??
      element.querySelector<HTMLElement>(`[id="${labelledBy}"]`) ??
      element.querySelector<HTMLElement>(focusable);
    if (first) {
      if (!first.matches(focusable)) first.tabIndex = -1;
      first.focus();
    }
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
      if (element.open && typeof element.close === "function") element.close();
      document.body.style.overflow = oldOverflow;
      if (trigger?.isConnected) trigger.focus();
    };
  }, [labelledBy]);
  return (
    <DialogDismiss.Provider value={requestClose}>
      <dialog
        ref={ref}
        aria-modal="true"
        aria-labelledby={labelledBy}
        inert={closing}
        data-closing={closing || undefined}
        data-placement={placement}
        className={`${styles.frame} bg-white text-ink motion-safe:backdrop:animate-fade-in ${closing ? styles.exit : styles.enter} ${
          styles.sheet
            ? "flex-col overflow-hidden p-0 open:flex"
            : `overflow-y-auto overscroll-contain ${padding === "none" ? "p-0" : padding === "compact" ? "p-3 sm:p-4" : "p-5 sm:p-7"}`
        } ${className ?? styles.width}`}
        onAnimationEnd={(event) => {
          if (
            event.target === event.currentTarget &&
            event.animationName.endsWith("-exit") &&
            closingRef.current
          )
            finishClose();
        }}
        onCancel={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          requestClose();
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom
          )
            requestClose();
        }}
        onKeyDown={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest("dialog") !== event.currentTarget
          )
            return;
          if (event.key === "Escape") {
            event.preventDefault();
            requestClose();
            return;
          }
          if (event.key !== "Tab") return;
          const controls = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(focusable),
          ).filter((control) => !control.hidden && control.getAttribute("aria-hidden") !== "true");
          const first = controls[0];
          const last = controls.at(-1);
          if (!first || !last) {
            event.preventDefault();
            return;
          }
          if (
            event.shiftKey &&
            (document.activeElement === first ||
              !controls.includes(document.activeElement as HTMLElement))
          ) {
            event.preventDefault();
            last.focus();
          } else if (
            !event.shiftKey &&
            (document.activeElement === last ||
              !controls.includes(document.activeElement as HTMLElement))
          ) {
            event.preventDefault();
            first.focus();
          }
        }}
      >
        {children}
      </dialog>
    </DialogDismiss.Provider>
  );
}

export function ConfirmDialog({
  title,
  description,
  onCancel,
  onConfirm,
  pending = false,
  confirmLabel = "Confirm",
  danger = false,
}: {
  title: string;
  description: ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
  pending?: boolean;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return (
    <Dialog
      labelledBy="confirmation-title"
      onClose={() => {
        if (!pending) onCancel();
      }}
      className="max-w-lg"
      dismissible={!pending}
    >
      <h2 id="confirmation-title" tabIndex={-1} className="font-editorial text-2xl leading-tight">
        {title}
      </h2>
      <div className="mt-3 text-sm leading-relaxed text-muted">{description}</div>
      <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-line pt-5">
        <DialogClose
          type="button"
          data-dialog-initial-focus
          className={glassButton}
          disabled={pending}
        >
          Cancel
        </DialogClose>
        <button
          type="button"
          className={danger ? dangerButton : primaryButton}
          onClick={onConfirm}
          disabled={pending}
        >
          {pending && <span aria-hidden="true" className={spinner} />}
          {pending ? "Please wait…" : confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
