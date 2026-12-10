import { useState, useEffect, useMemo } from "react";
import { fmtMoney, thisMonth, monthLabel, apiGet, downloadCsv, openPdfReport, htmlTable, StatTile, DataTable, field as fieldStyle } from "./agentKit.jsx";
import { bonusFor, loadBonusCfg } from "./perfReports.jsx";

// Salary Report — who was paid for a month, when, and to which bank account.
// Payments come from table payroll_payments (Payroll → ✓ Pay Full, or "✓ Record payment" here — saved the same way,
// so Payroll shows the person as paid too). A recorded payment's date can be changed, or the payment removed.
// The salary bank account is the employee's profile field user_profiles.bank_account (editable here and in My Profile).

const today = () => new Date().toISOString().slice(0, 10);
// paid_at is free text (Payroll's Pay Full saves the browser's toLocaleString()), so read it carefully:
// "11/1/2026, 12:00:00 PM" (US, month first, has AM/PM) vs "01/11/2026, 12:00:00" (UK/EU, day first).
const MONTHS = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
const parsePaid = (v) => {
  const s = String(v || "").trim(); if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12);
  m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3})[A-Za-z]*[\s,-]+(\d{4})/);
  if (m && MONTHS.includes(m[2].toLowerCase())) return new Date(+m[3], MONTHS.indexOf(m[2].toLowerCase()), +m[1], 12);
  m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/);
  if (m) {
    let a = +m[1], b = +m[2]; let day, mon;
    if (a > 12) { day = a; mon = b; } else if (b > 12) { day = b; mon = a; }
    else if (/[AP]\.?M/i.test(s) && m[0].includes("/")) { mon = a; day = b; }   // US style
    else { day = a; mon = b; }                                                 // day first
    return new Date(+m[3], mon - 1, day, 12);
  }
  const d = new Date(s); return isNaN(d) ? null : d;
};
const toInputDate = (paidAt) => { const d = parsePaid(paidAt); return !d ? today() : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const showDate = (paidAt) => { const d = parsePaid(paidAt); return !d ? String(paidAt || "") : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); };
// Saved as "01 Nov 2026, 12:00" — readable in Payroll and the same on every computer.
const paidAtFor = (date) => { const [y, mo, d] = date.split("-").map(Number); return `${String(d).padStart(2, "0")} ${MONTHS[mo - 1][0].toUpperCase()}${MONTHS[mo - 1].slice(1)} ${y}, 12:00`; };

// Early-delivery bonus: for each project this employee completed where the Goods Delivered date is before the
// Delivery Date AND falls in this salary month, the employee earns the early-delivery bonus set by the CEO for
// that year (Employee Performance → Bonus settings). Paid once, in the month it was delivered.
const dayOf = (s) => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(s || "")); return m ? m[1] : null; };
function earlyBonus(userId, month, tasks, bonusCfg) {
  const list = [];
  for (const t of tasks || []) {
    if (String(t.assign_to) !== String(userId)) continue;
    if (String(t.status || "").toLowerCase().trim() !== "completed") continue;
    const got = dayOf(t.goods_delivered_date || t.goods_delivered), due = dayOf(t.delivery_date || t.due_date);
    if (got && due && got < due && got.slice(0, 7) === month) list.push({ id: t.id, title: t.title, delivered: got, amount: bonusFor(bonusCfg, got.slice(0, 4)).early });
  }
  return { count: list.length, amount: list.reduce((s, x) => s + x.amount, 0), list };
}

