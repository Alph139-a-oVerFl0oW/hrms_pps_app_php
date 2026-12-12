import { useState, useMemo, useEffect } from "react";
import { thisMonth, shortMonth, agentCall, downloadPdfFromHtml, esc, StatTile, DataTable, field as fieldStyle } from "./agentKit.jsx";
import { grade, pct, tenderChips, dayChips, barH, gradePill, medalTxt, PDF_CSS, makeSnapshot, downloadEvalPdf, loadReports, sendReport, bonusFor, loadBonusCfg, saveBonusCfg, DEFAULT_BONUS } from "./perfReports.jsx";
export { grade };

// Employee Performance — ranks employees from two things the app already records:
//   1. Project completion (all-time): of the projects awarded & assigned to the person, how many they completed.
//   2. Attendance (for the chosen period: week / month / quarter / 6 months / year) — the app's own attendance rules.
// Overall = 70% attendance + 30% project completion, minus the late-delivery penalty. Every completed project
// earns the employee a completion bonus (paid with the salary). The score is calculated; the AI only writes words.

const WEIGHT_ATTENDANCE = 0.7, WEIGHT_PROJECTS = 0.3;   // attendance-heavy
const LATE_DAY_CREDIT = 0.6;      // a late arrival counts 60% of an on-time day; an absent day counts 0
export const PERF_RULES = { WEIGHT_PROJECTS, WEIGHT_ATTENDANCE, LATE_DAY_CREDIT };

const round1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
const pad = (n) => String(n).padStart(2, "0");
const dayOf = (s) => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(s || "")); return m ? m[1] : null; };
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const lastDay = (y, m) => new Date(y, m, 0).getDate();   // m is 1–12

// Days a completed project was delivered late (0 if on time / early / unknown) — drives the score penalty.
export const daysLateOf = (t) => {
  const got = dayOf(t.goods_delivered_date || t.goods_delivered);
  const due = dayOf(t.delivery_date || t.due_date);
  if (!got || !due || got <= due) return 0;
  return Math.max(0, Math.round((new Date(got + "T00:00:00") - new Date(due + "T00:00:00")) / 86400000));
};

// ── Period helpers (week / month / quarter / half / year) ──
export const PERIODS = [["week", "Weekly"], ["month", "Monthly"], ["quarter", "Quarterly"], ["half", "6 Months"], ["year", "Yearly"]];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FULLMON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fmtD = (s) => { const [y, m, d] = s.split("-"); return `${+d} ${MON[+m - 1]} ${y}`; };
function monthsInRange(start, end) {
  const out = []; let y = +start.slice(0, 4), m = +start.slice(5, 7); const ey = +end.slice(0, 4), em = +end.slice(5, 7);
  while (y < ey || (y === ey && m <= em)) { out.push(`${y}-${pad(m)}`); m++; if (m > 12) { m = 1; y++; } }
  return out;
}
// Resolve a period type + a reference day into a date range, a label and the months it spans.
export function resolvePeriod(type, ref, now) {
  const d = new Date((ref || now) + "T00:00:00");
  const y = d.getFullYear(), m = d.getMonth() + 1;
  let start, end, label;
  if (type === "week") {
    const dow = (d.getDay() + 6) % 7;                 // Monday = 0
    const mon = new Date(d); mon.setDate(d.getDate() - dow);
    const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    start = `${mon.getFullYear()}-${pad(mon.getMonth() + 1)}-${pad(mon.getDate())}`;
    end = `${sun.getFullYear()}-${pad(sun.getMonth() + 1)}-${pad(sun.getDate())}`;
    label = `Week of ${fmtD(start)} – ${fmtD(end)}`;
  } else if (type === "quarter") {
    const q = Math.floor((m - 1) / 3), sm = q * 3 + 1, em = q * 3 + 3;
    start = `${y}-${pad(sm)}-01`; end = `${y}-${pad(em)}-${pad(lastDay(y, em))}`;
    label = `Q${q + 1} ${y} (${MON[sm - 1]}–${MON[em - 1]})`;
  } else if (type === "half") {
    const sm = m <= 6 ? 1 : 7, em = m <= 6 ? 6 : 12;
    start = `${y}-${pad(sm)}-01`; end = `${y}-${pad(em)}-${pad(lastDay(y, em))}`;
    label = `${MON[sm - 1]}–${MON[em - 1]} ${y}`;
  } else if (type === "year") {
    start = `${y}-01-01`; end = `${y}-12-31`; label = `Year ${y}`;
  } else {                                            // month
    start = `${y}-${pad(m)}-01`; end = `${y}-${pad(m)}-${pad(lastDay(y, m))}`;
    label = `${FULLMON[m - 1]} ${y}`;
  }
  const cappedEnd = end > now ? now : end;            // never count future days
  const months = cappedEnd >= start ? monthsInRange(start, cappedEnd) : [];
  return { type, start, end: cappedEnd, nominalEnd: end, label, months, year: +start.slice(0, 4), key: `${type}:${start}` };
}

const deliveryDay = (t) => dayOf(t.delivery_date || t.due_date);

