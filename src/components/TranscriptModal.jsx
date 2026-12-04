import { useState, useRef } from "react";
import { FONT } from "../utils/constants";
import { uid } from "../utils/helpers";
import { useColors } from "../lib/theme.jsx";
import { callClaude } from "../lib/api";

async function processTranscript(text) {
  const res = await callClaude({
      model: "claude-sonnet-4-5",
      max_tokens: 16000,
      system: `Extract structured data from meeting transcripts for Arcova PM project management. Team: C. Contreras, B. Williams (developer). Return ONLY valid JSON with: "tasks" (title, owner [short names like C. Contreras], priority [Critical/High/Normal/Low], phase [default "Phase 0: Pre-Build"], notes, due [YYYY-MM-DD or null]), "decisions" (decision, madeBy, notes), "risks" (risk, likelihood, impact, notes). No markdown fences.`,
      messages: [{ role: "user", content: `Extract action items, decisions, and risks:\n\n${text}` }],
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

export default function TranscriptModal({ onClose, onAddTasks }) {
  const c = useColors();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [selected, setSelected] = useState({});
  const [error, setError] = useState(null);
  const [fileName, setFileName] = useState("");
  const fileRef = useRef();

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    const r = new FileReader();
    r.onload = (ev) => setText(ev.target.result);
    r.readAsText(file);
  };

  const process = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await processTranscript(text);
      setResults(r);
      const sel = {};
      (r.tasks || []).forEach((_, i) => (sel[`t${i}`] = true));
      setSelected(sel);
    } catch (e) {
      setError(`Failed to process: ${e?.message || "unknown error"}`);
    }
    setLoading(false);
  };

  const addSel = () => {
    const t = (results.tasks || [])
      .filter((_, i) => selected[`t${i}`])
      .map((t) => ({
        id: uid(),
        title: t.title,
        owner: t.owner || "Unassigned",
        status: "To Do",
        priority: t.priority || "Normal",
        phase: t.phase || "Phase 0: Pre-Build",
        start: new Date().toISOString().slice(0, 10),
        due: t.due || "",
        notes: t.notes || "",
        created: new Date().toISOString().slice(0, 10),
        deps: "",
      }));
    onAddTasks(t);
    onClose();
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: c.bgCard, borderRadius: 12, padding: 28, width: "100%", maxWidth: 700, maxHeight: "90vh", overflow: "auto", boxShadow: "0 25px 50px rgba(0,0,0,0.15)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: c.text, fontFamily: FONT }}>Process Transcript</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: c.textMuted }}>&#10005;</button>
        </div>
        {!results ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <input type="file" ref={fileRef} onChange={handleFile} accept=".txt,.md,.vtt,.srt" style={{ display: "none" }} />
            <div
              onClick={() => fileRef.current?.click()}
              style={{ border: `2px dashed ${c.border}`, borderRadius: 10, padding: "32px 20px", textAlign: "center", cursor: "pointer", background: c.bgCardHover }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#94a3b8")}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = c.border)}
            >
              <div style={{ fontSize: 28, marginBottom: 8 }}>&#128196;</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: c.text, fontFamily: FONT }}>{fileName || "Upload transcript file"}</div>
              <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 4 }}>.txt, .md, .vtt, .srt</div>
            </div>
            {text && (
              <div style={{ background: c.bgCardHover, borderRadius: 8, padding: "10px 14px", fontSize: 12, color: c.textSecondary, fontFamily: FONT, maxHeight: 100, overflow: "auto", border: `1px solid ${c.border}` }}>
                <span style={{ fontWeight: 600, color: "#0f172a" }}>{fileName}</span> ({Math.round(text.length / 1000)}K chars)
              </div>
            )}
            {error && <div style={{ color: "#ef4444", fontSize: 13, fontFamily: FONT }}>{error}</div>}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button onClick={onClose} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Cancel</button>
              <button onClick={process} disabled={!text.trim() || loading} style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: loading ? "#64748b" : "#0f172a", color: "#fff", fontSize: 13, fontWeight: 600, cursor: loading ? "wait" : "pointer", fontFamily: FONT }}>
                {loading ? "Processing..." : "Extract Tasks"}
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 8 }}>Proposed Tasks ({(results.tasks || []).length})</div>
              {(results.tasks || []).map((t, i) => (
                <label key={i} style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 8, border: `1px solid ${c.border}`, marginBottom: 6, cursor: "pointer", background: selected[`t${i}`] ? c.bgCardHover : c.bgCard, fontFamily: FONT }}>
                  <input type="checkbox" checked={!!selected[`t${i}`]} onChange={(e) => setSelected((p) => ({ ...p, [`t${i}`]: e.target.checked }))} style={{ marginTop: 3 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}>{t.title}</div>
                    <div style={{ fontSize: 11, color: c.textSecondary, marginTop: 2 }}>{t.owner || "Unassigned"} &middot; {t.priority || "Normal"}{t.due ? ` \u00B7 Due ${t.due}` : ""}</div>
                  </div>
                </label>
              ))}
            </div>
            {(results.decisions || []).length > 0 && (
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 8 }}>Decisions ({results.decisions.length})</div>
                {results.decisions.map((d, i) => (
                  <div key={i} style={{ padding: "8px 12px", borderRadius: 8, background: "#f0fdf4", border: "1px solid #dcfce7", marginBottom: 4, fontSize: 12, fontFamily: FONT }}>
                    <span style={{ fontWeight: 600, color: "#16a34a" }}>{d.madeBy}:</span> {d.decision}
                  </div>
                ))}
              </div>
            )}
            {(results.risks || []).length > 0 && (
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 8 }}>Risks ({results.risks.length})</div>
                {results.risks.map((r, i) => (
                  <div key={i} style={{ padding: "8px 12px", borderRadius: 8, background: "#fef2f2", border: "1px solid #fecaca", marginBottom: 4, fontSize: 12, fontFamily: FONT }}>
                    <span style={{ fontWeight: 600, color: "#ef4444" }}>{r.likelihood}/{r.impact}:</span> {r.risk}
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button onClick={() => setResults(null)} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Back</button>
              <button onClick={addSel} style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: "#0f172a", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
                Add {Object.values(selected).filter(Boolean).length} Tasks
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
