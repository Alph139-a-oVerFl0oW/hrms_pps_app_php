import { useState, useMemo, useEffect, useRef } from "react";

// Documents — generate the three procurement templates (Bill / payment-request letter, Commercial Invoice,
// Warranty-Guarantee & Quality Assurance Certificate) on the PPS letterhead. Fields are editable and can be
// pre-filled from an awarded project. The result prints or saves as PDF (the browser's "Save as PDF").

const LETTERHEAD = "/pps-letterhead.png";           // served from Frontend/office-app/public/
const DONE = ["awarded", "completed"];
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const nl2br = (s) => esc(s).replace(/\n/g, "<br>");
const n2 = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };

// Indian-system grouping: 1234567.5 -> "12,34,567.50"
function moneyBD(v) {
  const n = n2(v);
  const neg = n < 0; let [i, d] = Math.abs(n).toFixed(2).split(".");
  let last3 = i.slice(-3), rest = i.slice(0, -3);
  if (rest) last3 = "," + last3;
  rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return (neg ? "-" : "") + rest + last3 + "." + d;
}

const ONES = ["", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN", "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN", "SEVENTEEN", "EIGHTEEN", "NINETEEN"];
const TENS = ["", "", "TWENTY", "THIRTY", "FORTY", "FIFTY", "SIXTY", "SEVENTY", "EIGHTY", "NINETY"];
function two(n) { return n < 20 ? ONES[n] : (TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "")); }
function three(n) { const h = Math.floor(n / 100), r = n % 100; return (h ? ONES[h] + " HUNDRED" + (r ? " AND " : "") : "") + (r ? two(r) : ""); }
// BDT amount in words (crore / lakh / thousand), e.g. 11699836 -> "ONE CRORE SIXTEEN LAKH NINETY-NINE THOUSAND EIGHT HUNDRED AND THIRTY-SIX TAKA ONLY"
function takaInWords(v) {
  let n = Math.floor(n2(v));
  if (n <= 0) return "ZERO TAKA ONLY";
  const parts = [];
  const cr = Math.floor(n / 10000000); n %= 10000000;
  const la = Math.floor(n / 100000); n %= 100000;
  const th = Math.floor(n / 1000); n %= 1000;
  const hu = n;
  if (cr) parts.push(three(cr) + " CRORE");
  if (la) parts.push(three(la) + " LAKH");
  if (th) parts.push(three(th) + " THOUSAND");
  if (hu) parts.push(three(hu));
  return parts.join(" ").replace(/\s+/g, " ").trim() + " TAKA ONLY";
}
const SMALL_WORD = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Eighteen", "Twenty-four", "Thirty-six"];
const monthsWord = (m) => { const n = Math.floor(n2(m)); return SMALL_WORD[n] || String(n); };

const TEMPLATES = [
  { id: "bill", label: "📄 Bill / Payment Request", hint: "Cover letter requesting payment release" },
  { id: "invoice", label: "🧾 Commercial Invoice", hint: "Itemised invoice with totals" },
  { id: "warranty", label: "✅ Warranty & QA Certificate", hint: "Warranty / guarantee certificate" },
];
const TYPE_META = {
  bill: { label: "Bill / Payment Request", short: "Bill", icon: "📄", code: "BILL" },
  invoice: { label: "Commercial Invoice", short: "Invoice", icon: "🧾", code: "INV" },
  warranty: { label: "Warranty & QA Certificate", short: "Warranty", icon: "✅", code: "WAR" },
};
const todayISO = () => new Date().toISOString().slice(0, 10);
const docTotal = (type, f) => type === "bill" ? n2(f.billAmount) : type === "invoice" ? f.items.reduce((s, it) => s + n2(it.qty) * n2(it.unit), 0) : null;
function genNumber(type, existing) {
  const code = TYPE_META[type].code;
  const ymd = todayISO().replace(/-/g, "");
  const seq = existing.filter(d => d.type === type).length + 1;
  return `${code}-${ymd}-${String(seq).padStart(2, "0")}`;
}

