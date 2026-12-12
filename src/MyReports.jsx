import { useState, useEffect } from "react";
import { loadReports, downloadEvalPdf, grade, pct } from "./agents/perfReports.jsx";

// My Reports — every employee sees here only the performance reviews the CEO sent to them
// (from AI Agents → Employee Performance → 📤 Send). Nothing else from that agent is visible.
export default function MyReports({ user, apiBase, apiKey, ui }) {
  const { Card, Btn, COLORS } = ui;
  const [reports, setReports] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const muted = { fontSize: 12, color: COLORS.textMuted };

  useEffect(() => {
    let alive = true;
    loadReports(apiBase, apiKey, user.id)
      .then(list => { if (alive) setReports(list.sort((a, b) => String(b.periodKey).localeCompare(String(a.periodKey)) || String(b.sentAt).localeCompare(String(a.sentAt)))); })
      .catch(e => { if (alive) { setError("Could not load your reports: " + e.message); setReports([]); } });
    return () => { alive = false; };
  }, [apiBase, apiKey, user.id]);

  async function download(s) {
    setBusy(s._id); setError("");
    try { await downloadEvalPdf([s], `Performance review - ${s.name} - ${s.period}`); }
    catch (e) { setError("Could not make the PDF: " + e.message); }
    setBusy("");
  }

  const chip = (text, color, bg) => <span style={{ display: "inline-block", borderRadius: 12, padding: "2px 8px", fontSize: 12, color, background: bg, marginRight: 4, marginTop: 4, whiteSpace: "nowrap" }}>{text}</span>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, textAlign: "left" }}>
      <Card>
        <h2 style={{ margin: 0, fontSize: 20, color: COLORS.text }}>📄 My Reports</h2>
        <div style={{ ...muted, marginTop: 6 }}>Your performance reviews, sent to you by the CEO. Only you can see your own reviews here.</div>
      </Card>

      {error && <div style={{ padding: "10px 14px", borderRadius: 10, fontSize: 13, background: COLORS.dangerBg, color: COLORS.danger }}>⚠️ {error}</div>}

      {reports == null && <Card><div style={muted}>Loading…</div></Card>}
      {reports && !reports.length && !error && <Card><div style={{ color: COLORS.textMuted, fontSize: 14 }}>No reports yet. When the CEO sends you a performance review, it will appear here.</div></Card>}

      {(reports || []).map(s => {
        const g = grade(s.overall), e = s.evaluation || {};
        return (
          <Card key={s._id}>
            <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 260px" }}>
                <div style={{ fontSize: 17, fontWeight: 700, color: COLORS.text }}>Performance review — {s.period}</div>
                <div style={{ ...muted, marginTop: 3 }}>{s.mode === "year" ? "Yearly" : "Monthly"} · Rank <b>{s.rank}</b> of {s.of} · sent {s.sentAt ? new Date(s.sentAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : ""}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 28, fontWeight: 800, color: g.color, lineHeight: 1 }}>{pct(s.overall)}</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: g.color, marginTop: 3 }}>{g.letter} · {g.text}</div>
              </div>
              <Btn onClick={() => download(s)} disabled={!!busy}>{busy === s._id ? "⏳ Making PDF…" : "⬇ Download PDF"}</Btn>
            </div>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 12 }}>
              <div style={{ flex: "1 1 240px" }}>
                <div style={muted}>📋 Projects · completion <b style={{ color: COLORS.text }}>{pct(s.projectScore)}</b></div>
                {chip(`📋 ${s.assigned} awarded`, "#374151", "#f3f4f6")}{chip(`✅ ${s.completed} completed`, "#15803d", "#dcfce7")}
                {s.open > 0 && chip(`⏳ ${s.open} open`, "#1d4ed8", "#dbeafe")}
                {s.completionCount > 0 && chip(`💵 ${s.completionCount} completed · ৳${(s.completionBonus || 0).toLocaleString()} bonus`, "#7c3aed", "#ede9fe")}
              </div>
              <div style={{ flex: "1 1 240px" }}>
                <div style={muted}>🕘 Attendance · score <b style={{ color: COLORS.text }}>{pct(s.attendanceScore)}</b></div>
                {chip(`✅ ${s.daysOnTime} on time`, "#15803d", "#dcfce7")}{s.daysLate > 0 && chip(`⏰ ${s.daysLate} late`, "#b45309", "#fef3c7")}
                {s.daysAbsent > 0 && chip(`❌ ${s.daysAbsent} absent`, "#b91c1c", "#fee2e2")}{s.daysLeave > 0 && chip(`🌴 ${s.daysLeave} leave`, "#0e7490", "#cffafe")}
              </div>
            </div>
            <div style={{ borderLeft: `4px solid ${g.color}`, paddingLeft: 12, marginTop: 14, fontSize: 14, color: COLORS.text, lineHeight: 1.6 }}>
              {e.summary}
              {e.strengths && <div style={{ marginTop: 6 }}><span style={{ color: "#16a34a", fontWeight: 600 }}>💪 Strengths:</span> {e.strengths}</div>}
              {e.improve && <div style={{ marginTop: 4 }}><span style={{ color: "#d97706", fontWeight: 600 }}>🎯 To improve:</span> {e.improve}</div>}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
