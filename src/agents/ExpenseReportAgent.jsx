import { useState, useMemo } from "react";
import { fmtMoney, thisMonth, monthRange, monthLabel, inMonth, downloadCsv, openPdfReport, htmlTable, StatTile, DataTable, field as fieldStyle } from "./agentKit.jsx";

// Expense Report — monthly expenses of all employees, from the Expenses tab ledger,
// plus each employee's lunch cost for the month (Expenses → Lunch).
// "debit" rows are money spent; "credit" rows are balance given to the employee.
// Lunch cost = each lunch the person marked × that day's rate (same as the Lunch page's monthly summary);
// guest lunches are shown for the person who ordered them.

export default function ExpenseReportAgent({ users = [], expenses = [], lunchMarks = [], lunchRates = [], lunchGuests = [], month: monthProp, setMonth: setMonthProp, ui }) {
  const { Card, Btn, COLORS } = ui;
  const [ownMonth, setOwnMonth] = useState(thisMonth());
  const month = monthProp || ownMonth, setMonth = setMonthProp || setOwnMonth;
  const [who, setWho] = useState("all");
  const field = fieldStyle(COLORS);
  const muted = { fontSize: 12, color: COLORS.textMuted };
  const h3 = { margin: "0 0 10px", fontSize: 16, color: COLORS.text };

  const nameOf = useMemo(() => {
    const m = {}; users.forEach(u => { m[u.id] = u.name; }); return (id) => m[id] || `User #${id}`;
  }, [users]);

  const r = useMemo(() => {
    const { start } = monthRange(month);
    const pool = expenses.filter(e => who === "all" || String(e.user_id) === String(who));
    const rows = pool.filter(e => inMonth(e.date, month)).sort((a, b) => String(a.date).localeCompare(String(b.date)) || Number(a.id) - Number(b.id));
    const amt = (e) => Number(e.amount) || 0;
    const people = {};
    pool.forEach(e => {
      const p = people[e.user_id] || (people[e.user_id] = { id: e.user_id, opening: 0, added: 0, spent: 0 });
      const d = String(e.date || "").slice(0, 10);
      if (d && d < start) p.opening += e.type === "credit" ? amt(e) : -amt(e);
    });
    rows.forEach(e => { const p = people[e.user_id]; if (e.type === "credit") p.added += amt(e); else p.spent += amt(e); });
    const perPerson = Object.values(people)
      .map(p => ({ ...p, closing: p.opening + p.added - p.spent }))
      .filter(p => p.added || p.spent || p.opening)
      .sort((a, b) => b.spent - a.spent);
    const cats = {};
    rows.filter(e => e.type !== "credit").forEach(e => { const c = e.category || "General"; cats[c] = (cats[c] || 0) + amt(e); });
    const byCat = Object.entries(cats).sort((a, b) => b[1] - a[1]);
    const spent = rows.filter(e => e.type !== "credit").reduce((s, e) => s + amt(e), 0);
    const added = rows.filter(e => e.type === "credit").reduce((s, e) => s + amt(e), 0);
    // ── Lunch for this month ──
    const rateOf = {}; (lunchRates || []).forEach(x => { if (x.id) rateOf[String(x.id)] = Number(x.rate) || 0; });
    const seen = new Set(), lunch = {};
    (lunchMarks || []).forEach(m => {
      const d = String(m.date || "").slice(0, 10), k = `${Number(m.user_id)}|${d}`;
      if (!inMonth(d, month) || seen.has(k)) return; seen.add(k);
      if (who !== "all" && String(m.user_id) !== String(who)) return;
      const p = lunch[m.user_id] || (lunch[m.user_id] = { count: 0, cost: 0, guests: 0, guestCost: 0 });
      p.count++; p.cost += rateOf[d] || 0;
    });
    (lunchGuests || []).forEach(g => {
      const d = String(g.date || "").slice(0, 10);
      if (!inMonth(d, month) || (who !== "all" && String(g.ordered_by) !== String(who))) return;
      const p = lunch[g.ordered_by] || (lunch[g.ordered_by] = { count: 0, cost: 0, guests: 0, guestCost: 0 });
      const n = Number(g.guest_count) || 0; p.guests += n; p.guestCost += n * (rateOf[d] || 0);
    });
    // Everyone with expenses or lunch this month, in one list.
    const ids = new Set([...perPerson.map(p => String(p.id)), ...Object.keys(lunch).map(String)]);
    const blank = { opening: 0, added: 0, spent: 0, closing: 0 };
    const merged = [...ids].map(id => {
      const p = perPerson.find(x => String(x.id) === id) || { ...blank, id };
      const l = lunch[id] || { count: 0, cost: 0, guests: 0, guestCost: 0 };
      return { ...p, lunches: l.count, lunchCost: l.cost, guests: l.guests, guestCost: l.guestCost, total: p.spent + l.cost + l.guestCost };
    }).sort((a, b) => b.total - a.total);
    const lunchCost = merged.reduce((t, p) => t + p.lunchCost + p.guestCost, 0);
    const lunchCount = merged.reduce((t, p) => t + p.lunches + p.guests, 0);
    return { rows, perPerson: merged, byCat, spent, added, spenders: perPerson.filter(p => p.spent > 0).length, lunchCost, lunchCount };
  }, [expenses, month, who, lunchMarks, lunchRates, lunchGuests]);

  const lunchCell = (p) => p.lunches || p.guests ? `${fmtMoney(p.lunchCost + p.guestCost)} (${p.lunches} lunch${p.lunches === 1 ? "" : "es"}${p.guests ? ` + ${p.guests} guest` : ""})` : "—";

  const label = monthLabel(month);
  const whoName = who === "all" ? "All employees" : nameOf(who);
  const detailRows = r.rows.map(e => [String(e.date).slice(0, 10), nameOf(e.user_id), e.type === "credit" ? "Balance added" : "Spent", e.category || "General", e.note || "", Number(e.amount) || 0]);

  const exportCsv = () => downloadCsv(`expense-report-${month}.csv`, ["Date", "Employee", "Type", "Category", "Note", "Amount (BDT)"],
    [...detailRows, ...r.perPerson.filter(p => p.lunches || p.guests).map(p => [month, nameOf(p.id), "Lunch", "Lunch",
      `${p.lunches} lunches${p.guests ? ` + ${p.guests} guest lunches` : ""}`, Math.round(p.lunchCost + p.guestCost)])]);
  const exportPdf = () => openPdfReport({
    title: `Expense Report — ${label}`,
    subtitle: whoName,
    filename: `Expense Report - ${label}.pdf`,
    tiles: [{ label: "Total spent", value: fmtMoney(r.spent) }, { label: "🍱 Lunch cost", value: `${fmtMoney(r.lunchCost)} (${r.lunchCount})` }, { label: "Balance added", value: fmtMoney(r.added) }, { label: "Entries", value: r.rows.length }],
    sections: [
      { heading: "By employee", note: "Lunch = lunches the person marked × each day's rate; guest lunches count for the person who ordered them.",
        html: htmlTable(["Employee", "Opening balance", "Balance added", "Spent", "Closing balance", "🍱 Lunch", "Spent + lunch"],
          r.perPerson.map(p => [nameOf(p.id), fmtMoney(p.opening), fmtMoney(p.added), fmtMoney(p.spent), fmtMoney(p.closing), lunchCell(p), fmtMoney(p.total)]), [1, 2, 3, 4, 5, 6]) },
      { heading: "Spending by category", html: htmlTable(["Category", "Spent", "Share"], r.byCat.map(([c, v]) => [c, fmtMoney(v), r.spent ? `${Math.round(v / r.spent * 100)}%` : "—"]), [1, 2]) },
      { heading: "All entries", html: htmlTable(["Date", "Employee", "Type", "Category", "Note", "Amount"], detailRows.map(d => [...d.slice(0, 5), fmtMoney(d[5])]), [5]) },
    ],
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, textAlign: "left" }}>
      <Card>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div><div style={muted}>Month</div><input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} style={{ ...field, marginTop: 6 }} /></div>
          <div><div style={muted}>Employee</div>
            <select value={who} onChange={e => setWho(e.target.value)} style={{ ...field, marginTop: 6, minWidth: 200 }}>
              <option value="all">All employees</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }} />
          <Btn variant="ghost" onClick={exportCsv}>⬇ CSV</Btn>
          <Btn onClick={exportPdf}>⬇ PDF</Btn>
        </div>
      </Card>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <StatTile COLORS={COLORS} label={`Total spent · ${label}`} value={fmtMoney(r.spent)} color={COLORS.danger} />
        <StatTile COLORS={COLORS} label={`🍱 Lunch cost · ${r.lunchCount} lunches`} value={fmtMoney(r.lunchCost)} color="#ea580c" />
        <StatTile COLORS={COLORS} label="Balance added" value={fmtMoney(r.added)} color={COLORS.success} />
        <StatTile COLORS={COLORS} label="Entries" value={r.rows.length} />
      </div>

      <Card>
        <h3 style={h3}>By employee</h3>
        <DataTable COLORS={COLORS} rightCols={[1, 2, 3, 4, 5, 6]} minWidth={900}
          headers={["Employee", "Opening balance", "Balance added", "Spent", "Closing balance", "🍱 Lunch", "Spent + lunch"]}
          rows={r.perPerson.map(p => [nameOf(p.id), fmtMoney(p.opening), fmtMoney(p.added), fmtMoney(p.spent), fmtMoney(p.closing),
            p.lunches || p.guests ? <span><b>{fmtMoney(p.lunchCost + p.guestCost)}</b><div style={muted}>{p.lunches} lunch{p.lunches === 1 ? "" : "es"}{p.guests ? ` + ${p.guests} guest` : ""}</div></span> : "—",
            <b>{fmtMoney(p.total)}</b>])} />
        <div style={{ ...muted, marginTop: 8 }}>🍱 Lunch = lunches the person marked × each day's rate (same as Expenses → Lunch → Monthly Lunch Summary). Guest lunches count for the person who ordered them.</div>
      </Card>

      <Card>
        <h3 style={h3}>Spending by category</h3>
        {r.byCat.length === 0 ? <div style={muted}>No spending this month.</div> : r.byCat.map(([c, v]) => (
          <div key={c} style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: COLORS.text }}><span>{c}</span><b>{fmtMoney(v)}</b></div>
            <div style={{ height: 8, background: COLORS.border, borderRadius: 4, marginTop: 4 }}>
              <div style={{ width: `${r.spent ? Math.max(2, v / r.spent * 100) : 0}%`, height: 8, background: COLORS.primary, borderRadius: 4 }} />
            </div>
          </div>
        ))}
      </Card>

      <Card>
        <h3 style={h3}>All entries ({r.rows.length})</h3>
        <DataTable COLORS={COLORS} rightCols={[5]} minWidth={760}
          headers={["Date", "Employee", "Type", "Category", "Note", "Amount"]}
          rows={detailRows.map(d => [...d.slice(0, 5), fmtMoney(d[5])])} />
      </Card>
    </div>
  );
}
