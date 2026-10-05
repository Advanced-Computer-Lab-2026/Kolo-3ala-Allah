export function isTrustedRequestOrigin(origin: string | null | undefined) {
  const allowedOrigins = [
    process.env.WEB_ORIGIN ?? "http://localhost:5173",
    new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:4000").origin,
  ];
  return Boolean(origin && allowedOrigins.includes(origin));
}
