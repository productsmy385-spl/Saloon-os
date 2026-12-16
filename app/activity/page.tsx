import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { auditLogs, users } from "@/db/schema";
import { requireTenantAccess } from "@/lib/tenant-access";

export const dynamic = "force-dynamic";

export default async function Activity() {
  const access = await requireTenantAccess("audit:read");

  const logs = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${access.tenant.id}, true)`);
    return tx
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        actorName: users.fullName,
        actorEmail: users.email,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorUserId, users.id))
      .where(eq(auditLogs.tenantId, access.tenant.id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);
  });

  return (
    <main className="content">
      <div className="eyebrow">SECURITY &amp; GOVERNANCE</div>
      <h1 style={{ fontSize: 25, fontWeight: 800, margin: "6px 0" }}>Activity log</h1>
      <span className="muted">Audit trail of sensitive actions in {access.tenant.name}.</span>

      <section className="card" style={{ marginTop: 18 }}>
        {logs.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center" }} className="muted">
            No audit events recorded yet.
          </div>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>ACTION</th>
                  <th>ENTITY</th>
                  <th>ACTOR</th>
                  <th>TIMESTAMP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td><b>{l.action}</b></td>
                    <td>{l.entityType}{l.entityId ? ` · ${l.entityId.slice(0, 8)}…` : ""}</td>
                    <td>{l.actorName ?? l.actorEmail ?? "System"}</td>
                    <td>{new Date(l.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
