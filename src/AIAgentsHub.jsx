import { useState } from "react";
import EmailOutreachAgent from "./AIAgentTab.jsx";
import VendorFinderAgent from "./agents/VendorFinderAgent.jsx";
import SalaryExpenseAgent from "./agents/SalaryExpenseAgent.jsx";
import ProfitLossAgent from "./agents/ProfitLossAgent.jsx";
import EmployeePerformanceAgent from "./agents/EmployeePerformanceAgent.jsx";

// AI Agents tab: pick an agent by name. Each agent only shows for the roles allowed to use it.
const AGENTS = [
  { id: "vendor",   icon: "🔎", name: "Vendor Finder",  desc: "Find suppliers for a product in any country", roles: "all" },
  { id: "outreach", icon: "📧", name: "Email Outreach", desc: "Email your template + PDF to chosen contacts", roles: "all" },
  { id: "salexp",   icon: "💼", name: "Salary & Expense Report", desc: "Salaries paid, expenses and lunch cost each month", roles: ["ceo"] },
  { id: "pnl",      icon: "📊", name: "Profit & Loss",  desc: "Income, cost and profit of each project",     roles: ["ceo"] },
  { id: "perf",     icon: "🏆", name: "Employee Performance", desc: "Monthly & yearly ranking from tenders and attendance", roles: ["ceo"] },
];

// roles: "all" = every logged-in employee; otherwise only the listed roles.
const allowed = (a, role) => a.roles === "all" || a.roles.includes(String(role || "").toLowerCase());
export const canUseAIAgents = (role) => AGENTS.some(a => allowed(a, role));

export default function AIAgentsHub({ user, users, expenses, lunchMarks, lunchRates, lunchGuests, tasks, attendance, leaves, profiles, officeConfig, helpers = {}, apiBase, apiKey, ui }) {
  const { COLORS } = ui;
  const mine = AGENTS.filter(a => allowed(a, user.role));
  const [active, setActive] = useState(mine[0]?.id);
  const [opened, setOpened] = useState(() => new Set(mine[0] ? [mine[0].id] : []));
  const [handoff, setHandoff] = useState(null);

  const open = (id) => { setActive(id); setOpened(s => new Set(s).add(id)); };
  const sendToOutreach = (data) => { setHandoff({ ...data, ts: Date.now() }); open("outreach"); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const current = mine.find(a => a.id === active);
  const common = { user, apiBase, apiKey, ui };

  return (
    <div style={{ padding: "20px 20px 110px", display: "flex", flexDirection: "column", gap: 16, maxWidth: 1200 }}>
      <div style={{ textAlign: "left" }}>
        <h2 style={{ margin: 0, color: COLORS.text, fontSize: 22 }}>🤖 AI Agents</h2>
        <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>Choose an agent. Every agent works only when you click its button.</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
        {mine.map(a => {
          const on = a.id === active;
          return (
            <button key={a.id} onClick={() => open(a.id)}
              style={{ textAlign: "left", padding: "12px 14px", borderRadius: 12, cursor: "pointer", fontFamily: "inherit",
                       border: `1px solid ${on ? COLORS.primary : COLORS.border}`, background: on ? COLORS.primaryBg : COLORS.card }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: on ? COLORS.primary : COLORS.text }}>{a.icon} {a.name}</div>
              <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 4 }}>{a.desc}</div>
            </button>
          );
        })}
      </div>

      {current && <h3 style={{ margin: "6px 0 0", fontSize: 18, color: COLORS.text, textAlign: "left" }}>{current.icon} {current.name}</h3>}

      {/* Agents stay mounted once opened, so switching between them keeps your work. */}
      {opened.has("vendor") && <div style={{ display: active === "vendor" ? "block" : "none" }}><VendorFinderAgent {...common} onHandoff={sendToOutreach} /></div>}
      {opened.has("outreach") && <div style={{ display: active === "outreach" ? "block" : "none" }}><EmailOutreachAgent {...common} handoff={handoff} /></div>}
      {opened.has("salexp") && <div style={{ display: active === "salexp" ? "block" : "none" }}><SalaryExpenseAgent users={users} profiles={profiles} tasks={tasks} expenses={expenses} lunchMarks={lunchMarks} lunchRates={lunchRates} lunchGuests={lunchGuests} apiBase={apiBase} apiKey={apiKey} ui={ui} /></div>}
      {opened.has("perf") && <div style={{ display: active === "perf" ? "block" : "none" }}><EmployeePerformanceAgent {...common} users={users} tasks={tasks} attendance={attendance} leaves={leaves} profiles={profiles} officeConfig={officeConfig} getStats={helpers.getUserMonthlyStats} /></div>}
      {opened.has("pnl") && <div style={{ display: active === "pnl" ? "block" : "none" }}><ProfitLossAgent user={user} users={users} tasks={tasks} apiBase={apiBase} apiKey={apiKey} ui={ui} /></div>}
    </div>
  );
}
