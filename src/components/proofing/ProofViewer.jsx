import { useEffect, useRef, useState } from "react";
import { FONT } from "../../utils/constants";
import { useColors } from "../../lib/theme.jsx";
import {
  DECISIONS, DECISION_HELP, person, recipientOf, canSee, versionsOf, roundOf, docVersionOf,
  markOpened, addComment, addReply, toggleResolved, deleteComment, setDecision, resendToBlockers, advanceStage,
} from "../../lib/proofStore";
import { Avatar, Btn, StatusPill, StageTracker, PersonaSwitch, VersionBadge, versionOutcome, toneColor, stageColor, GREEN, fmt, ago } from "./ui";
import ProofSource from "./ProofSource";
import RouteVersionModal from "./RouteVersionModal";
import DocPages from "./DocPages";

const W = 1000; // markup is stored in a 1000-unit-wide page space, so it scales with zoom
const HIGHLIGHT = "#f5c518";
const COLORS = ["#c8473f", "#2f6b73", "#c99a2e", "#7c5cbf", "#1d2733"];
const TOOLS = [
  { id: "select", label: "Select", icon: "M5 3l14 8-6 2-2 6z" },
  { id: "highlight", label: "Highlight", icon: "M4 20h16M7 16l-1-4 9-9 4 4-9 9z" },
  { id: "pen", label: "Draw", icon: "M3 17c3-6 5 4 8-2s4-8 6-4 2 6 4 2" },
  { id: "rect", label: "Box", icon: "M4 6h16v12H4z" },
  { id: "ellipse", label: "Circle", icon: "M12 5a9 7 0 100 14 9 7 0 000-14z" },
  { id: "arrow", label: "Arrow", icon: "M5 19L19 5M19 5h-8M19 5v8" },
  { id: "pin", label: "Pin", icon: "M12 21s-6-5.5-6-10a6 6 0 0112 0c0 4.500-6 10-6 10zM12 9a2 2 0 100 4 2 2 0 000-4z" },
];

function anchorOf(m) {
  if (m.type === "highlight") return [m.rects[0].x - 16, m.rects[0].y + 4]; // sit beside the text, not on it
  if (m.type === "pen") return m.points[0];
  if (m.type === "arrow") return [m.x1, m.y1];
  if (m.type === "ellipse") return [m.x + m.w / 2, m.y];
  return [m.x, m.y];
}

function Shape({ m, active }) {
  const sw = active ? 6 : 4;
  const common = { fill: "none", stroke: m.color, strokeWidth: sw, strokeLinecap: "round", strokeLinejoin: "round" };
  if (m.type === "highlight") return <g opacity={active ? 0.6 : 0.4}>{m.rects.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={m.color} />)}</g>;
  if (m.type === "pen") return <polyline points={m.points.map((p) => p.join(",")).join(" ")} {...common} />;
  if (m.type === "rect") return <rect x={m.x} y={m.y} width={m.w} height={m.h} rx="4" {...common} />;
  if (m.type === "ellipse") return <ellipse cx={m.x + m.w / 2} cy={m.y + m.h / 2} rx={m.w / 2} ry={m.h / 2} {...common} />;
  if (m.type === "arrow") {
    const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1);
    const h = 22;
    const pt = (d) => `${m.x2 - h * Math.cos(a + d)},${m.y2 - h * Math.sin(a + d)}`;
    return <g><line x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2} {...common} /><polyline points={`${pt(0.45)} ${m.x2},${m.y2} ${pt(-0.45)}`} {...common} /></g>;
  }
  return null; // pin: the numbered badge is the mark
}

function Badge({ m, n, active, onClick }) {
  const [x, y] = anchorOf(m);
  return (
    <g onClick={onClick} style={{ cursor: "pointer", pointerEvents: "auto" }}>
      <circle cx={x} cy={y} r={active ? 17 : 14} fill={m.type === "highlight" ? "#8a6d00" : m.color} stroke="#fff" strokeWidth="2.5" />
      <text x={x} y={y + 5.5} textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff" fontFamily={FONT}>{n ?? "+"}</text>
    </g>
  );
}

