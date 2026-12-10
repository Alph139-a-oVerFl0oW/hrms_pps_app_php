import { useState, useMemo, useEffect } from "react";
import { thisMonth, monthLabel, shortMonth, agentCall, downloadPdfFromHtml, esc, StatTile, DataTable, field as fieldStyle } from "./agentKit.jsx";
import { grade, pct, tenderChips, dayChips, barH, gradePill, medalTxt, PDF_CSS, makeSnapshot, downloadEvalPdf, loadReports, sendReport, bonusFor, loadBonusCfg, saveBonusCfg, DEFAULT_BONUS } from "./perfReports.jsx";
export { grade };

// Employee Performance — ranks employees from two things the app already records:
//   1. Project completion (all-time): of the projects awarded & assigned to the person, how many they completed.
//   2. Attendance (for the chosen month / year): on time, late, absent — using the app's own attendance rules.
// Overall = 70% attendance + 30% project completion. A project delivered before its Delivery Date earns the
// employee a ৳1000 bonus (shown in the Salary agent). The score is calculated; the free AI only writes the words.

const WEIGHT_ATTENDANCE = 0.7, WEIGHT_PROJECTS = 0.3;   // attendance-heavy
const LATE_DAY_CREDIT = 0.6;      // a late arrival counts 60% of an on-time day; an absent day counts 0
export const PERF_RULES = { WEIGHT_PROJECTS, WEIGHT_ATTENDANCE, LATE_DAY_CREDIT };   // bonus amounts are set by the CEO per year

const round1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
const dayOf = (s) => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(s || "")); return m ? m[1] : null; };
// "Delivered early" = the Goods Delivered date is before the Delivery Date (by calendar day).
export const deliveredEarly = (t) => {
  const got = dayOf(t.goods_delivered_date || t.goods_delivered);
  const due = dayOf(t.delivery_date || t.due_date);
  return !!(got && due && got < due);
};
// "Delivered late" = Goods Delivered date is after the Delivery Date. Returns the number of days late (0 if on time / early / unknown).
export const daysLateOf = (t) => {
  const got = dayOf(t.goods_delivered_date || t.goods_delivered);
  const due = dayOf(t.delivery_date || t.due_date);
  if (!got || !due || got <= due) return 0;
  return Math.max(0, Math.round((new Date(got + "T00:00:00") - new Date(due + "T00:00:00")) / 86400000));
};

// All-time project completion for one employee: of the projects awarded & assigned to them, how many are completed,
// and how many of those were delivered early (each early one = a ৳1000 bonus).
export function projectStats(u, tasks, earlyRate, penaltyRate) {
  const rate = typeof earlyRate === "function" ? earlyRate : () => DEFAULT_BONUS.early;   // ৳ for an early project, by delivery year
  const penRate = typeof penaltyRate === "function" ? penaltyRate : () => DEFAULT_BONUS.latePenalty;  // score points lost per day late
  let assigned = 0, completed = 0, early = 0, bonus = 0, late = 0, lateDays = 0, penalty = 0;
  const earlyList = [], openList = [], lateList = [];
  for (const t of tasks || []) {
    if (String(t.assign_to) !== String(u.id)) continue;
    const st = String(t.status || "").toLowerCase().trim();
    if (st !== "awarded" && st !== "completed") continue;   // only the awarded list
    assigned++;
    if (st === "completed") {
      completed++;
      const delivered = dayOf(t.goods_delivered_date || t.goods_delivered);
      const due = dayOf(t.delivery_date || t.due_date);
      if (deliveredEarly(t)) {
        const amt = rate((delivered || "").slice(0, 4));
        early++; bonus += amt;
        earlyList.push({ id: t.id, title: t.title, delivered, due, amount: amt });
      } else {
        const dl = daysLateOf(t);
        if (dl > 0) {
          const perDay = penRate((delivered || "").slice(0, 4));
          const pts = dl * perDay;
          late++; lateDays += dl; penalty += pts;
          lateList.push({ id: t.id, title: t.title, delivered, due, days: dl, perDay, penalty: pts });
        }
      }
    } else {
      openList.push({ id: t.id, title: t.title, due: dayOf(t.delivery_date || t.due_date) });
    }
  }
  const projectScore = assigned ? round1((100 * completed) / assigned) : null;
  return { assigned, completed, open: assigned - completed, early, bonus, late, lateDays, penalty: round1(penalty), projectScore, earlyList, openList, lateList };
}

