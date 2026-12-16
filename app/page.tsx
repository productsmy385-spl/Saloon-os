import Link from "next/link";
import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { CalendarPlus, ChevronRight, Plus, TrendingUp, Users, Wallet } from "lucide-react";
import { db } from "@/db/client";
import { appointments, customers, invoices, services, users } from "@/db/schema";
import { requireTenantAccess } from "@/lib/tenant-access";

export const dynamic = "force-dynamic";

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(0)}`;
  }
}

export default async function Home() {
  const access = await requireTenantAccess("salon:read");
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTomorrow = new Date(startOfToday.getTime() + 86400000);
  const startOfWeek = new Date(startOfToday.getTime() - 6 * 86400000);
  const branchIds = access.branches.map((b) => b.id);

  const data = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${access.tenant.id}, true)`);
    const branchFilter = (col: typeof invoices.branchId | typeof appointments.branchId) =>
      branchIds.length ? inArray(col, branchIds) : sql`false`;

    const [todayRev] = await tx
      .select({
        total: sql<string>`coalesce(sum(${invoices.total}), 0)::text`,
        count: sql<number>`count(*)::int`,
        avg: sql<string>`coalesce(avg(${invoices.total}), 0)::text`,
      })
      .from(invoices)
      .where(and(eq(invoices.tenantId, access.tenant.id), branchFilter(invoices.branchId), gte(invoices.issuedAt, startOfToday), lt(invoices.issuedAt, startOfTomorrow)));

    const [todayApptCount] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(appointments)
      .where(and(eq(appointments.tenantId, access.tenant.id), branchFilter(appointments.branchId), gte(appointments.startsAt, startOfToday), lt(appointments.startsAt, startOfTomorrow)));

    const [newCustCount] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(customers)
      .where(and(eq(customers.tenantId, access.tenant.id), gte(customers.createdAt, startOfToday)));

    const weeklyRows = await tx
      .select({
        day: sql<string>`to_char(date_trunc('day', ${invoices.issuedAt}), 'YYYY-MM-DD')`,
        total: sql<string>`coalesce(sum(${invoices.total}), 0)::text`,
      })
      .from(invoices)
      .where(and(eq(invoices.tenantId, access.tenant.id), branchFilter(invoices.branchId), gte(invoices.issuedAt, startOfWeek)))
      .groupBy(sql`date_trunc('day', ${invoices.issuedAt})`)
      .orderBy(sql`date_trunc('day', ${invoices.issuedAt})`);

    const upcoming = await tx
      .select({
        id: appointments.id,
        startsAt: appointments.startsAt,
        status: appointments.status,
        customerName: customers.fullName,
        serviceName: services.name,
        stylistName: users.fullName,
      })
      .from(appointments)
      .innerJoin(customers, eq(customers.id, appointments.customerId))
      .leftJoin(services, eq(services.id, appointments.serviceId))
      .leftJoin(users, eq(users.id, appointments.stylistId))
      .where(and(eq(appointments.tenantId, access.tenant.id), branchFilter(appointments.branchId), gte(appointments.startsAt, startOfToday)))
      .orderBy(asc(appointments.startsAt))
      .limit(8);

    return {
      todayRevenue: Number(todayRev?.total ?? 0),
      todayInvoiceCount: todayRev?.count ?? 0,
      avgTicket: Number(todayRev?.avg ?? 0),
      todayAppointments: todayApptCount?.count ?? 0,
      newCustomersToday: newCustCount?.count ?? 0,
      weeklyRows,
      upcoming,
    };
  });

  const weeklyMap = new Map(data.weeklyRows.map((r) => [r.day, Number(r.total)]));
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek.getTime() + i * 86400000);
    const key = d.toISOString().slice(0, 10);
    return {
      label: d.toLocaleDateString("en-US", { weekday: "short" }),
      amount: weeklyMap.get(key) ?? 0,
    };
  });
  const maxWeekly = Math.max(...last7Days.map((d) => d.amount), 1);
  const weeklyTotal = last7Days.reduce((sum, d) => sum + d.amount, 0);

  const stats = [
    { label: "Today revenue", value: formatMoney(data.todayRevenue, access.tenant.currency), sub: `${data.todayInvoiceCount} invoices today`, icon: Wallet },
    { label: "Appointments today", value: String(data.todayAppointments), sub: `${data.upcoming.length} upcoming`, icon: CalendarPlus },
    { label: "New customers today", value: String(data.newCustomersToday), sub: "CRM records", icon: Users },
    { label: "Average ticket", value: formatMoney(data.avgTicket, access.tenant.currency), sub: "Today's average", icon: TrendingUp },
  ];

  return (
    <main className="content">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 24 }}>
        <div>
          <div className="eyebrow">SALON OVERVIEW · {access.tenant.name.toUpperCase()}</div>
          <h1 style={{ fontSize: 25, letterSpacing: "-.05em", margin: "6px 0", fontWeight: 800 }}>Your salon at a glance</h1>
          <span className="muted">Live metrics from your PostgreSQL workspace.</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="btn" href="/reports">Reports <ChevronRight size={14} /></Link>
          <Link className="btn primary" href="/appointments"><Plus size={16} /> New appointment</Link>
        </div>
      </div>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 13 }}>
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div className="card stat" key={s.label}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="muted" style={{ fontWeight: 700 }}>{s.label}</span>
                <span className="brand-icon"><Icon size={16} /></span>
              </div>
              <div className="value">{s.value}</div>
              <small className="muted">{s.sub}</small>
            </div>
          );
        })}
      </section>

      <section className="section">
        <div className="card" style={{ padding: 21 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div>
              <div className="title">Revenue overview (7 days)</div>
              <small className="muted">Calculated from issued invoices</small>
            </div>
            <Link className="btn" href="/reports">Full report <ChevronRight size={13} /></Link>
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 19 }}>
            {formatMoney(weeklyTotal, access.tenant.currency)}
          </div>
          <div className="chart">
            {last7Days.map((d) => (
              <div
                className="bar"
                key={d.label}
                title={`${d.label}: ${formatMoney(d.amount, access.tenant.currency)}`}
                style={{ height: `${Math.max(8, Math.round((d.amount / maxWeekly) * 100))}%` }}
              />
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: "#a0959e", marginTop: 9 }}>
            {last7Days.map((d) => (
              <span key={d.label}>{d.label}</span>
            ))}
          </div>
        </div>

        <div className="card" style={{ padding: 21 }}>
          <div className="title">Active branches</div>
          <small className="muted">{access.branches.length} branch(es) available</small>
          {access.branches.length === 0 ? (
            <p className="muted" style={{ marginTop: 16 }}>No branches configured yet.</p>
          ) : (
            access.branches.map((b) => (
              <div key={b.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16, paddingBottom: 12, borderBottom: "1px solid var(--line)" }}>
                <div>
                  <b>{b.name}</b>
                  <br />
                  <small className="muted">Code: {b.code}</small>
                </div>
                <span className="pill">Active</span>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="card" style={{ padding: "19px 0 3px" }}>
        <div style={{ padding: "0 19px 17px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div className="title">Upcoming appointments</div>
            <small className="muted">Next scheduled visits across your branches.</small>
          </div>
          <Link className="btn" href="/appointments">View calendar <ChevronRight size={13} /></Link>
        </div>
        {data.upcoming.length === 0 ? (
          <div style={{ padding: "24px 19px", textAlign: "center" }}>
            <p className="muted">No upcoming appointments scheduled yet.</p>
            <Link className="btn primary" href="/appointments" style={{ marginTop: 8 }}>Book first appointment</Link>
          </div>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>CUSTOMER</th>
                  <th>SERVICE</th>
                  <th>TIME</th>
                  <th>STYLIST</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {data.upcoming.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                        <span className="avatar">{r.customerName.charAt(0).toUpperCase()}</span>
                        {r.customerName}
                      </div>
                    </td>
                    <td>{r.serviceName ?? "General"}</td>
                    <td>{new Date(r.startsAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</td>
                    <td>{r.stylistName ?? "Unassigned"}</td>
                    <td><span className="pill">{r.status}</span></td>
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
