import { FONT } from "../../utils/constants";
import { useColors } from "../../lib/theme.jsx";
import { DECISIONS, TEAM, person, initials, setPersona } from "../../lib/proofStore";

export const GREEN = "#3f9a5c";
export const fmt = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
export const ago = (iso) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
  if (m < 60) return `${m}m ago`;
  if (m < 60 * 24) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
};

export function toneColor(tone, c) {
  return tone === "green" ? GREEN : tone === "amber" ? c.accentAmber : tone === "red" ? c.accentRed : c.textMuted;
}

// S · O · C · D tracker: Sent, Opened, Commented, Decision. Clear until it happens, then filled.
export function SOCD({ rec, size = 20 }) {
  const c = useColors();
  const dec = rec.decision ? DECISIONS[rec.decision] : null;
  const cells = [
    { k: "S", on: !!rec.sentAt, color: GREEN, tip: rec.sentAt ? `Sent ${fmt(rec.sentAt)}` : "Not sent yet" },
    { k: "O", on: !!rec.openedAt, color: GREEN, tip: rec.openedAt ? `Opened ${fmt(rec.openedAt)}` : "Not opened yet" },
    { k: "C", on: !!rec.commentedAt, color: GREEN, tip: rec.commentedAt ? `Commented ${fmt(rec.commentedAt)}` : "No comments yet" },
  ];
  if (rec.role === "approver") cells.push({ k: "D", on: !!dec, color: dec ? toneColor(dec.tone, c) : GREEN, tip: dec ? `${dec.label} · ${fmt(rec.decidedAt)}` : "No decision yet" });
  return (
    <div style={{ display: "flex", gap: 3, flexShrink: 0 }} aria-label="Sent, Opened, Commented, Decision">
      {cells.map((x) => (
        <span key={x.k} title={x.tip} style={{ width: size, height: size, borderRadius: 5, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, fontSize: size * 0.52, fontWeight: 600, background: x.on ? x.color : "transparent", color: x.on ? "#fff" : c.textMuted, border: `1px solid ${x.on ? x.color : c.border}` }}>{x.k}</span>
      ))}
      {rec.role !== "approver" && <span title="Reviewer only: no decision required" style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", color: c.textMuted, fontSize: 11 }}>–</span>}
    </div>
  );
}

export function Avatar({ userId, size = 24 }) {
  const c = useColors();
  const p = person(userId);
  return <span title={p.name} style={{ width: size, height: size, borderRadius: "50%", background: c.badgeActiveBg, color: c.badgeActiveText, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.4, fontWeight: 600, fontFamily: FONT, flexShrink: 0 }}>{initials(p.name)}</span>;
}

export function StatusPill({ status }) {
  const c = useColors();
  const map = {
    in_review: { label: "In review", color: c.accentBlue },
    held: { label: "On hold: changes requested", color: c.accentAmber },
    approved: { label: "Approved for external use", color: GREEN },
  };
  const s = map[status];
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "3px 10px", borderRadius: 999, fontSize: 11.5, fontWeight: 600, fontFamily: FONT, color: s.color, border: `1px solid ${s.color}55`, background: `${s.color}14`, whiteSpace: "nowrap" }}><span style={{ width: 6, height: 6, borderRadius: "50%", background: s.color }} />{s.label}</span>;
}

export function Btn({ children, primary, danger, small, style, ...rest }) {
  const c = useColors();
  return (
    <button {...rest} style={{ padding: small ? "5px 10px" : "8px 16px", borderRadius: 8, fontFamily: FONT, fontSize: small ? 12 : 13, fontWeight: 600, cursor: rest.disabled ? "not-allowed" : "pointer", opacity: rest.disabled ? 0.5 : 1, border: primary ? "none" : `1px solid ${danger ? c.accentRed : c.border}`, background: primary ? c.accentBlue : c.bgCard, color: primary ? "#fff" : danger ? c.accentRed : c.text, whiteSpace: "nowrap", ...style }}>{children}</button>
  );
}

