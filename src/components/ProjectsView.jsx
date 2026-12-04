import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { FONT, DEFAULT_PHASES } from "../utils/constants";
import { uid } from "../utils/helpers";
import { useColors } from "../lib/theme.jsx";
import { addProjectMember, removeProjectMember } from "../lib/projectTeam";

function ProjectAccessSection({ projectId, c }) {
  const [users, setUsers] = useState([]);
  const [access, setAccess] = useState([]);
  const [selected, setSelected] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [{ data: tm }, { data: pa }] = await Promise.all([
      supabase.from("team_members").select("id, email, first_name, last_name, role").eq("status", "active"),
      supabase.from("project_access").select("*").eq("project_id", projectId),
    ]);
    setUsers(tm || []);
    setAccess(pa || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [projectId]);

  const accessEmails = new Set(access.map((a) => a.user_email));
  const availableUsers = users.filter((u) => !accessEmails.has(u.email));

  const handleGrant = async () => {
    if (!selected) return;
    const id = `pa-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    await supabase.from("project_access").insert({ id, user_email: selected, project_id: projectId });
    setSelected("");
    setAdding(false);
    load();
  };

  const handleRevoke = async (accessId) => {
    await supabase.from("project_access").delete().eq("id", accessId);
    load();
  };

  if (loading) return null;

  return (
    <div style={{ padding: "12px 20px 16px", borderTop: `1px solid ${c.borderSubtle}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT }}>
          Who Can Access ({access.length})
        </div>
        {availableUsers.length > 0 && (
          <button onClick={() => setAdding((p) => !p)}
            style={{ fontSize: 11, fontWeight: 600, color: c.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>
            {adding ? "Cancel" : "+ Grant Access"}
          </button>
        )}
      </div>
      {adding && (
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <select value={selected} onChange={(e) => setSelected(e.target.value)} autoFocus
            style={{ flex: 1, padding: "6px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text }}>
            <option value="">Select a user...</option>
            {availableUsers.map((u) => <option key={u.email} value={u.email}>{u.first_name} {u.last_name} ({u.email}) {u.role === "guest" ? "— Guest" : ""}</option>)}
          </select>
          <button onClick={handleGrant} disabled={!selected}
            style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: selected ? c.accent : c.border, color: "#fff", fontSize: 11, fontWeight: 600, cursor: selected ? "pointer" : "not-allowed", fontFamily: FONT }}>
            Grant
          </button>
        </div>
      )}
      {access.length === 0 && !adding && (
        <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT }}>No users have been granted access to this project yet.</div>
      )}
      {access.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {access.map((a) => {
            const u = users.find((x) => x.email === a.user_email);
            return (
              <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", background: c.bgCardHover, border: `1px solid ${c.border}`, borderRadius: 6 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, color: c.text, fontFamily: FONT, fontWeight: 500 }}>
                    {u ? `${u.first_name} ${u.last_name}` : a.user_email}
                  </div>
                  <div style={{ fontSize: 10, color: c.textMuted, fontFamily: FONT }}>
                    {a.user_email}{u?.role ? ` · ${u.role === "admin" ? "Admin" : u.role === "guest" ? "Guest" : "Member"}` : ""}
                  </div>
                </div>
                <button onClick={() => handleRevoke(a.id)} title="Revoke access"
                  style={{ background: "none", border: "none", color: c.textMuted, cursor: "pointer", fontSize: 16, padding: "2px 6px", borderRadius: 4 }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "#ef4444")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = c.textMuted)}>&times;</button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ProjectMembersSection({ projectId, c }) {
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({ name: "", email: "", role: "guest" });
  const [adding, setAdding] = useState(false);

  const load = async () => {
    const { data } = await supabase.from("project_members").select("*").eq("project_id", projectId).order("created_at");
    setMembers(data || []);
  };

  useEffect(() => { load(); }, [projectId]);

  const handleAdd = async () => {
    if (!form.name.trim()) return;
    await addProjectMember(projectId, { name: form.name, email: form.email, role: form.role });
    setForm({ name: "", email: "", role: "guest" });
    setAdding(false);
    load();
  };

  const handleRemove = async (id) => {
    await removeProjectMember(id);
    load();
  };

  return (
    <div style={{ padding: "12px 20px 16px", borderTop: `1px solid ${c.borderSubtle}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT }}>
          Project Assignees ({members.length})
        </div>
        <button onClick={() => setAdding((p) => !p)}
          style={{ fontSize: 11, fontWeight: 600, color: c.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>
          {adding ? "Cancel" : "+ Add Person"}
        </button>
      </div>
      {adding && (
        <div style={{ background: c.bgCardHover, border: `1px solid ${c.border}`, borderRadius: 8, padding: 10, marginBottom: 8 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 110px", gap: 6, marginBottom: 6 }}>
            <input autoFocus value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Full name (e.g. J. Smith)"
              onKeyDown={(e) => { if (e.key === "Enter") handleAdd(); if (e.key === "Escape") { setAdding(false); setForm({ name: "", email: "", role: "guest" }); } }}
              style={{ padding: "6px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, outline: "none" }} />
            <input value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="Email (optional)"
              style={{ padding: "6px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, outline: "none" }} />
            <select value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
              style={{ padding: "6px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, outline: "none" }}>
              <option value="guest">Guest</option>
              <option value="member">Member</option>
              <option value="creator">Creator</option>
            </select>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT }}>New people default to Guest.</div>
            <button onClick={handleAdd} disabled={!form.name.trim()}
              style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: form.name.trim() ? c.accent : c.border, color: "#fff", fontSize: 11, fontWeight: 600, cursor: form.name.trim() ? "pointer" : "not-allowed", fontFamily: FONT }}>Add</button>
          </div>
        </div>
      )}
      {members.length === 0 && !adding && (
        <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT }}>No one added yet. Account holders with project access are always available; add people here for guest contacts specific to this project.</div>
      )}
      {members.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {members.map((m) => (
            <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 10px", background: c.bgCardHover, border: `1px solid ${c.border}`, borderRadius: 14, fontSize: 11, fontFamily: FONT, color: c.text }}>
              <span>{m.name}</span>
              <span style={{ fontSize: 9, fontWeight: 600, color: m.role === "creator" ? "#22c55e" : m.role === "member" ? c.accentBlue : c.textMuted, background: c.bgCard, padding: "1px 5px", borderRadius: 8, textTransform: "uppercase", letterSpacing: "0.04em" }}>{m.role || "guest"}</span>
              <button onClick={() => handleRemove(m.id)} title="Remove" style={{ background: "none", border: "none", color: c.textMuted, cursor: "pointer", fontSize: 14, padding: 0, lineHeight: 1 }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "#ef4444")} onMouseLeave={(e) => (e.currentTarget.style.color = c.textMuted)}>&times;</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Per-project phases editor
function ProjectPhasesSection({ project, onUpdate, c }) {
  const initial = Array.isArray(project.phases) && project.phases.length > 0 ? project.phases : DEFAULT_PHASES;
  const [phases, setPhases] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newPhase, setNewPhase] = useState("");

  useEffect(() => {
    setPhases(Array.isArray(project.phases) && project.phases.length > 0 ? project.phases : DEFAULT_PHASES);
  }, [project.id, project.phases]);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const final = phases.filter((p) => p.trim()).map((p) => p.trim());
    // Always keep "Unphased" as the final option so legacy tasks don't orphan
    if (!final.includes("Unphased")) final.push("Unphased");
    const { error } = await supabase.from("projects").update({ phases: final }).eq("id", project.id);
    setSaving(false);
    if (error) { alert("Failed to save: " + error.message); return; }
    setPhases(final);
    setEditing(false);
    onUpdate({ ...project, phases: final });
  };

  const resetToDefault = () => {
    if (!confirm("Reset this project's phases back to the default list? (Tasks tagged with a phase that no longer exists will fall back to 'Unphased' in dropdowns.)")) return;
    setPhases(DEFAULT_PHASES);
  };

  const movePhase = (idx, dir) => {
    const next = [...phases];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setPhases(next);
  };

  return (
    <div style={{ padding: "12px 20px 16px", borderTop: `1px solid ${c.borderSubtle}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT }}>
          Phases ({phases.length})
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          {editing && (
            <button onClick={resetToDefault} style={{ fontSize: 11, fontWeight: 600, color: c.textMuted, background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>
              Reset to default
            </button>
          )}
          <button onClick={() => { if (editing) { setPhases(initial); } setEditing((p) => !p); }}
            style={{ fontSize: 11, fontWeight: 600, color: editing ? c.textMuted : c.accent, background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>
            {editing ? "Cancel" : "Edit"}
          </button>
        </div>
      </div>
      {!editing ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {phases.map((p, i) => (
            <div key={i} style={{ padding: "4px 10px", background: c.bgCardHover, border: `1px solid ${c.border}`, borderRadius: 14, fontSize: 11, fontFamily: FONT, color: c.text }}>
              {p}
            </div>
          ))}
        </div>
      ) : (
        <div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 10 }}>
            {phases.map((p, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 8px", background: c.bgCardHover, border: `1px solid ${c.border}`, borderRadius: 6 }}>
                <button onClick={() => movePhase(i, -1)} disabled={i === 0}
                  style={{ background: "none", border: "none", color: c.textMuted, cursor: i === 0 ? "default" : "pointer", fontSize: 11, padding: "0 4px", opacity: i === 0 ? 0.3 : 1 }}>▲</button>
                <button onClick={() => movePhase(i, 1)} disabled={i === phases.length - 1}
                  style={{ background: "none", border: "none", color: c.textMuted, cursor: i === phases.length - 1 ? "default" : "pointer", fontSize: 11, padding: "0 4px", opacity: i === phases.length - 1 ? 0.3 : 1 }}>▼</button>
                <input value={p} onChange={(e) => { const next = [...phases]; next[i] = e.target.value; setPhases(next); }}
                  style={{ flex: 1, padding: "5px 8px", border: `1px solid ${c.border}`, borderRadius: 4, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, outline: "none" }} />
                <button onClick={() => setPhases(phases.filter((_, idx) => idx !== i))} title="Remove"
                  style={{ background: "none", border: "none", color: c.textMuted, cursor: "pointer", fontSize: 14, padding: "0 4px" }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "#ef4444")} onMouseLeave={(e) => (e.currentTarget.style.color = c.textMuted)}>&times;</button>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            <input value={newPhase} onChange={(e) => setNewPhase(e.target.value)}
              placeholder="New phase name"
              onKeyDown={(e) => { if (e.key === "Enter" && newPhase.trim()) { setPhases([...phases, newPhase.trim()]); setNewPhase(""); } }}
              style={{ flex: 1, padding: "6px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.text, outline: "none" }} />
            <button onClick={() => { if (newPhase.trim()) { setPhases([...phases, newPhase.trim()]); setNewPhase(""); } }} disabled={!newPhase.trim()}
              style={{ padding: "6px 12px", borderRadius: 6, border: `1px solid ${c.border}`, background: c.bgCard, color: newPhase.trim() ? c.accent : c.textMuted, fontSize: 11, fontWeight: 600, cursor: newPhase.trim() ? "pointer" : "not-allowed", fontFamily: FONT }}>Add</button>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button onClick={save} disabled={saving} style={{ padding: "6px 16px", borderRadius: 6, border: "none", background: c.accent, color: "#fff", fontSize: 11, fontWeight: 600, cursor: saving ? "wait" : "pointer", fontFamily: FONT }}>
              {saving ? "Saving..." : "Save phases"}
            </button>
          </div>
          <div style={{ fontSize: 10, color: c.textMuted, fontFamily: FONT, marginTop: 8, lineHeight: 1.5 }}>
            Default order preserved. "Unphased" is auto-appended on save so legacy tasks stay valid. Reordering is reflected wherever tasks are grouped by phase.
          </div>
        </div>
      )}
    </div>
  );
}

// Generate a URL-safe share token (~22 chars)
function genShareToken() {
  const bytes = new Uint8Array(16);
  (window.crypto || window.msCrypto).getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function CreateProjectModal({ onClose, onCreate }) {
  const c = useColors();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("private"); // 'private' | 'shareable'
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null); // { project, shareUrl } after success
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    const isPublic = visibility === "shareable";
    const shareToken = isPublic ? genShareToken() : null;
    const project = {
      id: `proj-${uid()}`,
      name: name.trim(),
      description: description.trim(),
      status: "active",
      created_at: new Date().toISOString(),
      is_public: isPublic,
      share_token: shareToken,
      phases: DEFAULT_PHASES,
    };
    const { error } = await supabase.from("projects").insert(project);
    if (error) { setSaving(false); console.error("Failed to create project:", error); alert("Failed to create project: " + error.message); return; }

    // Seed the creator as the initial assignable member on this project
    try {
      const { data: me } = await supabase.auth.getUser();
      const email = me?.user?.email;
      if (email) {
        const { data: tm } = await supabase.from("team_members").select("first_name, last_name, email").eq("email", email).maybeSingle();
        const creatorName = tm ? [tm.first_name, tm.last_name].filter(Boolean).join(" ").trim() : email.split("@")[0];
        if (creatorName) {
          await supabase.from("project_members").insert({
            id: `pm-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
            project_id: project.id,
            name: creatorName,
            email,
            role: "creator",
          });
        }
      }
    } catch (e) { console.warn("Failed to seed project creator as member:", e); }

    setSaving(false);
    onCreate(project);
    if (isPublic) {
      const shareUrl = `${window.location.origin}/shared/${shareToken}`;
      setCreated({ project, shareUrl });
    } else {
      onClose();
    }
  };

  const copyUrl = async () => {
    if (!created?.shareUrl) return;
    try {
      await navigator.clipboard.writeText(created.shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  const radioRow = (value, label, desc, icon) => {
    const selected = visibility === value;
    return (
      <div
        onClick={() => setVisibility(value)}
        style={{
          border: `1px solid ${selected ? "#3f7186" : c.border}`,
          background: selected ? (c.bgCardHover || c.bgCard) : c.bgCard,
          borderRadius: 10,
          padding: "12px 14px",
          cursor: "pointer",
          display: "flex",
          gap: 12,
          alignItems: "flex-start",
          transition: "border-color 0.12s, background 0.12s",
        }}
      >
        <div style={{ marginTop: 2, width: 16, height: 16, borderRadius: "50%", border: `2px solid ${selected ? "#3f7186" : c.border}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          {selected && <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#3f7186" }} />}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: c.text, fontFamily: FONT, display: "flex", alignItems: "center", gap: 6 }}>
            <span>{icon}</span> {label}
          </div>
          <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 2, lineHeight: 1.5 }}>{desc}</div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1100, padding: 20 }} onClick={created ? undefined : onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: c.bgCard, borderRadius: 12, padding: 28, width: "100%", maxWidth: 480, boxShadow: "0 25px 50px rgba(0,0,0,0.15)" }}>
        {created ? (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: c.text, fontFamily: FONT }}>Project created &#10003;</h3>
              <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: c.textMuted }}>&times;</button>
            </div>
            <div style={{ fontSize: 13, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.6, marginBottom: 16 }}>
              <strong>{created.project.name}</strong> is shareable via the URL below. Anyone with the link can view tasks and comments (read-only, no login required). You can turn sharing off any time from the project settings.
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <input
                readOnly
                value={created.shareUrl}
                onFocus={(e) => e.target.select()}
                style={{ flex: 1, padding: "10px 12px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 12, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", background: c.bgInput, color: c.text, outline: "none", minWidth: 0 }}
              />
              <button onClick={copyUrl} style={{ padding: "10px 16px", borderRadius: 8, border: "none", background: copied ? "#22c55e" : c.accent, color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT, flexShrink: 0 }}>
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button onClick={onClose} style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: c.accent, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Done</button>
            </div>
          </>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: c.text, fontFamily: FONT }}>New Project</h3>
              <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: c.textMuted }}>&times;</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT }}>Project Name *</label>
                <input
                  value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="e.g. Simmons Flooring OS"
                  style={{ width: "100%", padding: "10px 12px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 14, fontFamily: FONT, marginTop: 4, boxSizing: "border-box", outline: "none", background: c.bgInput, color: c.text }}
                  onFocus={(e) => (e.currentTarget.style.borderColor = "#3f7186")}
                  onBlur={(e) => (e.currentTarget.style.borderColor = c.border)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
                />
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT }}>Description</label>
                <textarea
                  value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Brief description of the project scope..."
                  style={{ width: "100%", padding: "10px 12px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, marginTop: 4, resize: "vertical", boxSizing: "border-box", outline: "none", background: c.bgInput, color: c.text }}
                  onFocus={(e) => (e.currentTarget.style.borderColor = "#3f7186")}
                  onBlur={(e) => (e.currentTarget.style.borderColor = c.border)}
                />
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, display: "block", marginBottom: 8 }}>Visibility</label>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {radioRow("private", "Private", "Only users with project access can view. Best for internal work.", "\u{1F512}")}
                  {radioRow("shareable", "Shareable via URL", "A read-only link lets anyone view this project without logging in. You can revoke anytime.", "\u{1F517}")}
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 20, justifyContent: "flex-end" }}>
              <button onClick={onClose} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Cancel</button>
              <button onClick={handleCreate} disabled={!name.trim() || saving}
                style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: name.trim() && !saving ? c.accent : c.border, color: "#fff", fontSize: 13, fontWeight: 600, cursor: name.trim() && !saving ? "pointer" : "not-allowed", fontFamily: FONT }}>
                {saving ? "Creating..." : "Create Project"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ProjectSharingSection({ project, onUpdate, c }) {
  const [isPublic, setIsPublic] = useState(!!project.is_public);
  const [shareToken, setShareToken] = useState(project.share_token || "");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setIsPublic(!!project.is_public);
    setShareToken(project.share_token || "");
  }, [project.id, project.is_public, project.share_token]);

  const shareUrl = shareToken ? `${window.location.origin}/shared/${shareToken}` : "";

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    if (!isPublic) {
      // Turn ON sharing — generate token if missing
      const token = shareToken || genShareToken();
      const { error } = await supabase.from("projects").update({ is_public: true, share_token: token }).eq("id", project.id);
      if (!error) { setIsPublic(true); setShareToken(token); onUpdate({ ...project, is_public: true, share_token: token }); }
      else alert("Failed to enable sharing: " + error.message);
    } else {
      // Turn OFF — keep token on the row but flip is_public off (so URL stops working)
      const { error } = await supabase.from("projects").update({ is_public: false }).eq("id", project.id);
      if (!error) { setIsPublic(false); onUpdate({ ...project, is_public: false }); }
      else alert("Failed to disable sharing: " + error.message);
    }
    setBusy(false);
  };

  const regenerate = async () => {
    if (busy) return;
    if (!confirm("Regenerate share link? The old URL will immediately stop working.")) return;
    setBusy(true);
    const token = genShareToken();
    const { error } = await supabase.from("projects").update({ share_token: token, is_public: true }).eq("id", project.id);
    if (!error) { setShareToken(token); setIsPublic(true); onUpdate({ ...project, share_token: token, is_public: true }); }
    else alert("Failed to regenerate: " + error.message);
    setBusy(false);
  };

  const copyUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  return (
    <div style={{ padding: "12px 20px 16px", borderTop: `1px solid ${c.borderSubtle}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT }}>
          Sharing
        </div>
        <button onClick={toggle} disabled={busy}
          style={{ fontSize: 11, fontWeight: 600, color: isPublic ? "#ef4444" : c.accent, background: "none", border: "none", cursor: busy ? "wait" : "pointer", fontFamily: FONT }}>
          {isPublic ? "Disable public link" : "+ Enable public link"}
        </button>
      </div>
      {!isPublic && (
        <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, lineHeight: 1.5 }}>
          This project is private. Only users granted access above can view it.
        </div>
      )}
      {isPublic && shareUrl && (
        <div>
          <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, lineHeight: 1.5, marginBottom: 8 }}>
            Anyone with the link below can view this project (read-only, no login required).
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              readOnly value={shareUrl} onFocus={(e) => e.target.select()}
              style={{ flex: 1, padding: "7px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 11, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", background: c.bgInput, color: c.text, outline: "none", minWidth: 0 }}
            />
            <button onClick={copyUrl} style={{ padding: "7px 12px", borderRadius: 6, border: "none", background: copied ? "#22c55e" : c.accent, color: "#fff", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT, flexShrink: 0 }}>
              {copied ? "Copied" : "Copy"}
            </button>
            <button onClick={regenerate} disabled={busy} title="Regenerate link — old URL stops working"
              style={{ padding: "7px 10px", borderRadius: 6, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textMuted, fontSize: 11, cursor: busy ? "wait" : "pointer", fontFamily: FONT, flexShrink: 0 }}>
              &#8635;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProjectsView({ projects, activeProjectId, onProjectChange, onProjectsUpdate, userRole }) {
  const c = useColors();
  const [showCreate, setShowCreate] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const canCreate = userRole === "admin" || userRole === "super_user";

  const handleCreate = (project) => {
    onProjectsUpdate([...projects, project]);
    onProjectChange(project.id);
  };

  const handleDelete = async (projectId) => {
    if (!confirm("Delete this project and all its tasks, comments, and meeting logs? This cannot be undone.")) return;
    setDeleting(projectId);
    // Delete in order: comments → meeting_logs → tasks → project
    await supabase.from("comments").delete().eq("project_id", projectId);
    await supabase.from("meeting_logs").delete().eq("project_id", projectId);
    await supabase.from("tasks").delete().eq("project_id", projectId);
    await supabase.from("projects").delete().eq("id", projectId);
    const updated = projects.filter((p) => p.id !== projectId);
    onProjectsUpdate(updated);
    if (activeProjectId === projectId && updated.length > 0) onProjectChange(updated[0].id);
    setDeleting(null);
  };

  const card = { background: c.bgCard, borderRadius: 10, border: `1px solid ${c.border}` };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: c.text, fontFamily: FONT }}>Projects</h2>
          <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>{projects.length} active project{projects.length !== 1 ? "s" : ""}</div>
        </div>
        {canCreate && (
          <button onClick={() => setShowCreate(true)}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 8, border: "none", background: c.accent, color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            New Project
          </button>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {projects.map((p) => {
          const isActive = p.id === activeProjectId;
          return (
            <div key={p.id} style={{ ...card, padding: 0, overflow: "hidden" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: c.text, fontFamily: FONT }}>{p.name}</span>
                    {isActive && <span style={{ fontSize: 9, fontWeight: 600, color: "#22c55e", background: "#f0fdf4", padding: "2px 8px", borderRadius: 10, fontFamily: FONT }}>Active</span>}
                  </div>
                  {p.description && <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, marginTop: 4 }}>{p.description}</div>}
                  <div style={{ fontSize: 10, color: c.textMuted, fontFamily: FONT, marginTop: 4 }}>
                    Created {new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  {!isActive && (
                    <button onClick={() => onProjectChange(p.id)}
                      style={{ padding: "7px 14px", borderRadius: 6, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#3f7186"; e.currentTarget.style.color = "#3f7186"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textSecondary; }}>
                      Switch
                    </button>
                  )}
                  <button onClick={() => handleDelete(p.id)} disabled={deleting === p.id}
                    style={{ padding: "7px 10px", borderRadius: 6, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textMuted, fontSize: 11, cursor: deleting === p.id ? "wait" : "pointer" }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#ef4444"; e.currentTarget.style.color = "#ef4444"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textMuted; }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>
                  </button>
                </div>
              </div>
              {userRole === "admin" && <ProjectAccessSection projectId={p.id} c={c} />}
              {canCreate && <ProjectSharingSection project={p} onUpdate={(updated) => onProjectsUpdate(projects.map((x) => x.id === updated.id ? updated : x))} c={c} />}
              {canCreate && <ProjectPhasesSection project={p} onUpdate={(updated) => onProjectsUpdate(projects.map((x) => x.id === updated.id ? updated : x))} c={c} />}
              <ProjectMembersSection projectId={p.id} c={c} />
            </div>
          );
        })}
      </div>

      {projects.length === 0 && (
        <div style={{ ...card, padding: "48px 24px", textAlign: "center" }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>&#128203;</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: c.text, fontFamily: FONT, marginBottom: 6 }}>No projects yet</div>
          <div style={{ fontSize: 13, color: c.textMuted, fontFamily: FONT, marginBottom: 20 }}>{canCreate ? "Create your first project to get started." : "You don't have access to any projects. Ask an admin to grant you access."}</div>
          {canCreate && (
            <button onClick={() => setShowCreate(true)}
              style={{ padding: "10px 24px", borderRadius: 8, border: "none", background: c.accent, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
              Create Project
            </button>
          )}
        </div>
      )}

      {showCreate && <CreateProjectModal onClose={() => setShowCreate(false)} onCreate={handleCreate} />}
    </div>
  );
}

export { CreateProjectModal };
