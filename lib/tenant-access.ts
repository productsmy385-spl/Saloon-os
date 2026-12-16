import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { branches, memberships, tenants } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { resolveTenantFromRequest } from "@/lib/tenant";
import { hasPermission, type Permission } from "@/lib/permissions";

export async function getTenantAccess() {
  const user = await getCurrentUser();
  if (!user) return null;
  const hostTenant = await resolveTenantFromRequest();
  if (!hostTenant) return null;
  const [tenant] = await db.select({ id: tenants.id, name: tenants.name, slug: tenants.slug, status: tenants.status, timezone: tenants.timezone, currency: tenants.currency })
    .from(tenants).where(eq(tenants.slug, hostTenant.tenantSlug)).limit(1);
  if (!tenant || !["trial","active"].includes(tenant.status)) return null;
  return db.transaction(async tx => {
    await tx.execute(sql`select set_config('app.tenant_id', ${tenant.id}, true)`);
    const [membership] = await tx.select({
      id: memberships.id, tenantId: memberships.tenantId, userId: memberships.userId,
      role: memberships.role, permissions: memberships.permissions, branchIds: memberships.branchIds
    }).from(memberships)
      .where(and(eq(memberships.tenantId, tenant.id), eq(memberships.userId, user.id))).limit(1);
    if (!membership) return null;
    const allowedBranchIds = membership.branchIds ?? [];
    const visibleBranches = allowedBranchIds.length
      ? await tx.select({id:branches.id,name:branches.name,code:branches.code}).from(branches)
          .where(and(eq(branches.tenantId,tenant.id),inArray(branches.id,allowedBranchIds)))
      : await tx.select({id:branches.id,name:branches.name,code:branches.code}).from(branches)
          .where(eq(branches.tenantId,tenant.id));
    return { user, tenant, membership, branches: visibleBranches };
  });
}

export async function requireTenantAccess(permission?: Permission) {
  const signedInUser = await getCurrentUser();
  if (!signedInUser) redirect("/login");
  const access = await getTenantAccess();
  if (!access && signedInUser.platformAdmin) redirect("/platform");
  if (!access) redirect("/login?error=tenant-access");
  if (permission && !hasPermission({
    tenantId: access.tenant.id, userId: access.user.id,
    role: access.membership.role, permissions: access.membership.permissions ?? []
  }, permission)) redirect("/?error=forbidden");
  return access;
}

export async function requirePlatformAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.platformAdmin) redirect("/");
  return user;
}
