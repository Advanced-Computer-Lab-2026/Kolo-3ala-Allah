/*
 * Inputs answer the pointer like buttons: hover lifts the border and a soft shadow,
 * pressing settles it, focus opens an accent ring. Wrap the field in `group` and
 * give its leading icon `inputIconClasses` so the icon lights up with it.
 */
export const inputClasses =
  "min-h-12 w-full min-w-0 rounded-lg border border-line bg-white py-3 text-base text-ink shadow-[0_1px_2px_#202c3908] transition-[border-color,box-shadow,background-color,transform] duration-200 ease-out placeholder:text-muted placeholder:transition-opacity hover:border-accent/45 hover:shadow-[0_4px_12px_-6px_#202c3926] active:scale-[0.995] focus:border-accent focus:shadow-[0_0_0_4px_#17675f1f,0_4px_12px_-6px_#17675f40] focus-visible:outline-none focus:placeholder:opacity-50 disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted disabled:shadow-none disabled:hover:border-line";
export const inputIconClasses =
  "pointer-events-none absolute left-3.5 text-xl text-muted transition-[color,transform] duration-200 ease-out group-hover:text-ink/70 group-focus-within:scale-110 group-focus-within:text-accent";
export const tabClasses =
  "inline-flex min-h-11 items-center justify-center border-b-2 pb-3 text-sm font-semibold no-underline transition-colors hover:text-secondary";
export const returnClasses =
  "group inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-secondary underline decoration-accent/30 underline-offset-4 transition-[color,text-decoration-color] duration-150 hover:decoration-accent";
/** Arrow inside a return link; drifts back on hover. */
export const returnArrowClasses =
  "size-5 transition-transform duration-200 ease-out group-hover:-translate-x-1";
/*
 * The primary auth action: lifts its shadow on hover, a light glint passes across it,
 * the arrow leans forward, and it presses in on click.
 */
export const submitClasses =
  "group relative isolate inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-lg border border-accent bg-accent px-5 py-3 text-base font-semibold text-white shadow-[0_1px_2px_#11554f33] transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out before:absolute before:inset-y-0 before:left-0 before:-z-10 before:w-1/4 before:-translate-x-full before:skew-x-[-20deg] before:bg-white/15 before:transition-transform before:duration-0 hover:border-secondary hover:bg-secondary hover:shadow-[0_10px_24px_-10px_#11554fb3] hover:before:translate-x-[520%] hover:before:duration-700 hover:before:ease-out active:scale-[0.98] active:shadow-[0_1px_2px_#11554f33] active:duration-75 disabled:cursor-wait disabled:opacity-55 disabled:shadow-none disabled:before:hidden disabled:active:scale-100";
/** Arrow inside the primary action; leans forward on hover. */
export const submitArrowClasses =
  "size-5 transition-transform duration-200 ease-out group-hover:translate-x-1 group-disabled:translate-x-0";
/** Shown in place of the arrow while a request is in flight. */
export const submitSpinnerClasses =
  "size-4 shrink-0 rounded-full border-2 border-white/35 border-t-white motion-safe:animate-spin";
