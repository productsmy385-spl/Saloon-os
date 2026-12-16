import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { auditLogs, websiteConfigs } from "@/db/schema";
import { getTenantAccess } from "@/lib/tenant-access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

export const runtime = "nodejs";

function canManage(a: Awaited<ReturnType<typeof getTenantAccess>>) {
  return (
    !!a &&
    hasPermission(
      { tenantId: a.tenant.id, userId: a.user.id, role: a.membership.role, permissions: a.membership.permissions ?? [] },
      PERMISSIONS.websiteManage
    )
  );
}

export async function GET() {
  const a = await getTenantAccess();
  if (!canManage(a) || !a) return NextResponse.json({ error: "Website access required." }, { status: 403 });

  const config = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${a.tenant.id}, true)`);
    const [row] = await tx.select().from(websiteConfigs).where(eq(websiteConfigs.tenantId, a.tenant.id)).limit(1);
    return row ?? null;
  });

  return NextResponse.json({
    tenant: { name: a.tenant.name, slug: a.tenant.slug },
    config: config ?? {
      published: true,
      tagline: `${a.tenant.name.toUpperCase()} · BEAUTY & CARE`,
      headline: "Your style. Your signature.",
      subheadline: "Discover your next look with our expert stylists.",
      aboutText: "",
      primaryColor: "#d52d6b",
      accentColor: "#311c2b",
      contactPhone: "",
      contactEmail: "",
      instagramUrl: "",
      seoTitle: a.tenant.name,
      seoDescription: `Book appointments online at ${a.tenant.name}.`,
    },
  });
}

export async function PUT(req: NextRequest) {
  const a = await getTenantAccess();
  if (!canManage(a) || !a) return NextResponse.json({ error: "Website access required." }, { status: 403 });

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : null);
  const payload = {
    published: b.published !== false,
    tagline: clean(b.tagline, 160),
    headline: clean(b.headline, 180),
    subheadline: clean(b.subheadline, 320),
    aboutText: clean(b.aboutText, 4000),
    primaryColor: /^#[0-9a-fA-F]{6}$/.test(String(b.primaryColor ?? "")) ? String(b.primaryColor) : "#d52d6b",
    accentColor: /^#[0-9a-fA-F]{6}$/.test(String(b.accentColor ?? "")) ? String(b.accentColor) : "#311c2b",
    contactPhone: clean(b.contactPhone, 40),
    contactEmail: clean(b.contactEmail, 320),
    instagramUrl: clean(b.instagramUrl, 320),
    seoTitle: clean(b.seoTitle, 160),
    seoDescription: clean(b.seoDescription, 320),
    updatedAt: new Date(),
  };

  const saved = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${a.tenant.id}, true)`);
    const [row] = await tx
      .insert(websiteConfigs)
      .values({ tenantId: a.tenant.id, ...payload })
      .onConflictDoUpdate({ target: websiteConfigs.tenantId, set: payload })
      .returning();
    await tx.insert(auditLogs).values({
      tenantId: a.tenant.id,
      actorUserId: a.user.id,
      action: "website.config.updated",
      entityType: "website_config",
      entityId: row.id,
    });
    return row;
  });

  return NextResponse.json({ config: saved });
}
