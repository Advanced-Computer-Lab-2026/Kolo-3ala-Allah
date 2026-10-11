export function humanize(value: string) {
  return value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
export function formatCairoDate(
  value: string | Date,
  options: Intl.DateTimeFormatOptions,
  locale = "en-GB",
) {
  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: "Africa/Cairo",
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function formatInstant(value: string) {
  return formatCairoDate(value, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