// Project completion for one employee, FILTERED to the selected period by Delivery Date.
// Same completed ÷ awarded ratio as before, but only projects whose Delivery Date falls in [start, end].
export function projectStatsInPeriod(u, tasks, start, end, completionRate, penaltyRate) {
  const cRate = typeof completionRate === "function" ? completionRate : () => DEFAULT_BONUS.completion;
  const penRate = typeof penaltyRate === "function" ? penaltyRate : () => DEFAULT_BONUS.latePenalty;
  let assigned = 0, completed = 0, completionBonus = 0, late = 0, lateDays = 0, penalty = 0;
  const openList = [], lateList = [], completionList = [];
  for (const t of tasks || []) {
    if (String(t.assign_to) !== String(u.id)) continue;
    const st = String(t.status || "").toLowerCase().trim();
    if (st !== "awarded" && st !== "completed") continue;   // only the awarded list
    const dd = deliveryDay(t);
    if (!dd || dd < start || dd > end) continue;            // only projects whose Delivery Date is in this period
    assigned++;
    if (st === "completed") {
      completed++;
      const amt = cRate(dd.slice(0, 4));
      completionBonus += amt;
      const delivered = dayOf(t.goods_delivered_date || t.goods_delivered);
      completionList.push({ id: t.id, title: t.title, due: dd, delivered, amount: amt });
      const dl = daysLateOf(t);
      if (dl > 0) {
        const perDay = penRate(dd.slice(0, 4));
        const pts = dl * perDay;
        late++; lateDays += dl; penalty += pts;
        lateList.push({ id: t.id, title: t.title, delivered, due: dd, days: dl, perDay, penalty: pts });
      }
    } else {
      openList.push({ id: t.id, title: t.title, due: dd });
    }
  }
  const projectScore = assigned ? round1((100 * completed) / assigned) : null;
  return { assigned, completed, open: assigned - completed, projectScore, completionCount: completed, completionBonus, completionList, late, lateDays, penalty: round1(penalty), openList, lateList };
}

const attScore = (c) => { const w = c.daysOnTime + c.daysLate + c.daysAbsent; return w ? (100 * (c.daysOnTime + LATE_DAY_CREDIT * c.daysLate)) / w : null; };
const overallOf = (att, proj) => (att != null && proj != null) ? WEIGHT_ATTENDANCE * att + WEIGHT_PROJECTS * proj : (att != null ? att : proj);

// Attendance for one employee over an arbitrary [start, end] date range (day-by-day, app rules).
function attendanceInRange(u, start, end, ctx) {
  const { attendance, leaves, officeConfig, getStats, startDate } = ctx;
  const c = { daysOnTime: 0, daysLate: 0, daysAbsent: 0, daysLeave: 0 };
  const join = startDate(u);
  if (!join || !getStats || end < start) return c;
  const lo = join > start ? join : start;            // ignore days before the person started using the app
  let y = +start.slice(0, 4), m = +start.slice(5, 7); const ey = +end.slice(0, 4), em = +end.slice(5, 7);
  while (y < ey || (y === ey && m <= em)) {
    const days = lastDay(y, m);
    const { dayRows } = getStats(u, y, m, days, attendance, leaves, officeConfig);
    for (const r of dayRows) {
      if (r.dateStr < lo || r.dateStr > end) continue;
      if (r.status === "On Time") c.daysOnTime++;
      else if (r.status === "Late") c.daysLate++;
      else if (r.status === "Absent") c.daysAbsent++;
      else if (r.status === "LWP") c.daysLeave++;
    }
    m++; if (m > 12) { m = 1; y++; }
  }
  return c;
}

export function buildReport({ users, tasks, attendance, leaves, profiles, officeConfig, getStats, periodType, refDate, bonusCfg = {} }) {
  const now = todayStr();
  const period = resolvePeriod(periodType, refDate, now);
  const completionRate = (yr) => bonusFor(bonusCfg, yr || period.year).completion;
  const penaltyRate = (yr) => bonusFor(bonusCfg, yr || period.year).latePenalty;
  const withPenalty = (base, pen) => (base == null ? null : round1(Math.max(0, base - (pen || 0))));

  const firstCheckIn = {};
  for (const a of attendance) { if (!a.date) continue; const k = String(a.user_id); if (!firstCheckIn[k] || a.date < firstCheckIn[k]) firstCheckIn[k] = a.date; }
  const joinDate = {};
  for (const p of profiles || []) if (p.joining_date && /^\d{4}-\d{2}-\d{2}/.test(p.joining_date)) joinDate[String(p.user_id)] = p.joining_date.slice(0, 10);
  const startDate = (u) => { const first = firstCheckIn[String(u.id)]; if (!first) return null; const j = joinDate[String(u.id)]; return j && j > first ? j : first; };
  const ctx = { attendance, leaves, officeConfig, getStats, startDate };
  const multi = period.months.length > 1;
  const people = users.filter(u => !["ceo", "admin"].includes(String(u.role || "").toLowerCase()) && !/demo/i.test(String(u.designation || "")));

  const rows = people.map(u => {
    // Projects filtered to the period by Delivery Date (use the nominal end so future-dated deliveries this period still count).
    const proj = projectStatsInPeriod(u, tasks, period.start, period.nominalEnd, completionRate, penaltyRate);
    const att = attendanceInRange(u, period.start, period.end, ctx);
    const aScore = attScore(att);
    const byMonth = {};
    if (multi) for (const ym of period.months) {
      const [yy, mm] = ym.split("-").map(Number);
      const ms = `${ym}-01`, me0 = `${ym}-${pad(lastDay(yy, mm))}`, me = me0 > now ? now : me0;
      const a = attendanceInRange(u, ms, me, ctx);
      const mp = projectStatsInPeriod(u, tasks, ms, `${ym}-${pad(lastDay(yy, mm))}`, completionRate, penaltyRate);
      byMonth[ym] = { ...a, attendanceScore: round1(attScore(a)), overall: withPenalty(overallOf(attScore(a), mp.projectScore), mp.penalty) };
    }
    return { id: u.id, name: u.name, designation: u.designation || u.role || "", ...att, workDays: att.daysOnTime + att.daysLate + att.daysAbsent,
      attendanceScore: round1(aScore), ...proj,
      overall: withPenalty(overallOf(aScore, proj.projectScore), proj.penalty), byMonth };
  });

  const ranked = rows.filter(r => r.overall != null).sort((a, b) =>
    b.overall - a.overall || b.completed - a.completed || b.completionCount - a.completionCount || b.daysOnTime - a.daysOnTime || a.name.localeCompare(b.name));
  ranked.forEach((r, i) => { r.rank = i + 1; });
  const unranked = rows.filter(r => r.overall == null);
  return { period, months: period.months, ranked, unranked };
}

