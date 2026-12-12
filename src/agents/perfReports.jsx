import { downloadPdfFromHtml, esc } from "./agentKit.jsx";

// Performance review sheets — shared by the CEO's Employee Performance agent (download / send)
// and every employee's "My Reports" page (see their own reports the CEO sent).
//
// A sent report is a snapshot, stored in the generic companies table:
//   entity_type = "perf_report", company_name = "user:<employee id>", note = JSON snapshot.
// Sending the same period again replaces that employee's report for the period.

export const REPORT_TYPE = "perf_report";

export function grade(score) {
  if (score == null) return { letter: "—", text: "Not enough data", color: "#9ca3af" };
  if (score >= 90) return { letter: "A", text: "Excellent", color: "#16a34a" };
  if (score >= 75) return { letter: "B", text: "Good", color: "#65a30d" };
  if (score >= 60) return { letter: "C", text: "Needs improvement", color: "#d97706" };
  return { letter: "D", text: "Poor", color: "#dc2626" };
}
export const pct = (v) => (v == null ? "—" : `${Math.round(v)}%`);

// ── HTML pieces ──
export const chipH = (icon, n, label, color, bg) => `<span class="chip" style="color:${color};background:${bg}">${icon} <b>${n}</b> ${label}</span>`;
// Project completion chips (shared by the ranking PDF and the one-page review).
export const tenderChips = (r) => [
  chipH("📋", r.assigned, "awarded", "#374151", "#f3f4f6"),
  chipH("✅", r.completed, "completed", "#15803d", "#dcfce7"),
  r.open ? chipH("⏳", r.open, "open", "#1d4ed8", "#dbeafe") : "",
  r.completionCount ? chipH("💵", r.completionCount, `bonus · ৳${(r.completionBonus || 0).toLocaleString()}`, "#7c3aed", "#ede9fe") : "",
  r.late ? chipH("🔴", r.late, `late · −${Math.round((r.penalty || 0) * 10) / 10} pt`, "#b91c1c", "#fee2e2") : "",
].join("");
export const dayChips = (r) => [
  chipH("✅", r.daysOnTime, "on time", "#15803d", "#dcfce7"),
  r.daysLate ? chipH("⏰", r.daysLate, "late", "#b45309", "#fef3c7") : "",
  r.daysAbsent ? chipH("❌", r.daysAbsent, "absent", "#b91c1c", "#fee2e2") : "",
  r.daysLeave ? chipH("🌴", r.daysLeave, "leave", "#0e7490", "#cffafe") : "",
].join("");
export const barH = (v, width = 90) => `<div class="bar" style="width:${width}px"><div style="width:${Math.max(0, Math.min(100, v || 0))}%;background:${grade(v).color}"></div></div>`;
export const gradePill = (v) => { const g = grade(v); return `<span class="pill" style="background:${g.color}">${g.letter}</span><span style="color:${g.color};font-weight:600">${esc(g.text)}</span>`; };
export const medalTxt = (n) => (n === 1 ? "🥇" : n === 2 ? "🥈" : n === 3 ? "🥉" : `<span class="num">${n}</span>`);

