import { useState, useRef, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { STATUSES, PRIORITIES, DEFAULT_PHASES, FONT, FONT_MONO } from "../utils/constants";
import { useProjectTeam } from "../lib/projectTeam";
import { uid } from "../utils/helpers";
import { useColors } from "../lib/theme.jsx";
import { useAudioRecorder } from "../hooks/useAudioRecorder";
import { transcribeAudio } from "../utils/transcribe";
import { callClaude } from "../lib/api";
import { jsPDF } from "jspdf";

async function processTranscript(text) {
  const res = await callClaude({
      model: "claude-sonnet-4-5", max_tokens: 16000,
      system: `Extract structured data from meeting transcripts for Arcova PM project management. Team: C. Contreras, B. Williams (developer). Return ONLY valid JSON with: "executiveSummary" (string — 2-4 sentence high-level summary of the meeting: what was discussed, what was decided, what the outcomes were), "keyTalkingPoints" (array of strings — the main topics/themes discussed, each 1 sentence), "tasks" (title, owner [short names like C. Contreras], priority [Critical/High/Normal/Low], phase [default "Phase 0: Pre-Build"], notes, due [YYYY-MM-DD or null]), "decisions" (decision [description only], madeBy [person name], date [YYYY-MM-DD or null], notes), "risks" (risk [description], severity [Critical/High/Medium/Low], likelihood [High/Medium/Low], impact [High/Medium/Low], notes), "opportunities" (opportunity [description], value [why this is an opportunity — quantifiable impact, revenue potential, strategic advantage, or measurable benefit], notes). No markdown fences.`,
      messages: [{ role: "user", content: `Extract executive summary, key talking points, action items, decisions, risks, and opportunities:\n\n${text}` }],
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Anthropic API ${res.status}`);
  if (!Array.isArray(data.content)) throw new Error("Unexpected API response shape");
  const raw = data.content.map((c) => c.text || "").join("");
  if (data.stop_reason === "max_tokens") throw new Error("Response truncated (max_tokens). Try a shorter transcript or increase the limit.");
  const cleaned = raw.replace(/```json|```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("Model returned non-JSON output");
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new Error("Model returned non-JSON output");
  }
}

const STEPS = ["Upload", "Review", "Edit & Assign"];

function StepIndicator({ current, c }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 28 }}>
      {STEPS.map((label, i) => {
        const done = i < current; const active = i === current;
        return (
          <div key={label} style={{ display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: "50%", background: done ? "#22c55e" : active ? c.accentBlue : (c.bg === "#0a0a0a" ? "#333333" : "#e2e8f0"), color: done || active ? "#fff" : (c.bg === "#0a0a0a" ? "#cccccc" : "#94a3b8"), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, fontFamily: FONT }}>{done ? "\u2713" : i + 1}</div>
              <span style={{ fontSize: 13, fontWeight: active ? 700 : 500, color: active ? c.text : done ? "#22c55e" : c.textMuted, fontFamily: FONT }}>{label}</span>
            </div>
            {i < STEPS.length - 1 && <div style={{ width: 40, height: 2, background: done ? "#22c55e" : c.border, margin: "0 12px", borderRadius: 1 }} />}
          </div>
        );
      })}
    </div>
  );
}

function TaskEditModal({ task, onSave, onClose, projectId, projectPhases }) {
  const c = useColors();
  const { team } = useProjectTeam(projectId);
  const PHASES = Array.isArray(projectPhases) && projectPhases.length > 0 ? projectPhases : DEFAULT_PHASES;
  const [form, setForm] = useState(task);
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const L = ({ children }) => <label style={{ fontSize: 10, fontWeight: 600, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT }}>{children}</label>;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: 20 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: c.bgCard, borderRadius: 12, padding: 24, width: "100%", maxWidth: 480, boxShadow: "0 25px 50px rgba(0,0,0,0.15)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: c.text, fontFamily: FONT }}>Edit Task</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: c.textMuted }}>&times;</button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div><L>Title</L><input value={form.title} onChange={(e) => set("title", e.target.value)} style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, marginTop: 4, boxSizing: "border-box" }} /></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div><L>Assignee</L><select value={form.owner} onChange={(e) => set("owner", e.target.value)} style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, background: c.bgCard, marginTop: 4 }}>{team.map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
            <div><L>Priority</L><select value={form.priority} onChange={(e) => set("priority", e.target.value)} style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, background: c.bgCard, marginTop: 4 }}>{PRIORITIES.map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
            <div><L>Status</L><select value={form.status || "To Do"} onChange={(e) => set("status", e.target.value)} style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, background: c.bgCard, marginTop: 4 }}>{STATUSES.map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
            <div><L>Phase</L><select value={form.phase} onChange={(e) => set("phase", e.target.value)} style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, background: c.bgCard, marginTop: 4 }}>{PHASES.map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div><L>Start Date</L><input type="date" value={form.start || ""} onChange={(e) => set("start", e.target.value)} style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, marginTop: 4, boxSizing: "border-box" }} /></div>
            <div><L>Due Date</L><input type="date" value={form.due || ""} onChange={(e) => set("due", e.target.value)} style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, marginTop: 4, boxSizing: "border-box" }} /></div>
          </div>
          <div><L>Notes</L><textarea value={form.notes || ""} onChange={(e) => set("notes", e.target.value)} rows={3} style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, resize: "vertical", marginTop: 4, boxSizing: "border-box" }} /></div>
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 16, justifyContent: "flex-end" }}>
          <button onClick={onClose} style={{ padding: "8px 16px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Cancel</button>
          <button onClick={() => { onSave(form); onClose(); }} style={{ padding: "8px 20px", borderRadius: 8, border: "none", background: c.accent, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Save</button>
        </div>
      </div>
    </div>
  );
}

// Full-view modal for a Key Takeaway category
function TakeawayModal({ type, items, logs, onClose, onViewLog }) {
  const c = useColors();
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState("desc"); // 'asc' | 'desc'
  const [sevFilter, setSevFilter] = useState("All");
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef(null);

  useEffect(() => {
    if (!showExportMenu) return;
    const close = (e) => { if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) setShowExportMenu(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [showExportMenu]);

  const titles = { decisions: "Decisions", risks: "Risks", opportunities: "Opportunities" };
  const accentColors = { decisions: c.accent, risks: c.accentRed, opportunities: c.accentBlue };

  // Filter
  let filtered = items;
  if (search.trim()) {
    const q = search.toLowerCase();
    filtered = filtered.filter((item) => {
      if (type === "decisions") return (item.decision || "").toLowerCase().includes(q) || (item.madeBy || "").toLowerCase().includes(q);
      if (type === "risks") return (item.risk || "").toLowerCase().includes(q) || (item.notes || "").toLowerCase().includes(q);
      return (item.opportunity || "").toLowerCase().includes(q) || (item.value || "").toLowerCase().includes(q) || (item.notes || "").toLowerCase().includes(q);
    });
  }
  if (type === "risks" && sevFilter !== "All") {
    filtered = filtered.filter((r) => (r.severity || `${r.likelihood}/${r.impact}`) === sevFilter);
  }

  // Sort by date
  filtered = [...filtered].sort((a, b) => {
    const da = new Date(a.date || a.logDate);
    const db = new Date(b.date || b.logDate);
    return sortDir === "desc" ? db - da : da - db;
  });

  // Severity options for risks
  const sevOptions = type === "risks" ? ["All", ...new Set(items.map((r) => r.severity || `${r.likelihood}/${r.impact}`))] : [];

  const exportRows = () => {
    return filtered.map((item) => {
      const dt = (item.date || new Date(item.logDate).toISOString().slice(0, 10));
      const src = item.logName?.replace(/\.[^/.]+$/, "") || "";
      if (type === "decisions") return { Date: dt, Name: item.madeBy || "", Description: item.decision || "", Source: src };
      if (type === "risks") return { Date: dt, Severity: item.severity || `${item.likelihood}/${item.impact}`, Description: item.risk || "", Source: src };
      return { Date: dt, Description: item.opportunity || "", Value: item.value || item.notes || "", Source: src };
    });
  };

  const exportCsv = () => {
    const rows = exportRows(); if (!rows.length) return;
    const cols = Object.keys(rows[0]);
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [cols.map(esc).join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url;
    a.download = `${titles[type]}_export.csv`; a.click(); URL.revokeObjectURL(url);
    setShowExportMenu(false);
  };

  const exportPdf = () => {
    const rows = exportRows(); if (!rows.length) return;
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFont("helvetica", "bold"); doc.setFontSize(14);
    doc.text(`${titles[type]} — ${rows.length} items`, 14, 16);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(120);
    doc.text(new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }), 14, 22);
    const cols = Object.keys(rows[0]);
    let y = 30; doc.setFontSize(9); doc.setTextColor(100);
    cols.forEach((col, ci) => { doc.setFont("helvetica", "bold"); doc.text(col, 14 + ci * 68, y); });
    doc.setFont("helvetica", "normal"); doc.setTextColor(0); y += 6;
    rows.forEach((row) => {
      if (y > 190) { doc.addPage(); y = 16; }
      cols.forEach((col, ci) => { doc.text(String(row[col]).slice(0, 50), 14 + ci * 68, y); });
      y += 5;
    });
    doc.save(`${titles[type]}_export.pdf`);
    setShowExportMenu(false);
  };

  const hdr = { padding: "8px 10px", fontSize: 10, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT };
  const cell = { padding: "8px 10px", fontSize: 11, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
  const sortBtn = { background: "none", border: "none", cursor: "pointer", color: c.textMuted, fontFamily: FONT, fontSize: 9, fontWeight: 600, marginLeft: 4 };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: 20 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: c.bgCard, borderRadius: 12, width: "100%", maxWidth: 820, maxHeight: "85vh", display: "flex", flexDirection: "column", boxShadow: "0 25px 50px rgba(0,0,0,0.15)" }}>
        {/* Header */}
        <div style={{ padding: "20px 24px 0", flexShrink: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: accentColors[type], fontFamily: FONT }}>{titles[type]} ({filtered.length})</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {/* Export button with dropdown */}
              <div style={{ position: "relative" }} ref={exportMenuRef}>
                <button onClick={() => setShowExportMenu((p) => !p)}
                  style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 6, border: `1px solid ${c.border}`, background: "none", color: c.textSecondary, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = c.accentBlue; e.currentTarget.style.color = c.accentBlue; }}
                  onMouseLeave={(e) => { if (!showExportMenu) { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textSecondary; } }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                  Export
                </button>
                {showExportMenu && (
                  <div style={{ position: "absolute", top: "calc(100% + 4px)", right: 0, background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 8, boxShadow: "0 8px 24px rgba(0,0,0,0.12)", zIndex: 50, minWidth: 150, overflow: "hidden" }}>
                    <button onClick={exportCsv} style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "9px 14px", border: "none", background: "none", cursor: "pointer", fontSize: 12, fontWeight: 500, color: c.text, fontFamily: FONT, textAlign: "left" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                      Export Excel (CSV)
                    </button>
                    <button onClick={exportPdf} style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "9px 14px", border: "none", borderTop: `1px solid ${c.borderSubtle}`, background: "none", cursor: "pointer", fontSize: 12, fontWeight: 500, color: c.text, fontFamily: FONT, textAlign: "left" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                      Export PDF
                    </button>
                  </div>
                )}
              </div>
              <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: c.textMuted }}>&times;</button>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 16 }}>
            <div style={{ position: "relative", flex: 1 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={c.textMuted} strokeWidth="2" style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${titles[type].toLowerCase()}...`}
                style={{ width: "100%", padding: "7px 10px 7px 32px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, outline: "none", boxSizing: "border-box" }} />
            </div>
            {type === "risks" && (
              <select value={sevFilter} onChange={(e) => setSevFilter(e.target.value)}
                style={{ padding: "7px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 11, fontFamily: FONT, background: c.bgInput, color: c.text }}>
                {sevOptions.map((s) => <option key={s} value={s}>{s === "All" ? "All Severity" : s}</option>)}
              </select>
            )}
          </div>
        </div>

        {/* Table */}
        <div style={{ flex: 1, overflow: "auto", padding: "0 24px 20px" }}>
          <div style={{ borderRadius: 8, border: `1px solid ${c.border}`, overflow: "hidden" }}>
            {/* Header row */}
            {type === "decisions" && (
              <div style={{ display: "grid", gridTemplateColumns: "72px 90px 1fr 90px", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                <div style={hdr}>Date <button onClick={() => setSortDir((d) => d === "desc" ? "asc" : "desc")} style={sortBtn}>{sortDir === "desc" ? "\u2193" : "\u2191"}</button></div>
                <div style={hdr}>Name</div>
                <div style={hdr}>Description</div>
                <div style={hdr}>Source</div>
              </div>
            )}
            {type === "risks" && (
              <div style={{ display: "grid", gridTemplateColumns: "72px 72px 1fr 90px", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                <div style={hdr}>Date <button onClick={() => setSortDir((d) => d === "desc" ? "asc" : "desc")} style={sortBtn}>{sortDir === "desc" ? "\u2193" : "\u2191"}</button></div>
                <div style={hdr}>Severity</div>
                <div style={hdr}>Description</div>
                <div style={hdr}>Source</div>
              </div>
            )}
            {type === "opportunities" && (
              <div style={{ display: "grid", gridTemplateColumns: "72px 1fr 1fr 90px", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                <div style={hdr}>Date <button onClick={() => setSortDir((d) => d === "desc" ? "asc" : "desc")} style={sortBtn}>{sortDir === "desc" ? "\u2193" : "\u2191"}</button></div>
                <div style={hdr}>Description</div>
                <div style={hdr}>Value</div>
                <div style={hdr}>Source</div>
              </div>
            )}

            {/* Rows */}
            {filtered.length === 0 ? (
              <div style={{ padding: "20px 10px", fontSize: 12, color: c.textMuted, fontFamily: FONT, textAlign: "center" }}>No results</div>
            ) : filtered.map((item, i) => {
              const log = logs.find((l) => l.id === item.logId);
              const dt = item.date || new Date(item.logDate).toISOString().slice(0, 10);
              const srcName = item.logName?.replace(/\.[^/.]+$/, "") || "View";
              const border = i < filtered.length - 1 ? `1px solid ${c.borderSubtle}` : "none";

              if (type === "decisions") return (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "72px 90px 1fr 90px", borderBottom: border }}>
                  <div style={{ ...cell, color: c.textMuted, fontSize: 10 }}>{new Date(dt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div>
                  <div style={{ ...cell, fontWeight: 600, color: c.accent, fontSize: 10 }}>{item.madeBy || "—"}</div>
                  <div style={{ ...cell, color: c.text }}>{item.decision}</div>
                  <div style={{ ...cell }}><button onClick={() => { if (log) onViewLog(log); }} style={{ fontSize: 10, color: c.accentBlue, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>{srcName}</button></div>
                </div>
              );

              if (type === "risks") { const sev = item.severity || `${item.likelihood}/${item.impact}`; return (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "72px 72px 1fr 90px", borderBottom: border }}>
                  <div style={{ ...cell, color: c.textMuted, fontSize: 10 }}>{new Date(dt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div>
                  <div style={{ ...cell, fontWeight: 600, color: c.accentRed, fontSize: 10 }}>{sev}</div>
                  <div style={{ ...cell, color: c.text }}>{item.risk}</div>
                  <div style={{ ...cell }}><button onClick={() => { if (log) onViewLog(log); }} style={{ fontSize: 10, color: c.accentBlue, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>{srcName}</button></div>
                </div>
              ); }

              return (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "72px 1fr 1fr 90px", borderBottom: border }}>
                  <div style={{ ...cell, color: c.textMuted, fontSize: 10 }}>{new Date(dt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div>
                  <div style={{ ...cell, color: c.text }}>{item.opportunity}</div>
                  <div style={{ ...cell, color: c.textSecondary, fontSize: 10 }}>{item.value || item.notes || "—"}</div>
                  <div style={{ ...cell }}><button onClick={() => { if (log) onViewLog(log); }} style={{ fontSize: 10, color: c.accentBlue, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>{srcName}</button></div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// Reusable transcript results viewer
function TranscriptResultsView({ results, title, onBack }) {
  const c = useColors();
  const card = { background: c.bgCard, borderRadius: 10, border: `1px solid ${c.border}`, padding: 20 };
  const sectionTitle = (label, color, count) => (
    <div style={{ fontSize: 13, fontWeight: 700, color, fontFamily: FONT, marginBottom: 10 }}>{label} ({count})</div>
  );
  const tasks = results?.tasks || [];
  const decisions = results?.decisions || [];
  const risks = results?.risks || [];
  const opps = results?.opportunities || [];

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <button onClick={onBack} style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 6, padding: "5px 10px", cursor: "pointer", fontSize: 13, color: "#475569" }}>&larr;</button>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: c.text, fontFamily: FONT }}>{title}</h3>
      </div>
      {/* Executive Summary + Key Talking Points */}
      {(results?.executiveSummary || (results?.keyTalkingPoints || []).length > 0) && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
          {results?.executiveSummary && (
            <div style={card}>
              <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 10 }}>Executive Summary</div>
              <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.7 }}>{results.executiveSummary}</div>
            </div>
          )}
          {(results?.keyTalkingPoints || []).length > 0 && (
            <div style={card}>
              <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 10 }}>Key Talking Points</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {results.keyTalkingPoints.map((point, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, fontFamily: FONT, lineHeight: 1.5 }}>
                    <span style={{ fontSize: 9, fontWeight: 700, color: c.accentBlue, background: c.badgeBg, padding: "2px 7px", borderRadius: 4, flexShrink: 0, marginTop: 1 }}>{i + 1}</span>
                    <span style={{ color: c.textSecondary }}>{point}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {/* Tasks */}
        <div style={card}>
          {sectionTitle("Tasks Assigned", c.text, tasks.length)}
          {tasks.length === 0 ? <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div> :
            tasks.map((t, i) => (
              <div key={i} style={{ padding: "8px 0", borderBottom: `1px solid ${c.borderSubtle}`, fontFamily: FONT }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: c.text }}>{t.title}</div>
                <div style={{ fontSize: 10, color: c.textSecondary, marginTop: 2 }}>{t.owner || "Unassigned"} &middot; {t.priority || "Normal"}{t.due ? ` \u00B7 Due ${t.due}` : ""}</div>
              </div>
            ))}
        </div>
        {/* Decisions */}
        <div style={card}>
          {sectionTitle("Decisions", c.accent, decisions.length)}
          {decisions.length === 0 ? <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div> :
            decisions.map((d, i) => (
              <div key={i} style={{ padding: "8px 10px", borderRadius: 6, background: c.badgeBg, border: `1px solid ${c.borderSubtle}`, marginBottom: 6, fontSize: 12, fontFamily: FONT }}>
                <span style={{ fontWeight: 600, color: c.accent }}>{d.madeBy}:</span> <span style={{ color: c.text }}>{d.decision}</span>
                {d.date && <span style={{ fontSize: 10, color: c.textMuted, marginLeft: 6 }}>({d.date})</span>}
                {d.notes && <div style={{ fontSize: 11, color: c.textSecondary, marginTop: 3 }}>{d.notes}</div>}
              </div>
            ))}
        </div>
        {/* Risks */}
        <div style={card}>
          {sectionTitle("Risks", c.accentRed, risks.length)}
          {risks.length === 0 ? <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div> :
            risks.map((r, i) => (
              <div key={i} style={{ padding: "8px 10px", borderRadius: 6, background: c.badgeBg, border: `1px solid ${c.borderSubtle}`, marginBottom: 6, fontSize: 12, fontFamily: FONT }}>
                <span style={{ fontWeight: 600, color: c.accentRed }}>{r.likelihood}/{r.impact}:</span> <span style={{ color: c.text }}>{r.risk}</span>
                {r.notes && <div style={{ fontSize: 11, color: c.textSecondary, marginTop: 3 }}>{r.notes}</div>}
              </div>
            ))}
        </div>
        {/* Opportunities */}
        <div style={card}>
          {sectionTitle("Opportunities", c.accentBlue, opps.length)}
          {opps.length === 0 ? <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div> :
            opps.map((o, i) => (
              <div key={i} style={{ padding: "8px 10px", borderRadius: 6, background: c.badgeBg, border: `1px solid ${c.borderSubtle}`, marginBottom: 6, fontSize: 12, fontFamily: FONT }}>
                <span style={{ fontWeight: 600, color: c.accentBlue }}>{o.opportunity}</span>
                {o.notes && <div style={{ fontSize: 11, color: c.textSecondary, marginTop: 3 }}>{o.notes}</div>}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

export default function MeetingNotesView({ onAddTasks, projectId, projectPhases }) {
  const c = useColors();
  const [step, setStep] = useState(0);
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [results, setResults] = useState(null);
  const [selected, setSelected] = useState({});
  const [editTasks, setEditTasks] = useState([]);
  const [added, setAdded] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const fileRef = useRef();
  const [dragActive, setDragActive] = useState(false);

  // Download menu
  const [showDlMenu, setShowDlMenu] = useState(false);
  const dlMenuRef = useRef(null);
  useEffect(() => {
    if (!showDlMenu) return;
    const close = (e) => { if (dlMenuRef.current && !dlMenuRef.current.contains(e.target)) setShowDlMenu(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [showDlMenu]);

  const downloadPdf = () => {
    const doc = new jsPDF(); const title = fileName || "Transcript";
    doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.text(title, 14, 18);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(120);
    doc.text(new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }), 14, 25);
    doc.setTextColor(0); doc.setFontSize(11);
    const lines = doc.splitTextToSize(text, 180); doc.text(lines, 14, 35);
    doc.save((fileName || "transcript").replace(/[^a-zA-Z0-9]/g, "_") + ".pdf");
    setShowDlMenu(false);
  };

  const downloadWord = () => {
    const title = fileName || "Transcript";
    const date = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><style>body{font-family:Calibri,sans-serif;font-size:11pt;line-height:1.6;margin:1in}h1{font-size:16pt;margin-bottom:2pt}p.date{font-size:9pt;color:#777;margin-bottom:18pt}p.body{white-space:pre-wrap}</style></head><body><h1>${title}</h1><p class="date">${date}</p><p class="body">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p></body></html>`;
    const blob = new Blob([html], { type: "application/msword" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = (fileName || "transcript").replace(/[^a-zA-Z0-9]/g, "_") + ".doc";
    a.click(); URL.revokeObjectURL(url);
    setShowDlMenu(false);
  };

  // Recording state
  const [mode, setMode] = useState("upload"); // 'upload' | 'record'
  const [transcribing, setTranscribing] = useState(false);
  const [transcribeError, setTranscribeError] = useState(null);
  const { isRecording, duration, error: recError, audioBlob, recordMode, startRecording, stopRecording, resetRecording } = useAudioRecorder();
  const audioUrlRef = useRef(null);

  // Inject keyframes for pulse animation
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `@keyframes pulse-rec { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(1.1); } }`;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);

  // Create/revoke audio preview URL
  useEffect(() => {
    if (audioBlob) {
      audioUrlRef.current = URL.createObjectURL(audioBlob);
    }
    return () => { if (audioUrlRef.current) { URL.revokeObjectURL(audioUrlRef.current); audioUrlRef.current = null; } };
  }, [audioBlob]);

  const fmtDuration = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const [transcribeProgress, setTranscribeProgress] = useState(null); // { current, total } for chunked

  const handleTranscribe = async () => {
    setTranscribing(true);
    setTranscribeError(null);
    setTranscribeProgress(null);
    try {
      const transcript = await transcribeAudio(audioBlob, (current, total) => {
        if (total > 1) setTranscribeProgress({ current, total });
      });
      setText(transcript);
      setFileName(`Recording — ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} ${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`);
      setMode("upload");
      resetRecording();
    } catch (err) {
      setTranscribeError(err.message || "Transcription failed. Please try again.");
    }
    setTranscribing(false);
  };

  // Viewing a past transcript
  const [viewingLog, setViewingLog] = useState(null);

  // Past meeting logs
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      let q = supabase.from("meeting_logs").select("*").order("uploaded_at", { ascending: false });
      if (projectId) q = q.eq("project_id", projectId);
      const { data } = await q;
      setLogs(data || []);
      setLogsLoading(false);
    })();
  }, [projectId]);

  // Key Takeaways — aggregated across all meetings
  const [takeawaySearch, setTakeawaySearch] = useState("");
  const [takeawayModal, setTakeawayModal] = useState(null); // null | 'decisions' | 'risks' | 'opportunities'

  const allDecisions = useMemo(() => {
    const items = [];
    logs.forEach((log) => {
      (log.decisions || []).forEach((d) => {
        items.push({ ...d, logId: log.id, logName: log.file_name, logDate: log.uploaded_at });
      });
    });
    return items.sort((a, b) => new Date(b.logDate) - new Date(a.logDate));
  }, [logs]);

  const allRisks = useMemo(() => {
    const items = [];
    logs.forEach((log) => {
      (log.risks || log.raw_results?.risks || []).forEach((r) => {
        items.push({ ...r, logId: log.id, logName: log.file_name, logDate: log.uploaded_at });
      });
    });
    return items.sort((a, b) => new Date(b.logDate) - new Date(a.logDate));
  }, [logs]);

  const allOpportunities = useMemo(() => {
    const items = [];
    logs.forEach((log) => {
      (log.raw_results?.opportunities || []).forEach((o) => {
        items.push({ ...o, logId: log.id, logName: log.file_name, logDate: log.uploaded_at });
      });
    });
    return items.sort((a, b) => new Date(b.logDate) - new Date(a.logDate));
  }, [logs]);

  const filterTakeaway = (item, fields) => {
    if (!takeawaySearch.trim()) return true;
    const q = takeawaySearch.toLowerCase();
    return fields.some((f) => (item[f] || "").toLowerCase().includes(q));
  };

  const filteredDecisions = allDecisions.filter((d) => filterTakeaway(d, ["decision", "madeBy"]));
  const filteredRisks = allRisks.filter((r) => filterTakeaway(r, ["risk", "notes"]));
  const filteredOpps = allOpportunities.filter((o) => filterTakeaway(o, ["opportunity", "notes"]));

  const card = { background: c.bgCard, borderRadius: 10, border: `1px solid ${c.border}`, padding: 24 };

  const readFile = (file) => { if (!file) return; setFileName(file.name); const r = new FileReader(); r.onload = (ev) => setText(ev.target.result); r.readAsText(file); };
  const handleFile = (e) => readFile(e.target.files[0]);
  const handleDrop = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); const file = e.dataTransfer?.files?.[0]; if (file) readFile(file); };
  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true); };
  const handleDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); };
  const clearFile = () => { setText(""); setFileName(""); if (fileRef.current) fileRef.current.value = ""; };

  const handleProcess = async () => {
    setLoading(true); setError(null);
    try {
      const r = await processTranscript(text);
      setResults(r);
      const sel = {}; (r.tasks || []).forEach((_, i) => (sel[`t${i}`] = true));
      setSelected(sel); setStep(1);
    } catch (e) { setError(`Failed to process transcript: ${e?.message || "unknown error"}`); }
    setLoading(false);
  };

  const proceedToEdit = () => {
    const tasks = (results.tasks || []).filter((_, i) => selected[`t${i}`]).map((t) => ({
      _key: uid(), title: t.title, owner: t.owner || "Unassigned", status: "To Do",
      priority: t.priority || "Normal", phase: t.phase || "Phase 0: Pre-Build",
      start: new Date().toISOString().slice(0, 10), due: t.due || "", notes: t.notes || "",
    }));
    setEditTasks(tasks); setStep(2);
  };

  const handleAddToBoard = async () => {
    const newTasks = editTasks.map((t) => ({
      id: uid(), title: t.title, owner: t.owner, status: t.status || "To Do",
      priority: t.priority, phase: t.phase, start: t.start || new Date().toISOString().slice(0, 10),
      due: t.due, notes: t.notes, created: new Date().toISOString().slice(0, 10), deps: "",
    }));
    onAddTasks(newTasks); setAdded(true);
    const logEntry = { id: uid(), file_name: fileName, uploaded_at: new Date().toISOString(), tasks_added: newTasks.length, decisions: results?.decisions || [], risks: results?.risks || [], raw_results: results, project_id: projectId || null };
    const { error: logErr } = await supabase.from("meeting_logs").insert(logEntry);
    if (!logErr) setLogs((p) => [logEntry, ...p]);
  };

  const updateEditTask = (key, field, value) => setEditTasks((p) => p.map((t) => (t._key === key ? { ...t, [field]: value } : t)));
  const removeEditTask = (key) => setEditTasks((p) => p.filter((t) => t._key !== key));
  const saveEditModal = (updated) => setEditTasks((p) => p.map((t) => (t._key === updated._key ? updated : t)));

  const reset = () => { setStep(0); setText(""); setFileName(""); setResults(null); setSelected({}); setEditTasks([]); setAdded(false); setError(null); setEditingTask(null); setMode("upload"); setTranscribing(false); setTranscribeError(null); resetRecording(); setTakeawaySearch(""); setShowDlMenu(false); };

  const deleteLog = async (logId) => { setLogs((p) => p.filter((l) => l.id !== logId)); await supabase.from("meeting_logs").delete().eq("id", logId); };

  // If viewing a past transcript
  if (viewingLog) {
    return (
      <TranscriptResultsView
        results={viewingLog.raw_results}
        title={viewingLog.file_name}
        onBack={() => setViewingLog(null)}
      />
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: c.text, fontFamily: FONT }}>Meeting Notes</h2>
        {step > 0 && !added && (
          <button onClick={reset} style={{ padding: "7px 14px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Start Over</button>
        )}
      </div>
      <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginBottom: 20 }}>
        Record a meeting or upload a transcript, review extracted items, then edit and assign tasks.
      </div>

      <StepIndicator current={step} c={c} />

      {/* Step 0: Upload or Record */}
      {step === 0 && (
        <>
          <div style={card}>
            {/* Mode toggle */}
            <div style={{ display: "flex", gap: 0, marginBottom: 20, borderRadius: 8, border: `1px solid ${c.border}`, overflow: "hidden" }}>
              <button onClick={() => setMode("upload")}
                style={{ flex: 1, padding: "10px 16px", border: "none", background: mode === "upload" ? c.accent : c.bgCard, color: mode === "upload" ? "#fff" : c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
                Upload File
              </button>
              <button onClick={() => setMode("record")}
                style={{ flex: 1, padding: "10px 16px", border: "none", borderLeft: `1px solid ${c.border}`, background: mode === "record" ? "#dc2626" : c.bgCard, color: mode === "record" ? "#fff" : c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" /><path d="M19 10v2a7 7 0 01-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></svg>
                Record Meeting
              </button>
            </div>

            {/* Upload mode */}
            {mode === "upload" && (
              <>
                <input type="file" ref={fileRef} onChange={handleFile} accept=".txt,.md,.vtt,.srt" style={{ display: "none" }} />
                <div onClick={() => fileRef.current?.click()} onDrop={handleDrop} onDragOver={handleDragOver} onDragEnter={handleDragOver} onDragLeave={handleDragLeave}
                  style={{ border: dragActive ? "2px dashed #3b82f6" : `2px dashed ${c.border}`, borderRadius: 10, padding: "48px 20px", textAlign: "center", cursor: "pointer", background: dragActive ? (c.bg === "#0a0a0a" ? "#1a2332" : "#eff6ff") : c.bgCardHover, marginBottom: 16, transition: "border-color 0.15s, background 0.15s" }}
                  onMouseEnter={(e) => { if (!dragActive) e.currentTarget.style.borderColor = c.textMuted; }}
                  onMouseLeave={(e) => { if (!dragActive) e.currentTarget.style.borderColor = c.border; }}>
                  <div style={{ fontSize: 36, marginBottom: 10 }}>{dragActive ? "\u{1F4E5}" : "\u{1F4C4}"}</div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: dragActive ? "#3b82f6" : c.text, fontFamily: FONT }}>{dragActive ? "Drop file here" : (fileName || "Upload transcript file")}</div>
                  <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 6 }}>.txt, .md, .vtt, .srt — drag or click to browse</div>
                </div>
                {text && (
                  <div style={{ background: c.bgCardHover, borderRadius: 8, padding: "10px 16px", fontSize: 12, color: c.textSecondary, fontFamily: FONT, border: `1px solid ${c.border}`, marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div><span style={{ fontWeight: 600, color: c.text }}>{fileName}</span> — {Math.round(text.length / 1000)}K characters</div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      {/* Download icon with dropdown */}
                      <div style={{ position: "relative" }} ref={dlMenuRef}>
                        <button onClick={(e) => { e.stopPropagation(); setShowDlMenu((p) => !p); }} title="Download transcript"
                          style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 6, padding: "4px 7px", cursor: "pointer", color: c.textSecondary, display: "flex", alignItems: "center" }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = c.accentBlue; e.currentTarget.style.color = c.accentBlue; }}
                          onMouseLeave={(e) => { if (!showDlMenu) { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textSecondary; } }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                        </button>
                        {showDlMenu && (
                          <div style={{ position: "absolute", top: "calc(100% + 4px)", right: 0, background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 8, boxShadow: "0 8px 24px rgba(0,0,0,0.12)", zIndex: 50, minWidth: 150, overflow: "hidden" }}>
                            <button onClick={downloadPdf} style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "9px 14px", border: "none", background: "none", cursor: "pointer", fontSize: 12, fontWeight: 500, color: c.text, fontFamily: FONT, textAlign: "left" }}
                              onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)}
                              onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                              Download PDF
                            </button>
                            <button onClick={downloadWord} style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "9px 14px", border: "none", borderTop: `1px solid ${c.borderSubtle}`, background: "none", cursor: "pointer", fontSize: 12, fontWeight: 500, color: c.text, fontFamily: FONT, textAlign: "left" }}
                              onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)}
                              onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>
                              Download Word
                            </button>
                          </div>
                        )}
                      </div>
                      {/* Remove */}
                      <button onClick={(e) => { e.stopPropagation(); clearFile(); }} title="Remove" style={{ background: "none", border: "none", cursor: "pointer", color: c.textMuted, fontSize: 16, padding: "2px 6px", borderRadius: 4 }}
                        onMouseEnter={(e) => { e.currentTarget.style.color = "#ef4444"; e.currentTarget.style.background = "#fef2f2"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.color = "#94a3b8"; e.currentTarget.style.background = "none"; }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>
                      </button>
                    </div>
                  </div>
                )}
                {error && <div style={{ color: "#ef4444", fontSize: 13, fontFamily: FONT, marginBottom: 12 }}>{error}</div>}
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button onClick={handleProcess} disabled={!text.trim() || loading}
                    style={{ padding: "10px 24px", borderRadius: 8, border: "none", background: !text.trim() ? c.border : loading ? c.textMuted : c.accent, color: "#fff", fontSize: 13, fontWeight: 600, cursor: !text.trim() ? "not-allowed" : loading ? "wait" : "pointer", fontFamily: FONT }}>
                    {loading ? "Processing..." : "Process Transcript"}
                  </button>
                </div>
              </>
            )}

            {/* Record mode */}
            {mode === "record" && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "20px 0" }}>
                {/* Idle — single record button */}
                {!isRecording && !audioBlob && !transcribing && (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
                    <button onClick={() => startRecording("mic")}
                      style={{ width: 80, height: 80, borderRadius: "50%", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 20px rgba(220,38,38,0.4)", transition: "transform 0.15s, box-shadow 0.15s" }}
                      onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.07)"; e.currentTarget.style.boxShadow = "0 6px 28px rgba(220,38,38,0.5)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; e.currentTarget.style.boxShadow = "0 4px 20px rgba(220,38,38,0.4)"; }}>
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" /><path d="M19 10v2a7 7 0 01-14 0v-2" fill="none" stroke="currentColor" strokeWidth="2" /><line x1="12" y1="19" x2="12" y2="23" stroke="currentColor" strokeWidth="2" /><line x1="8" y1="23" x2="16" y2="23" stroke="currentColor" strokeWidth="2" /></svg>
                    </button>
                    <div style={{ fontSize: 13, color: c.textMuted, fontFamily: FONT }}>Press to start recording</div>
                    {recError && <div style={{ color: "#ef4444", fontSize: 13, fontFamily: FONT, textAlign: "center", maxWidth: 360 }}>{recError}</div>}
                  </div>
                )}

                {/* Recording in progress */}
                {isRecording && (
                  <>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
                      <div style={{ width: 14, height: 14, borderRadius: "50%", background: "#dc2626", animation: "pulse-rec 1.5s ease-in-out infinite" }} />
                      <span style={{ fontSize: 28, fontWeight: 700, color: c.text, fontFamily: FONT_MONO, letterSpacing: "0.05em" }}>{fmtDuration(duration)}</span>
                    </div>
                    <div style={{ fontSize: 12, color: "#dc2626", fontWeight: 600, fontFamily: FONT, marginBottom: 20 }}>
                      {recordMode === "mic" ? "Recording microphone..." : "Recording tab audio..."}
                    </div>
                    <button onClick={stopRecording}
                      style={{ padding: "12px 32px", borderRadius: 10, border: "none", background: "#dc2626", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: FONT, display: "flex", alignItems: "center", gap: 8, boxShadow: "0 4px 14px rgba(220,38,38,0.3)" }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2" /></svg>
                      Stop Recording
                    </button>
                  </>
                )}

                {/* Recording stopped — preview & transcribe */}
                {!isRecording && audioBlob && !transcribing && (
                  <>
                    <div style={{ width: 64, height: 64, borderRadius: "50%", background: c.bg === "#0a0a0a" ? "#1a2332" : "#f0fdf4", border: `2px solid ${c.bg === "#0a0a0a" ? "#22c55e55" : "#bbf7d0"}`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 4 }}>Recording complete</div>
                    <div style={{ fontSize: 13, color: c.textSecondary, fontFamily: FONT, marginBottom: 16 }}>{fmtDuration(duration)} recorded ({(audioBlob.size / 1024 / 1024).toFixed(1)} MB)</div>

                    {/* Audio preview */}
                    {audioUrlRef.current && (
                      <audio controls src={audioUrlRef.current} style={{ marginBottom: 20, maxWidth: 320, width: "100%", height: 36 }} />
                    )}

                    {transcribeError && <div style={{ color: "#ef4444", fontSize: 13, fontFamily: FONT, marginBottom: 12, textAlign: "center", maxWidth: 400 }}>{transcribeError}</div>}

                    <div style={{ display: "flex", gap: 10 }}>
                      <button onClick={() => { resetRecording(); }} style={{ padding: "10px 20px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Discard</button>
                      <button onClick={handleTranscribe}
                        style={{ padding: "10px 28px", borderRadius: 8, border: "none", background: "#22c55e", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: FONT, boxShadow: "0 2px 8px rgba(34,197,94,0.3)" }}>
                        Transcribe
                      </button>
                    </div>
                  </>
                )}

                {/* Transcribing */}
                {transcribing && (
                  <>
                    <div style={{ width: 48, height: 48, border: "3px solid transparent", borderTopColor: c.accent, borderRadius: "50%", animation: "pulse-rec 1s linear infinite", marginBottom: 16 }} />
                    <div style={{ fontSize: 15, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 4 }}>
                      {transcribeProgress ? `Transcribing part ${transcribeProgress.current} of ${transcribeProgress.total}...` : "Transcribing audio..."}
                    </div>
                    <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>This may take 10–60 seconds depending on recording length</div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Key Takeaways — 3 columns across all meetings */}
          {(allDecisions.length > 0 || allRisks.length > 0 || allOpportunities.length > 0) && (
            <div style={{ ...card, marginTop: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT }}>Key Takeaways</div>
                <div style={{ position: "relative" }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={c.textMuted} strokeWidth="2" style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                  <input value={takeawaySearch} onChange={(e) => setTakeawaySearch(e.target.value)} placeholder="Search takeaways..."
                    style={{ padding: "6px 10px 6px 30px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, width: 200, outline: "none" }} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16 }}>
                {/* Decisions column: Date | Name | Description | Source */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: c.accent, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, marginBottom: 10 }}>Decisions ({filteredDecisions.length})</div>
                  <div style={{ borderRadius: 8, border: `1px solid ${c.border}`, overflow: "hidden" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "54px 64px 1fr 62px", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Date</div>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Name</div>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Description</div>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Source</div>
                    </div>
                    {filteredDecisions.length === 0 ? (
                      <div style={{ padding: "12px 6px", fontSize: 11, color: c.textMuted, fontFamily: FONT, textAlign: "center" }}>None</div>
                    ) : filteredDecisions.slice(0, 10).map((d, i) => {
                      const log = logs.find((l) => l.id === d.logId);
                      const dt = d.date || new Date(d.logDate).toISOString().slice(0, 10);
                      return (
                        <div key={i} style={{ display: "grid", gridTemplateColumns: "54px 64px 1fr 62px", borderBottom: i < Math.min(filteredDecisions.length, 10) - 1 ? `1px solid ${c.borderSubtle}` : "none" }}>
                          <div style={{ padding: "7px 6px", fontSize: 10, color: c.textMuted, fontFamily: FONT, whiteSpace: "nowrap" }}>{new Date(dt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div>
                          <div style={{ padding: "7px 6px", fontSize: 10, fontWeight: 600, color: c.accent, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.madeBy || "—"}</div>
                          <div style={{ padding: "7px 6px", fontSize: 11, color: c.text, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.decision}</div>
                          <div style={{ padding: "7px 6px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            <button onClick={() => { if (log) setViewingLog(log); }}
                              style={{ fontSize: 10, color: c.accentBlue, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>
                              {d.logName?.replace(/\.[^/.]+$/, "").slice(0, 10) || "View"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {filteredDecisions.length > 0 && (
                    <button onClick={() => setTakeawayModal("decisions")} style={{ width: "100%", padding: "8px 0", marginTop: 8, borderRadius: 6, border: `1px solid ${c.border}`, background: "none", color: c.accentBlue, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>
                      View all
                    </button>
                  )}
                </div>

                {/* Risks column: Date | Severity | Description | Source */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: c.accentRed, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, marginBottom: 10 }}>Risks ({filteredRisks.length})</div>
                  <div style={{ borderRadius: 8, border: `1px solid ${c.border}`, overflow: "hidden" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "54px 56px 1fr 62px", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Date</div>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Severity</div>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Description</div>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Source</div>
                    </div>
                    {filteredRisks.length === 0 ? (
                      <div style={{ padding: "12px 6px", fontSize: 11, color: c.textMuted, fontFamily: FONT, textAlign: "center" }}>None</div>
                    ) : filteredRisks.slice(0, 10).map((r, i) => {
                      const log = logs.find((l) => l.id === r.logId);
                      const dt = new Date(r.logDate).toISOString().slice(0, 10);
                      const sev = r.severity || `${r.likelihood}/${r.impact}`;
                      return (
                        <div key={i} style={{ display: "grid", gridTemplateColumns: "54px 56px 1fr 62px", borderBottom: i < Math.min(filteredRisks.length, 10) - 1 ? `1px solid ${c.borderSubtle}` : "none" }}>
                          <div style={{ padding: "7px 6px", fontSize: 10, color: c.textMuted, fontFamily: FONT, whiteSpace: "nowrap" }}>{new Date(dt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div>
                          <div style={{ padding: "7px 6px", fontSize: 10, fontWeight: 600, color: c.accentRed, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sev}</div>
                          <div style={{ padding: "7px 6px", fontSize: 11, color: c.text, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.risk}</div>
                          <div style={{ padding: "7px 6px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            <button onClick={() => { if (log) setViewingLog(log); }}
                              style={{ fontSize: 10, color: c.accentBlue, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>
                              {r.logName?.replace(/\.[^/.]+$/, "").slice(0, 10) || "View"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {filteredRisks.length > 0 && (
                    <button onClick={() => setTakeawayModal("risks")} style={{ width: "100%", padding: "8px 0", marginTop: 8, borderRadius: 6, border: `1px solid ${c.border}`, background: "none", color: c.accentBlue, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>
                      View all
                    </button>
                  )}
                </div>

                {/* Opportunities column: Date | Description | Value | Source */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: c.accentBlue, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, marginBottom: 10 }}>Opportunities ({filteredOpps.length})</div>
                  <div style={{ borderRadius: 8, border: `1px solid ${c.border}`, overflow: "hidden" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "54px 1fr 1fr 62px", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Date</div>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Description</div>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Value</div>
                      <div style={{ padding: "6px 6px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT }}>Source</div>
                    </div>
                    {filteredOpps.length === 0 ? (
                      <div style={{ padding: "12px 6px", fontSize: 11, color: c.textMuted, fontFamily: FONT, textAlign: "center" }}>None</div>
                    ) : filteredOpps.slice(0, 10).map((o, i) => {
                      const log = logs.find((l) => l.id === o.logId);
                      const dt = new Date(o.logDate).toISOString().slice(0, 10);
                      return (
                        <div key={i} style={{ display: "grid", gridTemplateColumns: "54px 1fr 1fr 62px", borderBottom: i < Math.min(filteredOpps.length, 10) - 1 ? `1px solid ${c.borderSubtle}` : "none" }}>
                          <div style={{ padding: "7px 6px", fontSize: 10, color: c.textMuted, fontFamily: FONT, whiteSpace: "nowrap" }}>{new Date(dt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div>
                          <div style={{ padding: "7px 6px", fontSize: 11, color: c.text, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{o.opportunity}</div>
                          <div style={{ padding: "7px 6px", fontSize: 10, color: c.textSecondary, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{o.value || o.notes || "—"}</div>
                          <div style={{ padding: "7px 6px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            <button onClick={() => { if (log) setViewingLog(log); }}
                              style={{ fontSize: 10, color: c.accentBlue, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>
                              {o.logName?.replace(/\.[^/.]+$/, "").slice(0, 10) || "View"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {filteredOpps.length > 0 && (
                    <button onClick={() => setTakeawayModal("opportunities")} style={{ width: "100%", padding: "8px 0", marginTop: 8, borderRadius: 6, border: `1px solid ${c.border}`, background: "none", color: c.accentBlue, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "none")}>
                      View all
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Past Transcripts */}
          <div style={{ marginTop: 20 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 12 }}>Past Transcripts</div>
            {logsLoading ? (
              <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>Loading...</div>
            ) : logs.length === 0 ? (
              <div style={{ ...card, textAlign: "center", padding: 24 }}>
                <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>No transcripts processed yet</div>
              </div>
            ) : (
              <div style={{ borderRadius: 10, border: `1px solid ${c.border}`, overflow: "hidden" }}>
                {logs.map((log, i) => {
                  const dt = new Date(log.uploaded_at);
                  const decisions = log.decisions || [];
                  const risks = log.risks || [];
                  return (
                    <div key={log.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: c.bgCard, borderBottom: i < logs.length - 1 ? `1px solid ${c.borderSubtle}` : "none" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = c.bgCard)}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: c.text, fontFamily: FONT }}>{log.file_name}</div>
                        <div style={{ fontSize: 10, color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>
                          {dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} &middot; {log.tasks_added} tasks
                          {decisions.length > 0 && ` \u00B7 ${decisions.length} decisions`}
                          {risks.length > 0 && ` \u00B7 ${risks.length} risks`}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => setViewingLog(log)} title="View transcript"
                          style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 6, padding: "5px 8px", cursor: "pointer", color: c.textSecondary }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#3b82f6"; e.currentTarget.style.color = "#3b82f6"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = "#64748b"; }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                        </button>
                        <button onClick={() => deleteLog(log.id)} title="Delete"
                          style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 6, padding: "5px 8px", cursor: "pointer", color: c.textMuted }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#ef4444"; e.currentTarget.style.color = "#ef4444"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = "#94a3b8"; }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Step 1: Review */}
      {step === 1 && results && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Executive Summary */}
          {results.executiveSummary && (
            <div style={card}>
              <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 10 }}>Executive Summary</div>
              <div style={{ fontSize: 13, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.7 }}>{results.executiveSummary}</div>
            </div>
          )}

          {/* Key Talking Points */}
          {(results.keyTalkingPoints || []).length > 0 && (
            <div style={card}>
              <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 10 }}>Key Talking Points</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {results.keyTalkingPoints.map((point, i) => (
                  <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, color: c.text, fontFamily: FONT, lineHeight: 1.5 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: c.accentBlue, background: c.badgeBg, padding: "2px 8px", borderRadius: 4, flexShrink: 0, marginTop: 1 }}>{i + 1}</span>
                    <span style={{ color: c.textSecondary }}>{point}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT }}>Extracted Tasks ({(results.tasks || []).length})</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => { const sel = {}; (results.tasks || []).forEach((_, i) => (sel[`t${i}`] = true)); setSelected(sel); }} style={{ fontSize: 11, fontWeight: 600, color: "#3b82f6", background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>Select All</button>
                <button onClick={() => setSelected({})} style={{ fontSize: 11, fontWeight: 600, color: c.textMuted, background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>Clear</button>
              </div>
            </div>
            {(results.tasks || []).map((t, i) => (
              <label key={i} style={{ display: "flex", gap: 12, padding: "12px 14px", borderRadius: 8, border: selected[`t${i}`] ? "1px solid #3b82f6" : `1px solid ${c.border}`, marginBottom: 8, cursor: "pointer", background: selected[`t${i}`] ? (c.bg === "#0a0a0a" ? "#1a2332" : "#eff6ff") : c.bgCard, fontFamily: FONT }}>
                <input type="checkbox" checked={!!selected[`t${i}`]} onChange={(e) => setSelected((p) => ({ ...p, [`t${i}`]: e.target.checked }))} style={{ marginTop: 3 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: c.text }}>{t.title}</div>
                  <div style={{ fontSize: 11, color: c.textSecondary, marginTop: 3 }}>{t.owner || "Unassigned"} &middot; {t.priority || "Normal"}{t.due ? ` \u00B7 Due ${t.due}` : ""}</div>
                  {t.notes && <div style={{ fontSize: 11, color: c.textMuted, marginTop: 4 }}>{t.notes}</div>}
                </div>
              </label>
            ))}
          </div>
          {(results.decisions || []).length > 0 && (
            <div style={card}>
              <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 12 }}>Decisions ({results.decisions.length})</div>
              {results.decisions.map((d, i) => (
                <div key={i} style={{ padding: "10px 14px", borderRadius: 8, background: "#f0fdf4", border: "1px solid #dcfce7", marginBottom: 6, fontSize: 13, fontFamily: FONT }}>
                  <span style={{ fontWeight: 600, color: "#16a34a" }}>{d.madeBy}:</span> {d.decision}
                  {d.date && <span style={{ fontSize: 10, color: c.textMuted, marginLeft: 8 }}>{d.date}</span>}
                  {d.notes && <div style={{ fontSize: 11, color: c.textSecondary, marginTop: 3 }}>{d.notes}</div>}
                </div>
              ))}
            </div>
          )}
          {(results.risks || []).length > 0 && (
            <div style={card}>
              <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 12 }}>Risks ({results.risks.length})</div>
              {results.risks.map((r, i) => (
                <div key={i} style={{ padding: "10px 14px", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", marginBottom: 6, fontSize: 13, fontFamily: FONT }}>
                  <span style={{ fontWeight: 600, color: "#ef4444" }}>{r.likelihood}/{r.impact}:</span> {r.risk}
                  {r.notes && <div style={{ fontSize: 11, color: c.textSecondary, marginTop: 3 }}>{r.notes}</div>}
                </div>
              ))}
            </div>
          )}
          {(results.opportunities || []).length > 0 && (
            <div style={card}>
              <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 12 }}>Opportunities ({results.opportunities.length})</div>
              {results.opportunities.map((o, i) => (
                <div key={i} style={{ padding: "10px 14px", borderRadius: 8, background: "#eff6ff", border: "1px solid #bfdbfe", marginBottom: 6, fontSize: 13, fontFamily: FONT }}>
                  <span style={{ fontWeight: 600, color: "#1d4ed8" }}>{o.opportunity}</span>
                  {o.notes && <div style={{ fontSize: 11, color: c.textSecondary, marginTop: 3 }}>{o.notes}</div>}
                </div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button onClick={() => setStep(0)} style={{ padding: "10px 20px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Back</button>
            <button onClick={proceedToEdit} disabled={!Object.values(selected).some(Boolean)}
              style={{ padding: "10px 24px", borderRadius: 8, border: "none", background: Object.values(selected).some(Boolean) ? c.accent : c.border, color: "#fff", fontSize: 13, fontWeight: 600, cursor: Object.values(selected).some(Boolean) ? "pointer" : "not-allowed", fontFamily: FONT }}>
              Edit & Assign ({Object.values(selected).filter(Boolean).length})
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Edit & Assign */}
      {step === 2 && !added && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {editTasks.map((t) => (
            <div key={t._key} style={{ ...card, padding: 16, display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: c.text, fontFamily: FONT }}>{t.title}</div>
                <div style={{ fontSize: 11, color: c.textSecondary, fontFamily: FONT, marginTop: 3, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <span>{t.owner}</span><span>&middot;</span><span>{t.priority}</span><span>&middot;</span><span>{t.phase}</span>
                  {t.due && <><span>&middot;</span><span>Due {t.due}</span></>}
                </div>
                {t.notes && <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.notes}</div>}
              </div>
              <button onClick={() => setEditingTask(t._key)} title="Edit task"
                style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 6, padding: "6px 8px", cursor: "pointer", color: c.textSecondary, flexShrink: 0 }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#3b82f6"; e.currentTarget.style.color = "#3b82f6"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = "#64748b"; }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
              </button>
              <button onClick={() => removeEditTask(t._key)} title="Remove task"
                style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 6, padding: "6px 8px", cursor: "pointer", color: c.textMuted, flexShrink: 0 }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#ef4444"; e.currentTarget.style.color = "#ef4444"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = "#94a3b8"; }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
          ))}
          {editTasks.length === 0 && <div style={{ ...card, textAlign: "center", color: c.textMuted, fontSize: 13, fontFamily: FONT }}>No tasks. Go back and select some.</div>}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
            <button onClick={() => setStep(1)} style={{ padding: "10px 20px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Back</button>
            <button onClick={handleAddToBoard} disabled={editTasks.length === 0}
              style={{ padding: "10px 24px", borderRadius: 8, border: "none", background: editTasks.length > 0 ? c.accent : c.border, color: "#fff", fontSize: 13, fontWeight: 600, cursor: editTasks.length > 0 ? "pointer" : "not-allowed", fontFamily: FONT }}>
              Add {editTasks.length} Tasks to Board
            </button>
          </div>
        </div>
      )}

      {/* Success */}
      {added && (
        <div style={{ ...card, textAlign: "center", padding: "48px 24px" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>&#10003;</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 8 }}>{editTasks.length} tasks added</div>
          <div style={{ fontSize: 13, color: c.textSecondary, fontFamily: FONT, marginBottom: 24 }}>Tasks created with their assigned status. Switch to Board or List view to see them.</div>
          <button onClick={reset} style={{ padding: "10px 24px", borderRadius: 8, border: "none", background: c.accent, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Process Another Transcript</button>
        </div>
      )}

      {/* Edit task modal */}
      {editingTask && (
        <TaskEditModal task={editTasks.find((t) => t._key === editingTask)} onSave={saveEditModal} onClose={() => setEditingTask(null)} projectId={projectId} projectPhases={projectPhases} />
      )}
      {takeawayModal && (
        <TakeawayModal
          type={takeawayModal}
          items={takeawayModal === "decisions" ? allDecisions : takeawayModal === "risks" ? allRisks : allOpportunities}
          logs={logs}
          onClose={() => setTakeawayModal(null)}
          onViewLog={(log) => { setTakeawayModal(null); setViewingLog(log); }}
        />
      )}
    </div>
  );
}
