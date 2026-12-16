import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { auditLogs, branches, customers } from "@/db/schema";
import { getTenantAccess, tenantFeatureEnabled } from "@/lib/tenant-access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const access = await getTenantAccess();
  if (!access || !tenantFeatureEnabled(access,"customers")) return NextResponse.json({error:"Customers are not included in the current subscription."},{status:403});
  if (!hasPermission({tenantId:access.tenant.id,userId:access.user.id,role:access.membership.role,permissions:access.membership.permissions??[]},PERMISSIONS.customersRead)) {
    return NextResponse.json({error:"You do not have permission to view customers."},{status:403});
  }
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0,100);
  const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get("limit") ?? 50),1),100);
  const rows = await db.transaction(async tx => {
    await tx.execute(sql`select set_config('app.tenant_id', ${access.tenant.id}, true)`);
    return tx.select({
      id:customers.id, fullName:customers.fullName, phone:customers.phone, email:customers.email,
      allergyNotes:customers.allergyNotes, preferences:customers.preferences,
      consentMarketing:customers.consentMarketing, consentPhotos:customers.consentPhotos,
      createdAt:customers.createdAt, branchId:customers.branchId
    }).from(customers)
      .where(and(eq(customers.tenantId,access.tenant.id),q?or(ilike(customers.fullName,`%${q}%`),ilike(customers.phone,`%${q}%`),ilike(customers.email,`%${q}%`)):undefined))
      .orderBy(desc(customers.createdAt)).limit(limit);
  });
  return NextResponse.json({customers:rows});
}

export async function POST(request: NextRequest) {
  const access = await getTenantAccess();
  if (!access || !tenantFeatureEnabled(access,"customers")) return NextResponse.json({error:"Customers are not included in the current subscription."},{status:403});
  if (!hasPermission({tenantId:access.tenant.id,userId:access.user.id,role:access.membership.role,permissions:access.membership.permissions??[]},PERMISSIONS.customersWrite)) {
    return NextResponse.json({error:"You do not have permission to add customers."},{status:403});
  }
  let body: Record<string,unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({error:"Invalid JSON body."},{status:400}); }
  const fullName = typeof body.fullName==="string" ? body.fullName.trim() : "";
  const phone = typeof body.phone==="string" ? body.phone.trim() : null;
  const email = typeof body.email==="string" ? body.email.trim().toLowerCase() : null;
  const allergyNotes = typeof body.allergyNotes==="string" ? body.allergyNotes.trim() : null;
  if (!fullName || fullName.length>180) return NextResponse.json({error:"Customer name is required (maximum 180 characters)."},{status:400});
  if (phone && phone.length>30) return NextResponse.json({error:"Phone number is too long."},{status:400});
  if (email && (email.length>320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return NextResponse.json({error:"Enter a valid email address."},{status:400});
  const branchId = typeof body.branchId==="string" ? body.branchId : null;
  const branchAllowed = branchId ? access.branches.some(b=>b.id===branchId) : true;
  if (!branchAllowed) return NextResponse.json({error:"Branch is not available to your account."},{status:403});
  const result = await db.transaction(async tx => {
    await tx.execute(sql`select set_config('app.tenant_id', ${access.tenant.id}, true)`);
    const cap=access.tenant.planId && Number.isInteger(access.tenant.limits.customers) && access.tenant.limits.customers>=0 ? access.tenant.limits.customers : null;
    if(cap!==null){const [usage]=await tx.select({value:sql<number>`count(*)::int`}).from(customers).where(eq(customers.tenantId,access.tenant.id));if(Number(usage?.value??0)>=cap)return {limitReached:true as const,limit:cap};}
    const [created] = await tx.insert(customers).values({
      tenantId:access.tenant.id, branchId, fullName, phone, email, allergyNotes,
      consentMarketing:body.consentMarketing===true, consentPhotos:body.consentPhotos===true,
      preferences:typeof body.preferences==="object" && body.preferences!==null && !Array.isArray(body.preferences) ? body.preferences as Record<string,unknown> : {}
    }).returning({id:customers.id,fullName:customers.fullName,phone:customers.phone,email:customers.email,createdAt:customers.createdAt});
    await tx.insert(auditLogs).values({tenantId:access.tenant.id,actorUserId:access.user.id,action:"customer.created",entityType:"customer",entityId:created.id,metadata:{source:"salon_workspace"}});
    return {customer:created};
  });
  if ("limitReached" in result) return NextResponse.json({error:"Your plan allows up to "+result.limit+" customers. Upgrade your plan to add another customer.",code:"PLAN_LIMIT_EXCEEDED",limit:result.limit,resource:"customers"},{status:403});
  return NextResponse.json({customer:result.customer},{status:201});
}

export async function PATCH(request: NextRequest) {
  const access = await getTenantAccess();
  if (!access) return NextResponse.json({ error: "Salon access required." }, { status: 403 });
  if (!hasPermission({ tenantId: access.tenant.id, userId: access.user.id, role: access.membership.role, permissions: access.membership.permissions ?? [] }, PERMISSIONS.customersWrite)) {
    return NextResponse.json({ error: "You do not have permission to edit customers." }, { status: 403 });
  }
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "Customer ID is required." }, { status: 400 });
  const changes: Record<string, unknown> = { updatedAt: new Date() };
  if (typeof body.fullName === "string" && body.fullName.trim()) changes.fullName = body.fullName.trim().slice(0, 180);
  if (typeof body.phone === "string" || body.phone === null) changes.phone = body.phone ? String(body.phone).trim().slice(0, 30) : null;
  if (typeof body.email === "string" || body.email === null) {
    const email = body.email ? String(body.email).trim().toLowerCase() : null;
    if (email && (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    changes.email = email;
  }
  if (typeof body.allergyNotes === "string" || body.allergyNotes === null) changes.allergyNotes = body.allergyNotes ? String(body.allergyNotes).trim() : null;
  if (typeof body.consentMarketing === "boolean") changes.consentMarketing = body.consentMarketing;
  if (typeof body.consentPhotos === "boolean") changes.consentPhotos = body.consentPhotos;

  const updated = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${access.tenant.id}, true)`);
    const [row] = await tx.update(customers).set(changes).where(and(eq(customers.id, id), eq(customers.tenantId, access.tenant.id))).returning();
    if (row) {
      await tx.insert(auditLogs).values({ tenantId: access.tenant.id, actorUserId: access.user.id, action: "customer.updated", entityType: "customer", entityId: row.id });
    }
    return row;
  });
  if (!updated) return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  return NextResponse.json({ customer: updated });
}