export default function ProofViewer({ proof: live, persona, onClose }) {
  // Each routed version keeps its own file, routing, decisions and comments. Older ones open read-only.
  const [viewV, setViewV] = useState(live.version);
  const snap = (live.history || []).find((h) => h.version === viewV);
  const isCurrent = !snap;
  const proof = snap ? { ...live, ...snap } : live;
  const versions = versionsOf(live);
  const roundLabel = (v) => { const x = v === live.version ? live : live.history.find((h) => h.version === v); return `Round ${roundOf(x)}${docVersionOf(x) !== docVersionOf(live) ? ` of document v${docVersionOf(x)}` : ""}`; };
  const [routing, setRouting] = useState(false);
  const c = useColors();
  const [pickedTool, setTool] = useState("select");
  const [color, setColor] = useState(COLORS[0]);
  const [zoom, setZoom] = useState(1);
  const [draft, setDraft] = useState(null); // { page, markup } waiting for its comment text
  const [draftText, setDraftText] = useState("");
  const [drawing, setDrawing] = useState(null); // { page, markup } while the pointer is down
  const [activeId, setActiveId] = useState(null);
  const [tab, setTab] = useState("comments");
  const [showResolved, setShowResolved] = useState(true);
  const [choice, setChoice] = useState(null);
  const scrollRef = useRef(null);

  const isOwner = proof.ownerId === persona;
  const hit = recipientOf(proof, persona);
  const allowed = canSee(proof, persona);
  const locked = proof.status === "approved";
  const canComment = allowed && !locked && isCurrent;
  const tool = canComment ? pickedTool : "select";
  const hasText = proof.fileType === "pdf" || proof.fileType === "sample";
  const textMode = hasText && (tool === "highlight" || tool === "select");
  const width = Math.round(800 * zoom);

  useEffect(() => { if (allowed && isCurrent) markOpened(proof.id, persona); }, [proof.id, persona, allowed, isCurrent]);

  // Highlight tool on text documents: turn the reader's text selection into a highlight.
  useEffect(() => {
    if (tool !== "highlight" || !hasText || !canComment) return;
    const onUp = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
      const pageEl = startEl?.closest("[data-page]");
      if (!pageEl) return;
      const box = pageEl.getBoundingClientRect();
      const k = W / box.width;
      const rects = [];
      const walker = document.createTreeWalker(range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!range.intersectsNode(node) || !node.textContent.trim() || !pageEl.contains(node)) continue;
        const sub = document.createRange();
        sub.selectNodeContents(node);
        if (node === range.startContainer) sub.setStart(node, range.startOffset);
        if (node === range.endContainer) sub.setEnd(node, range.endOffset);
        for (const r of sub.getClientRects()) {
          if (r.width < 1 || r.height < 1) continue;
          rects.push({ x: (r.left - box.left) * k, y: (r.top - box.top) * k, w: r.width * k, h: r.height * k });
        }
      }
      const quote = sel.toString().replace(/\s+/g, " ").trim().slice(0, 220);
      sel.removeAllRanges();
      if (!rects.length) return;
      setDraft({ page: Number(pageEl.dataset.page), markup: { type: "highlight", color: HIGHLIGHT, rects, quote } });
      setTab("comments");
    };
    document.addEventListener("mouseup", onUp);
    return () => document.removeEventListener("mouseup", onUp);
  }, [tool, hasText, canComment]);

  const point = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const k = W / box.width;
    return [Math.round((e.clientX - box.left) * k), Math.round((e.clientY - box.top) * k)];
  };
  const onDown = (page) => (e) => {
    if (!canComment || e.button !== 0) return;
    const [x, y] = point(e);
    if (tool === "pin") { setDraft({ page, markup: { type: "pin", color, x, y } }); setTab("comments"); return; }
    e.currentTarget.setPointerCapture(e.pointerId);
    const m = tool === "pen" ? { type: "pen", color, points: [[x, y]] }
      : tool === "arrow" ? { type: "arrow", color, x1: x, y1: y, x2: x, y2: y }
      : { type: tool === "highlight" ? "highlight" : tool, color, x0: x, y0: y, x, y, w: 0, h: 0 };
    setDrawing({ page, markup: m });
  };
  const onMove = (e) => {
    if (!drawing) return;
    const [x, y] = point(e);
    setDrawing((d) => {
      if (!d) return d;
      const m = d.markup;
      if (m.type === "pen") return { ...d, markup: { ...m, points: [...m.points, [x, y]] } };
      if (m.type === "arrow") return { ...d, markup: { ...m, x2: x, y2: y } };
      return { ...d, markup: { ...m, x: Math.min(m.x0, x), y: Math.min(m.y0, y), w: Math.abs(x - m.x0), h: Math.abs(y - m.y0) } };
    });
  };
  const onUp = () => {
    if (!drawing) return;
    const { page, markup: m } = drawing;
    setDrawing(null);
    const big = m.type === "pen" ? m.points.length > 3 : m.type === "arrow" ? Math.hypot(m.x2 - m.x1, m.y2 - m.y1) > 15 : m.w > 8 && m.h > 8;
    if (!big) return;
    const box = { x: m.x, y: m.y, w: m.w, h: m.h };
    const final = m.type === "highlight" ? { type: "highlight", color: HIGHLIGHT, rects: [box], quote: "" }
      : m.type === "rect" || m.type === "ellipse" ? { type: m.type, color: m.color, ...box } : m;
    setDraft({ page, markup: final });
    setTab("comments");
  };

  const saveDraft = () => {
    if (!draftText.trim()) return;
    addComment(proof.id, { authorId: persona, page: draft.page, text: draftText.trim(), markup: draft.markup });
    setDraft(null);
    setDraftText("");
    setTool("select");
  };
  const focusComment = (cm) => {
    setActiveId(cm.id);
    setTab("comments");
    if (cm.page) scrollRef.current?.querySelector(`[data-page="${cm.page}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const numbered = proof.comments.filter((cm) => cm.version === proof.version).map((cm, i) => ({ ...cm, n: i + 1 }));
  const shown = numbered.filter((cm) => showResolved || !cm.resolved);
  const drawTool = canComment && !["select"].includes(tool) && !(tool === "highlight" && hasText);

  const renderOverlay = (page, aspect) => {
    const marks = numbered.filter((cm) => cm.markup && cm.page === page && (showResolved || !cm.resolved));
    return (
      <svg viewBox={`0 0 ${W} ${W * aspect}`} onPointerDown={drawTool ? onDown(page) : undefined} onPointerMove={onMove} onPointerUp={onUp}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 2, pointerEvents: drawTool ? "auto" : "none", cursor: drawTool ? "crosshair" : "default", touchAction: "none" }}>
        {marks.map((cm) => <g key={cm.id} opacity={cm.resolved ? 0.45 : 1}><Shape m={cm.markup} active={cm.id === activeId} /></g>)}
        {drawing?.page === page && <Shape m={drawing.markup.type === "highlight" ? { ...drawing.markup, rects: [drawing.markup] } : drawing.markup} />}
        {draft?.markup && draft.page === page && <><Shape m={draft.markup} active /><Badge m={draft.markup} active /></>}
        {marks.map((cm) => <g key={cm.id} opacity={cm.resolved ? 0.6 : 1}><Badge m={cm.markup} n={cm.n} active={cm.id === activeId} onClick={() => focusComment(cm)} /></g>)}
      </svg>
    );
  };

  const st = proof.stages[proof.currentStage];
  const blockers = st.recipients.filter((x) => x.decision && !DECISIONS[x.decision].approving);
  const myTurn = hit && hit.rec.role === "approver" && hit.stageIndex === proof.currentStage && !locked && isCurrent;
  const input = { width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgInput, color: c.text, fontFamily: FONT, fontSize: 13, resize: "vertical" };
  const sectionLabel = { fontSize: 10.5, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: c.textSecondary };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 200, background: c.bg, color: c.text, fontFamily: FONT, display: "flex", flexDirection: "column" }}>
      {/* Top bar */}
      <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 14, padding: "10px 16px", background: c.bgHeader, borderBottom: `1px solid ${c.border}` }}>
        <Btn small onClick={onClose}>← Proofs</Btn>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 20, margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{proof.title}</h2>
          <div style={{ fontSize: 11.5, color: c.textMuted }}>{proof.fileName} · from {isOwner ? "you" : person(proof.ownerId).name} · routed {fmt(proof.routedAt || proof.createdAt)}</div>
        </div>
        <span style={{ fontSize: 12.5, fontWeight: 600, color: c.textSecondary, whiteSpace: "nowrap" }}>Document v{docVersionOf(proof)}</span>
        <VersionBadge n={roundOf(proof)} muted={!isCurrent} size={13} />
        {versions.length > 1 && (
          <select aria-label="Round" value={viewV} onChange={(e) => setViewV(Number(e.target.value))} style={{ padding: "5px 8px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgInput, color: c.text, fontFamily: FONT, fontSize: 12.5 }}>
            {versions.slice().reverse().map((v) => <option key={v} value={v}>{roundLabel(v)}{v === live.version ? " (current)" : ""}</option>)}
          </select>
        )}
        {isCurrent ? <StatusPill status={proof.status} /> : <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 11.5, fontWeight: 600, color: c.textSecondary, border: `1px solid ${c.border}`, whiteSpace: "nowrap" }}>Closed · {versionOutcome[proof.status]}</span>}
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: 6, overflow: "hidden" }}>
          {proof.stages.map((s, i) => (
            <span key={s.id} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: stageColor(s.status, c), fontWeight: i === proof.currentStage ? 600 : 500, whiteSpace: "nowrap" }}>
              {i > 0 && <span style={{ color: c.textMuted }}>→</span>}
              <span style={{ width: 18, height: 18, borderRadius: "50%", border: `1.5px solid ${stageColor(s.status, c)}`, background: s.status === "complete" ? GREEN : "transparent", color: s.status === "complete" ? "#fff" : "inherit", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 10.5 }}>{s.status === "complete" ? "✓" : i + 1}</span>
              {s.name}
            </span>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <PersonaSwitch persona={persona} />
      </div>

      {(proof.projectId || proof.taskId) && <div style={{ flexShrink: 0, padding: "8px 16px", background: c.bgHeader, borderBottom: `1px solid ${c.border}` }}><ProofSource proof={proof} compact /></div>}

      {!isCurrent && (
        <div style={{ flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 12, padding: "7px 16px", background: `${c.accentAmber}22`, borderBottom: `1px solid ${c.border}`, fontSize: 12.5, color: c.text }}>
          This is Round {roundOf(proof)} of document version {docVersionOf(proof)}, routed {fmt(proof.routedAt)} and closed {fmt(proof.closedAt)}. It is read-only; the routing, comments and decisions shown are from that round.
          <Btn small onClick={() => setViewV(live.version)}>Go to Round {roundOf(live)} (current)</Btn>
        </div>
      )}
      {!allowed ? (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, color: c.textSecondary, fontSize: 14, textAlign: "center", padding: 40 }}>
          <div>{person(persona).name} {hit ? `is in Stage ${hit.stageIndex + 1} (${hit.stage.name}), which hasn't started yet, so this proof hasn't been sent to them.` : "isn't on this proof's workflow."}</div>
          <Btn onClick={onClose}>Back to proofs</Btn>
        </div>
      ) : (
        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          {/* Document pane */}
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
            <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderBottom: `1px solid ${c.border}`, background: c.bgCard, flexWrap: "wrap" }}>
              {TOOLS.map((t) => {
                const on = tool === t.id;
                const disabled = !canComment && t.id !== "select";
                return (
                  <button key={t.id} disabled={disabled} onClick={() => setTool(t.id)} title={t.label} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", borderRadius: 7, border: `1px solid ${on ? c.accentBlue : "transparent"}`, background: on ? c.badgeActiveBg : "transparent", color: on ? c.badgeActiveText : c.textSecondary, fontFamily: FONT, fontSize: 12.5, fontWeight: on ? 600 : 500, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.4 : 1 }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={t.icon} /></svg>
                    {t.label}
                  </button>
                );
              })}
              <span style={{ width: 1, height: 20, background: c.border, margin: "0 4px" }} />
              {COLORS.map((col) => (
                <button key={col} aria-label={`Color ${col}`} onClick={() => setColor(col)} style={{ width: 18, height: 18, borderRadius: "50%", background: col, border: `2px solid ${c.bgCard}`, boxShadow: color === col ? `0 0 0 2px ${col}` : "none", cursor: "pointer", padding: 0 }} />
              ))}
              <div style={{ flex: 1 }} />
              <span title="Reviewers can mark up and comment, but can never change the document itself." style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, color: c.textMuted, marginRight: 8 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>
                Read-only preview
              </span>
              <Btn small aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(1)))}>−</Btn>
              <span style={{ fontSize: 12, color: c.textSecondary, width: 40, textAlign: "center" }}>{Math.round(zoom * 100)}%</span>
              <Btn small aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(1)))}>+</Btn>
            </div>
            <div ref={scrollRef} style={{ flex: 1, overflow: "auto", padding: "24px 24px 60px", display: "flex", flexDirection: "column", alignItems: "center", gap: 18, background: c.borderSubtle }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, minWidth: "min-content" }}>
                <DocPages proof={proof} width={width} selectable={textMode} renderOverlay={renderOverlay} />
              </div>
            </div>
          </div>

          {/* Right pane */}
          <div style={{ width: 372, flexShrink: 0, borderLeft: `1px solid ${c.border}`, background: c.bgCard, display: "flex", flexDirection: "column", minHeight: 0 }}>
            <div style={{ display: "flex", borderBottom: `1px solid ${c.border}`, flexShrink: 0 }}>
              {[["comments", `Round ${roundOf(proof)} comments (${numbered.length})`], ["tracking", "Tracking"]].map(([id, label]) => (
                <button key={id} onClick={() => setTab(id)} style={{ flex: 1, padding: "11px 0", background: "none", border: "none", borderBottom: `2px solid ${tab === id ? c.accentBlue : "transparent"}`, color: tab === id ? c.text : c.textSecondary, fontFamily: FONT, fontSize: 13, fontWeight: tab === id ? 600 : 500, cursor: "pointer" }}>{label}</button>
              ))}
            </div>

            <div style={{ flex: 1, overflow: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              {tab === "comments" ? (
                <>
                  {draft ? (
                    <div style={{ border: `1.5px solid ${c.accentBlue}`, borderRadius: 10, padding: 10, background: c.bg }}>
                      <div style={{ ...sectionLabel, marginBottom: 6 }}>{draft.page ? `New comment · page ${draft.page}` : "New general comment"}</div>
                      {draft.markup?.quote && <div style={{ fontSize: 12, color: c.textSecondary, borderLeft: `3px solid ${HIGHLIGHT}`, padding: "2px 8px", marginBottom: 8, fontStyle: "italic" }}>"{draft.markup.quote}"</div>}
                      <textarea autoFocus rows={3} style={input} value={draftText} onChange={(e) => setDraftText(e.target.value)} placeholder="What should change here?" onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveDraft(); }} />
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                        <Btn small onClick={() => { setDraft(null); setDraftText(""); }}>Cancel</Btn>
                        <Btn small primary disabled={!draftText.trim()} onClick={saveDraft}>Post comment</Btn>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      {canComment ? <Btn small onClick={() => setDraft({ page: null, markup: null })}>+ General comment</Btn> : <span style={{ fontSize: 12, color: c.textMuted }}>{isCurrent ? "This proof is approved and closed to new comments." : `Round ${roundOf(proof)} is closed to new comments.`}</span>}
                      <label style={{ fontSize: 12, color: c.textSecondary, display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}><input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} /> Show resolved</label>
                    </div>
                  )}
                  {canComment && !draft && shown.length === 0 && (
                    <div style={{ fontSize: 12.5, color: c.textMuted, lineHeight: 1.6, padding: "18px 6px", textAlign: "center" }}>No comments yet. Pick a tool above, mark the spot on the document, then type your comment here.</div>
                  )}
                  {shown.map((cm) => (
                    <CommentCard key={cm.id} cm={cm} proof={proof} persona={persona} active={cm.id === activeId} canComment={canComment} isOwner={isOwner} onFocus={() => focusComment(cm)} input={input} />
                  ))}
                </>
              ) : (
                <>
                  {proof.versionNote && isCurrent && <div style={{ fontSize: 12.5, color: c.textSecondary, lineHeight: 1.5, padding: "8px 10px", borderRadius: 8, background: c.bg, border: `1px solid ${c.border}` }}><strong style={{ color: c.text }}>What changed in Round {roundOf(proof)}:</strong> {proof.versionNote}</div>}
                  {versions.length > 1 && (
                    <>
                      <div style={sectionLabel}>Rounds</div>
                      <button onClick={() => setViewV(live.version)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderRadius: 8, border: `1px solid ${isCurrent ? c.accentBlue : c.border}`, background: c.bgCard, cursor: "pointer", fontFamily: FONT, fontSize: 12.5, color: c.textSecondary, textAlign: "left" }}>
                        <VersionBadge n={roundOf(live)} /> Current · routed {fmt(live.routedAt || live.createdAt)}
                      </button>
                      {[...live.history].reverse().map((h) => (
                        <button key={h.version} onClick={() => setViewV(h.version)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderRadius: 8, border: `1px solid ${viewV === h.version ? c.accentBlue : c.border}`, background: c.bgCard, cursor: "pointer", fontFamily: FONT, fontSize: 12.5, color: c.textSecondary, textAlign: "left" }}>
                          <VersionBadge n={roundOf(h)} muted /> {versionOutcome[h.status]} · routed {fmt(h.routedAt)}
                        </button>
                      ))}
                    </>
                  )}
                  <div style={sectionLabel}>Who has it{isCurrent ? "" : ` (Round ${roundOf(proof)})`}</div>
                  <StageTracker proof={proof} compact />
                  <div style={{ ...sectionLabel, marginTop: 8 }}>Activity</div>
                  {[...proof.activity].reverse().map((a, i) => (
                    <div key={i} style={{ fontSize: 12.5, color: c.textSecondary, lineHeight: 1.5 }}>{a.text}<div style={{ fontSize: 11, color: c.textMuted }}>{fmt(a.ts)}</div></div>
                  ))}
                </>
              )}
            </div>

            {/* Decision / owner controls */}
            <div style={{ flexShrink: 0, borderTop: `1px solid ${c.border}`, padding: 14, background: c.bg }}>
              {!isCurrent ? (
                <div style={{ fontSize: 12.5, color: c.textSecondary, lineHeight: 1.5 }}>Round {roundOf(proof)} is closed: <strong>{versionOutcome[proof.status]}</strong>. Decisions are made on Round {roundOf(live)}.</div>
              ) : locked ? (
                <>
                  <div style={{ fontSize: 13, color: GREEN, fontWeight: 600 }}>✓ Document version {docVersionOf(proof)} is approved for external use</div>
                  {isOwner && <Btn small style={{ marginTop: 10 }} onClick={() => setRouting(true)}>Open document version {docVersionOf(proof) + 1}</Btn>}
                </>
              ) : myTurn ? (
                <>
                  <div style={{ ...sectionLabel, marginBottom: 8 }}>Your decision · Stage {hit.stageIndex + 1} ({hit.stage.name})</div>
                  {hit.rec.decision && (() => {
                    const col = toneColor(DECISIONS[hit.rec.decision].tone, c);
                    return (
                      <div role="status" style={{ padding: "9px 12px", borderRadius: 8, background: `${col}1c`, border: `1px solid ${col}`, marginBottom: 10 }}>
                        <div style={{ fontSize: 11, color: c.textSecondary }}>You decided {ago(hit.rec.decidedAt)}</div>
                        <div style={{ fontSize: 14.5, fontWeight: 700, color: col }}>{DECISIONS[hit.rec.decision].label}</div>
                      </div>
                    );
                  })()}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                    {Object.entries(DECISIONS).map(([key, d]) => {
                      const on = (choice ?? hit.rec.decision) === key;
                      const col = toneColor(d.tone, c);
                      return <button key={key} title={DECISION_HELP[key]} onClick={() => setChoice(key)} style={{ padding: "8px 6px", borderRadius: 8, border: `1.5px solid ${on ? col : c.border}`, background: on ? col : c.bgCard, color: on ? "#fff" : c.text, fontFamily: FONT, fontSize: 12.5, fontWeight: 600, cursor: "pointer" }} aria-pressed={on}>{on ? "✓ " : ""}{d.label}</button>;
                    })}
                  </div>
                  <div style={{ fontSize: 11.5, color: c.textMuted, margin: "8px 0", minHeight: 16 }}>{choice ? DECISION_HELP[choice] : hit.rec.decision ? "You can change your decision while this stage is open." : "Finish your comments, then choose a decision."}</div>
                  <Btn primary disabled={!choice || choice === hit.rec.decision} style={{ width: "100%" }} onClick={() => { setDecision(proof.id, persona, choice); setChoice(null); }}>Submit decision</Btn>
                </>
              ) : isOwner ? (
                <>
                  <div style={{ ...sectionLabel, marginBottom: 8 }}>Owner controls</div>
                  <div style={{ fontSize: 12.5, color: c.textSecondary, lineHeight: 1.5, marginBottom: 10 }}>
                    {proof.status === "held"
                      ? `Round ${roundOf(proof)}, Stage ${proof.currentStage + 1} is on hold. ${blockers.map((b) => person(b.userId).name).join(", ")} asked to see it again.`
                      : `Round ${roundOf(proof)} is waiting on Stage ${proof.currentStage + 1} (${st.name}). It moves on by itself once every approver approves.`}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <Btn primary={proof.status === "held"} onClick={() => setRouting(true)}>Upload &amp; route Round {roundOf(proof) + 1}</Btn>
                    {proof.status === "held" && <Btn onClick={() => resendToBlockers(proof.id)}>Send back to {blockers.length === 1 ? person(blockers[0].userId).name : `${blockers.length} people`}</Btn>}
                    <Btn onClick={() => { if (window.confirm(`Move past Stage ${proof.currentStage + 1} without waiting for the remaining decisions?`)) advanceStage(proof.id); }}>Advance stage manually</Btn>
                  </div>
                </>
              ) : hit?.rec.role === "reviewer" ? (
                <div style={{ fontSize: 12.5, color: c.textSecondary, lineHeight: 1.5 }}>You're a <strong>reviewer</strong> on this proof. Leave comments; no decision is needed from you.</div>
              ) : (
                <div style={{ fontSize: 12.5, color: c.textSecondary, lineHeight: 1.5 }}>
                  Your stage is complete.
                  {hit?.rec.decision ? (
                    <div role="status" style={{ marginTop: 8, padding: "9px 12px", borderRadius: 8, background: `${toneColor(DECISIONS[hit.rec.decision].tone, c)}1c`, border: `1px solid ${toneColor(DECISIONS[hit.rec.decision].tone, c)}` }}>
                      <div style={{ fontSize: 11, color: c.textSecondary }}>You decided {ago(hit.rec.decidedAt)}</div>
                      <div style={{ fontSize: 14.5, fontWeight: 700, color: toneColor(DECISIONS[hit.rec.decision].tone, c) }}>{DECISIONS[hit.rec.decision].label}</div>
                    </div>
                  ) : " You were not asked for a decision."}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {routing && <RouteVersionModal proof={live} onClose={() => setRouting(false)} />}
    </div>
  );
}

function CommentCard({ cm, proof, persona, active, canComment, isOwner, onFocus, input }) {
  const c = useColors();
  const [reply, setReply] = useState("");
  const send = () => { if (reply.trim()) { addReply(proof.id, cm.id, { authorId: persona, text: reply.trim() }); setReply(""); } };
  const link = { background: "none", border: "none", padding: 0, fontFamily: FONT, fontSize: 11.5, color: c.textSecondary, cursor: "pointer" };
  return (
    <div onClick={onFocus} style={{ border: `1px solid ${active ? c.accentBlue : c.border}`, boxShadow: active ? `0 0 0 2px ${c.accentBlue}33` : "none", borderRadius: 10, padding: 10, background: c.bgCard, opacity: cm.resolved ? 0.65 : 1, cursor: "pointer" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <span style={{ width: 20, height: 20, borderRadius: "50%", background: cm.markup ? (cm.markup.type === "highlight" ? "#8a6d00" : cm.markup.color) : c.textMuted, color: "#fff", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{cm.n}</span>
        <Avatar userId={cm.authorId} size={20} />
        <span style={{ fontSize: 12.5, fontWeight: 600, color: c.text }}>{person(cm.authorId).name}</span>
        <span style={{ fontSize: 11, color: c.textMuted, marginLeft: "auto", whiteSpace: "nowrap" }}>{cm.page ? `p.${cm.page} · ` : ""}{ago(cm.createdAt)}</span>
      </div>
      {cm.markup?.quote && <div style={{ fontSize: 12, color: c.textSecondary, borderLeft: "3px solid #f5c518", padding: "2px 8px", marginBottom: 6, fontStyle: "italic" }}>"{cm.markup.quote}"</div>}
      <div style={{ fontSize: 13, color: c.text, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{cm.text}</div>
      {cm.replies.map((r) => (
        <div key={r.id} style={{ marginTop: 8, paddingLeft: 10, borderLeft: `2px solid ${c.border}` }}>
          <div style={{ fontSize: 11.5, color: c.textSecondary }}><strong style={{ color: c.text }}>{person(r.authorId).name}</strong> · {ago(r.createdAt)}</div>
          <div style={{ fontSize: 12.5, color: c.text, lineHeight: 1.5 }}>{r.text}</div>
        </div>
      ))}
      <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 8 }}>
        {canComment && active && (
          <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
            <input style={{ ...input, padding: "6px 8px", fontSize: 12.5 }} value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }} placeholder="Reply…" aria-label="Reply" />
            <Btn small disabled={!reply.trim()} onClick={send}>Reply</Btn>
          </div>
        )}
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {cm.resolved && <span style={{ fontSize: 11.5, color: GREEN, fontWeight: 600 }}>✓ Resolved</span>}
          {canComment && (isOwner || cm.authorId === persona) && <button style={link} onClick={() => toggleResolved(proof.id, cm.id)}>{cm.resolved ? "Reopen" : "Mark resolved"}</button>}
          {canComment && cm.authorId === persona && <button style={{ ...link, color: c.accentRed }} onClick={() => deleteComment(proof.id, cm.id)}>Delete</button>}
        </div>
      </div>
    </div>
  );
}
