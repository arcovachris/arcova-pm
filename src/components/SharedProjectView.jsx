import { useEffect, useState, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { FONT, STATUSES, PRIORITY_COLORS, STATUS_COLORS, DEFAULT_PHASES } from "../utils/constants";
import { pD, fD } from "../utils/helpers";
import { useColors, useTheme } from "../lib/theme.jsx";

// Map DB row → app shape (subset of Board.jsx's fromDb)
function fromDb(row) {
  return {
    id: row.id,
    title: row.title,
    owner: row.owner,
    status: row.status,
    priority: row.priority,
    phase: row.phase,
    start: row.start_date || "",
    due: row.due_date || "",
    notes: row.notes || "",
    deps: row.deps || "",
    created: row.created_at,
  };
}

function Pill({ text, bg, color }) {
  return (
    <span style={{ display: "inline-block", padding: "2px 10px", borderRadius: 12, background: bg, color, fontSize: 11, fontWeight: 600, fontFamily: FONT }}>{text}</span>
  );
}

function TaskRow({ t, c }) {
  const sc = STATUS_COLORS[t.status] || { bg: c.border, text: c.textSecondary };
  const pColor = PRIORITY_COLORS[t.priority] || c.textSecondary;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 120px 110px 100px 110px", gap: 10, padding: "10px 14px", borderBottom: `1px solid ${c.borderSubtle}`, alignItems: "center" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: c.text, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.title}</div>
        {t.notes && <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.notes}</div>}
      </div>
      <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT }}>{t.owner}</div>
      <div><Pill text={t.status} bg={sc.bg} color={sc.text} /></div>
      <div style={{ fontSize: 11, fontWeight: 600, color: pColor, fontFamily: FONT }}>{t.priority}</div>
      <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT }}>{t.due ? fD(pD(t.due)) : "—"}</div>
    </div>
  );
}

