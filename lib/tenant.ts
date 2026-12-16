import { headers } from "next/headers";

export type TenantContext = { tenantSlug: string; host: string };
const RESERVED = new Set(["www","app","admin","api","localhost"]);

export async function resolveTenantFromRequest(): Promise<TenantContext | null> {
  const requestHeaders = await headers();
  const rawHost = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  if (!rawHost) return null;
  const host = rawHost.split(",")[0].trim().toLowerCase().replace(/:\\d+$/, "");
  const rootDomain = (process.env.ROOT_DOMAIN ?? "saloon.com").toLowerCase();
  if (host === rootDomain || host.endsWith(".localhost")) return null;
  if (!host.endsWith("." + rootDomain)) return null;
  const slug = host.slice(0, -(rootDomain.length + 1));
  if (!slug || slug.includes(".") || RESERVED.has(slug)) return null;
  return { tenantSlug: slug, host };
}