const attScore = (c) => { const w = c.daysOnTime + c.daysLate + c.daysAbsent; return w ? (100 * (c.daysOnTime + LATE_DAY_CREDIT * c.daysLate)) / w : null; };
const overallOf = (att, proj) => (att != null && proj != null) ? WEIGHT_ATTENDANCE * att + WEIGHT_PROJECTS * proj : (att != null ? att : proj);

// Attendance for one employee in one month, using the app's own day-by-day rules.
function attendanceCounts(u, ym, ctx) {
  const { attendance, leaves, officeConfig, getStats, startDate } = ctx;
  const [y, m] = ym.split("-").map(Number);
  const c = { daysOnTime: 0, daysLate: 0, daysAbsent: 0, daysLeave: 0 };
  const start = startDate(u);
  if (start && getStats) {
    const days = new Date(y, m, 0).getDate();
    const { dayRows } = getStats(u, y, m, days, attendance, leaves, officeConfig);
    for (const r of dayRows) {
      if (r.dateStr < start) continue;            // before this person started using the app
      if (r.status === "On Time") c.daysOnTime++;
      else if (r.status === "Late") c.daysLate++;
      else if (r.status === "Absent") c.daysAbsent++;
      else if (r.status === "LWP") c.daysLeave++;
    }
  }
  return c;
}

function monthsOfYear(year) {
  const now = thisMonth();
  const out = [];
  for (let m = 1; m <= 12; m++) {
    const ym = `${year}-${String(m).padStart(2, "0")}`;
    if (ym <= now) out.push(ym);
  }
  return out;
}

