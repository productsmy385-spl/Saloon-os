"use client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Save } from "lucide-react";

type Config = {
  published: boolean;
  tagline: string;
  headline: string;
  subheadline: string;
  aboutText: string;
  primaryColor: string;
  accentColor: string;
  contactPhone: string;
  contactEmail: string;
  instagramUrl: string;
  seoTitle: string;
  seoDescription: string;
};

export function WebsiteWorkspace() {
  const [slug, setSlug] = useState("");
  const [cfg, setCfg] = useState<Config | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/website", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) {
          setErr(d.error);
          return;
        }
        setSlug(d.tenant.slug);
        setCfg({
          published: Boolean(d.config.published),
          tagline: d.config.tagline ?? "",
          headline: d.config.headline ?? "",
          subheadline: d.config.subheadline ?? "",
          aboutText: d.config.aboutText ?? "",
          primaryColor: d.config.primaryColor ?? "#d52d6b",
          accentColor: d.config.accentColor ?? "#311c2b",
          contactPhone: d.config.contactPhone ?? "",
          contactEmail: d.config.contactEmail ?? "",
          instagramUrl: d.config.instagramUrl ?? "",
          seoTitle: d.config.seoTitle ?? "",
          seoDescription: d.config.seoDescription ?? "",
        });
      });
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!cfg) return;
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const r = await fetch("/api/website", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cfg),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Failed to save website settings.");
      setMsg("Website configuration saved.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content">
      <div style={{ marginBottom: 22 }}>
        <div className="eyebrow">DIGITAL STOREFRONT</div>
        <h1 style={{ fontSize: 25, fontWeight: 800, margin: "6px 0" }}>Salon website</h1>
        <span className="muted">Configure your public salon page and online booking experience.</span>
      </div>

      {err && <div className="card" style={{ padding: 14, marginBottom: 14, color: "#bd244f" }}>{err}</div>}
      {msg && <div className="card" style={{ padding: 14, marginBottom: 14, color: "#258b59" }}>{msg}</div>}

      {cfg && (
        <div className="section">
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b className="title">Live preview</b>
              <span className="pill">{cfg.published ? "Published" : "Draft"}</span>
            </div>
            <div
              style={{
                background: `linear-gradient(135deg, ${cfg.accentColor}, ${cfg.primaryColor})`,
                borderRadius: 14,
                padding: 25,
                color: "white",
                marginTop: 17,
                minHeight: 230,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
              }}
            >
              <small style={{ letterSpacing: ".18em" }}>{cfg.tagline || "SALON"}</small>
              <h2 style={{ fontSize: 27, margin: "12px 0" }}>{cfg.headline || "Welcome to our salon"}</h2>
              <p style={{ opacity: 0.9 }}>{cfg.subheadline}</p>
              <Link className="btn" href={`/book/${slug}`} target="_blank" style={{ width: "fit-content", marginTop: 12 }}>
                Book an appointment
              </Link>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14, flexWrap: "wrap", gap: 8 }}>
              <b>{slug}.saloon.com</b>
              <Link className="btn" href={`/book/${slug}`} target="_blank">
                <ExternalLink size={14} /> Open public booking
              </Link>
            </div>
          </div>

          <form className="card" style={{ padding: 20 }} onSubmit={save}>
            <b className="title">Brand &amp; SEO settings</b>
            <div style={{ display: "grid", gap: 11, marginTop: 14 }}>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600 }}>
                <input type="checkbox" checked={cfg.published} onChange={(e) => setCfg({ ...cfg, published: e.target.checked })} />
                Published (accepting public bookings)
              </label>
              <input placeholder="Tagline" value={cfg.tagline} onChange={(e) => setCfg({ ...cfg, tagline: e.target.value })} style={inp} />
              <input placeholder="Headline" value={cfg.headline} onChange={(e) => setCfg({ ...cfg, headline: e.target.value })} style={inp} />
              <input placeholder="Subheadline" value={cfg.subheadline} onChange={(e) => setCfg({ ...cfg, subheadline: e.target.value })} style={inp} />
              <textarea rows={3} placeholder="About your salon" value={cfg.aboutText} onChange={(e) => setCfg({ ...cfg, aboutText: e.target.value })} style={inp} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label style={{ fontSize: 11 }}>Primary color <input type="color" value={cfg.primaryColor} onChange={(e) => setCfg({ ...cfg, primaryColor: e.target.value })} style={{ display: "block", width: "100%", height: 34, border: 0 }} /></label>
                <label style={{ fontSize: 11 }}>Accent color <input type="color" value={cfg.accentColor} onChange={(e) => setCfg({ ...cfg, accentColor: e.target.value })} style={{ display: "block", width: "100%", height: 34, border: 0 }} /></label>
              </div>
              <input placeholder="Contact phone" value={cfg.contactPhone} onChange={(e) => setCfg({ ...cfg, contactPhone: e.target.value })} style={inp} />
              <input placeholder="Contact email" value={cfg.contactEmail} onChange={(e) => setCfg({ ...cfg, contactEmail: e.target.value })} style={inp} />
              <input placeholder="SEO title" value={cfg.seoTitle} onChange={(e) => setCfg({ ...cfg, seoTitle: e.target.value })} style={inp} />
              <input placeholder="SEO description" value={cfg.seoDescription} onChange={(e) => setCfg({ ...cfg, seoDescription: e.target.value })} style={inp} />
            </div>
            <button disabled={busy} className="btn primary" style={{ marginTop: 15 }}>
              <Save size={15} /> {busy ? "Saving…" : "Save changes"}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}

const inp: React.CSSProperties = {
  width: "100%",
  padding: "9px 11px",
  borderRadius: 9,
  border: "1px solid var(--line)",
  font: "inherit",
};
