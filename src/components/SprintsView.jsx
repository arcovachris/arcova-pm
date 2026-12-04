import { useEffect, useMemo, useState } from "react";
import { FONT, STATUS_COLORS } from "../utils/constants";
import { useColors } from "../lib/theme.jsx";
import { supabase } from "../lib/supabase";
import { uid, addDays } from "../utils/helpers";

// Two-week sprints. Each sprint has a few goals, and every goal points at a bigger project, so a
// project shows up across several sprints. The tasks under a goal are that project's tasks due
// inside the sprint window, so nothing needs to be assigned to a sprint by hand.
const SPRINT_DAYS = 14;
const fmt = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const todayStr = () => new Date().toISOString().slice(0, 10);
const inWindow = (t, s) => t.due && t.due >= s.start_date && t.due <= s.end_date;

export default function SprintsView({ projects, tasks, onTaskClick, onOpenProject }) {
  const c = useColors();
  const [sprints, setSprints] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [goalText, setGoalText] = useState("");
  const [goalProject, setGoalProject] = useState("");

  useEffect(() => {
    let live = true;
    supabase.from("sprints").select("*").order("start_date").then(({ data, error }) => {
      if (!live) return;
      if (error) { setLoadError(error.message || "Could not load sprints."); setSprints([]); return; }
      const rows = (data || []).map((r) => ({ ...r, goals: Array.isArray(r.goals) ? r.goals : [] }));
      setSprints(rows);
      const today = todayStr();
      const current = rows.find((s) => s.start_date <= today && today <= s.end_date) || rows.find((s) => s.start_date > today) || rows[rows.length - 1];
      setSelectedId(current?.id || null);
    });
    return () => { live = false; };
  }, []);

  const today = todayStr();
  const projectById = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);
  const projectTasks = useMemo(() => tasks.filter((t) => !t.is_personal && projectById[t.project_id] && t.status !== "Canceled"), [tasks, projectById]);
  const list = sprints || [];
  const selected = list.find((s) => s.id === selectedId) || null;
  const isCurrent = (s) => s.start_date <= today && today <= s.end_date;

  const saveGoals = async (sprint, goals) => {
    setSprints((prev) => prev.map((s) => (s.id === sprint.id ? { ...s, goals } : s)));
    await supabase.from("sprints").update({ goals }).eq("id", sprint.id);
  };
  const addGoal = async () => {
    if (!selected || !goalText.trim() || !goalProject) return;
    await saveGoals(selected, [...selected.goals, { id: uid(), text: goalText.trim(), project_id: goalProject }]);
    setGoalText("");
  };
  const removeGoal = (gid) => saveGoals(selected, selected.goals.filter((g) => g.id !== gid));
  const addSprint = async () => {
    const last = list[list.length - 1];
    const start = last ? addDays(last.end_date, 1) : todayStr();
    const n = (parseInt((last?.name || "").replace(/\D/g, ""), 10) || list.length) + 1;
    const row = { id: `sp-${uid()}`, name: `Sprint ${n}`, start_date: start, end_date: addDays(start, SPRINT_DAYS - 1), goals: [], created_at: new Date().toISOString() };
    setSprints((prev) => [...prev, row]);
    setSelectedId(row.id);
    await supabase.from("sprints").insert(row);
  };

  // Which sprints each project has a goal in, for the "across sprints" view
  const ladder = useMemo(() => {
    const ids = [...new Set(list.flatMap((s) => s.goals.map((g) => g.project_id)))].filter((id) => projectById[id]);
    return ids.map((id) => {
      const pt = projectTasks.filter((t) => t.project_id === id);
      const done = pt.filter((t) => t.status === "Complete").length;
      return { project: projectById[id], total: pt.length, done };
    });
  }, [list, projectTasks, projectById]);

  const card = { background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12 };
  const label = { fontSize: 10, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: c.textMuted, fontFamily: FONT };
  const input = { padding: "8px 10px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgInput, color: c.text, fontFamily: FONT, fontSize: 13 };
  const btn = { padding: "7px 14px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.text, fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: FONT };
  const dot = (st) => <span style={{ width: 7, height: 7, borderRadius: "50%", background: STATUS_COLORS[st]?.dot || c.textMuted, display: "inline-block" }} />;

  const taskRow = (t) => (
    <div key={t.id} onClick={() => onTaskClick(t)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 10px", borderRadius: 8, cursor: "pointer", fontFamily: FONT, fontSize: 13, color: c.text }}
      onMouseEnter={(e) => { e.currentTarget.style.background = c.bgCardHover; }} onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
      {dot(t.status)}
      <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textDecoration: t.status === "Complete" ? "line-through" : "none", color: t.status === "Complete" ? c.textSecondary : c.text }}>{t.title}</span>
      <span style={{ fontSize: 12, color: c.textMuted, whiteSpace: "nowrap" }}>{t.owner}</span>
      <span style={{ fontSize: 12, color: c.textSecondary, whiteSpace: "nowrap", width: 52, textAlign: "right" }}>{fmt(t.due)}</span>
    </div>
  );

  if (sprints === null) return null;

  const sprintTasks = selected ? projectTasks.filter((t) => inWindow(t, selected)) : [];
  const goalProjectIds = new Set((selected?.goals || []).map((g) => g.project_id));
  const otherWork = sprintTasks.filter((t) => !goalProjectIds.has(t.project_id));
  const sprintDone = sprintTasks.filter((t) => t.status === "Complete").length;

  return (
    <div style={{ maxWidth: 1100 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 32, color: c.text }}>Sprints</h1>
          <div style={{ fontSize: 13.5, color: c.textSecondary, fontFamily: FONT, marginTop: 4 }}>Two-week goals that ladder up to bigger projects. A project can span many sprints.</div>
        </div>
        <button onClick={addSprint} style={{ ...btn, background: c.accent, color: "#fff", border: "none" }}>+ New sprint</button>
      </div>

      {loadError && <div style={{ ...card, padding: "12px 16px", marginBottom: 14, fontSize: 13, color: c.accentRed, fontFamily: FONT }}>{loadError} If this is the live database, the sprints migration has not been applied yet.</div>}

      {/* Sprint picker */}
      <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 6, marginBottom: 14 }}>
        {list.map((s) => {
          const on = s.id === selectedId;
          return (
            <button key={s.id} onClick={() => setSelectedId(s.id)} style={{ padding: "9px 16px", borderRadius: 10, cursor: "pointer", textAlign: "left", border: `1px solid ${on ? c.accent : c.border}`, background: on ? c.bgCard : "transparent", fontFamily: FONT, minWidth: 130, boxShadow: on ? `0 0 0 1px ${c.accent}` : "none" }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: c.text }}>{s.name}{isCurrent(s) && <span style={{ marginLeft: 8, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "#fff", background: c.accent, borderRadius: 999, padding: "2px 7px" }}>NOW</span>}</div>
              <div style={{ fontSize: 11.5, color: c.textMuted, marginTop: 2 }}>{fmt(s.start_date)} to {fmt(s.end_date)}</div>
            </button>
          );
        })}
        {list.length === 0 && <div style={{ fontSize: 13, color: c.textMuted, fontFamily: FONT }}>No sprints yet. Create the first one.</div>}
      </div>

      {selected && (
        <>
          <div style={{ ...card, marginBottom: 18 }}>
            <div style={{ padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8, borderBottom: `1px solid ${c.borderSubtle}` }}>
              <div>
                <span style={{ fontSize: 20, fontFamily: "'Newsreader', Georgia, serif", color: c.text }}>{selected.name}</span>
                <span style={{ marginLeft: 12, fontSize: 13, color: c.textSecondary, fontFamily: FONT }}>{fmt(selected.start_date)} to {fmt(selected.end_date)}</span>
              </div>
              <span style={{ fontSize: 12.5, color: c.textSecondary, fontFamily: FONT }}>{sprintDone}/{sprintTasks.length} tasks done in this sprint</span>
            </div>

            <div style={{ padding: "14px 18px" }}>
              <div style={{ ...label, marginBottom: 10 }}>Sprint goals ({selected.goals.length})</div>
              {selected.goals.length === 0 && <div style={{ fontSize: 13, color: c.textMuted, fontFamily: FONT, marginBottom: 8 }}>No goals yet. Add one below and tie it to a project.</div>}
              {selected.goals.map((g) => {
                const p = projectById[g.project_id];
                const gt = projectTasks.filter((t) => t.project_id === g.project_id && inWindow(t, selected));
                const gd = gt.filter((t) => t.status === "Complete").length;
                const pt = projectTasks.filter((t) => t.project_id === g.project_id);
                const pd = pt.filter((t) => t.status === "Complete").length;
                const spans = list.filter((s) => s.goals.some((x) => x.project_id === g.project_id));
                const idx = spans.findIndex((s) => s.id === selected.id) + 1;
                return (
                  <div key={g.id} style={{ border: `1px solid ${c.border}`, borderRadius: 10, padding: "12px 14px", marginBottom: 10, background: c.bg }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                      <div style={{ fontSize: 15, fontWeight: 600, color: c.text, fontFamily: FONT, lineHeight: 1.35 }}>{g.text}</div>
                      <button onClick={() => removeGoal(g.id)} title="Remove goal" style={{ background: "none", border: "none", color: c.textMuted, cursor: "pointer", fontSize: 14 }}>&#10005;</button>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 6, fontSize: 12, color: c.textSecondary, fontFamily: FONT }}>
                      <span style={label}>Part of</span>
                      {p ? <button onClick={() => onOpenProject(p.id)} style={{ background: "none", border: "none", padding: 0, color: c.accentBlue, fontWeight: 600, cursor: "pointer", fontSize: 12.5, fontFamily: FONT }}>{p.name} &#8599;</button> : <span>Project not found</span>}
                      {p && <span style={{ color: c.textMuted }}>· sprint {idx} of {spans.length} on this project · project {pd}/{pt.length} tasks done</span>}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "10px 0 6px" }}>
                      <div style={{ flex: 1, maxWidth: 220, height: 6, borderRadius: 3, background: c.borderSubtle, overflow: "hidden" }}><div style={{ width: `${gt.length ? (gd / gt.length) * 100 : 0}%`, height: "100%", background: c.accent }} /></div>
                      <span style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT }}>{gd}/{gt.length} tasks this sprint</span>
                    </div>
                    {gt.length === 0 ? <div style={{ fontSize: 12.5, color: c.textMuted, fontFamily: FONT }}>No tasks from this project are due in this sprint.</div> : gt.sort((a, b) => a.due.localeCompare(b.due)).map(taskRow)}
                  </div>
                );
              })}

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                <input value={goalText} onChange={(e) => setGoalText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addGoal(); }} placeholder="Add a goal for this sprint" style={{ ...input, flex: 2, minWidth: 220 }} />
                <select value={goalProject} onChange={(e) => setGoalProject(e.target.value)} style={{ ...input, flex: 1, minWidth: 200 }}>
                  <option value="">Choose the project it supports</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <button onClick={addGoal} disabled={!goalText.trim() || !goalProject} style={{ ...btn, opacity: !goalText.trim() || !goalProject ? 0.5 : 1 }}>Add goal</button>
              </div>
            </div>
          </div>

          {otherWork.length > 0 && (
            <div style={{ ...card, marginBottom: 18, padding: "14px 18px" }}>
              <div style={{ ...label, marginBottom: 8 }}>Also due this sprint, not tied to a goal ({otherWork.length})</div>
              {otherWork.sort((a, b) => a.due.localeCompare(b.due)).map(taskRow)}
            </div>
          )}
        </>
      )}

      {/* Projects across sprints */}
      {ladder.length > 0 && (
        <div style={{ ...card, padding: "14px 18px" }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: c.text, fontFamily: FONT }}>Projects across sprints</div>
          <div style={{ fontSize: 12.5, color: c.textSecondary, fontFamily: FONT, margin: "2px 0 12px" }}>Filled cells are sprints with a goal for that project.</div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: "6px 10px 8px 0", ...label }}>Project</th>
                  {list.map((s) => <th key={s.id} style={{ padding: "6px 6px 8px", textAlign: "center", fontSize: 11, fontWeight: isCurrent(s) ? 700 : 500, color: isCurrent(s) ? c.text : c.textMuted, fontFamily: FONT, whiteSpace: "nowrap" }}>{s.name}<div style={{ fontWeight: 400, fontSize: 10.5 }}>{fmt(s.start_date)}</div></th>)}
                  <th style={{ textAlign: "left", padding: "6px 0 8px 10px", ...label }}>Progress</th>
                </tr>
              </thead>
              <tbody>
                {ladder.map(({ project, total, done }) => (
                  <tr key={project.id}>
                    <td style={{ padding: "8px 10px 8px 0", borderTop: `1px solid ${c.borderSubtle}`, fontSize: 13, fontWeight: 600, color: c.text, fontFamily: FONT }}>
                      <span onClick={() => onOpenProject(project.id)} style={{ cursor: "pointer" }}>{project.name}</span>
                    </td>
                    {list.map((s) => {
                      const has = s.goals.some((g) => g.project_id === project.id);
                      return (
                        <td key={s.id} onClick={() => setSelectedId(s.id)} title={has ? `${s.name}: has a goal` : `${s.name}: no goal`} style={{ padding: "8px 6px", borderTop: `1px solid ${c.borderSubtle}`, textAlign: "center", cursor: "pointer" }}>
                          <span style={{ display: "inline-block", width: 26, height: 14, borderRadius: 4, background: has ? c.accent : "transparent", border: `1px solid ${has ? c.accent : c.border}`, outline: isCurrent(s) ? `2px solid ${c.accentAmber}55` : "none" }} />
                        </td>
                      );
                    })}
                    <td style={{ padding: "8px 0 8px 10px", borderTop: `1px solid ${c.borderSubtle}`, fontSize: 12.5, color: c.textSecondary, fontFamily: FONT, whiteSpace: "nowrap" }}>{done}/{total} tasks</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
