import { headers } from "next/headers";

export type TenantContext = { tenantSlug: string; host: string };
const RESERVED = new Set(["www", "app", "admin", "api", "platform", "localhost"]);

function validSlug(slug: string | undefined): string | null {
  if (!slug) return null;
  const clean = slug.trim().toLowerCase();
  if (!clean || RESERVED.has(clean)) return null;
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(clean)) return null;
  return clean;
}

/**
 * Uses the canonical Host header supplied by the hosting platform.
 * Do not trust arbitrary x-forwarded-host values from browser requests.
 */
export async function resolveTenantFromRequest(): Promise<TenantContext | null> {
  const requestHeaders = await headers();
  const rawHost = requestHeaders.get("host");
  const fallbackSlug = validSlug(
    process.env.NODE_ENV !== "production"
      ? process.env.DEV_TENANT_SLUG ?? process.env.DEFAULT_TENANT_SLUG
      : process.env.DEFAULT_TENANT_SLUG
  );

  if (!rawHost) {
    return fallbackSlug ? { tenantSlug: fallbackSlug, host: "localhost" } : null;
  }

  const host = rawHost.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
  const rootDomain = (process.env.ROOT_DOMAIN ?? "saloon.com").toLowerCase();

  if (host === rootDomain || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".up.railway.app")) {
    return fallbackSlug ? { tenantSlug: fallbackSlug, host } : null;
  }

  if (!host.endsWith("." + rootDomain)) {
    return fallbackSlug ? { tenantSlug: fallbackSlug, host } : null;
  }

  const slug = host.slice(0, -(rootDomain.length + 1));
  if (!slug || slug.includes(".") || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug) || RESERVED.has(slug)) {
    return null;
  }

  return { tenantSlug: slug, host };
}