const DEFAULT_ENCLOSURES = ["Commercial Invoice", "Delivery Challan", "Mosak-6.3 Challan", "Warranty Certificate", "Certificate of Origin", "Shipping Documents"];
const BLANK_ITEM = { desc: "", coo: "China", qty: "", unit: "" };

const initialForm = () => ({
  // addressee (procuring entity)
  pe1: "The General Manager (Administration)",
  peCompany: "",
  peAddress: "",
  // contract
  contractNo: "",
  contractDate: "",
  projectDesc: "",
  tenderId: "",
  // bill
  billPercent: "100",
  billAmount: "",
  enclosures: DEFAULT_ENCLOSURES.join("\n"),
  // invoice
  items: [{ ...BLANK_ITEM }],
  // warranty
  goods: "",
  warrantyMonths: "12",
  // signatory
  signName: "Syed Shahiduddin Ahmed",
  signTitle: "Proprietor and CEO",
  signCompany: "Premier Trade Syndicate",
});

// ── document body builders (HTML string, shared by preview and print) ──
const peBlock = (f) => `PE: ${esc(f.pe1)}<br>${esc(f.peCompany)}${f.peAddress ? "<br>" + esc(f.peAddress) : ""}`;
const contractLine = (f) => `Contract No. ${esc(f.contractNo)}${f.contractDate ? ", Dated: " + esc(f.contractDate) : ""}.${f.projectDesc ? " " + esc(f.projectDesc) : ""}`;
const signBlock = (f) => `<p class="sign">Yours Sincerely,</p><p class="sign"><b>${esc(f.signName)}</b><br>${esc(f.signTitle)}<br>${esc(f.signCompany)}</p>`;

function billHtml(f) {
  const encl = f.enclosures.split("\n").map(s => s.trim()).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join("");
  return `
    <p>To,<br>${esc(f.pe1)}<br>${esc(f.peCompany)}${f.peAddress ? "<br>" + esc(f.peAddress) : ""}</p>
    <p><b>Subject: Request to take necessary arrangement to pay ${esc(f.billPercent)}% bill amount in BDT ${moneyBD(f.billAmount)}</b></p>
    <p>Dear Sir,</p>
    <p>With reference to the above, we would like to inform you that the goods have been successfully delivered to your store against Contract No. ${esc(f.contractNo)}, dated ${esc(f.contractDate)}. ${esc(f.projectDesc)} Tender ID: ${esc(f.tenderId)}</p>
    <p>We kindly request you to take the necessary steps to release the payment in accordance with the above-mentioned contract at the earliest convenience.</p>
    <p>For your reference, the following documents are enclosed:</p>
    <ol class="encl">${encl}</ol>
    <p>We would highly appreciate your cooperation in this matter.</p>
    ${signBlock(f)}`;
}

function invoiceHtml(f) {
  const rows = f.items.map((it, i) => {
    const item = n2(it.qty) * n2(it.unit);
    return `<tr>
      <td class="c">${i + 1}</td>
      <td>${nl2br(it.desc)}</td>
      <td class="c">${esc(it.coo)}</td>
      <td class="r">${it.qty === "" ? "" : n2(it.qty)}</td>
      <td class="r">${it.unit === "" ? "" : moneyBD(it.unit)}</td>
      <td class="r">${moneyBD(item)}</td>
    </tr>`;
  }).join("");
  const total = f.items.reduce((s, it) => s + n2(it.qty) * n2(it.unit), 0);
  return `
    <h2 class="title">COMMERCIAL INVOICE</h2>
    <table class="hdr"><tr><td>${contractLine(f)}</td><td>${peBlock(f)}</td></tr></table>
    <table class="items">
      <thead><tr>
        <th style="width:34px">S/N</th><th>Description of Goods / Specifications</th>
        <th style="width:52px">COO</th><th style="width:52px">QTY (Nos)</th>
        <th style="width:90px">Unit price [BDT]</th><th style="width:100px">Item Price [BDT]</th>
      </tr></thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr><td colspan="5" class="r b">Total Price:</td><td class="r b">${moneyBD(total)}</td></tr>
        <tr><td colspan="6" class="words">IN WORDS: ${takaInWords(total)}</td></tr>
      </tfoot>
    </table>
    ${signBlock(f)}`;
}

