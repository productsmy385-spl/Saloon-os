"use client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Printer, Save, Trash2 } from "lucide-react";

type PrinterDevice = { id: string; branchId: string; name: string; printerType: string; connectionTarget: string; status: string };
type Branch = { id: string; name: string; code: string };

export function SettingsWorkspace() {
  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [currency, setCurrency] = useState("INR");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [printers, setPrinters] = useState<PrinterDevice[]>([]);

  const [branchId, setBranchId] = useState("");
  const [printerName, setPrinterName] = useState("");
  const [printerType, setPrinterType] = useState("windows");
  const [target, setTarget] = useState("");

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const r = await fetch("/api/settings", { cache: "no-store" });
    const d = await r.json();
    if (!r.ok) {
      setErr(d.error || "Unable to load settings.");
      return;
    }
    setName(d.tenant.name);
    setTimezone(d.tenant.timezone);
    setCurrency(d.tenant.currency);
    setBranches(d.branches);
    setPrinters(d.printers);
    if (d.branches.length && !branchId) setBranchId(d.branches[0].id);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const r = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, timezone, currency }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Save failed.");
      setMsg("Salon profile updated.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function addPrinter(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const r = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branchId, name: printerName, printerType, connectionTarget: target }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not register printer.");
      setPrinterName("");
      setTarget("");
      setMsg("Printer registered.");
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to add printer.");
    } finally {
      setBusy(false);
    }
  }

  async function removePrinter(id: string) {
    await fetch(`/api/settings?printerId=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  }

  return (
    <main className="content">
      <div className="eyebrow">WORKSPACE CONFIGURATION</div>
      <h1 style={{ fontSize: 25, fontWeight: 800, margin: "6px 0" }}>Salon settings</h1>
      <span className="muted">Configure salon profile, regional settings and branch printers.</span>

      {err && <div className="card" style={{ padding: 14, marginTop: 14, color: "#bd244f" }}>{err}</div>}
      {msg && <div className="card" style={{ padding: 14, marginTop: 14, color: "#258b59" }}>{msg}</div>}

      <div className="section">
        <form className="card" style={{ padding: 20 }} onSubmit={saveProfile}>
          <b className="title">Business profile</b>
          <div style={{ display: "grid", gap: 11, marginTop: 14 }}>
            <label style={{ fontSize: 12, fontWeight: 600 }}>Salon name
              <input required value={name} onChange={(e) => setName(e.target.value)} style={inp} />
            </label>
            <label style={{ fontSize: 12, fontWeight: 600 }}>Timezone
              <input required value={timezone} onChange={(e) => setTimezone(e.target.value)} style={inp} />
            </label>
            <label style={{ fontSize: 12, fontWeight: 600 }}>Currency (3-letter ISO)
              <input required maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} style={inp} />
            </label>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button disabled={busy} className="btn primary"><Save size={15} /> Save profile</button>
            <Link className="btn" href="/team">Manage team &amp; branches</Link>
          </div>
        </form>

        <form className="card" style={{ padding: 20 }} onSubmit={addPrinter}>
          <b className="title"><Printer size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />Register printer</b>
          <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} style={inp}>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
            </select>
            <input required placeholder="Printer name (e.g. Front Desk Thermal)" value={printerName} onChange={(e) => setPrinterName(e.target.value)} style={inp} />
            <select value={printerType} onChange={(e) => setPrinterType(e.target.value)} style={inp}>
              <option value="windows">Windows / USB Driver Queue</option>
              <option value="network">LAN / Wi-Fi (ESC/POS TCP 9100)</option>
              <option value="usb">Direct USB</option>
            </select>
            <input required placeholder={printerType === "network" ? "192.168.1.50:9100" : "Windows Printer Queue Name"} value={target} onChange={(e) => setTarget(e.target.value)} style={inp} />
          </div>
          <button disabled={busy} className="btn primary" style={{ marginTop: 14 }}>Add printer</button>
        </form>
      </div>

      <section className="card" style={{ marginTop: 16 }}>
        <div style={{ padding: 17 }}><b className="title">Registered branch printers</b></div>
        <div className="tablewrap">
          <table>
            <thead><tr><th>PRINTER</th><th>TYPE</th><th>TARGET</th><th>STATUS</th><th></th></tr></thead>
            <tbody>
              {printers.length === 0 ? (
                <tr><td colSpan={5} className="muted" style={{ textAlign: "center", padding: 20 }}>No printers registered yet.</td></tr>
              ) : (
                printers.map((p) => (
                  <tr key={p.id}>
                    <td><b>{p.name}</b></td>
                    <td>{p.printerType}</td>
                    <td>{p.connectionTarget}</td>
                    <td><span className="pill">{p.status}</span></td>
                    <td>
                      <button className="iconbtn" onClick={() => removePrinter(p.id)} aria-label="Remove printer"><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

const inp: React.CSSProperties = {
  width: "100%",
  padding: "9px 11px",
  borderRadius: 9,
  border: "1px solid var(--line)",
  font: "inherit",
  marginTop: 4,
};