export default function SalaryReportAgent({ users = [], profiles = [], tasks = [], apiBase, apiKey, month: monthProp, setMonth: setMonthProp, ui }) {
  const { Card, Btn, COLORS } = ui;
  const [ownMonth, setOwnMonth] = useState(thisMonth());
  const month = monthProp || ownMonth, setMonth = setMonthProp || setOwnMonth;
  const [reloadKey, setReloadKey] = useState(0);
  const [payments, setPayments] = useState(null);
  const [payroll, setPayroll] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // Payment form: { userId, paymentId (null = new), date }
  const [payForm, setPayForm] = useState(null);
  // Bank account form: { userId, value }; saved values are kept here until the app reloads profiles
  const [bankForm, setBankForm] = useState(null);
  const [bankSaved, setBankSaved] = useState({});
  const [bonusCfg, setBonusCfg] = useState({});   // early-delivery bonus amounts set by the CEO per year
  useEffect(() => { loadBonusCfg(apiBase, apiKey).then(({ cfg }) => setBonusCfg(cfg)).catch(() => {}); }, [apiBase, apiKey]);
  const field = fieldStyle(COLORS);
  const muted = { fontSize: 12, color: COLORS.textMuted };
  const h3 = { margin: "0 0 10px", fontSize: 16, color: COLORS.text };
  const url = (q) => `${apiBase}?${q}&apikey=${encodeURIComponent(apiKey)}`;

  useEffect(() => {
    let alive = true;
    setPayments(null); setError("");
    Promise.all([apiGet(apiBase, apiKey, "payroll_payments", `month=eq.${month}`), apiGet(apiBase, apiKey, "payroll")])
      .then(([p, pr]) => { if (alive) { setPayments(p); setPayroll(pr); } })
      .catch(e => { if (alive) { setError(e.message); setPayments([]); } });
    return () => { alive = false; };
  }, [month, apiBase, apiKey, reloadKey]);

  async function run(fn, failMsg) {
    setSaving(true); setError("");
    try { await fn(); } catch (e) { setError(`${failMsg}: ${e.message}`); }
    setSaving(false);
  }

  // ── Payments: record, change date, remove ──
  const savePayment = (x) => run(async () => {
    const date = payForm.date || today();
    const res = payForm.paymentId
      ? await fetch(url(`table=payroll_payments&id=eq.${encodeURIComponent(payForm.paymentId)}`), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paid_at: paidAtFor(date) }) })
      : await fetch(url("table=payroll_payments"), { method: "POST", headers: { "Content-Type": "application/json" },
          // The record needs an amount for Payroll; the base salary is used.
          body: JSON.stringify({ id: Math.floor(Math.random() * 2147483647), user_id: x.id, month, amount: x.base, note: `Salary paid — ${x.name}`, paid_at: paidAtFor(date) }) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    setPayForm(null); setReloadKey(k => k + 1);
  }, "Could not save the payment");

  const removePayment = (x, p) => {
    if (!window.confirm(`Remove the salary payment for ${x.name} (${monthLabel(month)}, paid on ${showDate(p.paid_at)})?\n\nPayroll will show this salary as not paid again.`)) return;
    run(async () => {
      const res = await fetch(url(`table=payroll_payments&id=eq.${encodeURIComponent(p.id)}`), { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setReloadKey(k => k + 1);
    }, "Could not remove the payment");
  };

  // ── Bank account (saved in the employee's profile) ──
  const saveBank = (x) => run(async () => {
    const value = bankForm.value.trim();
    const hasProfile = profiles.some(p => String(p.user_id) === String(x.id));
    const res = hasProfile
      ? await fetch(url(`table=user_profiles&user_id=eq.${x.id}`), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bank_account: value, updated_at: new Date().toISOString() }) })
      : await fetch(url("table=user_profiles"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: Number(x.id), bank_account: value, updated_at: new Date().toISOString() }) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // Check it was really stored — the server silently skips columns the database doesn't have yet.
    const back = await apiGet(apiBase, apiKey, "user_profiles", `user_id=eq.${x.id}`);
    if (value && !(back[0] && String(back[0].bank_account || "").trim() === value)) {
      throw new Error("the database has no bank account column yet. Run the one-line SQL (local-dev/add-bank-account.sql) in phpMyAdmin first");
    }
    setBankSaved(s => ({ ...s, [x.id]: value })); setBankForm(null);
  }, "Could not save the bank account");

  const r = useMemo(() => {
    const list = (payments || []).filter(p => String(p.month) === month);
    const base = {}; payroll.forEach(p => { base[p.user_id] = Number(p.salary) || 0; });
    const ids = new Set([...payroll.map(p => String(p.user_id)), ...list.map(p => String(p.user_id))]);
    // Not listed: the CEO (takes no salary) and demo / test accounts (designation "Demo").
    const listed = (u) => String(u.role || "").toLowerCase() !== "ceo" && !/demo/i.test(String(u.designation || ""));
    const rows = users.filter(u => ids.has(String(u.id)) && listed(u)).map(u => {
      const mine = list.filter(p => String(p.user_id) === String(u.id)).sort((a, b) => (parsePaid(a.paid_at) || 0) - (parsePaid(b.paid_at) || 0));
      // Two payments saved within a few minutes of each other are almost certainly a double click.
      const t = (p) => { const d = parsePaid(p.paid_at); return d ? d.getTime() : null; };
      const dup = mine.some((p, i) => mine.some((q, j) => j > i && t(p) != null && t(q) != null && Math.abs(t(p) - t(q)) < 10 * 60000));
      const prof = profiles.find(p => String(p.user_id) === String(u.id)) || {};
      const bank = String(bankSaved[u.id] ?? prof.bank_account ?? "").trim();
      const bonus = earlyBonus(u.id, month, tasks, bonusCfg);
      return { id: u.id, name: u.name, designation: u.designation || u.role || "", base: base[u.id] || 0, bank, pays: mine, paid: mine.length > 0, dup,
        bonus: bonus.amount, bonusCount: bonus.count, bonusList: bonus.list, total: (base[u.id] || 0) + bonus.amount };
    }).sort((a, b) => b.paid - a.paid || a.name.localeCompare(b.name));
    return { rows, paidCount: rows.filter(x => x.paid).length, unpaid: rows.filter(x => !x.paid && x.base > 0).length, noBank: rows.filter(x => !x.bank && x.base > 0).length,
      bonusTotal: rows.reduce((s, x) => s + x.bonus, 0), bonusEmployees: rows.filter(x => x.bonus > 0).length };
  }, [payments, payroll, users, month, profiles, bankSaved, tasks, bonusCfg]);

  const label = monthLabel(month);
  const status = (x) => x.paid ? (x.dup ? `⚠️ Paid twice? (${x.pays.length} payments)` : x.pays.length > 1 ? `Paid (${x.pays.length} payments)` : "Paid") : "Not paid yet";
  const paidOn = (x) => x.pays.map(p => showDate(p.paid_at)).join(", ");

  const exportCsv = () => downloadCsv(`salary-report-${month}.csv`, ["Employee", "Designation", "Salary bank account", "Base salary (BDT)", "Early-delivery bonus (BDT)", "Total this month (BDT)", "Paid on", "Status"],
    r.rows.map(x => [x.name, x.designation, x.bank, x.base || "", x.bonus || "", x.total || "", paidOn(x), status(x)]));
  const exportPdf = () => openPdfReport({
    title: `Salary Report — ${label}`,
    filename: `Salary Report - ${label}.pdf`,
    subtitle: "Who was paid, when, to which bank account, plus early-delivery bonus",
    tiles: [{ label: "Employees paid", value: r.paidCount }, { label: "Not paid yet", value: r.unpaid }, { label: "Early-delivery bonus", value: fmtMoney(r.bonusTotal) }],
    sections: [{ heading: "Employees", note: "Base salary = the amount set in Payroll. Early-delivery bonus = the per-year amount set in Employee Performance, for each project delivered before its Delivery Date this month. Total = base + bonus.",
                 html: htmlTable(["Employee", "Designation", "Bank account", "Base salary", "Bonus", "Total", "Paid on", "Status"],
                   r.rows.map(x => [x.name, x.designation, x.bank || "—", x.base ? fmtMoney(x.base) : "—", x.bonus ? fmtMoney(x.bonus) : "—", x.total ? fmtMoney(x.total) : "—", paidOn(x) || "—", status(x)]), [3, 4, 5]) }],
  });

  const small = { border: `1px solid ${COLORS.border}`, background: COLORS.card, borderRadius: 6, padding: "3px 8px", cursor: "pointer", fontSize: 12, fontFamily: "inherit", color: COLORS.text };

  const bankCell = (x) => bankForm?.userId === x.id
    ? <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 200 }}>
        <input autoFocus value={bankForm.value} placeholder="Account no. (and bank name)" onChange={e => setBankForm(f => ({ ...f, value: e.target.value }))} style={{ ...field, padding: "5px 8px" }} />
        <div style={{ display: "flex", gap: 6 }}><Btn onClick={() => saveBank(x)} disabled={saving}>{saving ? "Saving…" : "Save"}</Btn><Btn variant="ghost" onClick={() => setBankForm(null)}>Cancel</Btn></div>
      </div>
    : <div>
        {x.bank ? <span style={{ fontFamily: "monospace", fontSize: 13 }}>{x.bank}</span> : <span style={{ color: COLORS.warning, fontSize: 12 }}>Not added</span>}
        <div style={{ marginTop: 4 }}><button style={small} onClick={() => setBankForm({ userId: x.id, value: x.bank })}>{x.bank ? "✏️ Edit" : "＋ Add"}</button></div>
      </div>;

  const dateForm = (x) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 220 }}>
      <div style={{ fontSize: 12, color: COLORS.textMuted }}>To: <b style={{ color: COLORS.text }}>{x.bank || "bank account not added"}</b></div>
      <label style={{ fontSize: 12 }}>Paid on <input type="date" value={payForm.date} onChange={e => setPayForm(f => ({ ...f, date: e.target.value }))} style={{ ...field, width: "100%", padding: "5px 8px", marginTop: 2 }} /></label>
      <div style={{ display: "flex", gap: 6 }}><Btn onClick={() => savePayment(x)} disabled={saving}>{saving ? "Saving…" : "Save"}</Btn><Btn variant="ghost" onClick={() => setPayForm(null)}>Cancel</Btn></div>
    </div>
  );

  const statusCell = (x) => {
    if (payForm?.userId === x.id) return dateForm(x);
    if (!x.paid) return (
      <div>
        <span style={{ color: COLORS.textMuted }}>Not paid yet</span>
        {x.base > 0 && <div style={{ marginTop: 6 }}><Btn variant="ghost" onClick={() => setPayForm({ userId: x.id, paymentId: null, date: today() })}>✓ Record payment</Btn></div>}
      </div>
    );
    return (
      <div>
        <span style={{ color: x.dup ? COLORS.warning : COLORS.success, fontWeight: 600 }}>{x.dup ? "⚠️ Paid twice?" : "✓ Paid"}</span>
        {x.dup && <div style={muted}>Saved {x.pays.length} times within minutes — remove the extra one.</div>}
        {x.pays.map(p => (
          <div key={p.id} style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 6, flexWrap: "wrap" }}>
            {x.pays.length > 1 && <span style={{ fontSize: 12 }}>{showDate(p.paid_at)}</span>}
            <button style={small} onClick={() => setPayForm({ userId: x.id, paymentId: p.id, date: toInputDate(p.paid_at) })}>✏️ Change date</button>
            <button style={{ ...small, color: COLORS.danger }} onClick={() => removePayment(x, p)} disabled={saving}>🗑 Remove</button>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, textAlign: "left" }}>
      <Card>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div><div style={muted}>Month</div><input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} style={{ ...field, marginTop: 6 }} /></div>
          <div style={{ flex: 1 }} />
          <Btn variant="ghost" onClick={exportCsv} disabled={!payments}>⬇ CSV</Btn>
          <Btn onClick={exportPdf} disabled={!payments}>⬇ PDF</Btn>
        </div>
      </Card>
      {error && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger }}>⚠️ {error}</div>}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <StatTile COLORS={COLORS} label={`Employees paid · ${label}`} value={payments ? r.paidCount : "…"} color={COLORS.success} />
        <StatTile COLORS={COLORS} label="Not paid yet" value={payments ? r.unpaid : "…"} color={r.unpaid ? COLORS.warning : undefined} />
        <StatTile COLORS={COLORS} label={`🎁 Early-delivery bonus · ${r.bonusEmployees} staff`} value={payments ? fmtMoney(r.bonusTotal) : "…"} color={r.bonusTotal ? "#7c3aed" : undefined} />
        <StatTile COLORS={COLORS} label="Bank account missing" value={payments ? r.noBank : "…"} color={r.noBank ? COLORS.warning : undefined} />
      </div>

      <Card>
        <h3 style={h3}>Employees</h3>
        <div style={{ ...muted, marginBottom: 10 }}>
          After paying salaries, click <b>✓ Record payment</b> and choose the date (or use <b>✓ Pay Full</b> in Payroll). A wrong date can be changed with <b>✏️ Change date</b>,
          and a payment saved by mistake removed with <b>🗑 Remove</b>. Add each person's salary account with <b>＋ Add</b> in the Bank account column (it is saved in their profile).
          <br /><b>🎁 Bonus (early)</b> = the early-delivery bonus (set in Employee Performance → Bonus settings, per year) for each project delivered before its Delivery Date this month. Pay <b>base + bonus</b>.
        </div>
        <DataTable COLORS={COLORS} rightCols={[3, 4]} minWidth={1020} empty={payments ? "No payroll data for this month." : "Loading…"}
          headers={["Employee", "Designation", "Bank account", "Base salary", "Bonus (early)", "Paid on", "Status"]}
          rows={r.rows.map(x => [<b>{x.name}</b>, x.designation, bankCell(x), x.base ? fmtMoney(x.base) : "—",
            x.bonus ? <span style={{ whiteSpace: "nowrap", color: "#7c3aed", fontWeight: 600 }} title={x.bonusList.map(b => `${b.id} · ${b.title}`).join("\n")}>৳{x.bonus.toLocaleString()} <span style={{ color: COLORS.textMuted, fontWeight: 400 }}>({x.bonusCount})</span></span> : <span style={{ color: COLORS.textMuted }}>—</span>,
            x.paid ? <span style={{ whiteSpace: "nowrap" }}>{paidOn(x)}</span> : "—", statusCell(x)])} />
      </Card>
    </div>
  );
}