export const stageStatusLabel = { pending: "Not started", active: "In review", held: "On hold", complete: "Approved" };
export function stageColor(status, c) {
  return status === "complete" ? GREEN : status === "active" ? c.accentBlue : status === "held" ? c.accentAmber : c.textMuted;
}

// The decision a person made, spelled out and coloured by outcome, so it reads at a glance.
export function DecisionChip({ rec, waiting, inline }) {
  const c = useColors();
  if (rec.role !== "approver") return null;
  const dec = rec.decision ? DECISIONS[rec.decision] : null;
  if (!dec && !(waiting && rec.sentAt)) return null;
  const col = dec ? toneColor(dec.tone, c) : c.textMuted;
  const mark = !dec ? "" : dec.approving ? "✓ " : rec.decision === "rejected" ? "✕ " : "↺ ";
  return (
    <span title={dec ? `${dec.label} · ${fmt(rec.decidedAt)}` : "No decision yet"} style={{ display: "inline-block", marginTop: inline ? 0 : 4, marginRight: inline ? 6 : 0, flexShrink: 0, padding: "2px 8px", borderRadius: 999, fontFamily: FONT, fontSize: 11, fontWeight: 600, whiteSpace: "nowrap", color: dec ? "#fff" : col, background: dec ? col : "transparent", border: `1px ${dec ? "solid" : "dashed"} ${dec ? col : c.border}` }}>
      {mark}{dec ? dec.label : "Awaiting decision"}
    </span>
  );
}

// Per-stage recipient list with trackers: the "who has it, who's done" view.
export function StageTracker({ proof, compact }) {
  const c = useColors();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 10 }}>
      {proof.stages.map((st, i) => {
        const col = stageColor(st.status, c);
        return (
          <div key={st.id} style={{ border: `1px solid ${c.border}`, borderRadius: 8, padding: "10px 12px", background: c.bg, opacity: st.status === "pending" ? 0.7 : 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8, gap: 8 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: c.text }}>Stage {i + 1} · {st.name}</div>
              <div style={{ fontSize: 11, fontWeight: 600, color: col, whiteSpace: "nowrap" }}>{st.carriedFrom ? `Approved on V${st.carriedFrom}` : stageStatusLabel[st.status]}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {st.recipients.map((rec) => (
                <div key={rec.userId} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Avatar userId={rec.userId} size={22} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, color: c.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{person(rec.userId).name}</div>
                    <div style={{ fontSize: 10.5, color: c.textMuted }}>{rec.role === "approver" ? "Reviewer & approver" : "Reviewer"}</div>
                    {compact && <DecisionChip rec={rec} waiting={st.status === "active" || st.status === "held"} />}
                  </div>
                  {!compact && <DecisionChip rec={rec} inline waiting={st.status === "active" || st.status === "held"} />}
                  <SOCD rec={rec} />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Prototype-only: step through the flow as each person on the workflow.
export function PersonaSwitch({ persona }) {
  const c = useColors();
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: c.textSecondary, fontFamily: FONT, whiteSpace: "nowrap" }}>
      View as
      <select value={persona} onChange={(e) => setPersona(e.target.value)} style={{ padding: "6px 8px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgInput, color: c.text, fontFamily: FONT, fontSize: 12.5 }}>
        {TEAM.map((p) => <option key={p.id} value={p.id}>{p.name}{p.id === "me" ? " (owner)" : ` · ${p.title}`}</option>)}
      </select>
    </label>
  );
}

// The version number identifies a routing round, so it is always shown the same way.
export function VersionBadge({ n, muted, size = 12 }) {
  const c = useColors();
  return <span title={`Version ${n}`} style={{ display: "inline-flex", alignItems: "center", padding: "2px 8px", borderRadius: 6, fontFamily: FONT, fontSize: size, fontWeight: 700, letterSpacing: "0.02em", background: muted ? "transparent" : c.accentBlue, color: muted ? c.textSecondary : "#fff", border: `1px solid ${muted ? c.border : c.accentBlue}`, whiteSpace: "nowrap", flexShrink: 0 }}>V{n}</span>;
}
export const versionOutcome = { held: "Changes requested", in_review: "Replaced during review", approved: "Approved" };