export function buildReport({ users, tasks, attendance, leaves, profiles, officeConfig, getStats, mode, month, year, bonusCfg = {} }) {
  const defYr = (mode === "year" ? year : String(month).slice(0, 4));
  const earlyRate = (yr) => bonusFor(bonusCfg, yr || defYr).early;
  const penaltyRate = (yr) => bonusFor(bonusCfg, yr || defYr).latePenalty;
  // Final score = (70% attendance + 30% completion) minus the all-time late-delivery penalty, floored at 0.
  const withPenalty = (base, pen) => (base == null ? null : round1(Math.max(0, base - (pen || 0))));
  // Attendance counts from the later of: joining date, and the person's first check-in in the app
  // (days before the app was in use would otherwise all look "absent").
  const firstCheckIn = {};
  for (const a of attendance) {
    if (!a.date) continue;
    const k = String(a.user_id);
    if (!firstCheckIn[k] || a.date < firstCheckIn[k]) firstCheckIn[k] = a.date;
  }
  const joinDate = {};
  for (const p of profiles || []) if (p.joining_date && /^\d{4}-\d{2}-\d{2}/.test(p.joining_date)) joinDate[String(p.user_id)] = p.joining_date.slice(0, 10);
  const startDate = (u) => {
    const first = firstCheckIn[String(u.id)];
    if (!first) return null;
    const j = joinDate[String(u.id)];
    return j && j > first ? j : first;
  };
  const ctx = { attendance, leaves, officeConfig, getStats, startDate };
  const months = mode === "year" ? monthsOfYear(year) : [month];
  // Not ranked: CEO / admin and demo / test accounts (designation "Demo").
  const people = users.filter(u => !["ceo", "admin"].includes(String(u.role || "").toLowerCase()) && !/demo/i.test(String(u.designation || "")));

  const rows = people.map(u => {
    const proj = projectStats(u, tasks, earlyRate, penaltyRate);     // all-time, same for every month
    const att = { daysOnTime: 0, daysLate: 0, daysAbsent: 0, daysLeave: 0 };
    const byMonth = {};
    for (const ym of months) {
      const a = attendanceCounts(u, ym, ctx);
      const aScore = attScore(a);
      byMonth[ym] = { ...a, attendanceScore: round1(aScore), overall: withPenalty(overallOf(aScore, proj.projectScore), proj.penalty) };
      att.daysOnTime += a.daysOnTime; att.daysLate += a.daysLate; att.daysAbsent += a.daysAbsent; att.daysLeave += a.daysLeave;
    }
    const attendanceScore = attScore(att);
    const workDays = att.daysOnTime + att.daysLate + att.daysAbsent;
    return { id: u.id, name: u.name, designation: u.designation || u.role || "", ...att, workDays,
      attendanceScore: round1(attendanceScore), ...proj, overall: withPenalty(overallOf(attendanceScore, proj.projectScore), proj.penalty), byMonth };
  });

  const ranked = rows.filter(r => r.overall != null).sort((a, b) =>
    b.overall - a.overall || b.completed - a.completed || b.early - a.early || b.daysOnTime - a.daysOnTime || a.name.localeCompare(b.name));
  ranked.forEach((r, i) => { r.rank = i + 1; });
  const unranked = rows.filter(r => r.overall == null);
  return { months, ranked, unranked };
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

  const [mode, setMode] = useState("month");
  const [month, setMonth] = useState(thisMonth());
  const [year, setYear] = useState(Number(thisMonth().slice(0, 4)));
  const [ai, setAi] = useState({});          // key "month:2026-11" / "year:2026" → { [userId]: {summary, strengths, improve} }
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  // Bonus amounts, set by the CEO per year (perfReports: loadBonusCfg / saveBonusCfg).
  const [bonusCfg, setBonusCfg] = useState({});
  const [bonusRowId, setBonusRowId] = useState(null);
  const [editingBonus, setEditingBonus] = useState(false);
  const [bonusDraft, setBonusDraft] = useState({ early: DEFAULT_BONUS.early, rank1: DEFAULT_BONUS.rank1, latePenalty: DEFAULT_BONUS.latePenalty });
  const [savingBonus, setSavingBonus] = useState(false);
  const [bonusErr, setBonusErr] = useState("");
  useEffect(() => { loadBonusCfg(apiBase, apiKey).then(({ cfg, rowId }) => { setBonusCfg(cfg); setBonusRowId(rowId); }).catch(() => {}); }, [apiBase, apiKey]);
  const [showList, setShowList] = useState(false);
  const [showLate, setShowLate] = useState(false);
  const [listWho, setListWho] = useState("");      // employee id shown in the late/missed list
  const [listType, setListType] = useState("all"); // all | late | missed

  const years = useMemo(() => {
    const ys = new Set([Number(thisMonth().slice(0, 4))]);
    for (const a of attendance) if (a.date) ys.add(Number(String(a.date).slice(0, 4)));
    for (const t of tasks) if (t.assign_to && /^\d{4}/.test(String(t.due_date || ""))) ys.add(Number(String(t.due_date).slice(0, 4)));
    return [...ys].filter(y => y >= 2020 && y <= Number(thisMonth().slice(0, 4))).sort((a, b) => b - a);
  }, [attendance, tasks]);

  const report = useMemo(() => buildReport({ users, tasks, attendance, leaves, profiles, officeConfig, getStats, mode, month, year, bonusCfg }),
    [users, tasks, attendance, leaves, profiles, officeConfig, getStats, mode, month, year, bonusCfg]);
  const bonusYear = mode === "year" ? String(year) : String(month).slice(0, 4);
  const curBonus = bonusFor(bonusCfg, bonusYear);
  async function saveBonus() {
    setSavingBonus(true); setBonusErr("");
    try {
      const next = { ...bonusCfg, [bonusYear]: { early: Math.max(0, Math.round(Number(bonusDraft.early) || 0)), rank1: Math.max(0, Math.round(Number(bonusDraft.rank1) || 0)), latePenalty: Math.max(0, Number(bonusDraft.latePenalty) || 0) } };
      const id = await saveBonusCfg(apiBase, apiKey, next, bonusRowId);
      setBonusCfg(next); setBonusRowId(id); setEditingBonus(false);
    } catch (e) { setBonusErr(e.message); }
    setSavingBonus(false);
  }

  const key = mode === "year" ? `year:${year}` : `month:${month}`;
  const evals = ai[key] || {};
  const isPartialYear = mode === "year" && report.months.length < 12;
  const periodLabel = mode === "year"
    ? (isPartialYear ? `${year} (year to date: ${report.months.length ? `${shortMonth(report.months[0])} – ${shortMonth(report.months[report.months.length - 1])}` : "no months yet"})` : `Year ${year}`)
    : monthLabel(month);
  const { ranked, unranked } = report;
  const avg = ranked.length ? Math.round(ranked.reduce((s, r) => s + r.overall, 0) / ranked.length) : null;

  async function writeEvaluations() {
    if (!ranked.length) return;
    setBusy("The free AI is writing an evaluation for each employee…"); setError("");
    try {
      const employees = ranked.map(r => ({
        id: r.id, name: r.name, designation: r.designation, rank: r.rank, of: ranked.length,
        overall_score: r.overall, grade: grade(r.overall).text,
        projects: { score: r.projectScore, awarded_assigned: r.assigned, completed: r.completed, still_open: r.open, completed_early: r.early, early_bonus_tk: r.bonus, delivered_late: r.late, days_late_total: r.lateDays, score_penalty: r.penalty },
        attendance: { score: r.attendanceScore, on_time_days: r.daysOnTime, late_days: r.daysLate, absent_days: r.daysAbsent, approved_leave_days: r.daysLeave },
        ...(mode === "year" ? { monthly_scores: Object.fromEntries(report.months.map(ym => [shortMonth(ym), r.byMonth[ym]?.overall ?? null])) } : {}),
      }));
      const d = await agentCall(apiBase, apiKey, user, "perf_review", { period: periodLabel, period_type: mode, employees }, 170000);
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

  // ── Downloads ──
  const fileBase = mode === "year" ? `employee-performance-${year}` : `employee-performance-${month}`;

  // ── PDF pieces (chips, bars, CSS and the evaluation sheet come from perfReports.jsx) ──
  const tileH = (label, value, color, bg) => `<div class="tile" style="background:${bg};border-color:${color}55"><div class="tl">${label}</div><div class="tv" style="color:${color}">${value}</div></div>`;
  const legendH = `<div class="legend"><b>How the score works:</b> ${WEIGHT_ATTENDANCE * 100}% attendance + ${WEIGHT_PROJECTS * 100}% project completion.
    Project completion (all-time) = ✅ completed ÷ 📋 awarded projects assigned to the person. ⏱️ delivered before the Delivery Date = a ৳${curBonus.early} bonus (paid with the salary). 🔴 delivered after the Delivery Date = −${curBonus.latePenalty} score point(s) per day late (deducted from the score).
    Attendance (same rules as the Attendance page): ✅ on time = full · ⏰ late = ${LATE_DAY_CREDIT * 100}% · ❌ absent = zero · 🌴 approved leave = not counted.
    Grades: <span class="pill" style="background:#16a34a">A</span> 90+ · <span class="pill" style="background:#65a30d">B</span> 75–89 · <span class="pill" style="background:#d97706">C</span> 60–74 · <span class="pill" style="background:#dc2626">D</span> below 60.</div>`;
  const stamp = () => new Date().toLocaleString("en-GB");

  // Main report: ranking (+ month-by-month for a year). No AI text and no tender lists here.
  const [pdfBusy, setPdfBusy] = useState("");
  async function makePdf(label, fn) {
    setPdfBusy(label); setError("");
    try { await fn(); } catch (e) { setError("Could not make the PDF: " + e.message); }
    setPdfBusy("");
  }
  const exportPdf = () => makePdf("Making the PDF report…", async () => {
    const best = ranked[0];
    const rankingRows = ranked.map(r => `<tr>
      <td class="c">${medalTxt(r.rank)}</td>
      <td><b>${esc(r.name)}</b><div class="small">${esc(r.designation)}</div></td>
      <td><div class="score" style="color:${grade(r.overall).color}">${pct(r.overall)}</div>${barH(r.overall)}<div class="g">${gradePill(r.overall)}</div></td>
      <td><div class="sub">Completion <b>${pct(r.projectScore)}</b></div>${tenderChips(r)}</td>
      <td><div class="sub">Score <b>${pct(r.attendanceScore)}</b></div>${dayChips(r)}</td></tr>`).join("");
    let monthly = "";
    if (mode === "year") {
      const cell = (v) => { if (v == null) return `<td class="c muted">—</td>`; const g = grade(v); return `<td class="c" style="background:${g.color}22;color:${g.color};font-weight:700">${Math.round(v)}</td>`; };
      monthly = `<h2>📈 Month by month — overall score</h2><table><thead><tr><th>Employee</th>${report.months.map(ym => `<th class="c">${esc(shortMonth(ym))}</th>`).join("")}</tr></thead>
        <tbody>${ranked.map(r => `<tr><td><b>${esc(r.name)}</b></td>${report.months.map(ym => cell(r.byMonth[ym]?.overall)).join("")}</tr>`).join("")}</tbody></table>`;
    }
    const notRanked = unranked.length ? `<p class="note">Not ranked (no awarded projects and no attendance in this period): ${esc(unranked.map(r => r.name).join(", "))}.</p>` : "";
    const html = `
      <div class="head"><h1>🏆 Employee Performance — ${esc(periodLabel)}</h1><p>${mode === "year" ? "Yearly" : "Monthly"} performance report and ranking · Premier Power Solutions</p></div>
      <div class="wrap">
        <div class="tiles">
          ${tileH("👥 Employees ranked", ranked.length, "#1d4ed8", "#eff6ff")}
          ${tileH("📊 Average score", pct(avg), avg != null ? grade(avg).color : "#6b7280", "#f9fafb")}
          ${tileH("🥇 Top performer", best ? `${esc(best.name)} · ${pct(best.overall)}` : "—", "#15803d", "#f0fdf4")}
          ${tileH("✅ Projects completed", `${ranked.reduce((t, r) => t + r.completed, 0)} of ${ranked.reduce((t, r) => t + r.assigned, 0)}`, "#7c3aed", "#f5f3ff")}
        </div>
        ${ranked.reduce((t, r) => t + r.early, 0) ? `<p class="note">⏱️ ${ranked.reduce((t, r) => t + r.early, 0)} project(s) delivered early · ৳${ranked.reduce((t, r) => t + r.bonus, 0).toLocaleString()} total early-delivery bonus.</p>` : ""}
        ${best && curBonus.rank1 > 0 ? `<p class="note">🥇 Top-performer bonus for ${esc(periodLabel)}: ৳${curBonus.rank1.toLocaleString()} to <b>${esc(best.name)}</b> (rank 1).</p>` : ""}
        <h2>🏆 Ranking</h2>
        <table style="table-layout:fixed"><colgroup><col style="width:40px"><col style="width:150px"><col style="width:130px"><col><col style="width:190px"></colgroup><thead><tr><th class="c">Rank</th><th>Employee</th><th>Overall score</th><th>Projects</th><th>Attendance</th></tr></thead><tbody>${rankingRows}</tbody></table>
        ${notRanked}${monthly}${legendH}
        <p class="foot">Generated by PPS Office · AI Agents · ${esc(stamp())}</p>
      </div>`;
    await downloadPdfFromHtml({ html, css: PDF_CSS, onePage: true, filename: `Employee Performance - ${periodLabel.replace(/[^\w\s()–-]/g, "")}.pdf` });
  });

  // Evaluation sheets: one page per employee, to hand to that person (or send to their My Reports page).
  const periodKey = mode === "year" ? String(year) : month;
  const snapOf = (r) => makeSnapshot(r, { evaluation: evals[String(r.id)], period: periodLabel, periodKey, mode, of: ranked.length, sentBy: user?.name });
  const exportEvalPdf = (only) => makePdf(only ? `Making ${only.name}'s evaluation…` : "Making the evaluation sheets…", async () => {
    const people = (only ? [only] : ranked).filter(r => evals[String(r.id)]);
    if (!people.length) throw new Error("Write the AI evaluation first.");
    const name = only ? `Performance review - ${only.name} - ${periodLabel}` : `Performance reviews - ${periodLabel}`;
    await downloadEvalPdf(people.map(snapOf), name);
  });

  // Reports already sent (to show "Sent on …" and to replace instead of duplicating).
  const [sent, setSent] = useState([]);
  const [sending, setSending] = useState("");
  const [sentMsg, setSentMsg] = useState("");
  useEffect(() => { loadReports(apiBase, apiKey).then(setSent).catch(() => {}); }, [apiBase, apiKey]);
  const sentFor = (r) => sent.find(x => String(x.userId) === String(r.id) && x.periodKey === periodKey && x.mode === mode);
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

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, textAlign: "left" }}>
      <Card>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div>
            <div style={muted}>Report</div>
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <button style={pill(mode === "month")} onClick={() => setMode("month")}>Monthly</button>
              <button style={pill(mode === "year")} onClick={() => setMode("year")}>Yearly</button>
            </div>
          </div>
          {mode === "month"
            ? <div><div style={muted}>Month</div><input type="month" value={month} max={thisMonth()} onChange={e => e.target.value && setMonth(e.target.value)} style={{ ...field, marginTop: 6 }} /></div>
            : <div><div style={muted}>Year</div><select value={year} onChange={e => setYear(Number(e.target.value))} style={{ ...field, marginTop: 6 }}>{years.map(y => <option key={y} value={y}>{y}</option>)}</select></div>}
          <div style={{ flex: 1 }} />
          <Btn onClick={writeEvaluations} disabled={!!busy || !ranked.length}>🤖 {Object.keys(evals).length ? "Rewrite" : "Write"} AI evaluation (free)</Btn>
          <Btn onClick={exportPdf} disabled={!ranked.length || !!pdfBusy}>⬇ PDF report</Btn>
        </div>
        <div style={{ ...muted, marginTop: 10 }}>
          Score = <b>{WEIGHT_ATTENDANCE * 100}% attendance</b> (on-time days; late counts {LATE_DAY_CREDIT * 100}%, absent zero; approved leave not counted) + <b>{WEIGHT_PROJECTS * 100}% project completion</b> (completed ÷ awarded projects assigned, all-time). A project delivered before its Delivery Date earns a <b>৳{curBonus.early} bonus</b> (paid with the salary); the <b>monthly #1</b> earns a <b>৳{curBonus.rank1} bonus</b>. A project delivered <b>after</b> its Delivery Date loses <b>{curBonus.latePenalty} score point{curBonus.latePenalty === 1 ? "" : "s"} per day late</b>. All three are set below, per year.
          {isPartialYear && <> Attendance covers the months so far this year; project completion is all-time.</>}
        </div>
      </Card>

      {pdfBusy && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.primaryBg, color: COLORS.primary }}>⏳ {pdfBusy}</div>}
      {busy && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.primaryBg, color: COLORS.primary }}>⏳ {busy}</div>}
      {error && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger }}>⚠️ {error}</div>}

      {/* Bonus settings — CEO sets both amounts per year (carried forward until changed). */}
      <Card>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h3 style={{ ...h3, margin: 0 }}>🎁 Bonus settings — {bonusYear}</h3>
          <div style={{ flex: 1 }} />
          {!editingBonus && <Btn variant="ghost" onClick={() => { setBonusDraft({ early: curBonus.early, rank1: curBonus.rank1, latePenalty: curBonus.latePenalty }); setBonusErr(""); setEditingBonus(true); }}>✏️ Edit for {bonusYear}</Btn>}
        </div>
        {editingBonus ? (
          <div style={{ display: "flex", gap: 16, alignItems: "flex-end", flexWrap: "wrap", marginTop: 10 }}>
            <label style={{ fontSize: 13 }}>⏱️ Early-delivery bonus (per project, ৳)<br />
              <input type="number" min="0" step="100" value={bonusDraft.early} onChange={e => setBonusDraft(d => ({ ...d, early: e.target.value }))} style={{ ...field, width: 150, marginTop: 4 }} /></label>
            <label style={{ fontSize: 13 }}>🥇 Rank-1 bonus (monthly #1, ৳)<br />
              <input type="number" min="0" step="100" value={bonusDraft.rank1} onChange={e => setBonusDraft(d => ({ ...d, rank1: e.target.value }))} style={{ ...field, width: 150, marginTop: 4 }} /></label>
            <label style={{ fontSize: 13 }}>🔴 Late-delivery penalty (score pts / day)<br />
              <input type="number" min="0" step="0.5" value={bonusDraft.latePenalty} onChange={e => setBonusDraft(d => ({ ...d, latePenalty: e.target.value }))} style={{ ...field, width: 180, marginTop: 4 }} /></label>
            <Btn onClick={saveBonus} disabled={savingBonus}>{savingBonus ? "Saving…" : `Save for ${bonusYear}`}</Btn>
            <Btn variant="ghost" onClick={() => setEditingBonus(false)}>Cancel</Btn>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginTop: 8 }}>
            <div style={{ fontSize: 14, color: COLORS.text }}>⏱️ Early-delivery: <b style={{ color: "#7c3aed" }}>৳{curBonus.early.toLocaleString()}</b> <span style={muted}>per project</span></div>
            <div style={{ fontSize: 14, color: COLORS.text }}>🥇 Rank-1: <b style={{ color: "#7c3aed" }}>৳{curBonus.rank1.toLocaleString()}</b> <span style={muted}>to each month's #1</span></div>
            <div style={{ fontSize: 14, color: COLORS.text }}>🔴 Late penalty: <b style={{ color: "#b91c1c" }}>−{curBonus.latePenalty}</b> <span style={muted}>score pt per day late</span></div>
          </div>
        )}
        <div style={{ ...muted, marginTop: 10, lineHeight: 1.6 }}>Each amount applies to the year it is set and carries over to the following years until you change it. The <b>early-delivery bonus</b> is paid once a project is completed. The <b>rank-1 bonus</b> is added to the top performer's monthly salary. The <b>late penalty</b> does not reduce pay. It only lowers the employee's performance score and ranking.</div>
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
                {r.early > 0 && <Chip icon="⏱️" n={r.early} label={`early · ৳${r.bonus.toLocaleString()}`} color="#7c3aed" bg="#ede9fe" />}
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
          <b>Projects (all-time):</b> 📋 awarded & assigned · ✅ completed · ⏳ still open · ⏱️ delivered early (৳{curBonus.early} bonus each).
          &nbsp; <b>Attendance:</b> working days ✅ on time · ⏰ late · ❌ absent · 🌴 approved leave.
        </div>
        {unranked.length > 0 && <div style={{ ...muted, marginTop: 10 }}>Not ranked (no awarded projects and no attendance in this period): {unranked.map(r => r.name).join(", ")}.</div>}
      </Card>

      {mode === "year" && ranked.length > 0 && (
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

      {ranked.some(r => r.early > 0) && (() => {
        const withBonus = ranked.filter(r => r.early > 0);
        const totalBonus = withBonus.reduce((s, r) => s + r.bonus, 0);
        return (
          <Card>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h3 style={{ ...h3, margin: 0 }}>🎁 Early-delivery bonuses</h3>
              <div style={{ flex: 1 }} />
              <Btn variant="ghost" onClick={() => setShowList(v => !v)}>{showList ? "Hide" : "Show"}</Btn>
            </div>
            <div style={{ ...muted, marginTop: 4 }}>A project delivered before its Delivery Date earns the employee the early-delivery bonus. Total here: <b style={{ color: COLORS.text }}>৳{totalBonus.toLocaleString()}</b>. The bonus is paid with the salary (Salary &amp; Expense Report → the month it was delivered).</div>
            {showList && (
              <div style={{ marginTop: 14 }}>
                <DataTable COLORS={COLORS} minWidth={780} empty="No early deliveries."
                  headers={["Employee", "Tender ID", "Project", "Delivery date", "Delivered", "Bonus"]}
                  rows={withBonus.flatMap(r => r.earlyList.map(x => [
                    <b>{r.name}</b>, x.id, <div style={{ maxWidth: 320 }}>{x.title}</div>,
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
