// Shared by next.config.ts (rewrites) and SSR fetches so both resolve the same backend.
export function resolveApiOrigin(env: Record<string, string | undefined> = process.env) {
  return (env.API_ORIGIN?.trim() || env.NXDI_API_ORIGIN?.trim() || "https://kimtaeeun.site/nxdi-api").replace(/\/$/, "");
}