export const PDF_CSS = `
  .ppsr{font-family:Arial,Helvetica,sans-serif !important;color:#1f2937;font-size:11px;line-height:1.35;background:#fff;width:794px;letter-spacing:normal}
  .ppsr *{font-family:inherit;line-height:inherit;letter-spacing:normal}
  .ppsr *{box-sizing:border-box}
  .ppsr .head{background:linear-gradient(135deg,#365314,#65a30d 55%,#a3e635);color:#fff;padding:22px 28px}
  .ppsr .head h1{margin:0;font-size:21px} .ppsr .head p{margin:4px 0 0;opacity:.92}
  .ppsr .wrap{padding:16px 28px 22px}
  .ppsr .tiles{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px} .ppsr .tile{flex:1 1 150px;border:1px solid;border-radius:10px;padding:9px 12px}
  .ppsr .tl{font-size:11px;color:#4b5563} .ppsr .tv{font-size:17px;font-weight:800;margin-top:3px}
  .ppsr h2{font-size:15px;margin:18px 0 8px;color:#365314;border-bottom:2px solid #d9f99d;padding-bottom:5px}
  .ppsr table{width:100%;border-collapse:collapse;margin-bottom:6px}
  .ppsr th{background:#f7fee7;color:#3f6212;text-align:left;padding:7px 8px;font-size:11px;border-bottom:2px solid #bef264}
  .ppsr td{padding:6px 7px;border-bottom:1px solid #e5e7eb;vertical-align:top} .ppsr tr:nth-child(even) td{background:#fafafa}
  .ppsr .c{text-align:center} .ppsr .muted{color:#9ca3af} .ppsr .small{color:#6b7280;font-size:11px;margin-top:2px}
  .ppsr .score{font-size:16px;font-weight:800} .ppsr .bar{height:6px;background:#e5e7eb;border-radius:4px;margin:4px 0 5px} .ppsr .bar div{height:6px;border-radius:4px}
  .ppsr .pill{display:inline-block;color:#fff;font-weight:800;border-radius:6px;padding:1px 7px} .ppsr .g{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:10.5px}
  .ppsr .chip{display:inline-block;border-radius:12px;padding:1px 6px;margin:1px 3px 1px 0;font-size:10px;white-space:nowrap}
  .ppsr .sub{font-size:10.5px;color:#4b5563;margin-bottom:2px}
  .ppsr .num{display:inline-block;width:22px;height:22px;line-height:22px;border-radius:50%;background:#e5e7eb;font-weight:700;text-align:center}
  .ppsr .legend{background:#f7fee7;border:1px solid #d9f99d;border-radius:8px;padding:10px 12px;color:#3f6212;margin-top:16px;line-height:1.6}
  .ppsr .note{color:#6b7280;margin:6px 0 8px} .ppsr .foot{margin:16px 0 0;color:#9ca3af;font-size:10px}
  .ppsr .sheet{min-height:1095px;display:flex;flex-direction:column}
  .ppsr .person{display:flex;gap:16px;align-items:center;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;margin-bottom:12px}
  .ppsr .big{font-size:34px;font-weight:800;line-height:1}
  .ppsr .twocol{display:flex;gap:12px} .ppsr .twocol>div{flex:1;border:1px solid #e5e7eb;border-radius:12px;padding:12px 14px}
  .ppsr .box{border-radius:12px;padding:14px 16px;margin-top:12px;line-height:1.6;font-size:13px}
  .ppsr .sign{display:flex;gap:40px;margin-top:auto;padding-top:40px} .ppsr .sign>div{flex:1;border-top:1px solid #9ca3af;padding-top:6px} .ppsr .sign span{display:block;color:#6b7280;font-size:11px} .ppsr .sign b{display:block;margin-top:3px;font-size:13px;color:#1f2937}
`;

const dateLong = () => new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });

// One A4 evaluation page. `s` is a snapshot (see makeSnapshot). The date is the download date.
export function evalSheetHtml(s, first = true) {
  const g = grade(s.overall), e = s.evaluation || {};
  return `<div class="sheet${first ? "" : " newpage"}">
    <div class="head"><h1>Performance review — ${esc(s.period)}</h1><p>Premier Power Solutions · ${s.mode === "year" ? "Yearly" : "Monthly"} evaluation</p></div>
    <div class="wrap" style="flex:1;display:flex;flex-direction:column">
      <div class="person block">
        <div style="font-size:40px">${s.rank <= 3 ? medalTxt(s.rank) : "👤"}</div>
        <div style="flex:1"><div style="font-size:20px;font-weight:800">${esc(s.name)}</div><div class="small" style="font-size:12px">${esc(s.designation)}</div>
          <div style="margin-top:6px">Rank <b>${s.rank}</b> of ${s.of}</div></div>
        <div style="text-align:right"><div class="big" style="color:${g.color}">${pct(s.overall)}</div>${barH(s.overall, 120)}<div class="g">${gradePill(s.overall)}</div></div>
      </div>
      <div class="twocol block">
        <div><div class="sub" style="font-size:13px">📋 Projects · completion <b>${pct(s.projectScore)}</b></div>${tenderChips(s)}</div>
        <div><div class="sub" style="font-size:13px">🕘 Attendance · score <b>${pct(s.attendanceScore)}</b></div>${dayChips(s)}</div>
      </div>
      <h2>🤖 Evaluation</h2>
      <div class="box block" style="background:#f9fafb;border-left:5px solid ${g.color}">${esc(e.summary || "")}</div>
      ${e.strengths ? `<div class="box block" style="background:#f0fdf4;color:#166534">💪 <b>Strengths</b><br>${esc(e.strengths)}</div>` : ""}
      ${e.improve ? `<div class="box block" style="background:#fffbeb;color:#92400e">🎯 <b>To improve</b><br>${esc(e.improve)}</div>` : ""}
      <div class="sign"><div><span>Reviewed by</span><b>🤖 Employee Performance Agent</b></div><div><span>Date</span><b>${esc(dateLong())}</b></div></div>
      <p class="foot">Scores are calculated from project completion and attendance recorded in PPS Office; the written evaluation is by the AI assistant. ${esc(new Date().toLocaleString("en-GB"))}</p>
    </div></div>`;
}

export const safeName = (n) => n.replace(/[^\w\s()–-]/g, "");
export async function downloadEvalPdf(snaps, filename) {
  const html = snaps.map((s, i) => evalSheetHtml(s, i === 0)).join("");
  await downloadPdfFromHtml({ html, css: PDF_CSS, filename: `${safeName(filename)}.pdf` });
}

