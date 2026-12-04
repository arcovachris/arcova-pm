import { FONT } from "../../utils/constants";
import { useColors } from "../../lib/theme.jsx";
import { useProofSource } from "../../lib/proofLinks.jsx";
import { hubspotUrl } from "../../utils/helpers";

// Says where a proof comes from: the project, the task that asked for it, the HubSpot ticket
// and the deliverable. Renders nothing for a proof that isn't attached to anything.
export default function ProofSource({ proof, compact = false }) {
  const c = useColors();
  const { ctx, project, task } = useProofSource(proof);
  if (!project && !task) return null;

  const ticket = task?.hubspot_ticket_id || project?.hubspot_ticket_id || "";
  const ticketHref = hubspotUrl(ticket);
  const link = { background: "none", border: "none", padding: 0, color: c.accentBlue, fontFamily: FONT, fontSize: compact ? 12 : 13, fontWeight: 600, cursor: "pointer", textAlign: "left" };
  const label = { fontSize: 10, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: c.textMuted, marginBottom: 2 };
  const val = { fontSize: compact ? 12 : 13, color: c.text };

  const cell = (title, body) => (
    <div style={{ minWidth: 0 }}>
      <div style={label}>{title}</div>
      <div style={val}>{body}</div>
    </div>
  );

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: compact ? "6px 24px" : "10px 32px", padding: compact ? "8px 12px" : "12px 16px", borderRadius: 8, background: c.bg, border: `1px solid ${c.border}`, fontFamily: FONT }}>
      {project && cell("Project", <button onClick={() => ctx.openProject(project.id)} style={link}>{project.name} ↗</button>)}
      {task && cell("Requested by task", <button onClick={() => ctx.openTask(task)} style={link}>{task.title} ↗</button>)}
      {ticket && cell("HubSpot ticket", ticketHref
        ? <a href={ticketHref} target="_blank" rel="noopener noreferrer" style={{ ...link, textDecoration: "none" }}>#{ticket} ↗</a>
        : <>#{ticket}</>)}
      {project?.deliverable && cell("Deliverable", project.deliverable)}
    </div>
  );
}
