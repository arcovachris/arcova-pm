import { useMemo } from "react";
import { FONT } from "../utils/constants";
import { useColors } from "../lib/theme.jsx";
import { pD } from "../utils/helpers";
import { isClosed, isStalled } from "../utils/risks";
import { ProjectAccessSection } from "./ProjectsView";

// Admin overview: what each associate is working on, rolled up from the tasks they track.
// First pass — the detailed admin reporting will be specified separately.
export default function AdminView({ tasks, projects }) {
  const c = useColors();

  const { people, projectRows, totals } = useMemo(() => {
    const now = new Date();
    const weekAgo = new Date(now - 7 * 864e5);
    const byOwner = {};
    for (const t of tasks) {
      const key = t.owner || "Unassigned";
      const r = (byOwner[key] ||= { name: key, open: 0, inProgress: 0, blocked: 0, overdue: 0, stalled: 0, doneWeek: 0, tickets: new Set() });
      if (!isClosed(t.status)) {
        r.open++;
        if (t.status === "In Progress") r.inProgress++;
        if (t.status === "Blocked") r.blocked++;
        if (t.due && pD(t.due) < now) r.overdue++;
        if (isStalled(t, now)) r.stalled++;
        if (t.hubspot_ticket_id) r.tickets.add(t.hubspot_ticket_id);
      } else if (t.status === "Complete" && t.updated && new Date(t.updated) >= weekAgo) {
        r.doneWeek++;
      }
    }
    const people = Object.values(byOwner).sort((a, b) => b.overdue + b.stalled + b.blocked - (a.overdue + a.stalled + a.blocked) || b.open - a.open);

    const projectRows = projects.map((p) => {
      const pt = tasks.filter((t) => t.project_id === p.id);
      const done = pt.filter((t) => t.status === "Complete").length;
      const active = pt.filter((t) => t.status !== "Canceled").length;
      return {
        id: p.id, name: p.name, ticket: p.hubspot_ticket_id || "",
        total: active, done,
        pct: active ? Math.round((done / active) * 100) : 0,
        overdue: pt.filter((t) => !isClosed(t.status) && t.due && pD(t.due) < now).length,
        stalled: pt.filter((t) => isStalled(t, now)).length,
        blocked: pt.filter((t) => t.status === "Blocked").length,
      };
    }).sort((a, b) => b.overdue + b.stalled + b.blocked - (a.overdue + a.stalled + a.blocked));

    const totals = {
      open: people.reduce((n, p) => n + p.open, 0),
      overdue: people.reduce((n, p) => n + p.overdue, 0),
      stalled: people.reduce((n, p) => n + p.stalled, 0),
      blocked: people.reduce((n, p) => n + p.blocked, 0),
    };
    return { people, projectRows, totals };
  }, [tasks, projects]);

  const card = { background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12 };
  const th = { textAlign: "left", fontSize: 10.5, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: c.textMuted, padding: "10px 14px", borderBottom: `1px solid ${c.border}`, fontFamily: FONT, whiteSpace: "nowrap" };
  const td = { padding: "11px 14px", fontSize: 13, color: c.text, borderBottom: `1px solid ${c.borderSubtle}`, fontFamily: FONT };
  const flag = (n, color) => (n > 0 ? <span style={{ color, fontWeight: 600 }}>{n}</span> : <span style={{ color: c.textMuted }}>0</span>);

  const stat = (label, value, color) => (
    <div style={{ ...card, padding: "16px 20px", flex: 1, minWidth: 140 }}>
      <div style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: c.textMuted, fontFamily: FONT }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 600, color: color || c.text, fontFamily: FONT, marginTop: 6 }}>{value}</div>
    </div>
  );

  return (
    <div style={{ maxWidth: 1100 }}>
      <div style={{ fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: c.textMuted, fontFamily: FONT }}>Admin</div>
      <h1 style={{ margin: "6px 0 4px", fontSize: 36, color: c.text }}>Team overview</h1>
      <div style={{ fontSize: 14, color: c.textSecondary, fontFamily: FONT, marginBottom: 22 }}>
        What each associate is working on, based on the tasks they track. Stalled means in progress or blocked with no update in 5+ days.
      </div>

      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 22 }}>
        {stat("Open tasks", totals.open)}
        {stat("Overdue", totals.overdue, totals.overdue ? c.accentRed : undefined)}
        {stat("Stalled", totals.stalled, totals.stalled ? c.accentAmber : undefined)}
        {stat("Blocked", totals.blocked, totals.blocked ? c.accentRed : undefined)}
      </div>

      <div style={{ ...card, marginBottom: 22, overflowX: "auto" }}>
        <div style={{ padding: "14px 16px 4px", fontSize: 15, fontWeight: 600, color: c.text, fontFamily: FONT }}>By associate</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>
            {["Associate", "Open", "In progress", "Blocked", "Overdue", "Stalled", "Done (7d)", "Tickets"].map((h) => <th key={h} style={th}>{h}</th>)}
          </tr></thead>
          <tbody>
            {people.length === 0 && <tr><td style={{ ...td, color: c.textMuted }} colSpan={8}>No tasks yet.</td></tr>}
            {people.map((p) => (
              <tr key={p.name}>
                <td style={{ ...td, fontWeight: 600 }}>{p.name}</td>
                <td style={td}>{p.open}</td>
                <td style={td}>{p.inProgress}</td>
                <td style={td}>{flag(p.blocked, c.accentRed)}</td>
                <td style={td}>{flag(p.overdue, c.accentRed)}</td>
                <td style={td}>{flag(p.stalled, c.accentAmber)}</td>
                <td style={td}>{p.doneWeek}</td>
                <td style={td}>{p.tickets.size}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ ...card, overflowX: "auto" }}>
        <div style={{ padding: "14px 16px 4px", fontSize: 15, fontWeight: 600, color: c.text, fontFamily: FONT }}>By project</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>
            {["Project", "HubSpot ticket", "Progress", "Blocked", "Overdue", "Stalled"].map((h) => <th key={h} style={th}>{h}</th>)}
          </tr></thead>
          <tbody>
            {projectRows.length === 0 && <tr><td style={{ ...td, color: c.textMuted }} colSpan={6}>No projects yet.</td></tr>}
            {projectRows.map((p) => (
              <tr key={p.id}>
                <td style={{ ...td, fontWeight: 600 }}>{p.name}</td>
                <td style={{ ...td, color: p.ticket ? c.text : c.textMuted }}>{p.ticket || "—"}</td>
                <td style={td}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 90, height: 6, borderRadius: 3, background: c.borderSubtle, overflow: "hidden" }}>
                      <div style={{ width: `${p.pct}%`, height: "100%", background: c.accent }} />
                    </div>
                    <span style={{ fontSize: 12, color: c.textSecondary }}>{p.done}/{p.total}</span>
                  </div>
                </td>
                <td style={td}>{flag(p.blocked, c.accentRed)}</td>
                <td style={td}>{flag(p.overdue, c.accentRed)}</td>
                <td style={td}>{flag(p.stalled, c.accentAmber)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ ...card, marginTop: 22 }}>
        <div style={{ padding: "14px 16px 4px", fontSize: 15, fontWeight: 600, color: c.text, fontFamily: FONT }}>Project access</div>
        <div style={{ padding: "0 16px 6px", fontSize: 12.5, color: c.textSecondary, fontFamily: FONT }}>Choose who can see each project. Admins always see everything.</div>
        {projects.length === 0 && <div style={{ padding: "8px 16px 16px", fontSize: 13, color: c.textMuted, fontFamily: FONT }}>No projects yet.</div>}
        {projects.map((p) => (
          <div key={p.id} style={{ borderTop: `1px solid ${c.borderSubtle}` }}>
            <div style={{ padding: "12px 16px 0", fontSize: 13.5, fontWeight: 600, color: c.text, fontFamily: FONT }}>{p.name}</div>
            <ProjectAccessSection projectId={p.id} c={c} />
          </div>
        ))}
      </div>
    </div>
  );
}
