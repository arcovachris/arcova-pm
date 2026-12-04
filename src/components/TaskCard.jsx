import { FONT, PRIORITY_COLORS, STATUS_COLORS } from "../utils/constants";
import { fD, pD } from "../utils/helpers";
import { useColors } from "../lib/theme.jsx";
import Pill from "./Pill";

const OWNER_COLORS_LIGHT = {
  "Alex Rivera": { bg: "#f5f3ff", text: "#6d28d9" },
  "Jordan Lee": { bg: "#fdf2f8", text: "#be185d" },
  "Sam Patel": { bg: "#ecfeff", text: "#0e7490" },
  "Taylor Brooks": { bg: "#faf5ff", text: "#7c3aed" },
  Unassigned: { bg: "#f1ece4", text: "#5c6670" },
};
const OWNER_COLORS_DARK = {
  "Alex Rivera": { bg: "#1e1a2e", text: "#a78bfa" },
  "Jordan Lee": { bg: "#2a1a24", text: "#f472b6" },
  "Sam Patel": { bg: "#1a2a2e", text: "#67e8f9" },
  "Taylor Brooks": { bg: "#201a2e", text: "#c084fc" },
  Unassigned: { bg: "#1e1e1e", text: "#777777" },
};

function getDueCallout(due, status) {
  if (!due || ["Complete", "Canceled"].includes(status)) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const d = pD(due);
  d.setHours(0, 0, 0, 0);
  const diff = Math.round((d - now) / 86400000);
  if (diff < 0) return { label: "Overdue", color: "#ef4444" };
  if (diff === 0) return { label: "Due today", color: "#f97316" };
  if (diff === 1) return { label: "Due tomorrow", color: "#eab308" };
  if (diff <= 3) return { label: `${diff}d left`, color: "#eab308" };
  return null;
}

export default function TaskCard({ task, onClick }) {
  const c = useColors();
  const statusColor = STATUS_COLORS[task.status]?.dot || "#94a3b8";
  const ownerMap = c.bg === "#0a0a0a" ? OWNER_COLORS_DARK : OWNER_COLORS_LIGHT;
  const ownerColor = ownerMap[task.owner] || ownerMap.Unassigned;
  const dueCallout = getDueCallout(task.due, task.status);

  return (
    <div
      onClick={onClick}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", task.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      style={{
        background: c.bgCard,
        borderRadius: 10,
        padding: 14,
        cursor: "grab",
        border: `1px solid ${c.border}`,
        borderLeft: `3px solid ${statusColor}`,
        transition: "box-shadow 0.15s,transform 0.15s",
        boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.08)";
        e.currentTarget.style.transform = "translateY(-1px)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = "0 1px 3px rgba(0,0,0,0.04)";
        e.currentTarget.style.transform = "none";
      }}
    >
      {/* Top row: priority left, phase right */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: PRIORITY_COLORS[task.priority], flexShrink: 0 }} />
          <span style={{ fontSize: 10, fontWeight: 500, color: PRIORITY_COLORS[task.priority], textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT }}>
            {task.priority}
          </span>
        </div>
        <Pill bg={c.borderSubtle} color={c.textSecondary}>{task.phase.split(":")[0]}</Pill>
      </div>

      {/* Title */}
      <div style={{ fontSize: 13, fontWeight: 600, color: c.text, lineHeight: 1.4, marginBottom: 10, fontFamily: FONT }}>
        {task.title}
      </div>

      {/* Bottom row: Due + callout left, Owner right */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {task.due ? (
            <Pill bg={c.bgCardHover} color={c.textSecondary}>{fD(task.due)}</Pill>
          ) : (
            <span />
          )}
          {dueCallout && (
            <span style={{ fontSize: 10, fontWeight: 500, color: dueCallout.color, fontFamily: FONT }}>
              {dueCallout.label}
            </span>
          )}
        </div>
        <Pill bg={ownerColor.bg} color={ownerColor.text} style={{ fontWeight: 500, fontSize: 10, padding: "3px 10px", borderRadius: 6 }}>
          {task.owner === "Unassigned" ? "Unassigned" : task.owner}
        </Pill>
      </div>
    </div>
  );
}