function warrantyHtml(f) {
  const goods = f.goods || f.projectDesc;
  return `
    <h2 class="title">WARRANTY / GUARANTEE &amp; QUALITY ASSURANCE CERTIFICATE</h2>
    <table class="hdr"><tr><td>${contractLine(f)}</td><td>${peBlock(f)}</td></tr></table>
    <p>We hereby certify and guarantee that all goods supplied under the above-mentioned contract, including ${esc(goods)}, are brand-new, unused, free from manufacturing defects and fully compliant with the technical specifications and requirements stipulated in the tender documents.</p>
    <p>We further confirm that the supplied goods shall perform satisfactorily and are covered by our full warranty and guarantee for a period of ${esc(f.warrantyMonths)} (${monthsWord(f.warrantyMonths)}) months from the date of issuance of the Acceptance Certificate.</p>
    <p>During the warranty period, we undertake to repair or replace any goods found defective due to manufacturing defects or material / workmanship issues, in accordance with the terms and conditions of the contract.</p>
    ${signBlock(f)}`;
}

const bodyFor = (tpl, f) => tpl === "bill" ? billHtml(f) : tpl === "invoice" ? invoiceHtml(f) : warrantyHtml(f);

// CSS shared by on-screen sheet and the print window.
const DOC_CSS = `
  .sheet-body { font-family: Georgia, 'Times New Roman', serif; font-size: 13px; line-height: 1.7; color: #111; text-align: justify; }
  .sheet-body p { margin: 0 0 11px; }
  .sheet-body .sign { margin: 2px 0; text-align: left; }
  .sheet-body .title { text-align: center; font-size: 16px; font-weight: 700; letter-spacing: .5px; margin: 0 0 16px; text-decoration: underline; }
  .sheet-body ol.encl { margin: 4px 0 11px 0; padding-left: 22px; }
  .sheet-body ol.encl li { margin: 2px 0; }
  .sheet-body table { border-collapse: collapse; width: 100%; margin: 0 0 14px; font-size: 12px; }
  .sheet-body table.hdr td { border: 1px solid #222; padding: 7px 9px; vertical-align: top; width: 50%; font-size: 12px; }
  .sheet-body table.items th, .sheet-body table.items td { border: 1px solid #222; padding: 5px 7px; vertical-align: top; }
  .sheet-body table.items th { background: #f0f0f0; font-weight: 700; text-align: center; }
  .sheet-body table.items td.c { text-align: center; }
  .sheet-body table.items td.r, .sheet-body table.items .r { text-align: right; white-space: nowrap; }
  .sheet-body table.items .b { font-weight: 700; }
  .sheet-body table.items .words { font-weight: 700; text-transform: uppercase; }
`;