function Chip({ icon, n, label, color, bg }) {
  return <span style={{ display: "inline-block", borderRadius: 12, padding: "3px 9px", margin: "2px 4px 2px 0", fontSize: 12, color, background: bg, whiteSpace: "nowrap" }}>{icon} <b>{n}</b> {label}</span>;
}

// ─────────────────────────────────────────────────────────────────────────────
export default function EmployeePerformanceAgent({ user, users = [], tasks = [], attendance = [], leaves = [], profiles = [], officeConfig = {}, getStats, apiBase, apiKey, ui }) {
  const { Card, Btn, COLORS } = ui;
  const field = fieldStyle(COLORS);
  const muted = { fontSize: 12, color: COLORS.textMuted };
  const h3 = { margin: "0 0 10px", fontSize: 16, color: COLORS.text };

  const [periodType, setPeriodType] = useState("month");
  const [refDate, setRefDate] = useState(todayStr());
  const [ai, setAi] = useState({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [bonusCfg, setBonusCfg] = useState({});
  const [bonusRowId, setBonusRowId] = useState(null);
  const [editingBonus, setEditingBonus] = useState(false);
  const [bonusDraft, setBonusDraft] = useState({ completion: DEFAULT_BONUS.completion, rank1: DEFAULT_BONUS.rank1, latePenalty: DEFAULT_BONUS.latePenalty });
  const [savingBonus, setSavingBonus] = useState(false);
  const [bonusErr, setBonusErr] = useState("");
  useEffect(() => { loadBonusCfg(apiBase, apiKey).then(({ cfg, rowId }) => { setBonusCfg(cfg); setBonusRowId(rowId); }).catch(() => {}); }, [apiBase, apiKey]);
  const [showList, setShowList] = useState(false);
  const [showLate, setShowLate] = useState(false);

  const report = useMemo(() => buildReport({ users, tasks, attendance, leaves, profiles, officeConfig, getStats, periodType, refDate, bonusCfg }),
    [users, tasks, attendance, leaves, profiles, officeConfig, getStats, periodType, refDate, bonusCfg]);
  const period = report.period;
  const periodLabel = period.label;
  const bonusYear = String(period.year);
  const periodKey = period.key;
  const multi = report.months.length > 1;
  const curBonus = bonusFor(bonusCfg, bonusYear);

  async function saveBonus() {
    setSavingBonus(true); setBonusErr("");
    try {
      const next = { ...bonusCfg, [bonusYear]: { completion: Math.max(0, Math.round(Number(bonusDraft.completion) || 0)), rank1: Math.max(0, Math.round(Number(bonusDraft.rank1) || 0)), latePenalty: Math.max(0, Number(bonusDraft.latePenalty) || 0) } };
      const id = await saveBonusCfg(apiBase, apiKey, next, bonusRowId);
      setBonusCfg(next); setBonusRowId(id); setEditingBonus(false);
    } catch (e) { setBonusErr(e.message); }
    setSavingBonus(false);
  }

  const key = periodKey;
  const evals = ai[key] || {};
  const { ranked, unranked } = report;
  const avg = ranked.length ? Math.round(ranked.reduce((s, r) => s + r.overall, 0) / ranked.length) : null;

  async function writeEvaluations() {
    if (!ranked.length) return;
    setBusy("The free AI is writing an evaluation for each employee…"); setError("");
    try {
      const employees = ranked.map(r => ({
        id: r.id, name: r.name, designation: r.designation, rank: r.rank, of: ranked.length,
        overall_score: r.overall, grade: grade(r.overall).text,
        projects: { score: r.projectScore, awarded_assigned: r.assigned, completed: r.completed, still_open: r.open, completed_in_period: r.completionCount, completion_bonus_tk: r.completionBonus, delivered_late: r.late, days_late_total: r.lateDays, score_penalty: r.penalty },
        attendance: { score: r.attendanceScore, on_time_days: r.daysOnTime, late_days: r.daysLate, absent_days: r.daysAbsent, approved_leave_days: r.daysLeave },
        ...(multi ? { period_scores: Object.fromEntries(report.months.map(ym => [shortMonth(ym), r.byMonth[ym]?.overall ?? null])) } : {}),
      }));
      const d = await agentCall(apiBase, apiKey, user, "perf_review", { period: periodLabel, period_type: periodType, employees }, 170000);
      const map = {};
      for (const e of d.evaluations || []) map[String(e.id)] = e;
      setAi(s => ({ ...s, [key]: map }));
    } catch (e) {
      setError(/unknown action/i.test(e.message)
        ? "The server doesn't know this agent yet: upload the new ai-agent.php (from local-dev/office-api) to the server, then try again."
        : e.message);
    }
    setBusy("");
  }

  // ── PDF pieces ──
  const tileH = (label, value, color, bg) => `<div class="tile" style="background:${bg};border-color:${color}55"><div class="tl">${label}</div><div class="tv" style="color:${color}">${value}</div></div>`;
  const legendH = `<div class="legend"><b>How the score works:</b> ${WEIGHT_ATTENDANCE * 100}% attendance + ${WEIGHT_PROJECTS * 100}% project completion.
    Project completion (this period) = ✅ completed ÷ 📋 awarded projects whose Delivery Date falls in the period. 💵 each completed project = a ৳${curBonus.completion} bonus (paid with the salary). 🔴 delivered after the Delivery Date = −${curBonus.latePenalty} score point(s) per day late (deducted from the score).
    Attendance (same rules as the Attendance page): ✅ on time = full · ⏰ late = ${LATE_DAY_CREDIT * 100}% · ❌ absent = zero · 🌴 approved leave = not counted.
    Grades: <span class="pill" style="background:#16a34a">A</span> 90+ · <span class="pill" style="background:#65a30d">B</span> 75–89 · <span class="pill" style="background:#d97706">C</span> 60–74 · <span class="pill" style="background:#dc2626">D</span> below 60.</div>`;
  const stamp = () => new Date().toLocaleString("en-GB");

  const [pdfBusy, setPdfBusy] = useState("");
  async function makePdf(label, fn) { setPdfBusy(label); setError(""); try { await fn(); } catch (e) { setError("Could not make the PDF: " + e.message); } setPdfBusy(""); }
  const exportPdf = () => makePdf("Making the PDF report…", async () => {
    const best = ranked[0];
    const rankingRows = ranked.map(r => `<tr>
      <td class="c">${medalTxt(r.rank)}</td>
      <td><b>${esc(r.name)}</b><div class="small">${esc(r.designation)}</div></td>
      <td><div class="score" style="color:${grade(r.overall).color}">${pct(r.overall)}</div>${barH(r.overall)}<div class="g">${gradePill(r.overall)}</div></td>
      <td><div class="sub">Completion <b>${pct(r.projectScore)}</b></div>${tenderChips(r)}</td>
      <td><div class="sub">Score <b>${pct(r.attendanceScore)}</b></div>${dayChips(r)}</td></tr>`).join("");
    let monthly = "";
    if (multi) {
      const cell = (v) => { if (v == null) return `<td class="c muted">—</td>`; const g = grade(v); return `<td class="c" style="background:${g.color}22;color:${g.color};font-weight:700">${Math.round(v)}</td>`; };
      monthly = `<h2>📈 Month by month — overall score</h2><table><thead><tr><th>Employee</th>${report.months.map(ym => `<th class="c">${esc(shortMonth(ym))}</th>`).join("")}</tr></thead>
        <tbody>${ranked.map(r => `<tr><td><b>${esc(r.name)}</b></td>${report.months.map(ym => cell(r.byMonth[ym]?.overall)).join("")}</tr>`).join("")}</tbody></table>`;
    }
    const notRanked = unranked.length ? `<p class="note">Not ranked (no awarded projects and no attendance in this period): ${esc(unranked.map(r => r.name).join(", "))}.</p>` : "";
    const compTotal = ranked.reduce((t, r) => t + r.completionBonus, 0);
    const compCount = ranked.reduce((t, r) => t + r.completionCount, 0);
    const html = `
      <div class="head"><h1>🏆 Employee Performance — ${esc(periodLabel)}</h1><p>Performance report and ranking · Premier Power Solutions</p></div>
      <div class="wrap">
        <div class="tiles">
          ${tileH("👥 Employees ranked", ranked.length, "#1d4ed8", "#eff6ff")}
          ${tileH("📊 Average score", pct(avg), avg != null ? grade(avg).color : "#6b7280", "#f9fafb")}
          ${tileH("🥇 Top performer", best ? `${esc(best.name)} · ${pct(best.overall)}` : "—", "#15803d", "#f0fdf4")}
          ${tileH("✅ Projects completed", `${ranked.reduce((t, r) => t + r.completed, 0)} of ${ranked.reduce((t, r) => t + r.assigned, 0)}`, "#7c3aed", "#f5f3ff")}
        </div>
        ${compCount ? `<p class="note">💵 ${compCount} project(s) completed this period · ৳${compTotal.toLocaleString()} total completion bonus (paid with the salary).</p>` : ""}
        ${best && curBonus.rank1 > 0 ? `<p class="note">🥇 Top-performer bonus for ${esc(periodLabel)}: ৳${curBonus.rank1.toLocaleString()} to <b>${esc(best.name)}</b> (rank 1).</p>` : ""}
        <h2>🏆 Ranking</h2>
        <table style="table-layout:fixed"><colgroup><col style="width:40px"><col style="width:150px"><col style="width:130px"><col><col style="width:190px"></colgroup><thead><tr><th class="c">Rank</th><th>Employee</th><th>Overall score</th><th>Projects</th><th>Attendance</th></tr></thead><tbody>${rankingRows}</tbody></table>
        ${notRanked}${monthly}${legendH}
        <p class="foot">Generated by PPS Office · AI Agents · ${esc(stamp())}</p>
      </div>`;
    await downloadPdfFromHtml({ html, css: PDF_CSS, onePage: true, filename: `Employee Performance - ${periodLabel.replace(/[^\w\s()–-]/g, "")}.pdf` });
  });

  const snapOf = (r) => makeSnapshot(r, { evaluation: evals[String(r.id)], period: periodLabel, periodKey, mode: periodType, of: ranked.length, sentBy: user?.name });
  const exportEvalPdf = (only) => makePdf(only ? `Making ${only.name}'s evaluation…` : "Making the evaluation sheets…", async () => {
    const people = (only ? [only] : ranked).filter(r => evals[String(r.id)]);
    if (!people.length) throw new Error("Write the AI evaluation first.");
    const name = only ? `Performance review - ${only.name} - ${periodLabel}` : `Performance reviews - ${periodLabel}`;
    await downloadEvalPdf(people.map(snapOf), name);
  });

  const [sent, setSent] = useState([]);
  const [sending, setSending] = useState("");
  const [sentMsg, setSentMsg] = useState("");
  useEffect(() => { loadReports(apiBase, apiKey).then(setSent).catch(() => {}); }, [apiBase, apiKey]);
  const sentFor = (r) => sent.find(x => String(x.userId) === String(r.id) && x.periodKey === periodKey && x.mode === periodType);
  async function sendTo(list) {
    const people = list.filter(r => evals[String(r.id)]);
    if (!people.length) return;
    const names = people.map(r => r.name).join(", ");
    if (!window.confirm(`Send the ${periodLabel} performance review to ${names}?\n\nEach person will see only their own review under "My Reports".`)) return;
    setSending(people.length > 1 ? "all" : String(people[0].id)); setError(""); setSentMsg("");
    try {
      for (const r of people) await sendReport(apiBase, apiKey, snapOf(r), sentFor(r)?._id);
      setSent(await loadReports(apiBase, apiKey));
      setSentMsg(`✅ Sent to ${names}. They can see it in My Reports.`);
    } catch (e) { setError("Could not send the review: " + e.message); }
    setSending("");
  }

  const pill = (on) => ({ padding: "7px 14px", borderRadius: 20, cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit",
    border: `1px solid ${on ? COLORS.primary : COLORS.border}`, background: on ? COLORS.primaryBg : COLORS.card, color: on ? COLORS.primary : COLORS.text });
  const badge = (g) => <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 10, fontSize: 12, fontWeight: 700, color: "#fff", background: g.color }}>{g.letter}</span>;
  const medal = (n) => (n === 1 ? "🥇" : n === 2 ? "🥈" : n === 3 ? "🥉" : n);
  const refHint = { week: "Any day in the week", month: "Any day in the month", quarter: "Any day in the quarter", half: "Any day in the half-year", year: "Any day in the year" }[periodType];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, textAlign: "left" }}>
      <Card>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div>
            <div style={muted}>Report period</div>
            <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
              {PERIODS.map(([v, l]) => <button key={v} style={pill(periodType === v)} onClick={() => setPeriodType(v)}>{l}</button>)}
            </div>
          </div>
          <div><div style={muted}>{refHint}</div><input type="date" value={refDate} max={todayStr()} onChange={e => e.target.value && setRefDate(e.target.value)} style={{ ...field, marginTop: 6 }} /></div>
          <div style={{ alignSelf: "center" }}><div style={muted}>Showing</div><div style={{ fontWeight: 700, color: COLORS.text, marginTop: 2 }}>{periodLabel}</div></div>
          <div style={{ flex: 1 }} />
          <Btn onClick={writeEvaluations} disabled={!!busy || !ranked.length}>🤖 {Object.keys(evals).length ? "Rewrite" : "Write"} AI evaluation (free)</Btn>
          <Btn onClick={exportPdf} disabled={!ranked.length || !!pdfBusy}>⬇ PDF report</Btn>
        </div>
        <div style={{ ...muted, marginTop: 10 }}>
          Score = <b>{WEIGHT_ATTENDANCE * 100}% attendance</b> over the chosen period (on-time days; late counts {LATE_DAY_CREDIT * 100}%, absent zero; approved leave not counted) + <b>{WEIGHT_PROJECTS * 100}% project completion</b> (completed ÷ awarded projects whose Delivery Date falls in the selected period). Every project completed in the period earns a <b>৳{curBonus.completion} completion bonus</b> (paid with the salary); the <b>#1</b> of the period earns a <b>৳{curBonus.rank1} bonus</b>. A project delivered <b>after</b> its Delivery Date loses <b>{curBonus.latePenalty} score point{curBonus.latePenalty === 1 ? "" : "s"} per day late</b>. All three are set below, per year.
        </div>
      </Card>

      {pdfBusy && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.primaryBg, color: COLORS.primary }}>⏳ {pdfBusy}</div>}
      {busy && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.primaryBg, color: COLORS.primary }}>⏳ {busy}</div>}
      {error && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger }}>⚠️ {error}</div>}

      {/* Bonus settings — CEO sets the amounts per year (carried forward until changed). */}
      <Card>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h3 style={{ ...h3, margin: 0 }}>🎁 Bonus settings — {bonusYear}</h3>
          <div style={{ flex: 1 }} />
          {!editingBonus && <Btn variant="ghost" onClick={() => { setBonusDraft({ completion: curBonus.completion, rank1: curBonus.rank1, latePenalty: curBonus.latePenalty }); setBonusErr(""); setEditingBonus(true); }}>✏️ Edit for {bonusYear}</Btn>}
        </div>
        {editingBonus ? (
          <div style={{ display: "flex", gap: 16, alignItems: "flex-end", flexWrap: "wrap", marginTop: 10 }}>
            <label style={{ fontSize: 13 }}>💵 Completion bonus (per completed project, ৳)<br />
              <input type="number" min="0" step="100" value={bonusDraft.completion} onChange={e => setBonusDraft(d => ({ ...d, completion: e.target.value }))} style={{ ...field, width: 200, marginTop: 4 }} /></label>
            <label style={{ fontSize: 13 }}>🥇 Rank-1 bonus (period #1, ৳)<br />
              <input type="number" min="0" step="100" value={bonusDraft.rank1} onChange={e => setBonusDraft(d => ({ ...d, rank1: e.target.value }))} style={{ ...field, width: 150, marginTop: 4 }} /></label>
            <label style={{ fontSize: 13 }}>🔴 Late-delivery penalty (score pts / day)<br />
              <input type="number" min="0" step="0.5" value={bonusDraft.latePenalty} onChange={e => setBonusDraft(d => ({ ...d, latePenalty: e.target.value }))} style={{ ...field, width: 180, marginTop: 4 }} /></label>
            <Btn onClick={saveBonus} disabled={savingBonus}>{savingBonus ? "Saving…" : `Save for ${bonusYear}`}</Btn>
            <Btn variant="ghost" onClick={() => setEditingBonus(false)}>Cancel</Btn>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginTop: 8 }}>
            <div style={{ fontSize: 14, color: COLORS.text }}>💵 Completion: <b style={{ color: "#7c3aed" }}>৳{curBonus.completion.toLocaleString()}</b> <span style={muted}>per completed project</span></div>
            <div style={{ fontSize: 14, color: COLORS.text }}>🥇 Rank-1: <b style={{ color: "#7c3aed" }}>৳{curBonus.rank1.toLocaleString()}</b> <span style={muted}>to the period's #1</span></div>
            <div style={{ fontSize: 14, color: COLORS.text }}>🔴 Late penalty: <b style={{ color: "#b91c1c" }}>−{curBonus.latePenalty}</b> <span style={muted}>score pt per day late</span></div>
          </div>
        )}
        <div style={{ ...muted, marginTop: 10, lineHeight: 1.6 }}>Each amount applies to the year it is set and carries over to the following years until you change it. The <b>completion bonus</b> is paid for every project an employee completes, added to their salary. The <b>rank-1 bonus</b> is added to the top performer's salary. The <b>late penalty</b> does not reduce pay. It only lowers the employee's performance score and ranking.</div>
        {bonusErr && <div style={{ padding: "8px 12px", borderRadius: 8, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger, marginTop: 8 }}>⚠️ {bonusErr}</div>}
      </Card>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <StatTile COLORS={COLORS} label={`Employees ranked · ${periodLabel}`} value={ranked.length} />
        <StatTile COLORS={COLORS} label="Average score" value={pct(avg)} color={avg != null ? grade(avg).color : undefined} />
        <StatTile COLORS={COLORS} label="Top performer" value={ranked[0] ? `${ranked[0].name}` : "—"} color={COLORS.success} />
        <StatTile COLORS={COLORS} label="Projects completed / assigned" value={`${ranked.reduce((s, r) => s + r.completed, 0)} / ${ranked.reduce((s, r) => s + r.assigned, 0)}`} />
      </div>

      <Card>
        <h3 style={h3}>🏆 Ranking — {periodLabel}</h3>
        <DataTable COLORS={COLORS} minWidth={980} empty="No tasks or attendance records in this period."
          headers={["#", "Employee", "Overall score", "Projects", "Attendance"]}
          rows={ranked.map(r => {
            const g = grade(r.overall);
            return [<span style={{ fontSize: 20 }}>{medal(r.rank)}</span>,
              <div><b>{r.name}</b><div style={{ ...muted, marginTop: 2 }}>{r.designation}</div></div>,
              <div style={{ minWidth: 130 }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: g.color }}>{pct(r.overall)}</div>
                <div style={{ height: 6, width: 110, background: COLORS.border, borderRadius: 4, margin: "4px 0 6px" }}><div style={{ height: 6, width: `${Math.max(0, Math.min(100, r.overall || 0))}%`, background: g.color, borderRadius: 4 }} /></div>
                <span style={{ whiteSpace: "nowrap" }}>{badge(g)} <span style={{ color: g.color, fontWeight: 600, fontSize: 12 }}>{g.text}</span></span>
                {r.rank === 1 && curBonus.rank1 > 0 && <div style={{ marginTop: 5 }}><span style={{ display: "inline-block", borderRadius: 10, padding: "2px 8px", fontSize: 12, fontWeight: 700, color: "#7c3aed", background: "#ede9fe" }}>🥇 ৳{curBonus.rank1.toLocaleString()} bonus</span></div>}
              </div>,
              <div><div style={{ ...muted, marginBottom: 4 }}>Completed <b style={{ color: COLORS.text }}>{r.completed}/{r.assigned}</b> · {pct(r.projectScore)}</div>
                <Chip icon="📋" n={r.assigned} label="awarded" color="#374151" bg="#f3f4f6" />
                <Chip icon="✅" n={r.completed} label="completed" color="#15803d" bg="#dcfce7" />
                {r.open > 0 && <Chip icon="⏳" n={r.open} label="open" color="#1d4ed8" bg="#dbeafe" />}
                {r.completionCount > 0 && <Chip icon="💵" n={r.completionCount} label={`bonus · ৳${r.completionBonus.toLocaleString()}`} color="#7c3aed" bg="#ede9fe" />}
                {r.late > 0 && <Chip icon="🔴" n={r.late} label={`late · −${round1(r.penalty)} pt`} color="#b91c1c" bg="#fee2e2" />}
              </div>,
              <div><div style={{ ...muted, marginBottom: 4 }}>Score <b style={{ color: COLORS.text }}>{pct(r.attendanceScore)}</b></div>
                <Chip icon="✅" n={r.daysOnTime} label="on time" color="#15803d" bg="#dcfce7" />
                {r.daysLate > 0 && <Chip icon="⏰" n={r.daysLate} label="late" color="#b45309" bg="#fef3c7" />}
                {r.daysAbsent > 0 && <Chip icon="❌" n={r.daysAbsent} label="absent" color="#b91c1c" bg="#fee2e2" />}
                {r.daysLeave > 0 && <Chip icon="🌴" n={r.daysLeave} label="leave" color="#0e7490" bg="#cffafe" />}
              </div>];
          })} />
        <div style={{ ...muted, marginTop: 10 }}>
          <b>Projects (Delivery Date in {periodLabel}):</b> 📋 awarded &amp; assigned · ✅ completed · ⏳ still open · 💵 completed (৳{curBonus.completion} bonus each) · 🔴 late penalty.
          &nbsp; <b>Attendance ({periodLabel}):</b> ✅ on time · ⏰ late · ❌ absent · 🌴 approved leave.
        </div>
        {unranked.length > 0 && <div style={{ ...muted, marginTop: 10 }}>Not ranked (no awarded projects and no attendance in this period): {unranked.map(r => r.name).join(", ")}.</div>}
      </Card>

      {multi && ranked.length > 0 && (
        <Card>
          <h3 style={h3}>📈 Month by month — overall score</h3>
          <DataTable COLORS={COLORS} minWidth={760} rightCols={report.months.map((_, i) => i + 1)}
            headers={["Employee", ...report.months.map(shortMonth)]}
            rows={ranked.map(r => [r.name, ...report.months.map(ym => { const s = r.byMonth[ym]?.overall; return s == null ? "—" : <span style={{ color: grade(s).color, fontWeight: 600 }}>{Math.round(s)}</span>; })])} />
        </Card>
      )}

      {Object.keys(evals).length > 0 && (
        <Card>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <h3 style={{ ...h3, margin: 0 }}>🤖 AI evaluation</h3>
            <div style={{ flex: 1 }} />
            <Btn variant="ghost" onClick={() => sendTo(ranked)} disabled={!!sending}>{sending === "all" ? "⏳ Sending…" : "📤 Send to all employees"}</Btn>
            <Btn onClick={() => exportEvalPdf(null)} disabled={!!pdfBusy}>⬇ All evaluations (one page each)</Btn>
          </div>
          <div style={{ ...muted, marginBottom: 10 }}>A separate review for each employee. <b>⬇ PDF</b> downloads it; <b>📤 Send</b> puts it in that employee's <b>My Reports</b> page (they see only their own review) and notifies them.</div>
          {sentMsg && <div style={{ padding: "8px 12px", borderRadius: 8, fontSize: 13, background: "#dcfce7", color: "#15803d", marginBottom: 10 }}>{sentMsg}</div>}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {ranked.map(r => { const e = evals[String(r.id)]; if (!e) return null; return (
              <div key={r.id} style={{ borderLeft: `4px solid ${grade(r.overall).color}`, paddingLeft: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ fontWeight: 700, color: COLORS.text }}>{medal(r.rank)} {r.name} · {pct(r.overall)}</div>
                  <Btn variant="ghost" onClick={() => exportEvalPdf(r)} disabled={!!pdfBusy}>⬇ PDF for {r.name.split(" ")[0]}</Btn>
                  <Btn variant="ghost" onClick={() => sendTo([r])} disabled={!!sending}>{sending === String(r.id) ? "⏳ Sending…" : sentFor(r) ? `📤 Send again` : `📤 Send to ${r.name.split(" ")[0]}`}</Btn>
                  {sentFor(r) && <span style={{ fontSize: 12, color: "#15803d", fontWeight: 600 }}>✓ Sent {new Date(sentFor(r).sentAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span>}
                </div>
                <div style={{ fontSize: 13, color: COLORS.text, marginTop: 4 }}>{e.summary}</div>
                {e.strengths && <div style={{ fontSize: 13, marginTop: 4 }}><span style={{ color: "#16a34a", fontWeight: 600 }}>Strengths:</span> {e.strengths}</div>}
                {e.improve && <div style={{ fontSize: 13, marginTop: 2 }}><span style={{ color: "#d97706", fontWeight: 600 }}>To improve:</span> {e.improve}</div>}
              </div>); })}
          </div>
        </Card>
      )}

      {ranked.some(r => r.completionCount > 0) && (() => {
        const withBonus = ranked.filter(r => r.completionCount > 0);
        const totalBonus = withBonus.reduce((s, r) => s + r.completionBonus, 0);
        return (
          <Card>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h3 style={{ ...h3, margin: 0 }}>💵 Completion bonuses — {periodLabel}</h3>
              <div style={{ flex: 1 }} />
              <Btn variant="ghost" onClick={() => setShowList(v => !v)}>{showList ? "Hide" : "Show"}</Btn>
            </div>
            <div style={{ ...muted, marginTop: 4 }}>Projects whose Delivery Date falls in this period and are completed earn the employee the completion bonus. Total here: <b style={{ color: COLORS.text }}>৳{totalBonus.toLocaleString()}</b>. It is paid with the salary.</div>
            {showList && (
              <div style={{ marginTop: 14 }}>
                <DataTable COLORS={COLORS} minWidth={800} empty="No completed projects with a Delivery Date in this period."
                  headers={["Employee", "Tender ID", "Project", "Delivery date", "Delivered", "Bonus"]}
                  rows={withBonus.flatMap(r => r.completionList.map(x => [
                    <b>{r.name}</b>, x.id, <div style={{ maxWidth: 340 }}>{x.title}</div>,
                    <span style={{ whiteSpace: "nowrap" }}>{x.due || "—"}</span>,
                    <span style={{ whiteSpace: "nowrap", color: COLORS.success, fontWeight: 600 }}>{x.delivered || "—"}</span>,
                    <b style={{ color: "#7c3aed", whiteSpace: "nowrap" }}>৳{(x.amount || 0).toLocaleString()}</b>,
                  ]))} />
              </div>
            )}
          </Card>
        );
      })()}

      {ranked.some(r => r.late > 0) && (() => {
        const withLate = ranked.filter(r => r.late > 0);
        const totalPen = round1(withLate.reduce((s, r) => s + (r.penalty || 0), 0));
        return (
          <Card>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h3 style={{ ...h3, margin: 0 }}>🔴 Late-delivery penalties</h3>
              <div style={{ flex: 1 }} />
              <Btn variant="ghost" onClick={() => setShowLate(v => !v)}>{showLate ? "Hide" : "Show"}</Btn>
            </div>
            <div style={{ ...muted, marginTop: 4 }}>A project delivered after its Delivery Date loses {curBonus.latePenalty} score point(s) per day late. Total deducted here: <b style={{ color: "#b91c1c" }}>−{totalPen}</b> points.</div>
            {showLate && (
              <div style={{ marginTop: 14 }}>
                <DataTable COLORS={COLORS} minWidth={820} empty="No late deliveries."
                  headers={["Employee", "Tender ID", "Project", "Delivery date", "Delivered", "Days late", "Penalty"]}
                  rows={withLate.flatMap(r => r.lateList.map(x => [
                    <b>{r.name}</b>, x.id, <div style={{ maxWidth: 300 }}>{x.title}</div>,
                    <span style={{ whiteSpace: "nowrap" }}>{x.due || "—"}</span>,
                    <span style={{ whiteSpace: "nowrap", color: "#b91c1c", fontWeight: 600 }}>{x.delivered || "—"}</span>,
                    <b style={{ color: "#b91c1c", whiteSpace: "nowrap" }}>{x.days}d</b>,
                    <b style={{ color: "#b91c1c", whiteSpace: "nowrap" }}>−{round1(x.penalty)} pt</b>,
                  ]))} />
              </div>
            )}
          </Card>
        );
      })()}
    </div>
  );
}
