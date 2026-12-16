import Link from "next/link";
import { eq, gt, and } from "drizzle-orm";
import { db } from "@/db/client";
import { sessions } from "@/db/schema";
import { requireTenantAccess } from "@/lib/tenant-access";

export const dynamic = "force-dynamic";

export default async function Security() {
  const access = await requireTenantAccess("salon:manage");
  const activeSessions = await db
    .select({ id: sessions.id, createdAt: sessions.createdAt, expiresAt: sessions.expiresAt, lastSeenAt: sessions.lastSeenAt })
    .from(sessions)
    .where(and(eq(sessions.userId, access.user.id), gt(sessions.expiresAt, new Date())));

  return (
    <main className="content">
      <div className="eyebrow">ACCESS CONTROL</div>
      <h1 style={{ fontSize: 25, fontWeight: 800, margin: "6px 0" }}>Security</h1>
      <span className="muted">Tenant isolation, role permissions and active session overview.</span>

      <div className="section">
        <section className="card" style={{ padding: 20 }}>
          <b className="title">Workspace isolation</b>
          <p className="muted">
            PostgreSQL Row-Level Security (RLS) is enforced per tenant transaction (`app.tenant_id`). Your current role is{" "}
            <b>{access.membership.role}</b> across <b>{access.branches.length}</b> branch(es).
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
            <Link className="btn" href="/team">Manage team access</Link>
            <Link className="btn" href="/activity">View audit log</Link>
          </div>
        </section>

        <section className="card" style={{ padding: 20 }}>
          <b className="title">Your active sessions ({activeSessions.length})</b>
          {activeSessions.map((s) => (
            <div key={s.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)", fontSize: 12 }}>
              <b>Session {s.id.slice(0, 8)}…</b>
              <div className="muted">Expires: {new Date(s.expiresAt).toLocaleDateString()}</div>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
