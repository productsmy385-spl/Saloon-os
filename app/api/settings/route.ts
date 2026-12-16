import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { auditLogs, printDevices, tenants } from "@/db/schema";
import { getTenantAccess } from "@/lib/tenant-access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

export const runtime = "nodejs";

function canManage(a: Awaited<ReturnType<typeof getTenantAccess>>) {
  return (
    !!a &&
    hasPermission(
      { tenantId: a.tenant.id, userId: a.user.id, role: a.membership.role, permissions: a.membership.permissions ?? [] },
      PERMISSIONS.salonManage
    )
  );
}

export async function GET() {
  const a = await getTenantAccess();
  if (!canManage(a) || !a) return NextResponse.json({ error: "Salon management permission required." }, { status: 403 });

  const devices = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${a.tenant.id}, true)`);
    return tx.select().from(printDevices).where(eq(printDevices.tenantId, a.tenant.id)).orderBy(desc(printDevices.createdAt));
  });

  return NextResponse.json({
    tenant: a.tenant,
    branches: a.branches,
    printers: devices,
  });
}

export async function PUT(req: NextRequest) {
  const a = await getTenantAccess();
  if (!canManage(a) || !a) return NextResponse.json({ error: "Salon management permission required." }, { status: 403 });

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const name = typeof b.name === "string" ? b.name.trim().slice(0, 180) : "";
  const timezone = typeof b.timezone === "string" ? b.timezone.trim().slice(0, 80) : "";
  const currency = typeof b.currency === "string" ? b.currency.trim().toUpperCase().slice(0, 3) : "";

  if (!name || !timezone || currency.length !== 3) {
    return NextResponse.json({ error: "Salon name, timezone and 3-letter currency code are required." }, { status: 400 });
  }

  const [updated] = await db
    .update(tenants)
    .set({ name, timezone, currency, updatedAt: new Date() })
    .where(eq(tenants.id, a.tenant.id))
    .returning();

  await db.insert(auditLogs).values({
    tenantId: a.tenant.id,
    actorUserId: a.user.id,
    action: "salon.settings.updated",
    entityType: "tenant",
    entityId: a.tenant.id,
    metadata: { name, timezone, currency },
  });

  return NextResponse.json({ tenant: updated });
}

export async function POST(req: NextRequest) {
  const a = await getTenantAccess();
  if (!canManage(a) || !a) return NextResponse.json({ error: "Salon management permission required." }, { status: 403 });

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const branchId = typeof b.branchId === "string" ? b.branchId : "";
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 120) : "";
  const printerType = typeof b.printerType === "string" ? b.printerType : "";
  const connectionTarget = typeof b.connectionTarget === "string" ? b.connectionTarget.trim().slice(0, 240) : "";

  if (!a.branches.some((br) => br.id === branchId) || !name || !["windows", "network", "usb"].includes(printerType) || !connectionTarget) {
    return NextResponse.json({ error: "Valid branch, printer name, type and target are required." }, { status: 400 });
  }

  const device = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${a.tenant.id}, true)`);
    const [row] = await tx
      .insert(printDevices)
      .values({ tenantId: a.tenant.id, branchId, name, printerType, connectionTarget })
      .returning();
    await tx.insert(auditLogs).values({
      tenantId: a.tenant.id,
      actorUserId: a.user.id,
      action: "print.device.registered",
      entityType: "print_device",
      entityId: row.id,
      metadata: { name, printerType, branchId },
    });
    return row;
  });

  return NextResponse.json({ printer: device }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const a = await getTenantAccess();
  if (!canManage(a) || !a) return NextResponse.json({ error: "Salon management permission required." }, { status: 403 });
  const id = req.nextUrl.searchParams.get("printerId") ?? "";
  if (!id) return NextResponse.json({ error: "printerId is required." }, { status: 400 });

  await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${a.tenant.id}, true)`);
    await tx.delete(printDevices).where(and(eq(printDevices.id, id), eq(printDevices.tenantId, a.tenant.id)));
  });

  return NextResponse.json({ ok: true });
}
