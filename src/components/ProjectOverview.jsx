import { useEffect, useState } from "react";
import { FONT, FONT_DISPLAY } from "../utils/constants";
import { useColors } from "../lib/theme.jsx";
import { supabase } from "../lib/supabase";
import { hubspotUrl } from "../utils/helpers";

// What a project is, why it exists, and what it ties to: the description, purpose, HubSpot ticket,
// deliverable, the workflow it came from, and its progress.
export default function ProjectOverview({ project, tasks }) {
  const c = useColors();
  const [open, setOpen] = useState(true);
  const [workflow, setWorkflow] = useState(null);

  useEffect(() => {
    setWorkflow(null);
    if (!project?.workflow_id) return;
    let live = true;
    supabase.from("workflow_templates").select("id, name").eq("id", project.workflow_id).maybeSingle().then(({ data }) => { if (live) setWorkflow(data); });
    return () => { live = false; };
  }, [project?.workflow_id]);

  if (!project) return null;
  const active = tasks.filter((t) => t.status !== "Canceled");
  const done = active.filter((t) => t.status === "Complete").length;
  const pct = active.length ? Math.round((done / active.length) * 100) : 0;
  const ticket = project.hubspot_ticket_id || "";
  const ticketHref = hubspotUrl(ticket);

  const label = { fontSize: 10, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: c.textMuted, marginBottom: 4, fontFamily: FONT };
  const body = { fontSize: 13.5, lineHeight: 1.55, color: c.text, fontFamily: FONT };
  const muted = { color: c.textMuted };

  return (
    <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, marginBottom: 18, fontFamily: FONT }}>
      <div onClick={() => setOpen((v) => !v)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 18px", cursor: "pointer" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, minWidth: 0 }}>
          <span style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: c.textMuted }}>Project overview</span>
          <span style={{ fontFamily: FONT_DISPLAY, fontSize: 19, color: c.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{project.name}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
          <span style={{ fontSize: 12, color: c.textSecondary }}>{done}/{active.length} tasks done</span>
          <span style={{ fontSize: 12, color: c.textMuted }}>{open ? "Hide" : "Show"}</span>
        </div>
      </div>

      {open && (
        <div style={{ padding: "4px 18px 18px", borderTop: `1px solid ${c.borderSubtle}` }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px 28px", marginTop: 14 }}>
            <div>
              <div style={label}>What this is</div>
              <div style={{ ...body, ...(project.description ? {} : muted) }}>{project.description || "No description yet."}</div>
            </div>
            <div>
              <div style={label}>Why we're doing it</div>
              <div style={{ ...body, ...(project.purpose ? {} : muted) }}>{project.purpose || "Not set."}</div>
            </div>
            <div>
              <div style={label}>Deliverable</div>
              <div style={{ ...body, ...(project.deliverable ? {} : muted) }}>{project.deliverable || "Not set."}</div>
            </div>
            <div>
              <div style={label}>HubSpot ticket</div>
              <div style={body}>
                {ticket ? (ticketHref
                  ? <a href={ticketHref} target="_blank" rel="noopener noreferrer" style={{ color: c.accentBlue, fontWeight: 600, textDecoration: "none" }}>#{ticket} ↗</a>
                  : <span style={{ fontWeight: 600 }}>#{ticket}</span>) : <span style={muted}>No ticket linked</span>}
              </div>
            </div>
            <div>
              <div style={label}>Workflow</div>
              <div style={{ ...body, ...(project.workflow_id ? {} : muted) }}>{project.workflow_id ? (workflow?.name || "Started from a workflow") : "Tasks added by hand, no workflow"}</div>
            </div>
            <div>
              <div style={label}>Progress</div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1, maxWidth: 160, height: 6, borderRadius: 3, background: c.borderSubtle, overflow: "hidden" }}><div style={{ width: `${pct}%`, height: "100%", background: c.accent }} /></div>
                <span style={{ fontSize: 12.5, color: c.textSecondary }}>{pct}%</span>
              </div>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
