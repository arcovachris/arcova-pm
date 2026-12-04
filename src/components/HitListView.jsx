import { useState, useMemo } from "react";
import jsPDF from "jspdf";
import { FONT, STATUSES, PRIORITIES } from "../utils/constants";
import { fD, parseDeps, pD } from "../utils/helpers";
import { generateHitList, getTaskRisks } from "../utils/risks";
import { useColors } from "../lib/theme.jsx";

export default function HitListView({ tasks, onTaskClick }) {
  const c = useColors();
  const d = useMemo(() => generateHitList(tasks), [tasks]);
  const [chartMode, setChartMode] = useState("bar"); // 'bar' | 'circle' | 'histogram'
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  // Status breakdown
  const statusCounts = useMemo(() => STATUSES.map((s) => ({ label: s, count: tasks.filter((t) => t.status === s).length })), [tasks]);
  const priorityCounts = useMemo(() => PRIORITIES.map((p) => ({ label: p, count: tasks.filter((t) => t.priority === p && !["Complete", "Canceled"].includes(t.status)).length })), [tasks]);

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
  const taskRow = { padding: "7px 0", borderBottom: `1px solid ${c.borderSubtle}`, fontSize: 13, fontFamily: FONT, display: "flex", justifyContent: "space-between", alignItems: "center" };
  const badge = (color) => ({ fontSize: 10, fontWeight: 600, color, background: color + "15", padding: "2px 8px", borderRadius: 4, fontFamily: FONT, whiteSpace: "nowrap" });
  const thStyle = { padding: "6px 8px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT };
  const tdStyle = { padding: "8px 8px", fontSize: 11, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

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

      {/* Status breakdown — toggleable chart */}
      <div style={{ ...card, marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div style={sectionTitle}>Status Breakdown</div>
          <div style={{ display: "flex", gap: 4, background: c.border, borderRadius: 6, padding: 2 }}>
            {[{ k: "bar", l: "Bar" }, { k: "circle", l: "Circle" }, { k: "histogram", l: "Histogram" }].map(({ k, l }) => (
              <button key={k} onClick={() => setChartMode(k)} style={{
                padding: "3px 10px", borderRadius: 4, border: "none", fontSize: 10, fontWeight: 600, cursor: "pointer", fontFamily: FONT,
                background: chartMode === k ? c.bgCard : "transparent", color: chartMode === k ? c.text : c.textMuted,
                boxShadow: chartMode === k ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
              }}>{l}</button>
            ))}
          </div>
        </div>

        {/* Bar chart */}
        {chartMode === "bar" && (
          <div style={{ display: "flex", borderRadius: 6, overflow: "hidden", height: 24, background: c.borderSubtle }}>
            {statusCounts.filter((s) => s.count > 0).map((s) => {
              const pct = (s.count / tasks.length) * 100;
              const colors = { "Not Started": "#9b9b95", "In Progress": "#3f7186", Blocked: "#c8473f", Complete: "#3f9a5c", Canceled: "#b8b2a7" };
              return (
                <div key={s.label} title={`${s.label}: ${s.count}`} style={{ width: `${pct}%`, background: colors[s.label], display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, color: "#fff", fontFamily: FONT, minWidth: s.count > 0 ? 24 : 0 }}>
                  {pct > 8 ? s.count : ""}
                </div>
              );
            })}
          </div>
        )}

        {/* Circle / donut chart */}
        {chartMode === "circle" && (() => {
          const total = tasks.length || 1;
          const colors = { "Not Started": "#9b9b95", "In Progress": "#3f7186", Blocked: "#c8473f", Complete: "#3f9a5c", Canceled: "#b8b2a7" };
          const r = 60, cx = 70, cy = 70, sw = 14;
          const circumference = 2 * Math.PI * r;
          let offset = 0;
          return (
            <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
              <svg width={140} height={140}>
                {statusCounts.filter((s) => s.count > 0).map((s) => {
                  const pct = s.count / total;
                  const dashLen = pct * circumference;
                  const dashOff = -offset * circumference;
                  offset += pct;
                  return <circle key={s.label} cx={cx} cy={cy} r={r} fill="none" stroke={colors[s.label]} strokeWidth={sw} strokeDasharray={`${dashLen} ${circumference - dashLen}`} strokeDashoffset={dashOff} transform={`rotate(-90 ${cx} ${cy})`} />;
                })}
                <text x={cx} y={cy - 4} textAnchor="middle" style={{ fontSize: 18, fontWeight: 700, fill: c.text, fontFamily: FONT }}>{total}</text>
                <text x={cx} y={cy + 12} textAnchor="middle" style={{ fontSize: 9, fill: c.textMuted, fontFamily: FONT }}>tasks</text>
              </svg>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {statusCounts.map((s) => (
                  <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontFamily: FONT, color: c.textSecondary }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: colors[s.label], flexShrink: 0 }} />
                    {s.label}: <span style={{ fontWeight: 600, color: c.text }}>{s.count}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Histogram (vertical bars) */}
        {chartMode === "histogram" && (() => {
          const maxH = 100; // max bar height in px
          const max = Math.max(...statusCounts.map((s) => s.count), 1);
          const colors = { "Not Started": "#9b9b95", "In Progress": "#3f7186", Blocked: "#c8473f", Complete: "#3f9a5c", Canceled: "#b8b2a7" };
          return (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 12, height: maxH + 40, paddingTop: 20 }}>
              {statusCounts.map((s) => {
                const barH = s.count > 0 ? Math.max((s.count / max) * maxH, 4) : 0;
                return (
                  <div key={s.label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 4 }}>{s.count}</div>
                    <div style={{ width: "100%", height: barH, background: colors[s.label], borderRadius: "4px 4px 0 0", transition: "height 0.3s ease" }} />
                    <div style={{ fontSize: 9, color: c.textMuted, fontFamily: FONT, textAlign: "center", whiteSpace: "nowrap", marginTop: 6 }}>{s.label}</div>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Legend (for bar mode) */}
        {chartMode === "bar" && (
          <div style={{ display: "flex", gap: 16, marginTop: 10, flexWrap: "wrap" }}>
            {statusCounts.map((s) => {
              const colors = { "Not Started": "#9b9b95", "In Progress": "#3f7186", Blocked: "#c8473f", Complete: "#3f9a5c", Canceled: "#b8b2a7" };
              return (
                <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontFamily: FONT, color: c.textSecondary }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: colors[s.label] }} />
                  {s.label}: {s.count}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Main sections grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
        {/* Overdue */}
        <div style={card}>
          <div style={{ ...sectionTitle, color: "#ef4444" }}>Overdue ({d.overdue.length})</div>
          {d.overdue.length === 0 ? (
            <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div>
          ) : (
            <div style={{ borderRadius: 6, border: `1px solid ${c.border}`, overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "68px 1fr 80px 1fr", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                <div style={thStyle}>Due</div><div style={thStyle}>Description</div><div style={thStyle}>Assignee</div><div style={thStyle}>Dependencies</div>
              </div>
              {d.overdue.map((t, i) => {
                const depIds = parseDeps(t.deps);
                const deps = depIds.map((id) => tasks.find((x) => x.id === id)).filter(Boolean);
                return (
                  <div key={i} onClick={() => onTaskClick && onTaskClick(t)} style={{ display: "grid", gridTemplateColumns: "68px 1fr 80px 1fr", borderBottom: i < d.overdue.length - 1 ? `1px solid ${c.borderSubtle}` : "none", cursor: "pointer" }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                    <div style={tdStyle}><span style={badge("#ef4444")}>{fD(t.due)}</span></div>
                    <div style={{ ...tdStyle, color: c.text, fontWeight: 500 }}>{t.title}</div>
                    <div style={{ ...tdStyle, color: c.textMuted }}>{t.owner}</div>
                    <div style={tdStyle}>{deps.length === 0 ? <span style={{ color: c.textMuted }}>—</span> : deps.map((dep, di) => (
                      <span key={di}>{di > 0 && ", "}<button onClick={(e) => { e.stopPropagation(); onTaskClick && onTaskClick(dep); }} style={{ fontSize: 11, color: "#3f7186", background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0 }}>{dep.title}</button></span>
                    ))}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Blocked */}
        <div style={card}>
          <div style={{ ...sectionTitle, color: "#f97316" }}>Blocked ({d.blocked.length})</div>
          {d.blocked.length === 0 ? (
            <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div>
          ) : (
            <div style={{ borderRadius: 6, border: `1px solid ${c.border}`, overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "68px 1fr 80px 1fr", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                <div style={thStyle}>Due</div><div style={thStyle}>Description</div><div style={thStyle}>Assignee</div><div style={thStyle}>Dependencies</div>
              </div>
              {d.blocked.map((t, i) => {
                const depIds = parseDeps(t.deps);
                const deps = depIds.map((id) => tasks.find((x) => x.id === id)).filter(Boolean);
                return (
                  <div key={i} onClick={() => onTaskClick && onTaskClick(t)} style={{ display: "grid", gridTemplateColumns: "68px 1fr 80px 1fr", borderBottom: i < d.blocked.length - 1 ? `1px solid ${c.borderSubtle}` : "none", cursor: "pointer" }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                    <div style={tdStyle}>{t.due ? <span style={badge("#f97316")}>{fD(t.due)}</span> : <span style={{ color: c.textMuted }}>—</span>}</div>
                    <div style={{ ...tdStyle, color: c.text, fontWeight: 500 }}>{t.title}</div>
                    <div style={{ ...tdStyle, color: c.textMuted }}>{t.owner}</div>
                    <div style={tdStyle}>{deps.length === 0 ? <span style={{ color: c.textMuted }}>—</span> : deps.map((dep, di) => (
                      <span key={di}>{di > 0 && ", "}<button onClick={(e) => { e.stopPropagation(); onTaskClick && onTaskClick(dep); }} style={{ fontSize: 11, color: "#3f7186", background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0 }}>{dep.title}</button></span>
                    ))}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* Second row: Due This Week, In Progress, Upcoming Milestones */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 20 }}>
        {/* Due This Week */}
        <div style={card}>
          <div style={{ ...sectionTitle, color: "#3f7186" }}>Due This Week ({d.dueThisWeek.length})</div>
          {d.dueThisWeek.length === 0 ? (
            <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div>
          ) : (
            <div style={{ borderRadius: 6, border: `1px solid ${c.border}`, overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "68px 1fr 80px 1fr", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                <div style={thStyle}>Due</div><div style={thStyle}>Description</div><div style={thStyle}>Assignee</div><div style={thStyle}>Dependencies</div>
              </div>
              {d.dueThisWeek.map((t, i) => {
                const depIds = parseDeps(t.deps);
                const deps = depIds.map((id) => tasks.find((x) => x.id === id)).filter(Boolean);
                return (
                  <div key={i} onClick={() => onTaskClick && onTaskClick(t)} style={{ display: "grid", gridTemplateColumns: "68px 1fr 80px 1fr", borderBottom: i < d.dueThisWeek.length - 1 ? `1px solid ${c.borderSubtle}` : "none", cursor: "pointer" }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                    <div style={tdStyle}><span style={badge("#3f7186")}>{fD(t.due)}</span></div>
                    <div style={{ ...tdStyle, color: c.text, fontWeight: 500 }}>{t.title}</div>
                    <div style={{ ...tdStyle, color: c.textMuted }}>{t.owner}</div>
                    <div style={tdStyle}>{deps.length === 0 ? <span style={{ color: c.textMuted }}>—</span> : deps.map((dep, di) => (
                      <span key={di}>{di > 0 && ", "}<button onClick={(e) => { e.stopPropagation(); onTaskClick && onTaskClick(dep); }} style={{ fontSize: 11, color: "#3f7186", background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0 }}>{dep.title}</button></span>
                    ))}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* In Progress */}
        <div style={card}>
          <div style={{ ...sectionTitle, color: "#22c55e" }}>In Progress ({d.inProgress.length})</div>
          {d.inProgress.length === 0 ? (
            <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div>
          ) : (
            <div style={{ borderRadius: 6, border: `1px solid ${c.border}`, overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "68px 1fr 80px 1fr", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                <div style={thStyle}>Due</div><div style={thStyle}>Description</div><div style={thStyle}>Assignee</div><div style={thStyle}>Dependencies</div>
              </div>
              {d.inProgress.map((t, i) => {
                const depIds = parseDeps(t.deps);
                const deps = depIds.map((id) => tasks.find((x) => x.id === id)).filter(Boolean);
                return (
                  <div key={i} onClick={() => onTaskClick && onTaskClick(t)} style={{ display: "grid", gridTemplateColumns: "68px 1fr 80px 1fr", borderBottom: i < d.inProgress.length - 1 ? `1px solid ${c.borderSubtle}` : "none", cursor: "pointer" }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                    <div style={tdStyle}>{t.due ? <span style={badge("#22c55e")}>{fD(t.due)}</span> : <span style={{ color: c.textMuted }}>—</span>}</div>
                    <div style={{ ...tdStyle, color: c.text, fontWeight: 500 }}>{t.title}</div>
                    <div style={{ ...tdStyle, color: c.textMuted }}>{t.owner}</div>
                    <div style={tdStyle}>{deps.length === 0 ? <span style={{ color: c.textMuted }}>—</span> : deps.map((dep, di) => (
                      <span key={di}>{di > 0 && ", "}<button onClick={(e) => { e.stopPropagation(); onTaskClick && onTaskClick(dep); }} style={{ fontSize: 11, color: "#3f7186", background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0 }}>{dep.title}</button></span>
                    ))}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Upcoming Milestones */}
        <div style={card}>
          <div style={{ ...sectionTitle, color: "#0ea5e9" }}>Upcoming Milestones ({milestones.length})</div>
          {milestones.length === 0 ? (
            <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>No upcoming milestones</div>
          ) : (
            <div style={{ borderRadius: 6, border: `1px solid ${c.border}`, overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "68px 1fr 80px 1fr", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                <div style={thStyle}>Due</div><div style={thStyle}>Description</div><div style={thStyle}>Assignee</div><div style={thStyle}>Dependencies</div>
              </div>
              {milestones.map((t, i) => {
                const depIds = parseDeps(t.deps);
                const deps = depIds.map((id) => tasks.find((x) => x.id === id)).filter(Boolean);
                return (
                  <div key={i} onClick={() => onTaskClick && onTaskClick(t)} style={{ display: "grid", gridTemplateColumns: "68px 1fr 80px 1fr", borderBottom: i < milestones.length - 1 ? `1px solid ${c.borderSubtle}` : "none", cursor: "pointer" }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                    <div style={tdStyle}><span style={badge("#0ea5e9")}>{fD(t.due)}</span></div>
                    <div style={{ ...tdStyle, color: c.text, fontWeight: 500 }}>{t.title}</div>
                    <div style={{ ...tdStyle, color: c.textMuted }}>{t.owner}</div>
                    <div style={tdStyle}>{deps.length === 0 ? <span style={{ color: c.textMuted }}>—</span> : deps.map((dep, di) => (
                      <span key={di}>{di > 0 && ", "}<button onClick={(e) => { e.stopPropagation(); onTaskClick && onTaskClick(dep); }} style={{ fontSize: 11, color: "#3f7186", background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0 }}>{dep.title}</button></span>
                    ))}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
