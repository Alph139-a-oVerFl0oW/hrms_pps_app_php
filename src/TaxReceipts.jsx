import { useState, useEffect, useRef, useMemo } from "react";
import { agentCall, StatTile, DataTable, fmtMoney } from "./agents/agentKit.jsx";

// Income Tax Receipt — every awarded / completed project is listed automatically with its AIT and VAT
// (from the project's ait_percent / vat_percent). For each project you can upload the tax receipt; it is
// stored as a copy in the database and can be viewed any time with the Show button.

const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
const hasNum = (v) => v != null && v !== "" && isFinite(Number(v));
const dOnly = (s) => s ? String(s).replace("T", " ").slice(0, 10) : "—";
const DONE = ["awarded", "completed"];

export default function TaxReceipts({ user, users = [], tasks = [], apiBase, apiKey, ui }) {
  const { Card, Btn, COLORS } = ui;
  const muted = { fontSize: 12, color: COLORS.textMuted };
  const [receipts, setReceipts] = useState(null);   // { task_id: {filename, uploaded_by_name, uploaded_at} }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");             // task_id currently uploading / loading
  const [modalRow, setModalRow] = useState(null);   // project whose upload window is open
  const [over, setOver] = useState(false);          // a file is being dragged over the window
  const fileInput = useRef(null);
  const call = (action, body, ms) => agentCall(apiBase, apiKey, user, action, body, ms);

  async function loadList() {
    try {
      const d = await call("tax_list", {});
      const map = {};
      for (const r of d.receipts || []) map[String(r.task_id)] = r;
      setReceipts(map);
    } catch (e) { setError(e.message); setReceipts({}); }
  }
  useEffect(() => { loadList(); /* eslint-disable-next-line */ }, []);

  const userName = (id) => { const u = users.find(u => String(u.id) === String(id)); return u ? u.name : ""; };

  const rows = useMemo(() => tasks
    .filter(t => DONE.includes(String(t.status || "").toLowerCase().trim()))
    .map(t => {
      const cur = t.contract_currency === "USD" ? "$" : t.contract_currency === "RMB" ? "¥" : "৳";
      const contract = num(t.contract_amount);
      const aitPct = hasNum(t.ait_percent) ? Number(t.ait_percent) : null;
      const vatPct = hasNum(t.vat_percent) ? Number(t.vat_percent) : null;
      return {
        id: String(t.id), title: t.title || "", who: userName(t.assign_to), status: String(t.status).toLowerCase(),
        cur, aitPct, vatPct, aitAmt: aitPct != null ? contract * aitPct / 100 : null, vatAmt: vatPct != null ? contract * vatPct / 100 : null,
        delivery: t.delivery_date || t.due_date || "",
      };
    }), [tasks, users]);

  async function uploadFile(row, file) {
    if (!file) return;
    if (!/pdf$|^image\//i.test(file.type) && !/\.(pdf|png|jpe?g|webp|gif|tiff?)$/i.test(file.name)) { setError(`"${file.name}" is not a PDF or image.`); return; }
    if (file.size > 4 * 1024 * 1024) { setError(`"${file.name}" is too large (max 4 MB). Please compress it (a scanned PDF or JPG works well).`); return; }
    setError(""); setBusy(row.id);
    try {
      const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error("Could not read the file.")); r.readAsDataURL(file); });
      await call("tax_save", { task_id: row.id, filename: file.name, data: dataUrl }, 120000);
      await loadList();
    } catch (err) { setError(err.message); }
    setBusy("");
  }
  function onPick(e) { const f = e.target.files?.[0]; e.target.value = ""; const row = modalRow; setModalRow(null); setOver(false); uploadFile(row, f); }
  function onDropModal(e) { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; const row = modalRow; setModalRow(null); setOver(false); uploadFile(row, f); }

  async function show(row) {
    setError(""); setBusy(row.id);
    try {
      const r = await call("tax_get", { task_id: row.id }, 120000);
      const bin = atob(r.data || "");
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: r.mime || "application/octet-stream" }));
      window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { setError(e.message); }
    setBusy("");
  }

  async function remove(row) {
    if (!window.confirm(`Remove the saved receipt for "${row.title}"?`)) return;
    setBusy(row.id); setError("");
    try { await call("tax_delete", { task_id: row.id }); await loadList(); }
    catch (e) { setError(e.message); }
    setBusy("");
  }

  const rec = (id) => (receipts || {})[String(id)];
  const withReceipt = rows.filter(r => rec(r.id)).length;
  const money = (v, cur) => (v == null ? "—" : `${cur}${Math.round(v).toLocaleString()}`);
  const small = { border: `1px solid ${COLORS.border}`, background: COLORS.card, borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 12, fontFamily: "inherit", color: COLORS.text };

  const receiptCell = (row) => {
    const r = rec(row.id);
    if (busy === row.id) return <span style={muted}>⏳ Uploading…</span>;
    if (r) return (
      <div>
        <div style={{ fontSize: 12, color: COLORS.success, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 220 }}>✓ {r.filename}</div>
        <div style={muted}>{r.uploaded_by_name ? `by ${r.uploaded_by_name}` : ""}{r.uploaded_at ? ` · ${String(r.uploaded_at).slice(0, 10)}` : ""}</div>
        <div style={{ display: "flex", gap: 6, marginTop: 5, flexWrap: "wrap" }}>
          <button style={{ ...small, background: COLORS.primaryBg || "#f7fee7", color: COLORS.primary || "#15803d", fontWeight: 600 }} onClick={() => show(row)}>👁 Show</button>
          <button style={small} onClick={() => setModalRow(row)}>♻ Replace</button>
          <button style={{ ...small, color: COLORS.danger }} onClick={() => remove(row)}>🗑</button>
        </div>
      </div>
    );
    return <button style={{ ...small, fontWeight: 600 }} onClick={() => setModalRow(row)}>⬆ Upload receipt</button>;
  };

  return (
    <div style={{ padding: "20px 20px 110px", display: "flex", flexDirection: "column", gap: 16, maxWidth: 1100, textAlign: "left" }}>
      <div>
        <h2 style={{ margin: 0, color: COLORS.text, fontSize: 22 }}>🧾 Income Tax Receipt</h2>
        <div style={{ ...muted, marginTop: 4 }}>Every awarded project is listed with its AIT and VAT. Upload the income-tax receipt for a project to keep a copy in the database, and open it any time with <b>Show</b>.</div>
      </div>

      {error && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger }}>⚠️ {error}</div>}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <StatTile COLORS={COLORS} label="Awarded projects" value={rows.length} />
        <StatTile COLORS={COLORS} label="Receipts uploaded" value={receipts ? withReceipt : "…"} color={COLORS.success} />
        <StatTile COLORS={COLORS} label="Still missing" value={receipts ? rows.length - withReceipt : "…"} color={receipts && rows.length - withReceipt ? COLORS.warning : undefined} />
      </div>

      <Card>
        <h3 style={{ margin: "0 0 10px", fontSize: 16, color: COLORS.text }}>📁 Awarded projects</h3>
        <DataTable COLORS={COLORS} minWidth={1000} rightCols={[3, 4]} empty="No awarded or completed projects yet."
          headers={["Tender", "Project", "Delivery Date", "AIT", "VAT", "Tax receipt"]}
          rows={rows.map(row => [
            <div><b>{row.id}</b><div style={muted}>{row.status === "completed" ? "✅ Completed" : "🏆 Awarded"}</div></div>,
            <div style={{ maxWidth: 340 }}>{row.title}{row.who ? <div style={muted}>👤 {row.who}</div> : null}</div>,
            <div style={{ whiteSpace: "nowrap", fontSize: 12, color: COLORS.textMuted }}>{dOnly(row.delivery)}</div>,
            <div style={{ whiteSpace: "nowrap" }}>{row.aitPct != null ? <><b>{row.aitPct}%</b><div style={muted}>{money(row.aitAmt, row.cur)}</div></> : <span style={muted}>—</span>}</div>,
            <div style={{ whiteSpace: "nowrap" }}>{row.vatPct != null ? <><b>{row.vatPct}%</b><div style={muted}>{money(row.vatAmt, row.cur)}</div></> : <span style={muted}>—</span>}</div>,
            receiptCell(row),
          ])} />
        <div style={{ ...muted, marginTop: 10 }}>AIT / VAT come from each project's AIT% and VAT% in Projects (amount = contract × percent). A receipt can be a PDF or an image, up to 4 MB; it is stored in the database and shown exactly as uploaded.</div>
      </Card>

      {modalRow && (
        <div onClick={() => { setModalRow(null); setOver(false); }}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 16 }}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: COLORS.card, borderRadius: 14, padding: 20, width: 420, maxWidth: "100%", boxShadow: "0 12px 44px rgba(0,0,0,.35)", border: `1px solid ${COLORS.border}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div>
                <div style={{ fontWeight: 700, color: COLORS.text, fontSize: 15 }}>Upload tax receipt</div>
                <div style={{ ...muted, marginTop: 2, maxWidth: 330 }}><b>{modalRow.id}</b> · {modalRow.title}</div>
              </div>
              <button style={{ ...small, border: "none", background: "transparent", fontSize: 16, padding: "0 4px" }} onClick={() => { setModalRow(null); setOver(false); }}>✕</button>
            </div>
            <input type="file" accept="application/pdf,image/*" style={{ display: "none" }} ref={fileInput} onChange={onPick} />
            <div
              onClick={() => fileInput.current?.click()}
              onDragOver={e => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={onDropModal}
              style={{ marginTop: 16, border: `2px dashed ${over ? (COLORS.primary || "#15803d") : COLORS.border}`, background: over ? (COLORS.primaryBg || "#f0fdf4") : (COLORS.bg || "transparent"), borderRadius: 12, padding: "36px 16px", textAlign: "center", cursor: "pointer", transition: "border-color .12s, background .12s" }}>
              <div style={{ fontSize: 30, lineHeight: 1 }}>⬆</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: COLORS.text, marginTop: 8 }}>Drag &amp; drop the receipt here</div>
              <div style={{ ...muted, marginTop: 4 }}>or click to browse</div>
              <div style={{ ...muted, marginTop: 8 }}>PDF or image · up to 4 MB</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