// Snapshot of one ranked employee + evaluation, for downloading or sending.
export function makeSnapshot(r, { evaluation, period, periodKey, mode, of, sentBy }) {
  const pick = ["name", "designation", "rank", "overall", "projectScore", "attendanceScore", "assigned", "completed",
    "open", "completionCount", "completionBonus", "late", "lateDays", "penalty", "daysOnTime", "daysLate", "daysAbsent", "daysLeave"];
  const s = { userId: String(r.id), period, periodKey, mode, of, evaluation, sentBy: sentBy || "", sentAt: new Date().toISOString() };
  for (const k of pick) s[k] = r[k] ?? null;
  return s;
}

// The database text columns are latin1, so keep the stored JSON plain ASCII (\uXXXX for everything else).
const asciiJson = (o) => JSON.stringify(o).replace(/[\u0080-\uffff]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
const url = (apiBase, apiKey, q) => `${apiBase}?${q}&apikey=${encodeURIComponent(apiKey)}`;

// \u2500\u2500 Bonus amounts, set by the CEO and kept per year (so e.g. 2026 = \u09f31000, 2027 = \u09f32000). \u2500\u2500
// Stored in the companies table: entity_type = "perf_bonus", note = {"2026":{"early":500,"rank1":1000}, ...}.
export const DEFAULT_BONUS = { completion: 1000, rank1: 1000, latePenalty: 1 };   // used until the CEO sets a year (completion = ৳ per completed project; latePenalty = score points lost per day late)
// The amounts for a given year: the most recent year the CEO set that is \u2264 the year (carried forward), else defaults.
export function bonusFor(cfg, year) {
  const years = Object.keys(cfg || {}).filter(y => /^\d{4}$/.test(y)).map(Number).sort((a, b) => a - b);
  let pick = null;
  for (const y of years) if (y <= Number(year)) pick = y;
  if (pick == null && years.length) pick = years[0];
  const v = (pick != null ? cfg[String(pick)] : {}) || {};
  return {
    completion: Number(v.completion) >= 0 ? Number(v.completion) : DEFAULT_BONUS.completion,
    rank1: Number(v.rank1) >= 0 ? Number(v.rank1) : DEFAULT_BONUS.rank1,
    latePenalty: Number(v.latePenalty) >= 0 ? Number(v.latePenalty) : DEFAULT_BONUS.latePenalty,
  };
}
export async function loadBonusCfg(apiBase, apiKey) {
  const res = await fetch(url(apiBase, apiKey, "table=companies&entity_type=eq.perf_bonus"));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rows = await res.json();
  const row = Array.isArray(rows) ? rows[0] : null;
  let cfg = {}; try { cfg = JSON.parse(row?.note || "{}") || {}; } catch { cfg = {}; }
  return { cfg, rowId: row?.id || null };
}
export async function saveBonusCfg(apiBase, apiKey, cfg, rowId) {
  const body = { note: asciiJson(cfg), updated_at: new Date().toISOString() };
  if (rowId) {
    const res = await fetch(url(apiBase, apiKey, `table=companies&id=eq.${encodeURIComponent(rowId)}`), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return rowId;
  }
  const id = Math.floor(Math.random() * 2000000000);
  const res = await fetch(url(apiBase, apiKey, "table=companies"), { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, entity_type: "perf_bonus", company_name: "Performance bonuses", created_at: new Date().toISOString(), ...body }) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return id;
}

export async function loadReports(apiBase, apiKey, userId) {
  const q = `table=companies&entity_type=eq.${REPORT_TYPE}` + (userId != null ? `&company_name=eq.${encodeURIComponent("user:" + userId)}` : "");
  const res = await fetch(url(apiBase, apiKey, q));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rows = await res.json();
  if (!Array.isArray(rows)) return [];
  return rows.map(r => { try { return { ...JSON.parse(r.note || "{}"), _id: r.id }; } catch { return null; } })
    .filter(s => s && s.userId && (userId == null || String(s.userId) === String(userId)));
}

// Save (or replace) one employee's report for the period, then notify them.
export async function sendReport(apiBase, apiKey, snap, existingId) {
  const body = { note: asciiJson(snap), updated_at: new Date().toISOString() };
  const res = existingId
    ? await fetch(url(apiBase, apiKey, `table=companies&id=eq.${encodeURIComponent(existingId)}`), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    : await fetch(url(apiBase, apiKey, "table=companies"), { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: Math.floor(Math.random() * 2000000000), entity_type: REPORT_TYPE, company_name: `user:${snap.userId}`, created_at: new Date().toISOString(), ...body }) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const txt = await res.text();
  if (/"error"/i.test(txt)) throw new Error(txt.slice(0, 200));
  // Bell notification for the employee (best effort).
  try {
    await fetch(url(apiBase, apiKey, "table=notifications"), { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: Math.floor(Math.random() * 2147483647), user_id: Number(snap.userId),
        msg: `📄 Your performance review for ${snap.period} is ready. Open My Reports to see it.`, read: 0, time: new Date().toLocaleString("en-US") }) });
  } catch { /* the report is saved even if the notification fails */ }
}
