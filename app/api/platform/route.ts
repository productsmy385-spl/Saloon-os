import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { auditLogs, branches, memberships, plans, subscriptions, tenants, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || !user.platformAdmin) return null;
  return user;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Platform admin access required." }, { status: 403 });

  const [planRows, tenantRows, userStats, recentAudits] = await Promise.all([
    db.select().from(plans).orderBy(plans.priceMonthly),
    db
      .select({
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
        status: tenants.status,
        planId: tenants.planId,
        planName: plans.name,
        priceMonthly: plans.priceMonthly,
        timezone: tenants.timezone,
        currency: tenants.currency,
        createdAt: tenants.createdAt,
      })
      .from(tenants)
      .leftJoin(plans, eq(tenants.planId, plans.id))
      .orderBy(desc(tenants.createdAt)),
    db.select({ count: sql<number>`count(*)::int` }).from(users),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        tenantId: auditLogs.tenantId,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(30),
  ]);

  const activeSalons = tenantRows.filter((t) => t.status === "active").length;
  const trialSalons = tenantRows.filter((t) => t.status === "trial").length;
  const suspendedSalons = tenantRows.filter((t) => t.status === "suspended" || t.status === "past_due").length;
  const mrr = tenantRows
    .filter((t) => t.status === "active")
    .reduce((sum, t) => sum + Number(t.priceMonthly ?? 0), 0);

  return NextResponse.json({
    stats: {
      totalSalons: tenantRows.length,
      activeSalons,
      trialSalons,
      suspendedSalons,
      totalUsers: userStats[0]?.count ?? 0,
      mrr,
    },
    plans: planRows,
    tenants: tenantRows,
    auditLogs: recentAudits,
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Platform admin access required." }, { status: 403 });

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  if (b.type === "plan") {
    const name = String(b.name ?? "").trim();
    const code = String(b.code ?? "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const priceMonthly = Number(b.priceMonthly ?? 0);
    if (!name || !code || !Number.isFinite(priceMonthly) || priceMonthly < 0) {
      return NextResponse.json({ error: "Valid plan name, code and monthly price are required." }, { status: 400 });
    }
    const [plan] = await db
      .insert(plans)
      .values({ name, code, priceMonthly: priceMonthly.toFixed(2) })
      .returning();
    await db.insert(auditLogs).values({
      actorUserId: admin.id,
      action: "platform.plan.created",
      entityType: "plan",
      entityId: plan.id,
      metadata: { code, priceMonthly },
    });
    return NextResponse.json({ plan }, { status: 201 });
  }

  if (b.type === "tenant") {
    const name = String(b.name ?? "").trim();
    const slug = String(b.slug ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 63);
    const ownerEmail = String(b.ownerEmail ?? "").trim().toLowerCase();
    const ownerName = String(b.ownerName ?? "").trim() || "Salon Owner";
    const ownerPassword = String(b.ownerPassword ?? "");
    const planId = typeof b.planId === "string" && b.planId ? b.planId : null;
    const branchName = String(b.branchName ?? "Main Branch").trim();

    if (!name || !slug || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
      return NextResponse.json({ error: "Salon name, slug, and valid owner email are required." }, { status: 400 });
    }
    if (ownerPassword && ownerPassword.length < 10) {
      return NextResponse.json({ error: "Owner password must be at least 10 characters." }, { status: 400 });
    }

    const existingSlug = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
    if (existingSlug.length) {
      return NextResponse.json({ error: "That tenant slug is already in use." }, { status: 409 });
    }

    const passwordHash = ownerPassword ? await hash(ownerPassword, 12) : null;

    const created = await db.transaction(async (tx) => {
      const [tenant] = await tx
        .insert(tenants)
        .values({
          name,
          slug,
          status: planId ? "active" : "trial",
          planId,
          timezone: "Asia/Kolkata",
          currency: "INR",
        })
        .returning();

      await tx.execute(sql`select set_config('app.tenant_id', ${tenant.id}, true)`);

      const [branch] = await tx
        .insert(branches)
        .values({ tenantId: tenant.id, name: branchName, code: "MAIN" })
        .returning();

      let [owner] = await tx.select().from(users).where(eq(users.email, ownerEmail)).limit(1);
      if (!owner) {
        [owner] = await tx
          .insert(users)
          .values({ email: ownerEmail, fullName: ownerName, passwordHash })
          .returning();
      } else if (passwordHash && !owner.passwordHash) {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, owner.id));
      }

      await tx
        .insert(memberships)
        .values({ tenantId: tenant.id, userId: owner.id, role: "owner", branchIds: [branch.id], permissions: [] });

      if (planId) {
        await tx.insert(subscriptions).values({ tenantId: tenant.id, planId, status: "active" });
      }

      await tx.insert(auditLogs).values({
        tenantId: tenant.id,
        actorUserId: admin.id,
        action: "platform.tenant.created",
        entityType: "tenant",
        entityId: tenant.id,
        metadata: { slug, ownerEmail, planId },
      });

      return tenant;
    });

    return NextResponse.json({ tenant: created }, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported operation." }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Platform admin access required." }, { status: 403 });

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const tenantId = typeof b.tenantId === "string" ? b.tenantId : "";
  const status = typeof b.status === "string" ? b.status : undefined;
  const planId = typeof b.planId === "string" ? b.planId : undefined;

  if (!tenantId) return NextResponse.json({ error: "tenantId is required." }, { status: 400 });
  const allowedStatuses = ["trial", "active", "past_due", "suspended", "cancelled"];
  if (status && !allowedStatuses.includes(status)) {
    return NextResponse.json({ error: "Invalid tenant status." }, { status: 400 });
  }

  const updates: Partial<typeof tenants.$inferInsert> = { updatedAt: new Date() };
  if (status) updates.status = status as typeof tenants.$inferInsert.status;
  if (planId !== undefined) updates.planId = planId || null;

  const [updated] = await db.update(tenants).set(updates).where(eq(tenants.id, tenantId)).returning();
  if (!updated) return NextResponse.json({ error: "Tenant not found." }, { status: 404 });

  await db.insert(auditLogs).values({
    tenantId,
    actorUserId: admin.id,
    action: "platform.tenant.updated",
    entityType: "tenant",
    entityId: tenantId,
    metadata: { status, planId },
  });

  return NextResponse.json({ tenant: updated });
}
