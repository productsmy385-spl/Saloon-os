"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  CreditCard,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Scissors,
  Settings,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  X,
} from "lucide-react";

type ShellUser = { id: string; email: string; fullName: string; platformAdmin: boolean } | null;
type ShellTenant = { id: string; name: string; slug: string } | null;

export function AppShell({
  children,
  user,
  tenant,
}: {
  children: React.ReactNode;
  user?: ShellUser;
  tenant?: ShellTenant;
}) {
  const path = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  if (path === "/login" || path.startsWith("/book/") || path.startsWith("/print/")) {
    return <>{children}</>;
  }

  const groups = [
    ...(tenant
      ? [
          {
            t: "WORKSPACE",
            a: [
              ["Overview", "/", LayoutDashboard],
              ["Appointments", "/appointments", CalendarDays],
              ["Customers", "/customers", Users],
              ["Services", "/services", Scissors],
              ["Team", "/team", UserRound],
              ["Point of sale", "/pos", CreditCard],
            ] as const,
          },
          {
            t: "MANAGE",
            a: [
              ["Inventory", "/inventory", Package],
              ["Reports", "/reports", ChartNoAxesCombined],
              ["Salon website", "/website", Globe],
              ["Activity log", "/activity", ClipboardList],
            ] as const,
          },
        ]
      : []),
    {
      t: "PLATFORM",
      a: [
        ...(user?.platformAdmin ? ([["Super Admin", "/platform", Building2]] as const) : []),
        ...(tenant
          ? ([
              ["Salon settings", "/settings", Settings],
              ["Security", "/security", ShieldCheck],
            ] as const)
          : []),
      ],
    },
  ].filter((g) => g.a.length > 0);

  const initials = (user?.fullName || tenant?.name || "S").trim().charAt(0).toUpperCase();
  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).toUpperCase();
  const firstName = (user?.fullName || "there").split(" ")[0];

  async function signOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <>
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`} style={mobileOpen ? { display: "flex", zIndex: 50, width: 250 } : undefined}>
        <div className="brand" style={{ justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 11, alignItems: "center" }}>
            <span className="brand-icon">
              <Scissors size={19} />
            </span>
            <span className="label">
              saloon<span style={{ color: "var(--pink)" }}>OS</span>
            </span>
          </div>
          {mobileOpen && (
            <button className="iconbtn" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X size={16} />
            </button>
          )}
        </div>

        <div style={{ overflowY: "auto", flex: 1 }}>
          {groups.map((g) => (
            <div key={g.t} style={{ marginBottom: 22 }}>
              <div className="eyebrow" style={{ padding: "0 12px 8px" }}>
                {g.t}
              </div>
              {g.a.map(([n, href, I]) => (
                <Link
                  className={"nav " + (path === href ? "active" : "")}
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                >
                  <I size={17} />
                  <span className="label">{n}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>

        <div style={{ marginTop: "auto" }} className="promo card">
          <div style={{ padding: 13 }}>
            <Sparkles size={18} color="#d52d6b" />
            <p style={{ fontWeight: 800, margin: "6px 0 2px" }}>{tenant ? tenant.name : "Platform Console"}</p>
            <small className="muted">{tenant ? `${tenant.slug}.saloon.com` : "Super Admin control plane"}</small>
          </div>
        </div>

        <div className="profile" style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", padding: "15px 5px" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
            <span className="avatar" style={{ flexShrink: 0 }}>{initials}</span>
            <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
              <b style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {user?.fullName || "Signed in"}
              </b>
              <small className="muted">{user?.platformAdmin ? "Platform Admin" : "Salon Workspace"}</small>
            </span>
          </div>
          <button
            className="iconbtn"
            onClick={signOut}
            disabled={signingOut}
            title="Sign out"
            aria-label="Sign out"
            style={{ flexShrink: 0 }}
          >
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              className="iconbtn mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={17} />
            </button>
            <div>
              <div className="eyebrow">{todayLabel}</div>
              <b style={{ fontSize: 15 }}>Welcome back, {firstName} ✦</b>
            </div>
          </div>
          <div style={{ display: "flex", gap: 9, alignItems: "center" }}>
            {tenant && (
              <Link className="btn" href={`/book/${tenant.slug}`} target="_blank" style={{ fontSize: 11 }}>
                <Globe size={14} /> Booking page
              </Link>
            )}
            <Link className="iconbtn" href="/activity" aria-label="Activity notifications">
              <Bell size={16} />
            </Link>
            <span className="avatar" title={user?.email}>{initials}</span>
          </div>
        </header>
        {children}
      </div>
    </>
  );
}
