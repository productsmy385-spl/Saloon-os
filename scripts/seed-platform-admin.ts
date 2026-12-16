import fs from "node:fs";
import path from "node:path";
import { hash } from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { branches, memberships, tenants, users } from "../db/schema";

for (const file of [".env.local", ".env"]) {
  const full = path.join(process.cwd(), file);
  if (fs.existsSync(full)) {
    for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) {
        process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
      }
    }
  }
}

async function main() {
  const { db } = await import("../db/client");
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const fullName = process.env.SEED_ADMIN_NAME?.trim() || "Platform Administrator";
  const salonName = process.env.SEED_OWNER_SALON_NAME?.trim() || "My Salon";
  const salonSlug = (process.env.SEED_OWNER_SALON_SLUG?.trim().toLowerCase() || "my-salon")
    .replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 63);
  const branchName = process.env.SEED_OWNER_BRANCH_NAME?.trim() || "Main Branch";
  const branchCode = (process.env.SEED_OWNER_BRANCH_CODE?.trim().toUpperCase() || "MAIN").slice(0, 30);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Set a valid SEED_ADMIN_EMAIL.");
  if (!password || password.length < 12 || password.length > 200) throw new Error("Set a new SEED_ADMIN_PASSWORD between 12 and 200 characters. Do not reuse a password shared in chat.");
  if (!salonSlug || !salonName || !branchName || !branchCode) throw new Error("Salon and branch details are required.");
  const passwordHash = await hash(password, 12);
  await db.transaction(async (tx) => {
    let [user] = await tx.select().from(users).where(eq(users.email, email)).limit(1);
    if (user) {
      await tx.update(users).set({ fullName, passwordHash, platformAdmin: true, disabledAt: null }).where(eq(users.id, user.id));
    } else {
      [user] = await tx.insert(users).values({ email, fullName, passwordHash, platformAdmin: true }).returning();
    }

    let [tenant] = await tx.select().from(tenants).where(eq(tenants.slug, salonSlug)).limit(1);
    if (!tenant) {
      [tenant] = await tx.insert(tenants).values({
        name: salonName, slug: salonSlug, status: "active", timezone: "Asia/Kolkata", currency: "INR"
      }).returning();
    } else {
      await tx.update(tenants).set({ name: salonName, status: "active" }).where(eq(tenants.id, tenant.id));
    }

    let [branch] = await tx.select().from(branches).where(and(eq(branches.tenantId, tenant.id), eq(branches.code, branchCode))).limit(1);
    if (!branch) {
      [branch] = await tx.insert(branches).values({ tenantId: tenant.id, name: branchName, code: branchCode }).returning();
    } else {
      await tx.update(branches).set({ name: branchName, active: true }).where(eq(branches.id, branch.id));
    }

    const [membership] = await tx.select().from(memberships)
      .where(and(eq(memberships.tenantId, tenant.id), eq(memberships.userId, user.id))).limit(1);
    if (membership) {
      await tx.update(memberships).set({ role: "owner", branchIds: [branch.id], permissions: [] }).where(eq(memberships.id, membership.id));
    } else {
      await tx.insert(memberships).values({ tenantId: tenant.id, userId: user.id, role: "owner", branchIds: [branch.id], permissions: [] });
    }
  });
  console.log(`Provisioned platform admin and salon owner for ${email}. Salon: ${salonSlug}. Branch: ${branchCode}.`);
  console.log("Use the platform console at /platform. The owner workspace is available on the tenant's configured host.");
  process.exit(0);
}
main().catch((error) => { console.error("Account provisioning failed:", error); process.exit(1); });