function openDoc(type, form, doPrint) {
  const origin = window.location.origin;
  const w = window.open("", "_blank");
  if (!w) return;
  const body = bodyFor(type, form);
  const title = TYPE_META[type].label;
  const printScript = doPrint
    ? `function go(){setTimeout(function(){window.focus();window.print();},250);}if(document.readyState==='complete')go();else window.addEventListener('load',go);`
    : ``;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
    <style>
      @page { size: A4; margin: 0; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: #525659; }
      .toolbar { position: sticky; top: 0; z-index: 10; display: flex; gap: 10px; justify-content: center; padding: 12px; background: #2f3133; }
      .toolbar button { font: 600 14px system-ui, sans-serif; padding: 9px 18px; border-radius: 8px; border: none; cursor: pointer; }
      .toolbar .p { background: #65a30d; color: #fff; }
      .toolbar .c { background: #4b4f52; color: #fff; }
      .page { width: 210mm; min-height: 297mm; margin: 24px auto; padding: 42mm 20mm 40mm 20mm; background: #fff url('${origin}${LETTERHEAD}') top center / 100% 100% no-repeat; box-shadow: 0 6px 30px rgba(0,0,0,.5); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      ${DOC_CSS}
      @media print { .toolbar { display: none; } html, body { background: #fff; } .page { margin: 0; box-shadow: none; } }
    </style></head><body>
    <div class="toolbar"><button class="p" onclick="window.print()">🖨 Print / Save as PDF</button><button class="c" onclick="window.close()">✕ Close</button></div>
    <div class="page"><div class="sheet-body">${body}</div></div>
    <script>${printScript}<\/script>
    </body></html>`);
  w.document.close();
}

export default function DocumentTemplates({ user, users = [], tasks = [], ui, store, companies = [] }) {
  const { Card, Btn, COLORS } = ui;
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("list");       // "list" | "form"
  const [menuOpen, setMenuOpen] = useState(false);
  const [tpl, setTpl] = useState("bill");
  const [f, setF] = useState(initialForm);
  const [editId, setEditId] = useState(null);      // companies row id when editing an existing doc
  const [curNumber, setCurNumber] = useState("");
  const [curDate, setCurDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  async function loadDocs() {
    if (!store) { setLoading(false); return; }
    setLoading(true);
    try {
      const rows = await store.list();
      const parsed = (rows || []).map(r => { let d = {}; try { d = JSON.parse(r.note || "{}") || {}; } catch (e) {} return { id: r.id, ...d }; })
        .filter(d => d.type && TYPE_META[d.type])
        .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.id - a.id));
      setDocs(parsed);
    } catch (e) { setDocs([]); }
    setLoading(false);
  }
  useEffect(() => { loadDocs(); /* eslint-disable-next-line */ }, []);

  function startNew(type) {
    setMenuOpen(false); setErr("");
    setTpl(type); setF(initialForm()); setEditId(null);
    setCurNumber(genNumber(type, docs)); setCurDate(todayISO());
    setMode("form");
  }
  function editDoc(d) {
    setErr("");
    setTpl(d.type); setF({ ...initialForm(), ...(d.form || {}) }); setEditId(d.id);
    setCurNumber(d.number || genNumber(d.type, docs)); setCurDate(d.date || todayISO());
    setMode("form");
  }
  // Reuse: open a saved document as a brand-new one (copy its content, fresh number + today's date, not editing the original)
  function reuseDoc(d) {
    setMenuOpen(false); setErr("");
    setTpl(d.type); setF({ ...initialForm(), ...(d.form || {}) }); setEditId(null);
    setCurNumber(genNumber(d.type, docs)); setCurDate(todayISO());
    setMode("form");
  }
  async function saveDoc(goBack) {
    if (!store) { setMode("list"); return; }
    setSaving(true); setErr("");
    const record = { type: tpl, number: curNumber, date: curDate, client: f.peCompany || "", total: docTotal(tpl, f), form: f, savedBy: user?.name || "", savedAt: new Date().toISOString() };
    try {
      await store.save(editId, JSON.stringify(record));
      await loadDocs();
      if (goBack) setMode("list");
    } catch (e) { setErr("Could not save: " + e.message); }
    setSaving(false);
  }
  async function removeDoc(d) {
    if (!store || !window.confirm(`Delete ${d.number} (${TYPE_META[d.type].short})? This cannot be undone.`)) return;
    try { await store.remove(d.id); await loadDocs(); } catch (e) { setErr("Could not delete: " + e.message); }
  }

  const label = { display: "block", fontSize: 12, fontWeight: 600, color: COLORS.textMuted, marginBottom: 4 };
  const field = { width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${COLORS.border}`, background: COLORS.card, color: COLORS.text, fontSize: 13, fontFamily: "inherit", boxSizing: "border-box" };
  const muted = { fontSize: 12, color: COLORS.textMuted };
  const Row = ({ children, cols = "1fr 1fr" }) => <div style={{ display: "grid", gridTemplateColumns: cols, gap: 12 }}>{children}</div>;
  const Input = ({ k, lab, ph, area }) => (
    <div>
      <label style={label}>{lab}</label>
      {area
        ? <textarea value={f[k]} onChange={e => set(k, e.target.value)} placeholder={ph} rows={area} style={{ ...field, resize: "vertical" }} />
        : <input value={f[k]} onChange={e => set(k, e.target.value)} placeholder={ph} style={field} />}
    </div>
  );

  const awarded = useMemo(() => tasks.filter(t => DONE.includes(String(t.status || "").toLowerCase().trim())), [tasks]);
  function prefill(id) {
    const t = awarded.find(x => String(x.id) === String(id));
    if (!t) return;
    setF(p => ({ ...p, tenderId: String(t.id), projectDesc: t.title || p.projectDesc, goods: t.title || p.goods,
      billAmount: t.contract_amount != null && t.contract_amount !== "" ? String(t.contract_amount) : p.billAmount }));
  }

  // items helpers
  const setItem = (i, k, v) => setF(p => ({ ...p, items: p.items.map((it, j) => j === i ? { ...it, [k]: v } : it) }));
  const addItem = () => setF(p => ({ ...p, items: [...p.items, { ...BLANK_ITEM }] }));
  const delItem = (i) => setF(p => ({ ...p, items: p.items.filter((_, j) => j !== i) }));

  // Company directory (from the Database page): used as suggestions for the Client / company field.
  // Names were sometimes imported with HTML tags / stray characters, so clean them for display.
  const cleanName = (s) => String(s || "")
    .replace(/<[^>]*>/g, " ")                                   // strip HTML tags
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&")
    .replace(/[\u2190-\u21FF\u2794-\u27BF\u2B00-\u2BFF\u2063\u200B\u00A0\t\r\n]/g, " ")  // arrows / tab-glyphs / zero-width
    .replace(/\s+/g, " ").trim();
  const [compOpen, setCompOpen] = useState(false);
  const compInputRef = useRef(null);
  const companyNames = useMemo(() => Array.from(new Set((companies || []).map(c => cleanName(c.company_name)).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [companies]);
  const compByName = useMemo(() => { const m = {}; for (const c of companies || []) { const n = cleanName(c.company_name); if (n) m[n.toLowerCase()] = c; } return m; }, [companies]);
  const compMatches = useMemo(() => { const q = String(f.peCompany || "").trim().toLowerCase(); return companyNames.filter(n => !q || n.toLowerCase().includes(q)).slice(0, 100); }, [companyNames, f.peCompany]);
  function pickCompany(name) {
    setF(p => { const mt = compByName[String(name).trim().toLowerCase()]; return { ...p, peCompany: name, ...(mt ? { peAddress: cleanName(mt.address) || cleanName(mt.country) || p.peAddress } : {}) }; });
  }

  const th = { padding: "8px 10px", fontWeight: 600 };
  const td = { padding: "10px", color: COLORS.text, verticalAlign: "top" };
  const act = { border: "none", background: "transparent", cursor: "pointer", fontSize: 12, color: COLORS.text, padding: "2px 6px", fontFamily: "inherit", whiteSpace: "nowrap" };

  // ───────────────────────── LIST (history) VIEW ─────────────────────────
  if (mode === "list") {
    return (
      <div style={{ padding: "20px 20px 110px", display: "flex", flexDirection: "column", gap: 16, width: "100%" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h2 style={{ margin: 0, color: COLORS.text, fontSize: 22 }}>📑 Document Templates</h2>
            <div style={{ ...muted, marginTop: 4 }}>Your Bills, Commercial Invoices and Warranty certificates. Click <b>＋ New</b> to create one on the PPS letterhead; it is saved here so you can view, edit or print it any time.</div>
          </div>
          <div style={{ position: "relative" }}>
            <Btn onClick={() => setMenuOpen(o => !o)}>＋ New ▾</Btn>
            {menuOpen && <>
              <div onClick={() => setMenuOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
              <div style={{ position: "absolute", right: 0, top: "112%", zIndex: 50, background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, boxShadow: "0 12px 34px rgba(0,0,0,.2)", width: 290, overflow: "hidden" }}>
                <div style={{ padding: "9px 14px", fontSize: 11, fontWeight: 700, color: COLORS.textMuted, textTransform: "uppercase", letterSpacing: ".5px" }}>Choose the document type</div>
                {TEMPLATES.map(t => (
                  <button key={t.id} onClick={() => startNew(t.id)} style={{ display: "block", width: "100%", textAlign: "left", padding: "11px 14px", border: "none", borderTop: `1px solid ${COLORS.border}`, background: "transparent", cursor: "pointer", fontFamily: "inherit" }}>
                    <div style={{ fontWeight: 600, color: COLORS.text, fontSize: 14 }}>{t.label}</div>
                    <div style={{ ...muted, marginTop: 2 }}>{t.hint}</div>
                  </button>
                ))}
              </div>
            </>}
          </div>
        </div>
        {err && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger }}>⚠️ {err}</div>}

        <Card>
          {loading ? <div style={{ ...muted, padding: "24px 0", textAlign: "center" }}>Loading…</div>
            : docs.length === 0 ? (
              <div style={{ textAlign: "center", padding: "44px 0", color: COLORS.textMuted }}>
                <div style={{ fontSize: 34 }}>📄</div>
                <div style={{ marginTop: 8, fontWeight: 600, color: COLORS.text }}>No documents yet</div>
                <div style={{ ...muted, marginTop: 4 }}>Click <b>＋ New</b> to create your first document.</div>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 740 }}>
                  <thead><tr style={{ textAlign: "left", color: COLORS.textMuted, fontSize: 12, borderBottom: `2px solid ${COLORS.border}` }}>
                    <th style={th}>Number</th><th style={th}>Type</th><th style={th}>Date</th><th style={th}>Client</th>
                    <th style={{ ...th, textAlign: "right" }}>Amount</th><th style={{ ...th, textAlign: "right" }}>Actions</th>
                  </tr></thead>
                  <tbody>
                    {docs.map(d => (
                      <tr key={d.id} style={{ borderTop: `1px solid ${COLORS.border}` }}>
                        <td style={td}><b style={{ color: COLORS.text }}>{d.number}</b></td>
                        <td style={td}><span>{TYPE_META[d.type].icon} {TYPE_META[d.type].short}</span></td>
                        <td style={td}>{d.date}</td>
                        <td style={{ ...td, maxWidth: 240 }}>{d.client || "—"}</td>
                        <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>{d.total == null ? "—" : `৳${moneyBD(d.total)}`}</td>
                        <td style={{ ...td, textAlign: "right" }}>
                          <button style={{ ...act, color: COLORS.primary || "#15803d", fontWeight: 600 }} onClick={() => openDoc(d.type, d.form, false)}>👁 View</button>
                          <button style={act} onClick={() => openDoc(d.type, d.form, true)}>🖨 Print</button>
                          <button style={act} onClick={() => editDoc(d)}>✏️ Edit</button>
                          <button style={act} onClick={() => reuseDoc(d)} title="Start a new document from this one">📄 Reuse</button>
                          <button style={{ ...act, color: COLORS.danger }} onClick={() => removeDoc(d)}>🗑</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </Card>
      </div>
    );
  }

  // ───────────────────────── FORM VIEW ─────────────────────────
  const meta = TYPE_META[tpl];
  return (
    <div style={{ padding: "20px 20px 110px", display: "flex", flexDirection: "column", gap: 16, width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <Btn variant="ghost" onClick={() => setMode("list")}>← All documents</Btn>
        <div>
          <h2 style={{ margin: 0, color: COLORS.text, fontSize: 20 }}>{meta.icon} {meta.label}</h2>
          <div style={{ ...muted, marginTop: 2 }}>{editId ? "Editing" : "New"} · {curNumber} · {curDate}</div>
        </div>
      </div>
      {err && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger }}>⚠️ {err}</div>}

      <div style={{ width: "100%", maxWidth: 980 }}>
        <Card>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
            <h3 style={{ margin: 0, fontSize: 16, color: COLORS.text }}>Details</h3>
            <div style={{ flex: 1 }} />
            <Btn onClick={() => saveDoc(true)} disabled={saving}>{saving ? "Saving…" : (editId ? "💾 Update" : "💾 Save")}</Btn>
            <Btn variant="ghost" onClick={() => openDoc(tpl, f, false)}>👁 Preview</Btn>
            <Btn onClick={() => openDoc(tpl, f, true)}>🖨 Print / Save as PDF</Btn>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={label}>Pre-fill from an awarded project (optional)</label>
              <select defaultValue="" onChange={e => prefill(e.target.value)} style={field}>
                <option value="">— choose a project —</option>
                {awarded.map(t => <option key={t.id} value={t.id}>{t.id} · {(t.title || "").slice(0, 60)}</option>)}
              </select>
            </div>

            <Input k="pe1" lab="Addressee (designation)" ph="The General Manager (Administration)" />
            <Row>
              <div style={{ position: "relative" }}>
                <label style={label}>Client / company</label>
                <input ref={compInputRef} value={f.peCompany} onChange={e => { pickCompany(e.target.value); setCompOpen(true); }} onFocus={() => setCompOpen(true)}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); setCompOpen(false); } }}
                  placeholder="Pick from the Database, or type a new company" style={field} autoComplete="off" />
                {compOpen && (() => {
                  const typedQ = String(f.peCompany || "").trim();
                  const exact = typedQ && companyNames.some(n => n.toLowerCase() === typedQ.toLowerCase());
                  const showNewOpt = typedQ && !exact;
                  return <>
                    <div onMouseDown={() => setCompOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
                    <div style={{ position: "absolute", left: 0, right: 0, top: "100%", marginTop: 4, zIndex: 50, background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 10, boxShadow: "0 12px 30px rgba(0,0,0,.2)", maxHeight: 320, overflowY: "auto" }}>
                      <div onMouseDown={e => { e.preventDefault(); if (showNewOpt) { pickCompany(typedQ); setCompOpen(false); } else { compInputRef.current && compInputRef.current.focus(); } }}
                        title={showNewOpt ? "Use this typed name as the client" : "Type the new company name in the box above"}
                        style={{ position: "sticky", top: 0, zIndex: 2, padding: "11px 12px", cursor: "pointer", fontSize: 13, fontWeight: 700, color: COLORS.primary || "#15803d", background: COLORS.primaryBg || "#f0fdf4", borderBottom: `1px solid ${COLORS.border}` }}>
                        {showNewOpt ? `＋ Use “${typedQ}” as a new company` : "✎ New company? Type the name in the box above, then press Enter"}
                      </div>
                      {compMatches.map((n, i) => (
                        <div key={i} onMouseDown={e => { e.preventDefault(); pickCompany(n); setCompOpen(false); }}
                          style={{ padding: "9px 12px", cursor: "pointer", fontSize: 13, color: COLORS.text, borderTop: `1px solid ${COLORS.border}` }}
                          onMouseEnter={e => e.currentTarget.style.background = COLORS.primaryBg || "#f0fdf4"}
                          onMouseLeave={e => e.currentTarget.style.background = "transparent"}>{n}</div>
                      ))}
                      {compMatches.length === 0 && <div style={{ padding: "9px 12px", fontSize: 12, color: COLORS.textMuted }}>No saved company matches “{typedQ}”. Use the green option above.</div>}
                    </div>
                  </>;
                })()}
                <div style={{ ...muted, marginTop: 4 }}>Choose one of your {companyNames.length} saved companies, or just type a new name.</div>
              </div>
              <Input k="peAddress" lab="Client address" ph="Nalka, Sirajganj" />
            </Row>
            <Row cols="1.4fr 1fr">
              <Input k="contractNo" lab="Contract No." ph="28.18.0000…2025-26" />
              <Input k="contractDate" lab="Contract date" ph="22/07/2026" />
            </Row>
            <Input k="projectDesc" lab="Project / goods description" ph="Procurement of …" area={2} />
            <Input k="tenderId" lab="Tender ID" ph="1243724" />

            {tpl === "bill" && <>
              <Row>
                <Input k="billPercent" lab="Bill percent (%)" ph="100" />
                <Input k="billAmount" lab="Bill amount (BDT)" ph="11699836" />
              </Row>
              <div style={muted}>In words: <b style={{ color: COLORS.text }}>{takaInWords(f.billAmount)}</b></div>
              <Input k="enclosures" lab="Enclosed documents (one per line)" area={5} />
            </>}

            {tpl === "warranty" && <>
              <Input k="goods" lab="Goods covered (defaults to description)" ph="Pipe Squeezing Machine, Temperature Gauge and Pressure Gauge" area={2} />
              <Input k="warrantyMonths" lab="Warranty period (months)" ph="12" />
            </>}

            {tpl === "invoice" && (
              <div>
                <label style={label}>Line items</label>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {f.items.map((it, i) => (
                    <div key={i} style={{ border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <span style={{ ...muted, fontWeight: 700 }}>#{i + 1}</span>
                        <div style={muted}>Item: <b style={{ color: COLORS.text }}>৳{moneyBD(n2(it.qty) * n2(it.unit))}</b>
                          {f.items.length > 1 && <button onClick={() => delItem(i)} style={{ marginLeft: 10, border: "none", background: "transparent", color: COLORS.danger, cursor: "pointer", fontSize: 13 }}>🗑</button>}</div>
                      </div>
                      <textarea value={it.desc} onChange={e => setItem(i, "desc", e.target.value)} placeholder="Description / specification" rows={2} style={{ ...field, resize: "vertical", marginBottom: 6 }} />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.3fr", gap: 6 }}>
                        <input value={it.coo} onChange={e => setItem(i, "coo", e.target.value)} placeholder="COO" style={field} />
                        <input value={it.qty} onChange={e => setItem(i, "qty", e.target.value)} placeholder="Qty" inputMode="numeric" style={field} />
                        <input value={it.unit} onChange={e => setItem(i, "unit", e.target.value)} placeholder="Unit price" inputMode="numeric" style={field} />
                      </div>
                    </div>
                  ))}
                </div>
                <Btn variant="ghost" onClick={addItem} style={{ marginTop: 8 }}>＋ Add item</Btn>
                <div style={{ ...muted, marginTop: 8 }}>Total: <b style={{ color: COLORS.text }}>৳{moneyBD(f.items.reduce((s, it) => s + n2(it.qty) * n2(it.unit), 0))}</b></div>
              </div>
            )}

            <div style={{ borderTop: `1px solid ${COLORS.border}`, paddingTop: 12 }}>
              <label style={label}>Signatory</label>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <input value={f.signName} onChange={e => set("signName", e.target.value)} placeholder="Name" style={field} />
                <Row>
                  <input value={f.signTitle} onChange={e => set("signTitle", e.target.value)} placeholder="Designation" style={field} />
                  <input value={f.signCompany} onChange={e => set("signCompany", e.target.value)} placeholder="Company" style={field} />
                </Row>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <style>{DOC_CSS}</style>
    </div>
  );
}
