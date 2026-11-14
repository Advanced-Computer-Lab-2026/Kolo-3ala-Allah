// Legacy export names remain stable as routes adopt the solid workbench surfaces.
export const glassPanel = "rounded-xl border border-line bg-white shadow-glass";
export const softIcon =
  "grid size-10 shrink-0 place-items-center rounded-lg bg-wash text-secondary";
export const glassButton =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-colors duration-150 hover:border-accent hover:bg-wash disabled:cursor-not-allowed disabled:opacity-55";
export const primaryButton =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-accent bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:border-secondary hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-55";
export const fieldInput =
  "min-h-11 w-full min-w-0 rounded-lg border border-line bg-white px-3 py-2.5 text-base text-ink transition-colors duration-150 placeholder:text-muted focus:border-accent disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted sm:text-sm";
export const filterGrid =
  "grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3 [&>div]:min-w-0";
export const pageIntro = "mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3";
export const eyebrow = "mb-2 text-xs font-semibold tracking-[0.1em] text-secondary uppercase";
export const pageTitle =
  "text-[clamp(24px,2.5vw,30px)] leading-tight font-semibold tracking-tight text-ink";
export const pageSubtitle = "max-w-3xl text-sm leading-relaxed text-muted";
export const textLink =
  "inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-secondary underline decoration-accent/30 underline-offset-4 transition-colors hover:decoration-accent [&_svg]:size-4";
export const detailLabel = "mb-1.5 block text-xs font-medium text-muted";

export const sessionComponentStyles = {
  lecture: { card: "border-l-accent bg-wash text-ink", marker: "bg-accent" },
  tutorial: { card: "border-l-slate-600 bg-slate-50 text-ink", marker: "bg-slate-600" },
  lab: { card: "border-l-amber-700 bg-amber-50 text-ink", marker: "bg-amber-700" },
};
