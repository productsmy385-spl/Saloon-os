import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, ilike, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { auditLogs, plans, tenants } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function platformUser() {
  const user = await getCurrentUser();
  return user?.platformAdmin ? user : null;
}
const jsonObject = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

export async function GET() {
  const user = await platformUser();
  if (!user) return NextResponse.json({ error: "Platform administrator access required." }, { status: 403 });
  const [planRows, tenantRows] = await Promise.all([
    db.select().from(plans).orderBy(asc(plans.priceMonthly), asc(plans.name)),
    db.select({
      id: tenants.id, name: tenants.name, slug: tenants.slug, status: tenants.status,
      planId: tenants.planId, trialEndsAt: tenants.trialEndsAt,
      subscriptionStartedAt: tenants.subscriptionStartedAt, currentPeriodEnd: tenants.currentPeriodEnd,
      cancelledAt: tenants.cancelledAt, createdAt: tenants.createdAt,
      planName: plans.name, priceMonthly: plans.priceMonthly, priceYearly: plans.priceYearly
    }).from(tenants).leftJoin(plans, eq(tenants.planId, plans.id)).orderBy(asc(tenants.name))
  ]);
  return NextResponse.json({ plans: planRows, tenants: tenantRows }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await platformUser();
  if (!user) return NextResponse.json({ error: "Platform administrator access required." }, { status: 403 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }

  if (body.action === "save_plan") {
    const id = typeof body.id === "string" ? body.id : undefined;
    const name = String(body.name ?? "").trim();
    const code = String(body.code ?? "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
    const description = String(body.description ?? "").trim();
    const monthly = Number(body.priceMonthly);
    const yearly = Number(body.priceYearly ?? 0);
    const limits = jsonObject(body.limits) as Record<string, number>;
    const features = jsonObject(body.features) as Record<string, boolean>;
    if (!name || !/^[a-z0-9][a-z0-9-]{1,39}$/.test(code) || !Number.isFinite(monthly) || monthly < 0 || !Number.isFinite(yearly) || yearly < 0)
      return NextResponse.json({ error: "Enter a plan name, valid unique code and non-negative monthly/yearly prices." }, { status: 400 });
    if (Object.values(limits).some(v => typeof v !== "number" || !Number.isInteger(v) || v < 0) || Object.values(features).some(v => typeof v !== "boolean"))
      return NextResponse.json({ error: "Plan limits must be non-negative integers and features must be boolean values." }, { status: 400 });
    try {
      const values = { name, code, description: description || null, priceMonthly: monthly.toFixed(2), priceYearly: yearly.toFixed(2), limits, features, active: body.active !== false };
      const [plan] = id
        ? await db.update(plans).set(values).where(eq(plans.id, id)).returning()
        : await db.insert(plans).values(values).returning();
      if (!plan) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
      await db.insert(auditLogs).values({ actorUserId: user.id, action: id ? "platform.plan.updated" : "platform.plan.created", entityType: "plan", entityId: plan.id, metadata: { code, name } });
      return NextResponse.json({ plan });
    } catch (error) {
      const message = error instanceof Error && error.message.includes("unique") ? "That plan code is already in use." : "Unable to save the plan.";
      return NextResponse.json({ error: message }, { status: 409 });
    }
  }

  if (body.action === "assign_subscription") {
    const tenantId = String(body.tenantId ?? "");
    const planId = String(body.planId ?? "");
    const billing = body.billing === "yearly" ? "yearly" : "monthly";
    const status = body.status;
    const allowed = ["trial", "active", "past_due", "suspended", "cancelled"];
    if (!tenantId || !planId || !allowed.includes(String(status))) return NextResponse.json({ error: "Select a salon, plan and valid subscription status." }, { status: 400 });
    const [plan] = await db.select().from(plans).where(and(eq(plans.id, planId), eq(plans.active, true))).limit(1);
    if (!plan) return NextResponse.json({ error: "Selected plan is unavailable or inactive." }, { status: 400 });
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
    if (!tenant) return NextResponse.json({ error: "Salon tenant not found." }, { status: 404 });
    const now = new Date();
    const periodEnd = new Date(now);
    if (billing === "yearly") periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    else periodEnd.setMonth(periodEnd.getMonth() + 1);
    const trialEndsAt = status === "trial" ? (tenant.trialEndsAt && tenant.trialEndsAt > now ? tenant.trialEndsAt : new Date(now.getTime() + 14 * 86400000)) : null;
    const [updated] = await db.update(tenants).set({
      planId, status: status as "trial" | "active" | "past_due" | "suspended" | "cancelled",
      subscriptionStartedAt: status === "active" ? (tenant.subscriptionStartedAt ?? now) : tenant.subscriptionStartedAt,
      currentPeriodEnd: status === "active" ? periodEnd : tenant.currentPeriodEnd,
      trialEndsAt, cancelledAt: status === "cancelled" ? now : null, updatedAt: now
    }).where(eq(tenants.id, tenantId)).returning();
    await db.insert(auditLogs).values({ tenantId, actorUserId: user.id, action: "platform.subscription.updated", entityType: "tenant_subscription", entityId: tenantId, metadata: { planId, planCode: plan.code, billing, status } });
    return NextResponse.json({ tenant: updated });
  }

  return NextResponse.json({ error: "Unknown platform action." }, { status: 400 });
}
