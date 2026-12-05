import { useState } from "react";
import { STATUSES, PRIORITIES, DEFAULT_PHASES, FONT } from "../utils/constants";
import { parseDeps, calcDur, addDays, safeUrl, hubspotUrl } from "../utils/helpers";
import { useColors } from "../lib/theme.jsx";
import { useProjectTeam, addProjectMember } from "../lib/projectTeam";
import CommentThread from "./CommentThread";
import { useProofStore } from "../lib/proofStore";
import { useProofLinks } from "../lib/proofLinks.jsx";
import { StatusPill } from "./proofing/ui";

export default function TaskModal({ task, onSave, onDelete, onClose, allTasks, onOpenTask, user, projectId, projectPhases }) {
  const c = useColors();
  const { team: projectTeam, refresh: refreshTeam } = useProjectTeam(projectId);
  const phases = Array.isArray(projectPhases) && projectPhases.length > 0 ? projectPhases : DEFAULT_PHASES;
  const [form, setForm] = useState(task);
  const proofCtx = useProofLinks();
  const { proofs: allProofs } = useProofStore();
  const taskProofs = allProofs.filter((p) => p.taskId === task?.id);
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMember, setNewMember] = useState({ name: "", email: "" });
  const [addingMember, setAddingMember] = useState(false);
  const isNew = !task?.title;
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const links = Array.isArray(form.links) ? form.links : [];
  const setLink = (i, patch) => set("links", links.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const [showDepPicker, setShowDepPicker] = useState(false);
  const depIds = parseDeps(form.deps);
  const depTasks = depIds.map((id) => allTasks.find((t) => t.id === id)).filter(Boolean);
  const toggleDep = (id) => {
    const cur = parseDeps(form.deps);
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    set("deps", next.join(","));
  };
  const dur = calcDur(form.start, form.due);

  const handleDurChange = (newDur) => {
    if (form.start && newDur > 0) set("due", addDays(form.start, newDur));
  };
  const handleStartChange = (v) => {
    const d = calcDur(form.start, form.due);
    setForm((p) => ({ ...p, start: v, due: d && d > 0 ? addDays(v, d) : p.due }));
  };

  const L = ({ children }) => (
    <label style={{ fontSize: 11, fontWeight: 600, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT }}>
      {children}
    </label>
  );
  const Inp = ({ type, value, onChange, ...p }) => (
    <input
      type={type}
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, marginTop: 4, boxSizing: "border-box", background: c.bgInput, color: c.text }}
      {...p}
    />
  );

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: c.bgCard, borderRadius: 12, padding: 28, width: "100%", maxWidth: 520, maxHeight: "90vh", overflow: "auto", boxShadow: "0 25px 50px rgba(0,0,0,0.15)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: c.text, fontFamily: FONT }}>{isNew ? "New Task" : "Edit Task"}</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: c.textMuted }}>&#10005;</button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <input
            placeholder="Task title..."
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            autoFocus
            style={{ padding: "10px 12px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 14, fontFamily: FONT, outline: "none", width: "100%", boxSizing: "border-box", background: c.bgInput, color: c.text }}
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {/* Assignee — special-cased to inject "+ Add new user" */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <L>Assignee</L>
                {projectId && (
                  <button type="button" onClick={() => setShowAddMember((p) => !p)}
                    style={{ fontSize: 10, fontWeight: 600, color: showAddMember ? c.textMuted : c.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, padding: 0 }}>
                    {showAddMember ? "Cancel" : "+ Add new"}
                  </button>
                )}
              </div>
              <select
                value={form.owner}
                onChange={(e) => set("owner", e.target.value)}
                style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, background: c.bgInput, color: c.text, marginTop: 4 }}
              >
                {projectTeam.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            {/* Status / Priority / Phase */}
            {[
              { l: "Status", k: "status", o: STATUSES },
              { l: "Priority", k: "priority", o: PRIORITIES },
              { l: "Phase", k: "phase", o: phases },
            ].map(({ l, k, o }) => (
              <div key={k}>
                <L>{l}</L>
                <select
                  value={form[k]}
                  onChange={(e) => set(k, e.target.value)}
                  style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, background: c.bgInput, color: c.text, marginTop: 4 }}
                >
                  {o.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          {/* Inline "Add new project member" form */}
          {showAddMember && (
            <div style={{ background: c.bgCardHover, border: `1px solid ${c.border}`, borderRadius: 8, padding: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, marginBottom: 8 }}>
                Add person to this project
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
                <input autoFocus placeholder="Full name (e.g. J. Smith)" value={newMember.name}
                  onChange={(e) => setNewMember((p) => ({ ...p, name: e.target.value }))}
                  style={{ padding: "7px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, outline: "none" }} />
                <input placeholder="Email (optional)" value={newMember.email}
                  onChange={(e) => setNewMember((p) => ({ ...p, email: e.target.value }))}
                  style={{ padding: "7px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, outline: "none" }} />
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT }}>
                  New people are added as <strong style={{ color: c.textSecondary }}>Guests</strong> on this project only.
                </div>
                <button type="button" disabled={!newMember.name.trim() || addingMember}
                  onClick={async () => {
                    setAddingMember(true);
                    const { error } = await addProjectMember(projectId, { name: newMember.name, email: newMember.email, role: "guest" });
                    setAddingMember(false);
                    if (error) { alert("Failed to add: " + (error.message || error)); return; }
                    await refreshTeam();
                    set("owner", newMember.name.trim());
                    setNewMember({ name: "", email: "" });
                    setShowAddMember(false);
                  }}
                  style={{ padding: "7px 14px", borderRadius: 6, border: "none", background: newMember.name.trim() && !addingMember ? c.accent : c.border, color: "#fff", fontSize: 11, fontWeight: 600, cursor: newMember.name.trim() && !addingMember ? "pointer" : "not-allowed", fontFamily: FONT, flexShrink: 0 }}>
                  {addingMember ? "Adding..." : "Add & Assign"}
                </button>
              </div>
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            <div>
              <L>Start Date</L>
              <Inp type="date" value={form.start} onChange={handleStartChange} />
            </div>
            <div>
              <L>Due Date</L>
              <Inp type="date" value={form.due} onChange={(v) => set("due", v)} />
            </div>
            <div>
              <L>Duration</L>
              <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 4 }}>
                <input
                  type="number"
                  min="0"
                  value={dur !== null ? dur : ""}
                  onChange={(e) => handleDurChange(parseInt(e.target.value) || 0)}
                  placeholder="—"
                  style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, boxSizing: "border-box", background: c.bgInput, color: c.text }}
                />
                <span style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>days</span>
              </div>
            </div>
          </div>
          <div>
            <L>Description</L>
            <textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={3}
              placeholder="What needs to happen, context, blockers..."
              style={{ width: "100%", padding: "10px 12px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, resize: "vertical", marginTop: 4, boxSizing: "border-box", background: c.bgInput, color: c.text }}
            />
          </div>
          {/* Deliverable links */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <L>Deliverable links ({links.length})</L>
              <button type="button" onClick={() => set("links", [...links, { label: "", url: "" }])} style={{ fontSize: 11, fontWeight: 600, color: c.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>+ Add link</button>
            </div>
            {links.length === 0 && <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 6 }}>No links yet. Add the doc, folder, or asset this task produces.</div>}
            {links.map((l, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 2fr auto auto", gap: 6, marginTop: 6, alignItems: "center" }}>
                <input placeholder="Label" value={l.label || ""} onChange={(e) => setLink(i, { label: e.target.value })} style={{ padding: "7px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, minWidth: 0 }} />
                <input placeholder="https://..." value={l.url || ""} onChange={(e) => setLink(i, { url: e.target.value })} style={{ padding: "7px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, minWidth: 0 }} />
                {safeUrl(l.url) ? <a href={safeUrl(l.url)} target="_blank" rel="noopener noreferrer" title="Open" style={{ fontSize: 12, fontWeight: 600, color: c.accent, textDecoration: "none", fontFamily: FONT }}>Open &#8599;</a> : <span />}
                <button type="button" onClick={() => set("links", links.filter((_, j) => j !== i))} style={{ background: "none", border: "none", color: c.textMuted, cursor: "pointer", fontSize: 14 }}>&#10005;</button>
              </div>
            ))}
          </div>
          {/* HubSpot ticket */}
          <div>
            <L>HubSpot ticket ID</L>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ flex: 1 }}><Inp type="text" value={form.hubspot_ticket_id} onChange={(v) => set("hubspot_ticket_id", v.trim())} placeholder="e.g. 1234567890" /></div>
              {hubspotUrl(form.hubspot_ticket_id) && <a href={hubspotUrl(form.hubspot_ticket_id)} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, fontWeight: 600, color: c.accent, textDecoration: "none", fontFamily: FONT, marginTop: 4, whiteSpace: "nowrap" }}>Open ticket &#8599;</a>}
            </div>
          </div>
          {/* Proofs attached to this task */}
          {!isNew && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <L>Proofs ({taskProofs.length})</L>
                <button type="button" onClick={() => proofCtx.newProofFor(form)} style={{ fontSize: 11, fontWeight: 600, color: c.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>+ New proof</button>
              </div>
              {taskProofs.length === 0 && <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 6 }}>No proofs yet. Route a document for review and approval from this task.</div>}
              {taskProofs.map((p) => (
                <div key={p.id} style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, background: c.bgCardHover, border: `1px solid ${c.border}`, fontFamily: FONT }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span onClick={() => proofCtx.openProof(p.id)} style={{ fontSize: 13, fontWeight: 600, color: c.text, cursor: "pointer", textDecoration: "underline", textDecorationColor: c.border }}>{p.title}</span>
                    <StatusPill status={p.status} />
                  </div>
                  <div style={{ fontSize: 11.5, color: c.textMuted, marginTop: 4 }}>Document v{p.docVersion || 1} · Round {p.version - (p.roundBase || 0)} · {p.fileName}</div>
                </div>
              ))}
            </div>
          )}
          {/* Predecessors */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <L>Predecessors ({depIds.length})</L>
              <button onClick={() => setShowDepPicker(!showDepPicker)} style={{ fontSize: 11, fontWeight: 600, color: "#6366f1", background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>
                {showDepPicker ? "Complete" : "+ Add"}
              </button>
            </div>
            {depTasks.length > 0 && (
              <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
                {depTasks.map((dt) => (
                  <div key={dt.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", borderRadius: 8, background: c.bgCardHover, border: `1px solid ${c.border}`, fontSize: 12, fontFamily: FONT }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, overflow: "hidden" }}>
                      <span style={{ color: dt.status === "Complete" ? "#22c55e" : "#a855f7", fontSize: 14 }}>{dt.status === "Complete" ? "\u2713" : "\u23F3"}</span>
                      <span
                        onClick={(e) => { e.stopPropagation(); if (onOpenTask) onOpenTask(dt); }}
                        style={{ color: c.text, fontWeight: 500, cursor: "pointer", textDecoration: "underline", textDecorationColor: c.border, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                      >
                        {dt.title}
                      </span>
                      <span style={{ color: c.textMuted, flexShrink: 0 }}>{dt.owner}</span>
                    </div>
                    <button onClick={() => toggleDep(dt.id)} style={{ background: "none", border: "none", color: c.textMuted, cursor: "pointer", fontSize: 14, padding: "0 4px" }}>&#10005;</button>
                  </div>
                ))}
              </div>
            )}
            {depTasks.length === 0 && !showDepPicker && (
              <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 6 }}>No dependencies</div>
            )}
            {showDepPicker && (
              <div style={{ marginTop: 8, maxHeight: 160, overflow: "auto", border: `1px solid ${c.border}`, borderRadius: 8 }}>
                {allTasks
                  .filter((t) => t.id !== form.id && !depIds.includes(t.id))
                  .map((t) => (
                    <label
                      key={t.id}
                      style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderBottom: `1px solid ${c.borderSubtle}`, cursor: "pointer", fontSize: 12, fontFamily: FONT, color: c.text }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      <input type="checkbox" checked={false} onChange={() => toggleDep(t.id)} />
                      <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</span>
                      <span style={{ color: c.textMuted, flexShrink: 0 }}>{t.owner}</span>
                    </label>
                  ))}
              </div>
            )}
          </div>
          {/* Comments — only for existing tasks */}
          {!isNew && (
            <div style={{ borderTop: `1px solid ${c.borderSubtle}`, paddingTop: 4 }}>
              <CommentThread taskId={form.id} user={user} projectId={projectId} taskAssignee={form.owner} />
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 20, justifyContent: "flex-end" }}>
          {!isNew && (
            <button onClick={() => onDelete(form.id)} style={{ padding: "9px 16px", borderRadius: 8, border: "none", background: c.bg === "#0a0a0a" ? "#2a1515" : "#fef2f2", color: "#ef4444", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT, marginRight: "auto" }}>
              Delete
            </button>
          )}
          <button onClick={onClose} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
            Cancel
          </button>
          <button onClick={() => form.title.trim() && onSave(form)} style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: c.accent, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
