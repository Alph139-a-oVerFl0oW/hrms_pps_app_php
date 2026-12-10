import { useState } from "react";
import { thisMonth, monthLabel } from "./agentKit.jsx";
import SalaryReportAgent from "./SalaryReportAgent.jsx";
import ExpenseReportAgent from "./ExpenseReportAgent.jsx";

// Salary & Expense Report — one agent with two views that share the same month.
export default function SalaryExpenseAgent({ users = [], profiles = [], tasks = [], expenses = [], lunchMarks = [], lunchRates = [], lunchGuests = [], apiBase, apiKey, ui }) {
  const { COLORS } = ui;
  const [view, setView] = useState("salary");
  const [month, setMonth] = useState(thisMonth());
  const tab = (on) => ({ padding: "9px 18px", border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 700,
    background: on ? COLORS.text : "transparent", color: on ? COLORS.card : COLORS.text });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, textAlign: "left" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "inline-flex", border: `1px solid ${COLORS.border}`, borderRadius: 10, overflow: "hidden", background: COLORS.card }}>
          <button style={tab(view === "salary")} onClick={() => setView("salary")}>💰 Salary</button>
          <button style={{ ...tab(view === "expense"), borderLeft: `1px solid ${COLORS.border}` }} onClick={() => setView("expense")}>🧾 Expenses & lunch</button>
        </div>
        <span style={{ fontSize: 13, color: COLORS.textMuted }}>{monthLabel(month)} — the month is shared by both views.</span>
      </div>
      <div style={{ display: view === "salary" ? "block" : "none" }}>
        <SalaryReportAgent users={users} profiles={profiles} tasks={tasks} apiBase={apiBase} apiKey={apiKey} month={month} setMonth={setMonth} ui={ui} />
      </div>
      <div style={{ display: view === "expense" ? "block" : "none" }}>
        <ExpenseReportAgent users={users} expenses={expenses} lunchMarks={lunchMarks} lunchRates={lunchRates} lunchGuests={lunchGuests} month={month} setMonth={setMonth} ui={ui} />
      </div>
    </div>
  );
}
