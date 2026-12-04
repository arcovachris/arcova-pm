import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { FONT } from "../utils/constants";
import { uid } from "../utils/helpers";
import { useColors } from "../lib/theme.jsx";
import { useProjectTeam } from "../lib/projectTeam";
import { buildWorkflowRun, ADVISOR_ONBOARDING } from "../lib/workflowInstance";
import { toDb, fromDb } from "../lib/taskMapper";

const emptyStep = () => ({ title: "", description: "", days: 1 });

function Modal({ title, onClose, children, width = 560 }) {
  const c = useColors();
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(30,25,15,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: c.bgCard, borderRadius: 14, padding: 28, width: "100%", maxWidth: width, maxHeight: "90vh", overflow: "auto", boxShadow: "0 25px 50px rgba(40,30,10,0.18)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h3 style={{ margin: 0, fontSize: 22, color: c.text }}>{title}</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: c.textMuted }}>&#10005;</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function WorkflowsView({ user, onProjectCreated, userRole }) {
  const c = useColors();
  const canEdit = userRole === "admin" || userRole === "super_user" || user?.id === "dev-user";
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState(null); // template draft
  const [running, setRunning] = useState(null); // template being run

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("workflow_templates").select("*").order("name");
    if (error) { setLoadError(error.message || "Could not load workflows"); setTemplates([]); }
    else { setLoadError(""); setTemplates(data || []); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const saveTemplate = async (t) => {
    const row = {
      id: t.id || `wf-${uid()}`,
      name: t.name.trim(),
      description: (t.description || "").trim(),
      ticket_type: (t.ticket_type || "").trim(),
      steps: t.steps.filter((s) => s.title.trim()).map((s) => ({ title: s.title.trim(), description: (s.description || "").trim(), days: Math.max(Number(s.days) || 1, 1) })),
      created_by: t.created_by || user?.email || null,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from("workflow_templates").upsert(row);
    if (error) { alert("Could not save workflow: " + error.message); return false; }
    await load();
    return true;
  };

  const deleteTemplate = async (t) => {
    if (!window.confirm(`Delete the "${t.name}" workflow? Projects already created from it are not affected.`)) return;
    const { error } = await supabase.from("workflow_templates").delete().eq("id", t.id);
    if (error) { alert("Could not delete: " + error.message); return; }
    load();
  };

  const card = { background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, padding: 20 };
  const btn = (primary) => ({ padding: "8px 16px", borderRadius: 8, border: primary ? "none" : `1px solid ${c.border}`, background: primary ? c.accent : c.bgCard, color: primary ? "#fff" : c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT });

  return (
    <div style={{ maxWidth: 1000 }}>
      <div style={{ fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: c.textMuted, fontFamily: FONT }}>Shared</div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <h1 style={{ margin: "6px 0 4px", fontSize: 36, color: c.text }}>Workflows</h1>
        {canEdit && <button onClick={() => setEditing({ name: "", description: "", ticket_type: "", steps: [emptyStep()] })} style={btn(true)}>+ New workflow</button>}
      </div>
      <div style={{ fontSize: 14, color: c.textSecondary, fontFamily: FONT, marginBottom: 22 }}>
        A shared bank of templated workflows. Run one to create a project with every step as a task, in order, tied to the HubSpot ticket it supports.
      </div>

      {loadError && (
        <div style={{ ...card, borderColor: c.accentRed, marginBottom: 18, fontSize: 13, color: c.text, fontFamily: FONT }}>
          Workflows could not be loaded: {loadError}. If this is a new setup, run the database migration in <code>supabase/migrations</code> first.
        </div>
      )}

      {!loading && !loadError && templates.length === 0 && (
        <div style={{ ...card, textAlign: "center", padding: 40 }}>
          <div style={{ fontSize: 15, color: c.text, fontFamily: FONT, marginBottom: 6 }}>No workflows yet</div>
          <div style={{ fontSize: 13, color: c.textSecondary, fontFamily: FONT, marginBottom: 16 }}>Start with the Advisor Onboarding workflow and adjust it to fit.</div>
          {canEdit && <button onClick={() => saveTemplate({ ...ADVISOR_ONBOARDING })} style={btn(true)}>Add Advisor Onboarding</button>}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(420px, 1fr))", gap: 16 }}>
        {templates.map((t) => (
          <div key={t.id} style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
              <div>
                <div style={{ fontSize: 22, fontFamily: "'Newsreader', Georgia, serif", color: c.text }}>{t.name}</div>
                {t.ticket_type && <div style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>Ticket type · {t.ticket_type}</div>}
              </div>
            </div>
            {t.description && <div style={{ fontSize: 13, color: c.textSecondary, fontFamily: FONT, marginTop: 10, lineHeight: 1.5 }}>{t.description}</div>}
            <ol style={{ margin: "14px 0 16px", paddingLeft: 20, fontSize: 13, color: c.text, fontFamily: FONT, lineHeight: 1.8 }}>
              {(t.steps || []).map((s, i) => (
                <li key={i}>{s.title} <span style={{ color: c.textMuted }}>· {s.days}d</span></li>
              ))}
            </ol>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {canEdit && <button onClick={() => setRunning(t)} style={btn(true)}>Run workflow</button>}
              {canEdit && <button onClick={() => setEditing({ ...t, steps: (t.steps || []).map((s) => ({ ...s })) })} style={btn(false)}>Edit</button>}
              {canEdit && <button onClick={() => deleteTemplate(t)} style={{ ...btn(false), color: c.accentRed, marginLeft: "auto" }}>Delete</button>}
            </div>
          </div>
        ))}
      </div>

      {editing && <TemplateEditor draft={editing} onClose={() => setEditing(null)} onSave={async (t) => { if (await saveTemplate(t)) setEditing(null); }} />}
      {running && <RunModal template={running} user={user} onClose={() => setRunning(null)} onCreated={(p, tasks) => { setRunning(null); onProjectCreated(p, tasks); }} />}
    </div>
  );
}

function TemplateEditor({ draft, onClose, onSave }) {
  const c = useColors();
  const [t, setT] = useState(draft);
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setT((p) => ({ ...p, [k]: v }));
  const setStep = (i, patch) => set("steps", t.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= t.steps.length) return;
    const steps = [...t.steps];
    [steps[i], steps[j]] = [steps[j], steps[i]];
    set("steps", steps);
  };
  const input = { width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, background: c.bgInput, color: c.text, boxSizing: "border-box" };
  const label = { fontSize: 11, fontWeight: 600, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, display: "block", marginBottom: 4 };
  const valid = t.name.trim() && t.steps.some((s) => s.title.trim());

  return (
    <Modal title={t.id ? "Edit workflow" : "New workflow"} onClose={onClose} width={640}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div><label style={label}>Name</label><input style={input} value={t.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Advisor Onboarding" autoFocus /></div>
        <div><label style={label}>Ticket type (what request triggers this)</label><input style={input} value={t.ticket_type || ""} onChange={(e) => set("ticket_type", e.target.value)} placeholder="e.g. Advisor Onboarding" /></div>
        <div><label style={label}>Description</label><textarea style={{ ...input, resize: "vertical" }} rows={2} value={t.description || ""} onChange={(e) => set("description", e.target.value)} /></div>
        <div>
          <label style={label}>Steps, in order</label>
          {t.steps.map((s, i) => (
            <div key={i} style={{ border: `1px solid ${c.border}`, borderRadius: 10, padding: 12, marginBottom: 8, background: c.bgCardHover }}>
              <div style={{ display: "grid", gridTemplateColumns: "auto 1fr 80px auto", gap: 8, alignItems: "center" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: c.textMuted, width: 18 }}>{i + 1}.</span>
                <input style={input} value={s.title} onChange={(e) => setStep(i, { title: e.target.value })} placeholder="Step title" />
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <input style={{ ...input, padding: "8px 6px" }} type="number" min="1" value={s.days} onChange={(e) => setStep(i, { days: e.target.value })} />
                  <span style={{ fontSize: 11, color: c.textMuted }}>days</span>
                </div>
                <div style={{ display: "flex", gap: 2 }}>
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} style={{ background: "none", border: "none", cursor: i === 0 ? "default" : "pointer", color: c.textMuted }}>&#9650;</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === t.steps.length - 1} style={{ background: "none", border: "none", cursor: i === t.steps.length - 1 ? "default" : "pointer", color: c.textMuted }}>&#9660;</button>
                  <button type="button" onClick={() => set("steps", t.steps.filter((_, j) => j !== i))} style={{ background: "none", border: "none", cursor: "pointer", color: c.textMuted }}>&#10005;</button>
                </div>
              </div>
              <input style={{ ...input, marginTop: 8 }} value={s.description || ""} onChange={(e) => setStep(i, { description: e.target.value })} placeholder="Task description (optional)" />
            </div>
          ))}
          <button type="button" onClick={() => set("steps", [...t.steps, emptyStep()])} style={{ fontSize: 12, fontWeight: 600, color: c.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>+ Add step</button>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
        <button onClick={onClose} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Cancel</button>
        <button disabled={!valid || saving} onClick={async () => { setSaving(true); await onSave(t); setSaving(false); }} style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: valid && !saving ? c.accent : c.border, color: "#fff", fontSize: 13, fontWeight: 600, cursor: valid && !saving ? "pointer" : "not-allowed", fontFamily: FONT }}>{saving ? "Saving..." : "Save workflow"}</button>
      </div>
    </Modal>
  );
}

function RunModal({ template, user, onClose, onCreated }) {
  const c = useColors();
  const { team } = useProjectTeam(null);
  const [name, setName] = useState("");
  const [ticketId, setTicketId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [owner, setOwner] = useState("Unassigned");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const input = { width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, background: c.bgInput, color: c.text, boxSizing: "border-box" };
  const label = { fontSize: 11, fontWeight: 600, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, display: "block", marginBottom: 4 };

  const run = async () => {
    if (!name.trim() || saving) return;
    setSaving(true); setError("");
    const { project, tasks } = buildWorkflowRun(template, { name: `${name.trim()} – ${template.name}`, ticketId: ticketId.trim(), startDate, owner });
    const { error: pErr } = await supabase.from("projects").insert(project);
    if (pErr) { setSaving(false); setError(pErr.message); return; }
    const { error: tErr } = await supabase.from("tasks").insert(tasks.map((t) => toDb(t, project.id)));
    if (tErr) {
      await supabase.from("projects").delete().eq("id", project.id);
      setSaving(false); setError("Could not create tasks: " + tErr.message); return;
    }
    // Make the creator a member and give them access so the project shows up for them
    try {
      const email = user?.email;
      if (email && user.id !== "dev-user") {
        const creator = user.user_metadata?.full_name || email.split("@")[0];
        await supabase.from("project_members").insert({ id: `pm-${uid()}`, project_id: project.id, name: creator, email, role: "creator" });
        await supabase.from("project_access").insert({ id: `pa-${uid()}`, user_email: email, project_id: project.id });
      }
    } catch { /* non-fatal */ }
    setSaving(false);
    onCreated(project, tasks.map((t) => fromDb(toDb(t, project.id))));
  };

  return (
    <Modal title={`Run "${template.name}"`} onClose={onClose} width={480}>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div><label style={label}>Advisor / client name</label><input style={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Jordan Smith" autoFocus /></div>
        <div><label style={label}>HubSpot ticket ID</label><input style={input} value={ticketId} onChange={(e) => setTicketId(e.target.value)} placeholder="Optional, e.g. 1234567890" /></div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div><label style={label}>Start date</label><input style={input} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
          <div><label style={label}>Assign all tasks to</label>
            <select style={input} value={owner} onChange={(e) => setOwner(e.target.value)}>{team.map((m) => <option key={m} value={m}>{m}</option>)}</select>
          </div>
        </div>
        <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.5 }}>
          Creates a project with {template.steps?.length || 0} tasks in order. Each task depends on the one before it, and due dates are set from the start date.
        </div>
        {error && <div style={{ fontSize: 12, color: c.accentRed, fontFamily: FONT }}>{error}</div>}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
        <button onClick={onClose} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Cancel</button>
        <button disabled={!name.trim() || saving} onClick={run} style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: name.trim() && !saving ? c.accent : c.border, color: "#fff", fontSize: 13, fontWeight: 600, cursor: name.trim() && !saving ? "pointer" : "not-allowed", fontFamily: FONT }}>{saving ? "Creating..." : "Create project"}</button>
      </div>
    </Modal>
  );
}
