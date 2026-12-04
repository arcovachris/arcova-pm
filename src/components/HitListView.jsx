import { useState, useMemo } from "react";
import jsPDF from "jspdf";
import { FONT, STATUSES, PRIORITIES, STATUS_COLORS } from "../utils/constants";
import { fD, parseDeps, pD } from "../utils/helpers";
import { generateHitList, getTaskRisks } from "../utils/risks";
import { useColors } from "../lib/theme.jsx";

export default function HitListView({ tasks, onTaskClick }) {
  const c = useColors();
  const d = useMemo(() => generateHitList(tasks), [tasks]);
  const [showClosed, setShowClosed] = useState(false);
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  // Status breakdown
  const statusCounts = useMemo(() => STATUSES.map((s) => ({ label: s, count: tasks.filter((t) => t.status === s).length })), [tasks]);

  // Milestones: tasks with due dates coming up, sorted by date
  const milestones = useMemo(() =>
    tasks
      .filter((t) => t.due && !["Complete", "Canceled"].includes(t.status) && t.priority !== "Low" && pD(t.due) >= new Date())
      .sort((a, b) => new Date(a.due) - new Date(b.due))
      .slice(0, 10),
    [tasks]
  );

  const riskyTasks = useMemo(() =>
    tasks.filter((t) => getTaskRisks(t, tasks).some((r) => ["overdue", "stale", "stalled", "blocked", "dep"].includes(r.type))),
    [tasks]
  );

  const completionPct = tasks.length ? Math.round((d.totalDone / tasks.length) * 100) : 0;

  // ── PDF Export ──
  const exportPdf = () => {
    const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "letter" });
    const W = 612, M = 48;
    const cw = W - M * 2; // content width
    let y = M;

    const addText = (text, size, color, weight, maxW) => {
      pdf.setFontSize(size);
      pdf.setTextColor(color);
      if (weight === "bold") pdf.setFont("helvetica", "bold");
      else pdf.setFont("helvetica", "normal");
      const lines = pdf.splitTextToSize(text, maxW || cw);
      lines.forEach((line) => {
        if (y > 720) { pdf.addPage(); y = M; }
        pdf.text(line, M, y);
        y += size * 1.4;
      });
    };

    const addLine = () => { y += 4; pdf.setDrawColor(230); pdf.line(M, y, W - M, y); y += 10; };

    // Header
    addText("PROJECT HQ \u2014 STATUS REPORT", 18, "#1d2733", "bold");
    y += 2;
    addText(today, 10, "#5c6670", "normal");
    y += 8;
    addLine();

    // Summary stats
    addText("SUMMARY", 11, "#5c6670", "bold");
    y += 4;
    const stats = [
      `Total Tasks: ${tasks.length}`,
      `Active: ${d.totalActive}  |  Done: ${d.totalDone}  (${completionPct}%)`,
      `Overdue: ${d.overdue.length}  |  Blocked: ${d.blocked.length}  |  At Risk: ${riskyTasks.length}`,
    ];
    stats.forEach((s) => addText(s, 10, "#1d2733", "normal"));
    y += 6;
    addLine();

    // Status breakdown
    addText("STATUS BREAKDOWN", 11, "#5c6670", "bold");
    y += 4;
    statusCounts.forEach((s) => addText(`${s.label}: ${s.count}`, 10, "#1d2733", "normal"));
    y += 6;
    addLine();

    // Section helper
    const addSection = (title, items, showDue) => {
      if (!items.length) return;
      addText(title.toUpperCase() + ` (${items.length})`, 11, "#5c6670", "bold");
      y += 4;
      items.forEach((t) => {
        const line = `\u2022 ${t.title}  \u2014  ${t.owner}${showDue && t.due ? `  (${fD(t.due)})` : ""}`;
        addText(line, 9, "#334155", "normal");
      });
      y += 8;
    };

    addSection("Overdue", d.overdue, true);
    addSection("Due This Week", d.dueThisWeek, true);
    addSection("Blocked", d.blocked, false);
    addSection("In Progress", d.inProgress, true);
    addSection("Stale (7+ days)", d.stale, false);

    addLine();

    // Upcoming milestones
    if (milestones.length) {
      addText("UPCOMING MILESTONES", 11, "#5c6670", "bold");
      y += 4;
      milestones.forEach((t) => {
        const overdue = t.due && pD(t.due) < new Date();
        addText(`\u2022 ${fD(t.due)}  \u2014  ${t.title}  (${t.owner})${overdue ? "  OVERDUE" : ""}`, 9, overdue ? "#ef4444" : "#334155", "normal");
      });
      y += 8;
    }

    // Footer
    y = 760;
    pdf.setFontSize(8);
    pdf.setTextColor("#94a3b8");
    pdf.setFont("helvetica", "normal");
    pdf.text(`Generated ${new Date().toLocaleString()}  \u2014  PROJECT HQ  \u2014  Confidential`, M, y);

    pdf.save(`project-hq-status-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  // ── Clipboard ──
  const copyToClipboard = () => {
    const txt = [
      `PROJECT HQ HIT LIST \u2014 ${today}`,
      `\nActive: ${d.totalActive} | Done: ${d.totalDone} | Overdue: ${d.overdue.length} | Blocked: ${d.blocked.length}`,
      d.overdue.length ? `\nOVERDUE:\n${d.overdue.map((t) => `  - ${t.title} (${t.owner}, due ${fD(t.due)})`).join("\n")}` : "",
      d.dueThisWeek.length ? `\nDUE THIS WEEK:\n${d.dueThisWeek.map((t) => `  - ${t.title} (${t.owner}, due ${fD(t.due)})`).join("\n")}` : "",
      d.blocked.length ? `\nBLOCKED:\n${d.blocked.map((t) => `  - ${t.title} (${t.owner})`).join("\n")}` : "",
      d.inProgress.length ? `\nIN PROGRESS:\n${d.inProgress.map((t) => `  - ${t.title} (${t.owner})`).join("\n")}` : "",
    ].filter(Boolean).join("\n");
    navigator.clipboard.writeText(txt);
  };

  // ── Styles ──
  const card = { background: c.bgCard, borderRadius: 10, border: `1px solid ${c.border}`, padding: 20 };
  const sectionTitle = { fontSize: 11, fontWeight: 700, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, marginBottom: 10 };

  return (
    <div>
      {/* Page header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: c.text, fontFamily: FONT }}>Hit List</h2>
          <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>{today}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={copyToClipboard} style={{ padding: "8px 16px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
            Copy
          </button>
          <button onClick={exportPdf} style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: c.accent, color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
            Export PDF
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))", gap: 10, marginBottom: 20 }}>
        {[
          { l: "Total", v: tasks.length, c: "#5c6670" },
          { l: "Active", v: d.totalActive, c: "#3f7186" },
          { l: "Complete", v: d.totalDone, c: "#22c55e" },
          { l: "Overdue", v: d.overdue.length, c: "#ef4444" },
          { l: "Blocked", v: d.blocked.length, c: "#a855f7" },
          { l: "At Risk", v: riskyTasks.length, c: "#f97316" },
          { l: "Completion", v: `${completionPct}%`, c: completionPct >= 50 ? "#22c55e" : "#eab308" },
        ].map((s) => (
          <div key={s.l} style={{ ...card, textAlign: "center", padding: "14px 10px" }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: s.c, fontFamily: FONT }}>{s.v}</div>
            <div style={{ fontSize: 10, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT, marginTop: 2 }}>{s.l}</div>
          </div>
        ))}
      </div>

      {/* Status breakdown: bar chart */}
      <div style={{ ...card, marginBottom: 20 }}>
        <div style={sectionTitle}>Status Breakdown</div>
        {(() => {
          const maxH = 110;
          const max = Math.max(...statusCounts.map((s) => s.count), 1);
          const colors = { "Not Started": "#9b9b95", "In Progress": "#3f7186", Blocked: "#c8473f", Complete: "#3f9a5c", Canceled: "#b8b2a7" };
          return (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: maxH + 44, paddingTop: 8, borderBottom: `1px solid ${c.border}` }}>
              {statusCounts.map((s) => {
                const barH = s.count > 0 ? Math.max((s.count / max) * maxH, 4) : 0;
                return (
                  <div key={s.label} title={`${s.label}: ${s.count}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 4 }}>{s.count}</div>
                    <div style={{ width: "100%", maxWidth: 72, height: barH, background: colors[s.label], borderRadius: "4px 4px 0 0", transition: "height 0.3s ease" }} />
                  </div>
                );
              })}
            </div>
          );
        })()}
        <div style={{ display: "flex", gap: 14, marginTop: 6 }}>
          {statusCounts.map((s) => (
            <div key={s.label} style={{ flex: 1, fontSize: 11, color: c.textSecondary, fontFamily: FONT, textAlign: "center" }}>{s.label}</div>
          ))}
        </div>
      </div>

      {/* One combined list across all projects */}
      {(() => {
        const closed = (t) => ["Complete", "Canceled"].includes(t.status);
        const rows = tasks
          .filter((t) => showClosed || !closed(t))
          .sort((a, b) => {
            const ao = a.due && !closed(a) && pD(a.due) < new Date() ? 0 : 1;
            const bo = b.due && !closed(b) && pD(b.due) < new Date() ? 0 : 1;
            return ao - bo || (a.due || "9999").localeCompare(b.due || "9999");
          });
        const closedCount = tasks.filter(closed).length;
        const cols = "118px 76px minmax(200px, 2.2fr) 110px minmax(140px, 1.4fr)";
        const th = { padding: "8px 10px", fontSize: 10, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", letterSpacing: "0.06em", fontFamily: FONT };
        const td = { padding: "10px 10px", fontSize: 12, fontFamily: FONT, minWidth: 0, display: "flex", alignItems: "center" };
        const clip = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
        return (
          <div style={{ ...card, padding: 0, marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 16px 10px" }}>
              <div style={{ ...sectionTitle, marginBottom: 0, color: c.text }}>All tasks ({rows.length})</div>
              {closedCount > 0 && (
                <button onClick={() => setShowClosed((v) => !v)} style={{ fontSize: 11, fontWeight: 600, color: c.textSecondary, background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>
                  {showClosed ? "Hide completed" : `Show completed (${closedCount})`}
                </button>
              )}
            </div>
            <div style={{ overflowX: "auto" }}>
              <div style={{ minWidth: 760 }}>
                <div style={{ display: "grid", gridTemplateColumns: cols, background: c.bgCardHover, borderTop: `1px solid ${c.border}`, borderBottom: `1px solid ${c.border}` }}>
                  <div style={th}>Status</div><div style={th}>Due</div><div style={th}>Description</div><div style={th}>Assignee</div><div style={th}>Dependencies</div>
                </div>
                {rows.length === 0 && <div style={{ padding: "18px 16px", fontSize: 12.5, color: c.textMuted, fontFamily: FONT }}>No open tasks.</div>}
                {rows.map((t, i) => {
                  const st = STATUS_COLORS[t.status] || {};
                  const overdue = t.due && !closed(t) && pD(t.due) < new Date();
                  const deps = parseDeps(t.deps).map((id) => tasks.find((x) => x.id === id)).filter(Boolean);
                  const waiting = deps.some((x) => !closed(x));
                  return (
                    <div key={t.id} onClick={() => onTaskClick && onTaskClick(t)} style={{ display: "grid", gridTemplateColumns: cols, alignItems: "center", borderBottom: i < rows.length - 1 ? `1px solid ${c.borderSubtle}` : "none", cursor: "pointer" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                      <div style={td}><span style={{ fontSize: 11, fontWeight: 600, color: st.text || c.textMuted, background: st.bg || c.badgeBg, padding: "3px 9px", borderRadius: 999, whiteSpace: "nowrap" }}>{t.status}</span></div>
                      <div style={{ ...td, color: overdue ? "#ef4444" : c.textSecondary, fontWeight: overdue ? 600 : 400, whiteSpace: "nowrap" }}>{t.due ? fD(t.due) : "\u2014"}</div>
                      <div style={{ ...td, flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: 2 }}>
                        <div style={{ ...clip, maxWidth: "100%", color: c.text, fontWeight: 600, textDecoration: t.status === "Complete" ? "line-through" : "none" }}>{t.title}</div>
                        {t.notes && <div style={{ ...clip, maxWidth: "100%", fontSize: 11.5, color: c.textMuted }}>{t.notes}</div>}
                      </div>
                      <div style={{ ...td, ...clip, color: c.textSecondary }}>{t.owner}</div>
                      <div style={{ ...td, flexWrap: "wrap", gap: "2px 6px" }}>
                        {deps.length === 0 ? <span style={{ color: c.textMuted }}>{"\u2014"}</span> : deps.map((dep) => (
                          <button key={dep.id} onClick={(e) => { e.stopPropagation(); onTaskClick && onTaskClick(dep); }} style={{ fontSize: 11.5, color: closed(dep) ? c.textMuted : waiting ? "#b4382f" : "#3f7186", background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0, textDecoration: closed(dep) ? "line-through" : "none" }}>{dep.title}</button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
}