export default function SharedProjectView({ token }) {
  const c = useColors();
  const { dark, toggle: toggleTheme } = useTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [view, setView] = useState("overview"); // 'overview' | 'tasks' | 'phases'
  const PHASES = Array.isArray(project?.phases) && project.phases.length > 0 ? project.phases : DEFAULT_PHASES;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      // Look up project by share_token (RLS: anon can read only if is_public=true)
      const { data: proj, error: pErr } = await supabase.from("projects").select("*").eq("share_token", token).eq("is_public", true).maybeSingle();
      if (cancelled) return;
      if (pErr || !proj) {
        setError("This link is invalid or has been disabled.");
        setLoading(false);
        return;
      }
      const { data: taskRows } = await supabase.from("tasks").select("*").eq("project_id", proj.id).eq("is_personal", false).order("due_date", { ascending: true, nullsFirst: false });
      if (cancelled) return;
      setProject(proj);
      setTasks((taskRows || []).map(fromDb));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [token]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === "Complete").length;
    const active = tasks.filter((t) => ["Not Started", "In Progress", "Blocked"].includes(t.status)).length;
    const today = new Date().toISOString().slice(0, 10);
    const overdue = tasks.filter((t) => t.due && t.due < today && !["Complete", "Canceled"].includes(t.status)).length;
    return { total, done, active, overdue };
  }, [tasks]);

  const byStatus = useMemo(() => {
    const m = Object.fromEntries(STATUSES.map((s) => [s, []]));
    tasks.forEach((t) => { if (m[t.status]) m[t.status].push(t); });
    return m;
  }, [tasks]);

  const byPhase = useMemo(() => {
    const m = Object.fromEntries(PHASES.map((p) => [p, []]));
    tasks.forEach((t) => { const k = t.phase || "Unphased"; (m[k] || m.Unphased).push(t); });
    return m;
  }, [tasks]);

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", background: c.bg, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, color: c.textMuted, fontSize: 14 }}>
        Loading project…
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ minHeight: "100vh", background: c.bg, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, padding: 20 }}>
        <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, padding: 40, maxWidth: 440, textAlign: "center" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>&#128274;</div>
          <div style={{ fontSize: 17, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 8 }}>Link unavailable</div>
          <div style={{ fontSize: 13, color: c.textMuted, fontFamily: FONT, lineHeight: 1.55 }}>{error}</div>
          <a href="/" style={{ display: "inline-block", marginTop: 20, padding: "9px 20px", borderRadius: 8, background: c.accent, color: "#fff", fontSize: 13, fontWeight: 600, textDecoration: "none", fontFamily: FONT }}>Go to PROJECT HQ</a>
        </div>
      </div>
    );
  }

  const tabBtn = (id, label) => (
    <button onClick={() => setView(id)} style={{
      padding: "10px 18px", border: "none", borderBottom: view === id ? `2px solid ${c.accentBlue || "#3f7186"}` : "2px solid transparent",
      background: "none", color: view === id ? c.text : c.textMuted, fontSize: 13, fontWeight: view === id ? 700 : 500,
      cursor: "pointer", fontFamily: FONT,
    }}>{label}</button>
  );

  return (
    <div style={{ minHeight: "100vh", background: c.bg, fontFamily: FONT }}>
      {/* Public header */}
      <div style={{ background: c.bgCard, borderBottom: `1px solid ${c.border}`, padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 500, color: c.wordmark, whiteSpace: "nowrap", fontFamily: "'Newsreader', Georgia, serif" }}>PROJECT HQ</div>
          <span style={{ fontSize: 10, fontWeight: 600, color: "#ca8a04", background: "#fefce8", padding: "3px 8px", borderRadius: 10, textTransform: "uppercase", letterSpacing: "0.06em" }}>Public view</span>
          <div style={{ fontSize: 13, color: c.textMuted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {project.name}
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={toggleTheme} title={dark ? "Light mode" : "Dark mode"}
            style={{ background: "none", border: `1px solid ${c.border}`, color: c.textSecondary, padding: "6px 10px", borderRadius: 6, cursor: "pointer", fontSize: 12, fontFamily: FONT }}>
            {dark ? "Light" : "Dark"}
          </button>
          <a href="/" style={{ fontSize: 12, color: c.accent, textDecoration: "none", fontWeight: 600 }}>Sign in &rarr;</a>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 28px 60px" }}>
        {/* Project heading */}
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: c.text, fontFamily: FONT, lineHeight: 1.2 }}>{project.name}</h1>
          {project.description && <div style={{ fontSize: 14, color: c.textSecondary, fontFamily: FONT, marginTop: 8, lineHeight: 1.6 }}>{project.description}</div>}
          <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, marginTop: 6 }}>
            Created {new Date(project.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </div>
        </div>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
          {[
            { label: "Total tasks", val: stats.total, color: c.text },
            { label: "Active", val: stats.active, color: "#3f7186" },
            { label: "Complete", val: stats.done, color: "#22c55e" },
            { label: "Overdue", val: stats.overdue, color: "#ef4444" },
          ].map((s, i) => (
            <div key={i} style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 10, padding: 16 }}>
              <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" }}>{s.label}</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: s.color, fontFamily: FONT, marginTop: 4 }}>{s.val}</div>
            </div>
          ))}
        </div>

        {/* View tabs */}
        <div style={{ display: "flex", borderBottom: `1px solid ${c.border}`, marginBottom: 16 }}>
          {tabBtn("overview", "Overview")}
          {tabBtn("tasks", "All Tasks")}
          {tabBtn("phases", "By Phase")}
        </div>

        {view === "overview" && (
          <div>
            {STATUSES.map((s) => (
              <div key={s} style={{ marginBottom: 20 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: STATUS_COLORS[s].dot }} />
                  <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT }}>{s}</div>
                  <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT }}>({byStatus[s].length})</div>
                </div>
                {byStatus[s].length === 0 ? (
                  <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, padding: "8px 14px", background: c.bgCard, border: `1px solid ${c.borderSubtle}`, borderRadius: 8 }}>No tasks in this status.</div>
                ) : (
                  <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 10, overflow: "hidden" }}>
                    {byStatus[s].map((t) => <TaskRow key={t.id} t={t} c={c} />)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {view === "tasks" && (
          <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 10, overflow: "hidden" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 120px 110px 100px 110px", gap: 10, padding: "10px 14px", borderBottom: `1px solid ${c.border}`, background: c.bgCardHover, fontSize: 10, fontWeight: 700, color: c.textMuted, textTransform: "uppercase", letterSpacing: "0.06em", fontFamily: FONT }}>
              <div>Task</div><div>Owner</div><div>Status</div><div>Priority</div><div>Due</div>
            </div>
            {tasks.length === 0 ? (
              <div style={{ padding: 40, textAlign: "center", fontSize: 13, color: c.textMuted, fontFamily: FONT }}>No tasks yet.</div>
            ) : (
              tasks.map((t) => <TaskRow key={t.id} t={t} c={c} />)
            )}
          </div>
        )}

        {view === "phases" && (
          <div>
            {PHASES.filter((p) => byPhase[p]?.length > 0).map((p) => (
              <div key={p} style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 10 }}>{p} <span style={{ color: c.textMuted, fontWeight: 500 }}>({byPhase[p].length})</span></div>
                <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 10, overflow: "hidden" }}>
                  {byPhase[p].map((t) => <TaskRow key={t.id} t={t} c={c} />)}
                </div>
              </div>
            ))}
            {PHASES.every((p) => !byPhase[p]?.length) && (
              <div style={{ fontSize: 13, color: c.textMuted, fontFamily: FONT, padding: 40, textAlign: "center", background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 10 }}>No tasks yet.</div>
            )}
          </div>
        )}

        <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, marginTop: 40, paddingTop: 20, borderTop: `1px solid ${c.borderSubtle}`, textAlign: "center" }}>
          This is a read-only public view shared by the team.
        </div>
      </div>
    </div>
  );
}
