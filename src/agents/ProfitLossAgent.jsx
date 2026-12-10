import { useState, useEffect, useMemo } from "react";
import { apiGet, downloadCsv, downloadPdfFromHtml, esc, StatTile, DataTable, field as fieldStyle } from "./agentKit.jsx";

// Profit & Loss — per project (no months/years). CEO only.
//   Revenue   = the money in from each CONTRACT (only Awarded / Completed projects count).
//   Expenses  = typed in here by the CEO for each project (BDT). Only the CEO sees this agent, so only the CEO
//               sees and sets these expenses.
//   Profit    = revenue − expenses, everything in BDT.
// A foreign-currency contract (USD / RMB) is converted to BDT at the rate on the project's date:
// a rate typed in this agent → the project's bidding-calculation USD rate → the day's rate from the internet.
// Expenses are entered directly in BDT.

const SYMBOL = { BDT: "৳", USD: "$", RMB: "¥" };
const API_CODE = { USD: "usd", RMB: "cny" };
const DONE = ["awarded", "completed"];
const RATES_ROW = "pnl_rates";   // companies.entity_type of the single row that keeps typed-in rates

const money = (n) => (n == null || isNaN(n) ? "—" : (n < 0 ? "-৳" : "৳") + Math.round(Math.abs(n)).toLocaleString("en-IN"));
const cleanId = (v) => String(v ?? "").replace(/\s+/g, "").trim();
const num = (v) => Number(v) || 0;
const today = () => new Date().toISOString().slice(0, 10);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthText = (ym) => { const m = /^(\d{4})-(\d{2})/.exec(String(ym || "")); return m ? `${MON[+m[2] - 1]} ${m[1]}` : ""; };
// The year a project belongs to: the year it was awarded (🏆), else completed (✅), else its project date.
const yearOf = (r) => (/^(\d{4})/.exec(r.awarded || r.completed || "") || /^(\d{4})/.exec(r.date || "") || [])[1] || "—";

// Bidding Calculation total cost — same formula as the Project Analysis screen.
function bidTotalCost(b) {
  const goodsPrice = num(b.goodsPrice), serviceCost = num(b.serviceCost), psiCost = num(b.psiCost), appBudget = num(b.appBudget);
  const selected = b.costMode === "custom" ? goodsPrice * (num(b.customTaxPct) / 100) : num(b.totalWeight) * num(b.agentRatePerKg);
  return goodsPrice + serviceCost + psiCost + selected + appBudget * (num(b.aitPct) / 100) + appBudget * (num(b.bankChargePct) / 100) + appBudget * (num(b.otherCostPct) / 100);
}

