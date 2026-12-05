import { useState } from "react";
import { FONT, STATUS_COLORS } from "../utils/constants";
import { useColors } from "../lib/theme.jsx";
import { supabase } from "../lib/supabase";
import { useProofStore } from "../lib/proofStore";
import { useProofLinks } from "../lib/proofLinks.jsx";
import { isClosed } from "../utils/risks";
import ProjectOverview from "./ProjectOverview";
import { StatusPill } from "./proofing/ui";
import { ProjectMembersSection, ProjectSharingSection } from "./ProjectsView";

// One project, top to bottom: overview, the task list in workflow order, and its documents (proofs).
// Click a task to open it in a popup.
export default function ProjectPage({ project, tasks, onTaskClick, onAddTask, onProjectsUpdate, projects, onDeleted, userRole }) {
  const c = useColors();
  const { proofs } = useProofStore();
  const proofCtx = useProofLinks();
  const [showSettings, setShowSettings] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const canManage = userRole === "admin" || userRole === "super_user";

  const list = [...tasks].sort((a, b) => (a.start || a.due || "9999").localeCompare(b.start || b.due || "9999") || (a.due || "9999").localeCompare(b.due || "9999"));
  const projectProofs = proofs.filter((p) => p.projectId === project.id);
  const taskTitle = (id) => tasks.find((t) => t.id === id)?.title;
  const today = new Date().toISOString().slice(0, 10);

  const handleDelete = async () => {
    if (!window.confirm("Delete this project and all its tasks and comments? This cannot be undone.")) return;
    setDeleting(true);
    await supabase.from("comments").delete().eq("project_id", project.id);
    await supabase.from("meeting_logs").delete().eq("project_id", project.id);
    await supabase.from("tasks").delete().eq("project_id", project.id);
    await supabase.from("projects").delete().eq("id", project.id);
    onProjectsUpdate(projects.filter((p) => p.id !== project.id));
    onDeleted(project.id);
  };

  const card = { background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, marginBottom: 18 };
  const heading = { fontSize: 15, fontWeight: 600, color: c.text, fontFamily: FONT };
  const th = { textAlign: "left", fontSize: 10.5, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: c.textMuted, padding: "9px 14px", borderBottom: `1px solid ${c.border}`, fontFamily: FONT, whiteSpace: "nowrap" };
  const td = { padding: "11px 14px", borderBottom: `1px solid ${c.borderSubtle}`, fontFamily: FONT, fontSize: 13, color: c.text, verticalAlign: "middle" };
  const statusPill = (st) => {
    const col = STATUS_COLORS[st] || c.textMuted;
    const color = typeof col === "string" ? col : col.text || col.color || c.textMuted;
    return <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color, whiteSpace: "nowrap" }}><span style={{ width: 7, height: 7, borderRadius: "50%", background: color }} />{st}</span>;
  };

  return (
    <div style={{ maxWidth: 1100 }}>
      <ProjectOverview project={project} tasks={tasks} />

      {/* Tasks */}
      <div style={card}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px 8px" }}>
          <div style={heading}>Tasks <span style={{ color: c.textMuted, fontWeight: 500 }}>({list.length})</span></div>
          <button onClick={onAddTask} style={{ padding: "6px 12px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.text, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>+ Add task</button>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr>{["#", "Task", "Assignee", "Start", "Due", "Status"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={6} style={{ ...td, color: c.textMuted }}>No tasks yet. Add the first one.</td></tr>}
              {list.map((t, i) => {
                const overdue = t.due && !isClosed(t.status) && t.due < today;
                return (
                  <tr key={t.id} onClick={() => onTaskClick(t)} style={{ cursor: "pointer" }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = c.bgCardHover; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                    <td style={{ ...td, color: c.textMuted, width: 36 }}>{i + 1}</td>
                    <td style={{ ...td, fontWeight: 600, textDecoration: t.status === "Canceled" ? "line-through" : "none", color: t.status === "Complete" || t.status === "Canceled" ? c.textSecondary : c.text }}>{t.title}</td>
                    <td style={{ ...td, color: c.textSecondary, whiteSpace: "nowrap" }}>{t.owner}</td>
                    <td style={{ ...td, color: c.textSecondary, whiteSpace: "nowrap" }}>{t.start || "—"}</td>
                    <td style={{ ...td, whiteSpace: "nowrap", color: overdue ? c.accentRed : c.textSecondary, fontWeight: overdue ? 600 : 400 }}>{t.due || "—"}{overdue ? " · overdue" : ""}</td>
                    <td style={td}>{statusPill(t.status)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Documents */}
      <div style={card}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px 8px" }}>
          <div style={heading}>Documents <span style={{ color: c.textMuted, fontWeight: 500 }}>({projectProofs.length})</span></div>
          <button onClick={() => proofCtx.newProofFor({ project_id: project.id, id: "" })} style={{ padding: "6px 12px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.text, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>+ New proof</button>
        </div>
        <div style={{ padding: "0 18px 16px" }}>
          {projectProofs.length === 0 && <div style={{ fontSize: 13, color: c.textMuted, fontFamily: FONT }}>No documents yet. Proofs routed for this project's work will live here.</div>}
          {projectProofs.map((p) => (
            <div key={p.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "10px 12px", marginTop: 8, borderRadius: 8, background: c.bg, border: `1px solid ${c.border}` }}>
              <div style={{ minWidth: 0 }}>
                <span onClick={() => proofCtx.openProof(p.id)} style={{ fontSize: 13.5, fontWeight: 600, color: c.accentBlue, cursor: "pointer", fontFamily: FONT }}>{p.title} ↗</span>
                <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>Proof · Document v{p.docVersion || 1} · Round {p.version - (p.roundBase || 0)}{taskTitle(p.taskId) ? <> · for task "{taskTitle(p.taskId)}"</> : null}</div>
              </div>
              <StatusPill status={p.status} />
            </div>
          ))}
        </div>
      </div>

      {/* Settings (sharing, guest contacts, delete) */}
      {canManage && (
        <div style={card}>
          <div onClick={() => setShowSettings((v) => !v)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 18px", cursor: "pointer" }}>
            <div style={heading}>Project settings</div>
            <span style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>{showSettings ? "Hide" : "Show"}</span>
          </div>
          {showSettings && (
            <div style={{ borderTop: `1px solid ${c.borderSubtle}` }}>
              <ProjectSharingSection project={project} onUpdate={(updated) => onProjectsUpdate(projects.map((x) => (x.id === updated.id ? updated : x)))} c={c} />
              <ProjectMembersSection projectId={project.id} c={c} />
              <div style={{ padding: "14px 18px", borderTop: `1px solid ${c.borderSubtle}` }}>
                <button onClick={handleDelete} disabled={deleting} style={{ padding: "7px 14px", borderRadius: 8, border: `1px solid ${c.accentRed}`, background: "transparent", color: c.accentRed, fontSize: 12, fontWeight: 600, cursor: deleting ? "wait" : "pointer", fontFamily: FONT }}>Delete project</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
