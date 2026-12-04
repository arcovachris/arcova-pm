import { FONT, BRAD_MAX } from "../utils/constants";
import { fD } from "../utils/helpers";
import { generateHitList } from "../utils/risks";
import { useColors } from "../lib/theme.jsx";

export default function HitListPanel({ tasks, onClose }) {
  const c = useColors();
  const d = generateHitList(tasks);

  const Sec = ({ title, color, items }) =>
    items.length === 0 ? null : (
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, marginBottom: 6 }}>
          {title} ({items.length})
        </div>
        {items.map((t, i) => (
          <div key={i} style={{ padding: "6px 0", borderBottom: `1px solid ${c.borderSubtle}`, fontSize: 12, fontFamily: FONT, display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: c.text }}>{t.title}</span>
            <span style={{ color: c.textMuted, whiteSpace: "nowrap", marginLeft: 12 }}>
              {t.owner}
              {t.due ? ` \u00B7 ${fD(t.due)}` : ""}
            </span>
          </div>
        ))}
      </div>
    );

  const txt = [
    `ARCOVA PM HIT LIST \u2014 ${new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" })}`,
    `\nActive: ${d.totalActive} | Done: ${d.totalDone} | Overdue: ${d.overdue.length} | Blocked: ${d.blocked.length}`,
    d.overdue.length ? `\nOVERDUE:\n${d.overdue.map((t) => `  - ${t.title} (${t.owner}, due ${fD(t.due)})`).join("\n")}` : "",
    d.dueThisWeek.length ? `\nDUE THIS WEEK:\n${d.dueThisWeek.map((t) => `  - ${t.title} (${t.owner}, due ${fD(t.due)})`).join("\n")}` : "",
    d.blocked.length ? `\nBLOCKED:\n${d.blocked.map((t) => `  - ${t.title} (${t.owner})`).join("\n")}` : "",
    `\nBRAD'S LOAD: ${d.bradActive.length} tasks${d.bradActive.length >= BRAD_MAX ? " \u26A0 AT CAPACITY" : ""}`,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: c.bgCard, borderRadius: 12, padding: 28, width: "100%", maxWidth: 600, maxHeight: "90vh", overflow: "auto", boxShadow: "0 25px 50px rgba(0,0,0,0.15)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: c.text, fontFamily: FONT }}>Hit List</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: c.textMuted }}>&#10005;</button>
        </div>
        <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
          {[
            { l: "Active", v: d.totalActive, c: "#3b82f6" },
            { l: "Done", v: d.totalDone, c: "#22c55e" },
            { l: "Overdue", v: d.overdue.length, c: "#ef4444" },
            { l: "Blocked", v: d.blocked.length, c: "#a855f7" },
            { l: "Brad", v: d.bradActive.length, c: d.bradActive.length >= BRAD_MAX ? "#ef4444" : "#64748b" },
          ].map((s) => (
            <div key={s.l} style={{ textAlign: "center", padding: "8px 14px", background: c.bgCardHover, borderRadius: 8 }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: s.c, fontFamily: FONT }}>{s.v}</div>
              <div style={{ fontSize: 10, color: c.textSecondary, textTransform: "uppercase", fontFamily: FONT }}>{s.l}</div>
            </div>
          ))}
        </div>
        <Sec title="Overdue" color="#ef4444" items={d.overdue} />
        <Sec title="Due This Week" color="#3b82f6" items={d.dueThisWeek} />
        <Sec title="In Progress" color="#ca8a04" items={d.inProgress} />
        <Sec title="Blocked" color="#a855f7" items={d.blocked} />
        <Sec title="Brad's Active Load" color="#0f172a" items={d.bradActive} />
        <div style={{ display: "flex", gap: 10, marginTop: 20, justifyContent: "flex-end" }}>
          <button onClick={() => navigator.clipboard.writeText(txt)} style={{ padding: "9px 16px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
            Copy
          </button>
        </div>
      </div>
    </div>
  );
}