// The date the project's money is converted at: when it was entered → submitted → tender due date (never in the future).
function projectDate(t) {
  const cands = [];
  if (t.created_at) { const d = new Date(t.created_at); if (!isNaN(d)) cands.push([d.toISOString().slice(0, 10), "entered in the app"]); }
  if (t.submitted_at) cands.push([String(t.submitted_at).slice(0, 10), "tender submitted"]);
  if (t.due_date) cands.push([String(t.due_date).slice(0, 10), "tender due date"]);
  const first = cands.find(([d]) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  if (!first) return { date: today(), why: "today" };
  return first[0] > today() ? { date: today(), why: `today (${first[1]} is in the future)` } : { date: first[0], why: first[1] };
}

// Day rates from the free currency API (jsDelivr, with a Cloudflare fallback). 1 USD / 1 RMB in BDT.
const rateCache = {};
async function fetchDay(date) {
  const urls = [
    `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/usd.min.json`,
    `https://${date}.currency-api.pages.dev/v1/currencies/usd.min.json`,
  ];
  for (const u of urls) {
    try {
      const r = await fetch(u);
      if (!r.ok) continue;
      const d = await r.json();
      const usd = d && d.usd;
      if (usd && usd.bdt && usd.cny) return { USD: usd.bdt, RMB: usd.bdt / usd.cny, date: d.date || date };
    } catch { /* try the next address */ }
  }
  return null;
}
async function dayRates(date) {
  if (rateCache[date]) return rateCache[date];
  rateCache[date] = (async () => {
    // Historical data starts in March 2024; for older projects, and if a day is missing, step back a few days.
    const start = date < "2024-03-02" ? "2024-03-02" : date;
    let d = new Date(start + "T00:00:00Z");
    for (let i = 0; i < 6; i++) {
      const got = await fetchDay(d.toISOString().slice(0, 10));
      if (got) return { ...got, note: got.date !== date ? `rate of ${got.date}` : "" };
      d = new Date(d.getTime() - 86400000);
    }
    const latest = await fetchDay("latest");
    if (latest) return { ...latest, note: `today's rate (no rate found for ${date})` };
    throw new Error("Could not get exchange rates from the internet.");
  })();
  try { return await rateCache[date]; } catch (e) { delete rateCache[date]; throw e; }
}

export default function ProfitLossAgent({ user, users = [], tasks = [], apiBase, apiKey, ui }) {
  const { Card, Btn, COLORS } = ui;
  const field = fieldStyle(COLORS);
  const muted = { fontSize: 12, color: COLORS.textMuted };
  const h3 = { margin: "0 0 10px", fontSize: 16, color: COLORS.text };

  const [loaded, setLoaded] = useState(false);   // expenses / rates row loaded (the project list does NOT wait on this)
  const [bids, setBids] = useState([]);
  const [manual, setManual] = useState({});      // { tenderId: { USD, RMB } } typed in this agent
  const [manualRow, setManualRow] = useState(null);
  const [net, setNet] = useState({});            // { tenderId: { USD, RMB, date, note } } from the internet
  const [netErr, setNetErr] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");   // all | awarded | completed
  const [yr, setYr] = useState("all");           // "all" or a 4-digit year to view
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null);  // tenderId whose rates are being typed
  const [draft, setDraft] = useState({ USD: "", RMB: "" });
  const [editExp, setEditExp] = useState(null);  // tenderId whose expenses are being typed
  const [expDraft, setExpDraft] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [approvedDone, setApprovedDone] = useState({});   // { tenderId: "YYYY-MM" } from approved completion requests

  // Project Analysis records + typed-in rates.
  useEffect(() => {
    let alive = true;
    const parse = (r) => { try { return { ...JSON.parse(r.note || "{}"), _id: r.id }; } catch { return null; } };
    // The project list comes straight from the Projects data (the `tasks` prop). These fetches only add the
    // CEO's expenses, typed rates and completion months, so they must never block the list from showing.
    Promise.all([
      apiGet(apiBase, apiKey, "companies", "entity_type=eq.bid_calc").catch(() => []),
      apiGet(apiBase, apiKey, "companies", `entity_type=eq.${RATES_ROW}`).catch(() => []),
      apiGet(apiBase, apiKey, "task_edit_requests", "status=eq.approved").catch(() => []),
    ]).then(([b, m, er]) => {
      if (!alive) return;
      setBids(b.map(parse).filter(Boolean));
      // Approved "mark as Completed" requests tell us when older projects were completed.
      const doneAt = {};
      for (const r of er || []) {
        let ch = {}; try { ch = JSON.parse(r.changes || "{}"); } catch { /* ignore */ }
        const k = cleanId(r.task_id), when = String(r.approved_at || r.date || "").slice(0, 7);
        if (String(ch.status || "").toLowerCase() === "completed" && /^\d{4}-\d{2}$/.test(when) && (!doneAt[k] || when > doneAt[k])) doneAt[k] = when;
      }
      setApprovedDone(doneAt);
      if (m[0]) { setManualRow(m[0]); try { setManual(JSON.parse(m[0].note || "{}")); } catch { setManual({}); } }
    }).finally(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, [apiBase, apiKey]);

  const userName = (id) => users.find(u => String(u.id) === String(id))?.name || "—";

  // One row per awarded / completed project, straight from the Projects data (tasks). The contract amount is the income.
  const base = useMemo(() => {
    const bidBy = {}; for (const b of bids) { const k = cleanId(b.tenderId); if (k) bidBy[k] = b; }
    return tasks.filter(t => DONE.includes(String(t.status || "").toLowerCase())).map(t => {
      const id = cleanId(t.id);
      const bid = bidBy[id];
      const cur = ["USD", "RMB"].includes(t.contract_currency) ? t.contract_currency : "BDT";
      return { id, title: t.title || "", status: String(t.status).toLowerCase(), who: userName(t.assign_to), cur,
        contract: num(t.contract_amount), bidRate: num(bid?.exchangeRate) || null, ...projectDate(t) };
    });
  }, [bids, tasks, users]);

  // Month awarded / completed: saved automatically (App.jsx stampProjectMonth) when the project is moved to
  // Awarded / Completed, kept in the pnl_rates row; for older completed projects, an approved completion request.
  const monthsOf = (p) => {
    const m = manual[p.id] || {};
    const awarded = m.awarded || "";
    const completed = p.status === "completed" ? (m.completed || approvedDone[p.id] || "") : "";
    return { awarded, completed };
  };

  // Fetch the day's rates only for projects that need a foreign currency and have no rate typed in.
  useEffect(() => {
    let alive = true;
    const need = base.filter(p => {
      if (p.cur === "BDT") return false;   // only a foreign-currency contract needs a rate
      const m = manual[p.id] || {};
      return !(num(m[p.cur]) > 0) && !(p.cur === "USD" && p.bidRate);
    });
    if (!need.length) return;
    setNetErr("");
    (async () => {
      const out = {};
      for (const p of need) {
        try { out[p.id] = await dayRates(p.date); } catch (e) { if (alive) setNetErr(e.message); }
      }
      if (alive) setNet(s => ({ ...s, ...out }));
    })();
    return () => { alive = false; };
  }, [base, manual]);

  // Rate for one currency of one project, with where it came from.
  const rateFor = (p, c) => {
    if (c === "BDT") return { v: 1, src: "" };
    const m = manual[p.id] || {};
    if (num(m[c]) > 0) return { v: num(m[c]), src: "typed in" };
    if (c === "USD" && p.bidRate) return { v: p.bidRate, src: "bidding calculation" };
    const n = net[p.id];
    if (n && n[c]) return { v: n[c], src: `internet, ${n.date}` };
    return { v: null, src: "loading…" };
  };

  const rows = useMemo(() => base.map(p => {
    const rIn = rateFor(p, p.cur);
    const income = rIn.v == null ? null : p.contract * rIn.v;   // contract amount in BDT
    const expense = num((manual[p.id] || {}).expense);          // expenses the CEO typed, in BDT
    const profit = income != null ? income - expense : null;
    const rates = p.cur === "BDT" ? [] : [{ c: p.cur, ...rateFor(p, p.cur) }];
    return { ...p, income, expense, profit, margin: profit != null && income ? (profit / income) * 100 : null, rates, ...monthsOf(p) };
  }), [base, manual, net, approvedDone]);

  const inYear = (r) => yr === "all" || yearOf(r) === yr;
  const shown = rows.filter(r => inYear(r) && (filter === "all" || r.status === filter) &&
    (!q.trim() || `${r.id} ${r.title} ${r.who}`.toLowerCase().includes(q.trim().toLowerCase())));
  const withIncome = shown.filter(r => r.income != null);
  const totals = {
    income: withIncome.reduce((s, r) => s + r.income, 0),
    expense: withIncome.reduce((s, r) => s + r.expense, 0),
    profit: withIncome.reduce((s, r) => s + r.profit, 0),
    counted: withIncome.length,
    withExpense: withIncome.filter(r => r.expense > 0).length,
  };

  // Per-year totals, from ALL awarded / completed projects (independent of the filters above).
  // Revenue = the year's total contract (money in); Profit = revenue − expenses.
  const yearly = useMemo(() => {
    const by = {};
    for (const r of rows) {
      if (r.income == null) continue;
      const y = yearOf(r);
      (by[y] = by[y] || { year: y, count: 0, income: 0, expense: 0, profit: 0 });
      by[y].count++; by[y].income += r.income; by[y].expense += r.expense; by[y].profit += r.profit;
    }
    return Object.values(by).sort((a, b) => String(b.year).localeCompare(String(a.year)));
  }, [rows]);
  // Years you can pick: from the latest (this year or the newest project) back to at least 4 years ago,
  // or earlier if older projects exist — so previous years are always selectable (they show ৳0 until they have data).
  const years = useMemo(() => {
    const now = new Date().getFullYear();
    const nums = yearly.map(y => Number(y.year)).filter(Boolean);
    const hi = Math.max(now, ...(nums.length ? nums : [now]));
    const lo = Math.min(now - 4, ...(nums.length ? nums : [now]));
    const out = []; for (let y = hi; y >= lo; y--) out.push(String(y));
    return out;
  }, [yearly]);
  const yearRows = yr === "all" ? yearly : [yearly.find(y => y.year === yr) || { year: yr, count: 0, income: 0, expense: 0, profit: 0 }];

  async function saveRates(p) {
    const keep = { ...(manual[p.id] || {}) }; delete keep.USD; delete keep.RMB;
    const v = { ...keep, USD: num(draft.USD) || undefined, RMB: num(draft.RMB) || undefined };
    if (await saveManual(p.id, v)) setEditing(null);
  }
  // Saves the CEO-entered expenses for one project (BDT), keeping its rates/months.
  async function saveExpense(p) {
    const keep = { ...(manual[p.id] || {}) };
    const v = { ...keep, expense: num(expDraft) > 0 ? num(expDraft) : undefined };
    if (await saveManual(p.id, v)) setEditExp(null);
  }
  // Saves one project's entry (rates and months) in the single pnl_rates row.
  async function saveManual(id, v) {
    const clean = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== ""));
    const next = { ...manual };
    if (Object.keys(clean).length) next[id] = clean; else delete next[id];
    setError("");
    try {
      const body = JSON.stringify({ note: JSON.stringify(next) });
      const res = manualRow
        ? await fetch(`${apiBase}?table=companies&id=eq.${encodeURIComponent(manualRow.id)}&apikey=${encodeURIComponent(apiKey)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body })
        : await fetch(`${apiBase}?table=companies&apikey=${encodeURIComponent(apiKey)}`, { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: Math.floor(Math.random() * 2000000000), entity_type: RATES_ROW, company_name: "Profit & Loss exchange rates", note: JSON.stringify(next), created_by: user?.id, created_at: new Date().toISOString() }) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!manualRow) { const m = await apiGet(apiBase, apiKey, "companies", `entity_type=eq.${RATES_ROW}`); if (m[0]) setManualRow(m[0]); }
      setManual(next);
      return true;
    } catch (e) { setError("Could not save: " + e.message); return false; }
  }

  // ── CSV (all numbers, for Excel) ──
  const exportCsv = () => downloadCsv(`Profit and Loss by project - ${today()}.csv`,
    ["Tender ID", "Project", "Status", "Awarded month", "Completed month", "Employee", "Project date (for rates)", "Contract currency", "Contract amount",
     "Contract (BDT)", "Expenses (BDT)", "Profit / loss (BDT)", "Profit % of contract", "Exchange rate (BDT)", "Rate source"],
    shown.map(r => {
      const rate = r.rates[0];
      return [r.id, r.title, r.status === "completed" ? "Completed" : "Awarded", monthText(r.awarded), monthText(r.completed), r.who, r.date, r.cur, r.contract,
        r.income != null ? Math.round(r.income) : "", Math.round(r.expense), r.profit != null ? Math.round(r.profit) : "", r.margin != null ? Math.round(r.margin) : "",
        rate?.v ? `${rate.c} ${rate.v.toFixed(2)}` : "", rate?.src || ""];
    }));

  // ── PDF (one page, colourful) ──
  async function exportPdf() {
    setPdfBusy(true); setError("");
    try {
      const pc = (v) => (v == null ? "#6b7280" : v >= 0 ? "#15803d" : "#b91c1c");
      const css = `
        .ppsr{font-family:Arial,Helvetica,sans-serif !important;color:#1f2937;font-size:10.5px;line-height:1.35;background:#fff;width:794px}
        .ppsr *{box-sizing:border-box;font-family:inherit;line-height:inherit;letter-spacing:normal}
        .ppsr .head{background:linear-gradient(135deg,#1e3a8a,#2563eb 55%,#60a5fa);color:#fff;padding:20px 26px}
        .ppsr .head h1{margin:0;font-size:20px} .ppsr .head p{margin:4px 0 0;opacity:.92}
        .ppsr .wrap{padding:14px 26px 18px}
        .ppsr .tiles{display:flex;gap:8px;margin-bottom:10px} .ppsr .tile{flex:1;border:1px solid;border-radius:10px;padding:8px 11px}
        .ppsr .tl{font-size:10px;color:#4b5563} .ppsr .tv{font-size:16px;font-weight:800;margin-top:2px}
        .ppsr table{width:100%;border-collapse:collapse;table-layout:fixed}
        .ppsr th{background:#eff6ff;color:#1e3a8a;text-align:left;padding:6px;font-size:10px;border-bottom:2px solid #93c5fd}
        .ppsr td{padding:6px;border-bottom:1px solid #e5e7eb;vertical-align:top} .ppsr tr:nth-child(even) td{background:#fafafa}
        .ppsr .r{text-align:right} .ppsr .small{color:#6b7280;font-size:9.5px;margin-top:2px}
        .ppsr .chip{display:inline-block;border-radius:10px;padding:1px 6px;font-size:9.5px;white-space:nowrap;margin-top:2px}
        .ppsr .legend{background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:8px 10px;color:#1e3a8a;margin-top:12px;line-height:1.5}
        .ppsr .mo{font-weight:700;font-size:11px;white-space:nowrap}
        .ppsr .foot{margin:10px 0 0;color:#9ca3af;font-size:9px}`;
      const rateTxt = (r) => r.rates.length ? r.rates.map(x => `1 ${x.c} = ৳${x.v ? x.v.toFixed(2) : "?"}`).join(", ") + `<div class="small">${esc(r.rates.map(x => x.src).filter((v, i, a) => a.indexOf(v) === i).join(", "))}</div>` : "BDT only";
      const body = shown.map(r => `<tr>
        <td><b style="white-space:nowrap">${esc(r.id)}</b><div class="small">${r.status === "completed" ? "✅ Completed" : "🏆 Awarded"}</div></td>
        <td><div class="small">🏆 Awarded</div><div class="mo" style="color:#7c3aed">${r.awarded ? esc(monthText(r.awarded)) : "—"}</div>${r.status === "completed" ? `<div class="small" style="margin-top:4px">✅ Completed</div><div class="mo" style="color:#15803d">${r.completed ? esc(monthText(r.completed)) : "—"}</div>` : ""}</td>
        <td>${esc(r.title)}<div class="small">👤 ${esc(r.who)} · 📅 ${esc(r.date)}</div></td>
        <td class="r">${money(r.income)}${r.cur !== "BDT" ? `<div class="small">${SYMBOL[r.cur]}${r.contract.toLocaleString()} contract</div>` : ""}</td>
        <td class="r">${r.expense > 0 ? money(r.expense) : `<span class="chip" style="background:#f3f4f6;color:#6b7280">no expenses yet</span>`}</td>
        <td class="r"><b style="color:${pc(r.profit)};font-size:12px">${money(r.profit)}</b>${r.margin != null ? `<div class="small">${Math.round(r.margin)}% of contract</div>` : ""}</td>
        <td>${rateTxt(r)}</td></tr>`).join("");
      const tile = (l, v, c, bg) => `<div class="tile" style="background:${bg};border-color:${c}55"><div class="tl">${l}</div><div class="tv" style="color:${c}">${v}</div></div>`;
      const html = `
        <div class="head"><h1>📊 Profit &amp; Loss by project</h1><p>Awarded and completed projects · contract − expenses · all amounts in BDT · Premier Power Solutions</p></div>
        <div class="wrap">
          <div class="tiles">
            ${tile(`💰 Revenue · ${totals.counted} projects`, money(totals.income), "#1d4ed8", "#eff6ff")}
            ${tile(`🧾 Total expenses · ${totals.withExpense} entered`, money(totals.expense), "#b45309", "#fffbeb")}
            ${tile(totals.profit >= 0 ? "📈 Profit" : "📉 Loss", money(totals.profit), pc(totals.profit), totals.profit >= 0 ? "#f0fdf4" : "#fef2f2")}
          </div>
          <h2 style="font-size:14px;margin:14px 0 6px;color:#1f2937">📅 Yearly revenue${yr !== "all" ? " · " + esc(yr) : ""}</h2>
          <table style="margin-bottom:14px"><colgroup><col style="width:90px"><col style="width:90px"><col><col><col></colgroup>
            <thead><tr><th>Year</th><th class="r">Projects</th><th class="r">Revenue</th><th class="r">Expenses</th><th class="r">Profit</th></tr></thead>
            <tbody>${yearRows.map(y => `<tr><td><b>${esc(y.year)}</b></td><td class="r">${y.count}</td><td class="r">${money(y.income)}</td><td class="r">${money(y.expense)}</td><td class="r"><b style="color:${pc(y.profit)}">${money(y.profit)}</b></td></tr>`).join("")}</tbody></table>
          <h2 style="font-size:14px;margin:14px 0 6px;color:#1f2937">📊 Projects</h2>
          <table><colgroup><col style="width:80px"><col style="width:76px"><col><col style="width:98px"><col style="width:92px"><col style="width:84px"><col style="width:96px"></colgroup>
            <thead><tr><th>Tender</th><th>Awarded / completed</th><th>Project</th><th class="r">Contract amount</th><th class="r">Expenses</th><th class="r">Profit / loss</th><th>Rate used</th></tr></thead>
            <tbody>${body}</tbody></table>
          <div class="legend"><b>How it is calculated:</b> Revenue = the money in from each contract. Expenses = what the CEO spends on the project. Profit = revenue − expenses.
            A USD or RMB contract is converted to BDT at the rate on the project's date (📅): a rate typed in the agent first, then the bidding calculation's USD rate, otherwise the day's rate from the internet.
            Expenses are entered directly in BDT.</div>
          <p class="foot">Generated by PPS Office · AI Agents · ${esc(new Date().toLocaleString("en-GB"))}</p>
        </div>`;
      await downloadPdfFromHtml({ html, css, onePage: true, filename: `Profit and Loss by project - ${today()}.pdf` });
    } catch (e) { setError("Could not make the PDF: " + e.message); }
    setPdfBusy(false);
  }

  const chip = (text, color, bg) => <span style={{ display: "inline-block", borderRadius: 12, padding: "2px 8px", fontSize: 12, color, background: bg, whiteSpace: "nowrap", marginTop: 4 }}>{text}</span>;
  const tab = (on) => ({ padding: "7px 14px", border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600,
    background: on ? COLORS.text : "transparent", color: on ? COLORS.card : COLORS.text });
  const profitColor = (v) => (v == null ? COLORS.textMuted : v >= 0 ? "#15803d" : "#b91c1c");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, textAlign: "left" }}>
      <Card>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div>
            <div style={muted}>Projects</div>
            <div style={{ display: "inline-flex", border: `1px solid ${COLORS.border}`, borderRadius: 8, overflow: "hidden", marginTop: 6 }}>
              {[["all", `All (${rows.filter(inYear).length})`], ["awarded", `🏆 Awarded (${rows.filter(r => inYear(r) && r.status === "awarded").length})`], ["completed", `✅ Completed (${rows.filter(r => inYear(r) && r.status === "completed").length})`]]
                .map(([k, l], i) => <button key={k} style={{ ...tab(filter === k), borderLeft: i ? `1px solid ${COLORS.border}` : "none" }} onClick={() => setFilter(k)}>{l}</button>)}
            </div>
          </div>
          <div>
            <div style={muted}>Year</div>
            <select value={yr} onChange={e => setYr(e.target.value)} style={{ ...field, marginTop: 6, cursor: "pointer" }}>
              <option value="all">All years</option>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div style={{ flex: "1 1 180px" }}><div style={muted}>Search</div><input value={q} onChange={e => setQ(e.target.value)} placeholder="Tender ID, project or employee" style={{ ...field, width: "100%", marginTop: 6 }} /></div>
          <Btn variant="ghost" onClick={exportCsv} disabled={!shown.length}>⬇ CSV</Btn>
          <Btn onClick={exportPdf} disabled={!shown.length || pdfBusy}>{pdfBusy ? "⏳ Making PDF…" : "⬇ PDF report"}</Btn>
        </div>
        <div style={{ ...muted, marginTop: 10 }}>
          <b>Revenue</b> = the money in from each contract (only awarded / completed projects count) · <b>Expenses</b> = what you (CEO) spend on the project · <b>Profit</b> = revenue − expenses.
          Only you see this agent, so these expenses are private to the CEO. 🏆/✅ = the month the project was moved to Awarded / Completed. A USD / RMB contract is converted to BDT — click <b>✏️ rate</b> to type your own rate.
        </div>
      </Card>

      {error && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger }}>⚠️ {error}</div>}
      {netErr && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger }}>⚠️ {netErr} Type the rate yourself with ✏️ rate.</div>}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <StatTile COLORS={COLORS} label={`💰 Revenue · ${totals.counted} projects`} value={money(totals.income)} color="#1d4ed8" />
        <StatTile COLORS={COLORS} label={`🧾 Total expenses · ${totals.withExpense} entered`} value={loaded ? money(totals.expense) : "…"} color="#b45309" />
        <StatTile COLORS={COLORS} label={totals.profit >= 0 ? "📈 Profit" : "📉 Loss"} value={loaded ? money(totals.profit) : "…"} color={profitColor(totals.profit)} />
      </div>

      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <h3 style={{ ...h3, margin: 0 }}>📅 Yearly revenue {yr !== "all" && <span style={{ color: COLORS.textMuted, fontWeight: 400 }}>· {yr}</span>}</h3>
          <select value={yr} onChange={e => setYr(e.target.value)} style={{ ...field, width: "auto", cursor: "pointer" }}>
            <option value="all">All years</option>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div style={{ ...muted, margin: "8px 0 10px" }}><b>Revenue</b> = the year's total contract (money in). <b>Profit</b> = revenue − expenses. The full report is calculated at year end. Pick a year above to see a previous year.</div>
        <DataTable COLORS={COLORS} minWidth={620} rightCols={[1, 2, 3, 4]} empty={loaded ? "No projects yet." : "Loading…"}
          headers={["Year", "Projects", "Revenue", "Expenses", "Profit"]}
          rows={yearRows.map(y => [
            <b style={{ fontSize: 15 }}>{y.year}</b>,
            <span>{y.count}</span>,
            <b style={{ color: "#1d4ed8" }}>{money(y.income)}</b>,
            <span>{money(y.expense)}</span>,
            <b style={{ color: profitColor(y.profit), fontSize: 15 }}>{money(y.profit)}</b>,
          ])} />
      </Card>

      <Card>
        <h3 style={h3}>📊 Projects</h3>
        <DataTable COLORS={COLORS} minWidth={1120} rightCols={[3, 4, 5]} empty="No awarded or completed projects."
          headers={["Tender", "Awarded / completed", "Project", "Contract amount", "Expenses (CEO)", "Profit / loss", "Exchange rate"]}
          rows={shown.map(r => [
            <div><b>{r.id}</b><div>{r.status === "completed" ? chip("✅ Completed", "#15803d", "#dcfce7") : chip("🏆 Awarded", "#7c3aed", "#ede9fe")}</div></div>,
            <div style={{ minWidth: 110 }}>
                  <div style={{ fontSize: 13, whiteSpace: "nowrap" }}>🏆 <b style={{ color: "#7c3aed" }}>{r.awarded ? monthText(r.awarded) : "—"}</b></div>
                  {r.status === "completed" && <div style={{ fontSize: 13, whiteSpace: "nowrap", marginTop: 2 }}>✅ <b style={{ color: "#15803d" }}>{r.completed ? monthText(r.completed) : "—"}</b></div>}
                </div>,
            <div style={{ maxWidth: 360 }}>{r.title}<div style={{ ...muted, marginTop: 4 }}>👤 {r.who} · 📅 {r.date} <span title={`Rates are taken for this date (${r.why})`}>ⓘ</span></div></div>,
            <div><b>{money(r.income)}</b><div style={muted}>{r.cur === "BDT" ? "contract amount" : `${SYMBOL[r.cur]}${r.contract.toLocaleString()} contract`}</div></div>,
            editExp === r.id
              ? <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 150 }}>
                  <label style={{ fontSize: 12 }}>৳ <input type="number" step="1" autoFocus value={expDraft} onChange={e => setExpDraft(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") saveExpense(r); if (e.key === "Escape") setEditExp(null); }} style={{ ...field, width: 110, padding: "4px 6px" }} /></label>
                  <div style={{ display: "flex", gap: 6 }}><Btn onClick={() => saveExpense(r)}>Save</Btn><Btn variant="ghost" onClick={() => setEditExp(null)}>Cancel</Btn></div>
                  <div style={muted}>Leave empty to clear.</div>
                </div>
              : <div><b>{r.expense > 0 ? money(r.expense) : <span style={{ color: COLORS.textMuted, fontWeight: 400 }}>—</span>}</b>
                  <div><button onClick={() => { setEditExp(r.id); setExpDraft(manual[r.id]?.expense || ""); }}
                    style={{ marginTop: 4, border: `1px solid ${COLORS.border}`, background: COLORS.card, borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontSize: 12, fontFamily: "inherit", color: COLORS.text }}>{r.expense > 0 ? "✏️ edit" : "✏️ add expenses"}</button></div>
                </div>,
            <div><b style={{ color: profitColor(r.profit), fontSize: 15 }}>{money(r.profit)}</b>{r.margin != null && <div style={muted}>{Math.round(r.margin)}% of contract</div>}</div>,
            editing === r.id
              ? <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 170 }}>
                  {["USD", "RMB"].map(c => <label key={c} style={{ fontSize: 12 }}>1 {c} = ৳ <input type="number" step="0.01" value={draft[c]} onChange={e => setDraft(d => ({ ...d, [c]: e.target.value }))} style={{ ...field, width: 90, padding: "4px 6px" }} /></label>)}
                  <div style={{ display: "flex", gap: 6 }}><Btn onClick={() => saveRates(r)}>Save</Btn><Btn variant="ghost" onClick={() => setEditing(null)}>Cancel</Btn></div>
                  <div style={muted}>Leave both empty to use the automatic rate again.</div>
                </div>
              : <div style={{ minWidth: 150 }}>
                  {r.rates.length ? r.rates.map(x => <div key={x.c} style={{ fontSize: 13 }}>1 {x.c} = <b>{x.v ? `৳${x.v.toFixed(2)}` : "…"}</b><div style={muted}>{x.src}</div></div>) : <div style={muted}>All in BDT</div>}
                  <button onClick={() => { setEditing(r.id); setDraft({ USD: manual[r.id]?.USD || "", RMB: manual[r.id]?.RMB || "" }); }}
                    style={{ marginTop: 4, border: `1px solid ${COLORS.border}`, background: COLORS.card, borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontSize: 12, fontFamily: "inherit", color: COLORS.text }}>✏️ rate</button>
                </div>,
          ])} />
        <div style={{ ...muted, marginTop: 10 }}>Click <b>✏️ add expenses</b> on a project to type what it cost (in BDT). Profit = contract − expenses. These expenses are only visible here, in the CEO's Profit &amp; Loss agent.</div>
      </Card>
    </div>
  );
}
