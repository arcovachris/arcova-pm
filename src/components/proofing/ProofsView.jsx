import { useState, useEffect } from "react";
import { FONT } from "../../utils/constants";
import { useColors } from "../../lib/theme.jsx";
import { useProofStore, person, canSee, needsAction, recipientOf, resetDemo } from "../../lib/proofStore";
import { StatusPill, StageTracker, Btn, SOCD, PersonaSwitch, VersionBadge, versionOutcome, GREEN, ago } from "./ui";
import NewProofModal from "./NewProofModal";
import ProofViewer from "./ProofViewer";
import ProofSource from "./ProofSource";

export default function ProofsView({ projects = [], focus, onFocusHandled }) {
  const c = useColors();
  const { proofs, templates, persona } = useProofStore();
  const [filter, setFilter] = useState("all");
  const [openId, setOpenId] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [toast, setToast] = useState(null);
  const [preset, setPreset] = useState({});
  const [expandAll, setExpandAll] = useState(true); // expanded = full detail; condensed = title, version, status
  const [overrides, setOverrides] = useState({});

  // Arriving from a task: open a specific proof, or start a new one for that task.
  useEffect(() => {
    if (!focus) return;
    if (focus.openId) setOpenId(focus.openId);
    if (focus.newFor) { setPreset(focus.newFor); setShowNew(true); }
    onFocusHandled?.();
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = proofs.filter((p) => canSee(p, persona));
  const mine = visible.filter((p) => p.ownerId === persona);
  const todo = visible.filter((p) => needsAction(p, persona));
  const list = filter === "todo" ? todo : filter === "mine" ? mine : visible;
  const open = openId && proofs.find((p) => p.id === openId);

  const tabs = [
    { id: "all", label: "All proofs", n: visible.length },
    { id: "todo", label: "Needs my review", n: todo.length },
    { id: "mine", label: "Sent by me", n: mine.length },
  ];

  return (
    <div style={{ fontFamily: FONT, maxWidth: 1280 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, flexWrap: "wrap", marginBottom: 6 }}>
        <div>
          <h1 style={{ fontSize: 30, margin: 0, color: c.text }}>Proofs</h1>
          <div style={{ fontSize: 13.5, color: c.textSecondary, marginTop: 4 }}>Route documents for review and approval, and see exactly where each one stands.</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <PersonaSwitch persona={persona} />
          <Btn primary onClick={() => setShowNew(true)}>+ New proof</Btn>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "16px 0 14px", borderBottom: `1px solid ${c.border}` }}>
        <div style={{ display: "flex", gap: 4 }}>
          {tabs.map((t) => {
            const on = filter === t.id;
            return (
              <button key={t.id} onClick={() => setFilter(t.id)} style={{ padding: "8px 14px", background: "none", border: "none", borderBottom: `2px solid ${on ? c.accentBlue : "transparent"}`, color: on ? c.text : c.textSecondary, fontFamily: FONT, fontSize: 13, fontWeight: on ? 600 : 500, cursor: "pointer", marginBottom: -1 }}>
                {t.label} <span style={{ marginLeft: 4, padding: "1px 7px", borderRadius: 999, fontSize: 11, background: t.id === "todo" && t.n ? c.accentAmber : c.badgeBg, color: t.id === "todo" && t.n ? "#fff" : c.badgeText }}>{t.n}</span>
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 11.5, color: c.textMuted, paddingBottom: 6 }}>
          <Btn small onClick={() => { setExpandAll((v) => !v); setOverrides({}); }}>{expandAll ? "Condense all" : "Expand all"}</Btn>
          <SOCD rec={{ role: "approver", sentAt: 1, openedAt: 1 }} size={17} />
          <span><strong style={{ color: c.textSecondary }}>S</strong>ent · <strong style={{ color: c.textSecondary }}>O</strong>pened · <strong style={{ color: c.textSecondary }}>C</strong>ommented · <strong style={{ color: c.textSecondary }}>D</strong>ecision</span>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {list.length === 0 && (
          <div style={{ padding: "48px 20px", textAlign: "center", color: c.textMuted, fontSize: 13.5, border: `1px dashed ${c.border}`, borderRadius: 10 }}>
            {filter === "todo" ? "Nothing is waiting on you." : "No proofs here yet."}
          </div>
        )}
        {list.map((p) => {
          const isOwner = p.ownerId === persona;
          const hit = recipientOf(p, persona);
          const waiting = needsAction(p, persona);
          const vComments = p.comments.filter((cm) => cm.version === p.version).length;
          const expanded = overrides[p.id] ?? expandAll;
          const toggle = (e) => { e.stopPropagation(); setOverrides((o) => ({ ...o, [p.id]: !expanded })); };
          const chevron = <button onClick={toggle} aria-label={expanded ? "Condense" : "Expand"} title={expanded ? "Condense" : "Expand"} style={{ background: "none", border: "none", cursor: "pointer", color: c.textMuted, fontSize: 14, padding: "0 4px", lineHeight: 1 }}>{expanded ? "\u25BE" : "\u25B8"}</button>;
          if (!expanded) return (
            <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, background: c.bgCard, border: `1px solid ${c.border}`, borderLeft: `3px solid ${waiting ? c.accentAmber : p.status === "approved" ? GREEN : c.border}`, borderRadius: 10, padding: "10px 14px" }}>
              {chevron}
              <VersionBadge n={p.version} size={12} />
              <h3 onClick={() => setOpenId(p.id)} style={{ fontSize: 15, margin: 0, color: c.text, cursor: "pointer", flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.title}</h3>
              <span style={{ fontSize: 12, color: c.textMuted, whiteSpace: "nowrap" }}>Version {p.version}</span>
              <StatusPill status={p.status} />
              <Btn small primary={waiting} onClick={() => setOpenId(p.id)}>{waiting ? "Review" : "Open"}</Btn>
            </div>
          );
          return (
            <div key={p.id} style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderLeft: `3px solid ${waiting ? c.accentAmber : p.status === "approved" ? GREEN : c.border}`, borderRadius: 10, padding: "14px 16px" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {chevron}
                    <VersionBadge n={p.version} size={13} />
                    <h3 onClick={() => setOpenId(p.id)} style={{ fontSize: 18, margin: 0, color: c.text, cursor: "pointer" }}>{p.title}</h3>
                  </div>
                  <div style={{ fontSize: 12, color: c.textMuted, marginTop: 4 }}>
                    Version {p.version} · {p.fileName} · {isOwner ? "routed by you" : `from ${person(p.ownerId).name}`} {ago(p.routedAt || p.createdAt)} · {vComments} {vComments === 1 ? "comment" : "comments"}
                  </div>
                  {(p.projectId || p.taskId) && <div style={{ marginTop: 8 }}><ProofSource proof={p} compact /></div>}
                  {(p.history || []).length > 0 && (
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 6, fontSize: 11.5, color: c.textMuted }}>
                      Earlier: {p.history.map((h) => <span key={h.version} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><VersionBadge n={h.version} muted size={10.5} /> {versionOutcome[h.status]}</span>)}
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                  <StatusPill status={p.status} />
                  <Btn small primary={waiting} onClick={() => setOpenId(p.id)}>{waiting ? (hit.rec.role === "approver" ? "Review & decide" : "Review") : "Open"}</Btn>
                </div>
              </div>
              {isOwner
                ? <StageTracker proof={p} />
                : hit && <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12.5, color: c.textSecondary }}>Your status in Stage {hit.stageIndex + 1} · {hit.stage.name} <SOCD rec={hit.rec} /> <span style={{ color: c.textMuted }}>{hit.rec.role === "approver" ? "Reviewer & approver" : "Reviewer only"}</span></div>}
            </div>
          );
        })}
      </div>

      <div style={{ marginTop: 22, fontSize: 12, color: c.textMuted }}>
        Prototype: data is saved in this browser only and emails are simulated. Use "View as" to step through the flow as each person.{" "}
        <button onClick={() => { if (window.confirm("Reset the proofing demo back to the sample data?")) resetDemo(); }} style={{ background: "none", border: "none", color: c.accentBlue, cursor: "pointer", fontFamily: FONT, fontSize: 12, padding: 0, textDecoration: "underline" }}>Reset demo data</button>
      </div>

      {toast && (
        <div role="status" style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", background: c.text, color: c.bgCard, padding: "10px 18px", borderRadius: 10, fontSize: 13, zIndex: 400, boxShadow: "0 8px 24px rgba(0,0,0,0.2)" }}>{toast}</div>
      )}
      {showNew && (
        <NewProofModal templates={templates} ownerId={persona} projects={projects} preset={preset} onClose={() => { setShowNew(false); setPreset({}); }}
          onCreated={(id, n) => { setShowNew(false); setPreset({}); setFilter("all"); setToast(`Proof sent. ${n} review ${n === 1 ? "email" : "emails"} sent for Stage 1 (simulated).`); setTimeout(() => setToast(null), 4500); }} />
      )}
      {open && <ProofViewer key={`${persona}-${open.version}`} proof={open} persona={persona} onClose={() => setOpenId(null)} />}
    </div>
  );
}
