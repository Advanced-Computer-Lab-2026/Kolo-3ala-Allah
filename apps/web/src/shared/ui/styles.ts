// Shared, statically discoverable Tailwind utilities for repeated design patterns.
export const glassPanel =
  "rounded-[26px] border border-white/90 bg-[linear-gradient(135deg,#ffffffd1,#ffffff9e)] shadow-glass backdrop-blur-[28px] backdrop-saturate-[180%]";
export const softIcon =
  "grid size-[38px] shrink-0 place-items-center rounded-xl border border-white bg-white/65";
export const glassButton =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-white bg-white/70 px-3.5 py-2.5 text-[12px] font-semibold text-ink hover:bg-white disabled:cursor-wait disabled:opacity-55 disabled:hover:bg-white/70";
export const pageIntro =
  "mb-[30px] flex items-end justify-between gap-6 max-[650px]:flex-col max-[650px]:items-start max-[650px]:gap-2.5";
export const eyebrow = "mb-2 text-[10px] font-bold tracking-[0.15em] text-muted uppercase";
export const pageTitle =
  "mb-2.5 text-[clamp(28px,4vw,40px)] leading-[1.2] font-semibold tracking-[-0.04em]";
export const pageSubtitle = "text-[14px] text-[#62666f]";
export const textLink =
  "inline-flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap text-secondary [&_svg]:size-3.5";
export const detailLabel = "mb-[7px] block text-[10px] font-semibold text-subtle";

export const sessionComponentStyles = {
  lecture: { card: "border-l-ink bg-ink text-white", marker: "bg-ink" },
  tutorial: { card: "border-l-muted bg-white/90 text-ink", marker: "bg-muted" },
  lab: { card: "border-l-slate-500 bg-slate-200/80 text-ink", marker: "bg-slate-500" },
};
