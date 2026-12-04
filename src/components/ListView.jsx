import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { STATUSES, PRIORITIES, DEFAULT_PHASES, STATUS_COLORS, PRIORITY_COLORS, PHASE_COLORS, FONT, FONT_MONO } from "../utils/constants";
import { parseDeps, calcDur, addDays, fD, pD, dB, buildTaskNumMap } from "../utils/helpers";
import { useColors, useStatusStyle } from "../lib/theme.jsx";
import { useProjectTeam } from "../lib/projectTeam";

const ROW_H = 36;
const MIN_ZOOM = 2;
const MAX_ZOOM = 80;

const STATUS_PROGRESS = { Backlog: 0, "To Do": 0.1, "In Progress": 0.5, "In Review": 0.8, Done: 1 };

function barColors(pi, isDone, isDark) {
  if (isDark) {
    if (isDone) return { bg: "#153d22", text: "#4caf6a", progress: "#1a4a2a" };
    const m = [
      { bg: "#242450", text: "#a5b4fc", progress: "#2e2e66" },
      { bg: "#1e3050", text: "#93c5fd", progress: "#253a5e" },
      { bg: "#1e3840", text: "#7dd3fc", progress: "#254550" },
      { bg: "#1e3e38", text: "#6ee7b7", progress: "#254a42" },
      { bg: "#153d22", text: "#6ee7b7", progress: "#1a4a2a" },
      { bg: "#283818", text: "#bef264", progress: "#304420" },
      { bg: "#3a3018", text: "#fcd34d", progress: "#443a20" },
      { bg: "#3a2418", text: "#fdba74", progress: "#442e20" },
      { bg: "#282828", text: "#aaaaaa", progress: "#333333" },
    ];
    return m[pi] || m[8];
  }
  if (isDone) return { bg: "#dcfce7", text: "#16a34a", progress: "#bbf7d0" };
  const m = [
    { bg: "#e0e7ff", text: "#4338ca", progress: "#c7d2fe" },
    { bg: "#dbeafe", text: "#1d4ed8", progress: "#bfdbfe" },
    { bg: "#cffafe", text: "#0e7490", progress: "#a5f3fc" },
    { bg: "#ccfbf1", text: "#0f766e", progress: "#99f6e4" },
    { bg: "#dcfce7", text: "#15803d", progress: "#bbf7d0" },
    { bg: "#ecfccb", text: "#4d7c0f", progress: "#d9f99d" },
    { bg: "#fef9c3", text: "#a16207", progress: "#fde68a" },
    { bg: "#ffedd5", text: "#c2410c", progress: "#fed7aa" },
    { bg: "#f1f5f9", text: "#475569", progress: "#e2e8f0" },
  ];
  return m[pi] || m[8];
}

function DragHandle() {
  return (<svg width="14" height="14" viewBox="0 0 14 14" fill="#94a3b8"><circle cx="4" cy="4" r="1.5" /><circle cx="10" cy="4" r="1.5" /><circle cx="4" cy="10" r="1.5" /><circle cx="10" cy="10" r="1.5" /></svg>);
}

function RowActions({ onInsertAbove, onInsertBelow, onDelete, c }) {
  const btn = { display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", fontSize: 11, fontWeight: 500, fontFamily: FONT, border: "none", background: "transparent", cursor: "pointer", width: "100%", textAlign: "left", borderRadius: 4, color: c.textSecondary };
  return (
    <div style={{ position: "absolute", right: 0, top: "100%", marginTop: 2, zIndex: 20, background: c.bgCard, borderRadius: 8, border: `1px solid ${c.border}`, boxShadow: "0 8px 24px rgba(0,0,0,0.2)", padding: 4, minWidth: 160 }}>
      <button style={btn} onClick={onInsertAbove} onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={c.textSecondary} strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>Add task above
      </button>
      <button style={btn} onClick={onInsertBelow} onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={c.textSecondary} strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>Add task below
      </button>
      <div style={{ height: 1, background: c.borderSubtle, margin: "4px 0" }} />
      <button style={{ ...btn, color: "#ef4444" }} onClick={onDelete} onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>Delete task
      </button>
    </div>
  );
}

function CellDropdown({ value, options, onChange, c }) {
  return (<select autoFocus value={value} onChange={(e) => onChange(e.target.value)} onBlur={(e) => onChange(e.target.value)} style={{ fontSize: 12, fontFamily: FONT, border: "1px solid #3b82f6", borderRadius: 4, padding: "2px 4px", background: c.bgInput, color: c.text, outline: "none" }}>{options.map((o) => <option key={o} value={o}>{o}</option>)}</select>);
}

function PredecessorPicker({ taskId, currentDeps, allTasks, taskNum, onDone, c }) {
  const [deps, setDeps] = useState(parseDeps(currentDeps));
  const toggle = (id) => setDeps((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  return (
    <div style={{ position: "absolute", left: 0, top: "100%", marginTop: 2, zIndex: 20, background: c.bgCard, borderRadius: 8, border: `1px solid ${c.border}`, boxShadow: "0 8px 24px rgba(0,0,0,0.2)", padding: 4, minWidth: 240, maxHeight: 200, overflow: "auto" }}>
      {allTasks.filter((t) => t.id !== taskId).map((t) => (
        <label key={t.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 8px", fontSize: 11, fontFamily: FONT, cursor: "pointer", borderRadius: 4, color: c.text }} onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
          <input type="checkbox" checked={deps.includes(t.id)} onChange={() => toggle(t.id)} />
          <span style={{ fontFamily: FONT_MONO, color: c.textMuted, fontSize: 10 }}>#{taskNum[t.id]}</span>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</span>
        </label>
      ))}
      <div style={{ borderTop: `1px solid ${c.borderSubtle}`, padding: "4px 0 0", marginTop: 4, display: "flex", justifyContent: "flex-end" }}>
        <button onClick={() => onDone(deps.join(","))} style={{ fontSize: 11, fontWeight: 600, color: "#fff", background: c.accent, border: "none", borderRadius: 4, padding: "4px 12px", cursor: "pointer", fontFamily: FONT }}>Done</button>
      </div>
    </div>
  );
}

function useColResize(initial, min = 40, max = 400) {
  const [w, setW] = useState(initial);
  const setWidth = setW;
  const ref = useRef({ active: false, startX: 0, startW: 0 });
  const onStart = useCallback((e) => {
    e.preventDefault(); e.stopPropagation();
    ref.current = { active: true, startX: e.clientX, startW: w };
    const onMove = (ev) => { if (ref.current.active) setW(Math.max(min, Math.min(max, ref.current.startW + ev.clientX - ref.current.startX))); };
    const onUp = () => { ref.current.active = false; document.removeEventListener("mousemove", onMove); document.removeEventListener("mouseup", onUp); };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, [w, min, max]);
  return [w, onStart, setWidth];
}

function ColResizeHandle({ onMouseDown, onDoubleClick }) {
  return (
    <div onMouseDown={onMouseDown} onDoubleClick={onDoubleClick}
      onClick={(e) => e.stopPropagation()}
      style={{ position: "absolute", right: -2, top: 0, bottom: 0, width: 8, cursor: "col-resize", zIndex: 3 }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#3b82f640")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")} />
  );
}

export default function ListView({ tasks, allTasks, onTaskClick, onUpdateTask, onReorder, onAddTaskAt, onDeleteTask, projectId, projectPhases }) {
  const PHASES = Array.isArray(projectPhases) && projectPhases.length > 0 ? projectPhases : DEFAULT_PHASES;
  const { team: projectTeam } = useProjectTeam(projectId);
  const c = useColors();
  const [sort, setSort] = useState({ field: "num", dir: "asc" });
  const [fStatus, setFStatus] = useState("All");
  const [fPri, setFPri] = useState("All");
  const [editCell, setEditCell] = useState(null);
  const [hoveredRow, setHoveredRow] = useState(null);
  const [menuRow, setMenuRow] = useState(null);
  const [dragId, setDragId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);
  const [ganttOpen, setGanttOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [zoom, setZoom] = useState(null);

  // Resizable columns
  const [taskW, taskResize, setTaskW] = useColResize(180, 100, 400);
  const [assigneeW, assigneeResize, setAssigneeW] = useColResize(100, 60, 200);
  const [statusW, statusResize, setStatusW] = useColResize(100, 60, 160);
  const [priorityW, priorityResize, setPriorityW] = useColResize(85, 60, 140);
  const [predsW, predsResize, setPredsW] = useColResize(90, 50, 160);
  const [startW, startResize, setStartW] = useColResize(95, 70, 140);
  const [dueW, dueResize, setDueW] = useColResize(95, 70, 140);
  const [durW, durResize, setDurW] = useColResize(75, 50, 120);
  const [notesW, notesResize, setNotesW] = useColResize(140, 80, 400);

  // Auto-fit column width by measuring text
  const autoFitCol = (colKey) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    ctx.font = "12px 'DM Sans', sans-serif";
    let maxW = 60;
    tasks.forEach((t) => {
      let text = "";
      if (colKey === "task") text = t.title || "";
      else if (colKey === "assignee") text = t.owner || "";
      else if (colKey === "status") text = t.status || "";
      else if (colKey === "priority") text = t.priority || "";
      else if (colKey === "preds") text = parseDeps(t.deps).map((id) => `#${taskNum[id] || "?"}`).join(", ");
      else if (colKey === "start") text = t.start ? fD(t.start) : "";
      else if (colKey === "due") text = t.due ? fD(t.due) : "";
      else if (colKey === "duration") { const d = calcDur(t.start, t.due); text = d !== null ? `${d}d` : ""; }
      else if (colKey === "notes") text = t.notes || "";
      const w = ctx.measureText(text).width + 28;
      if (w > maxW) maxW = w;
    });
    maxW = Math.min(maxW, 400);
    const setters = { task: setTaskW, assignee: setAssigneeW, status: setStatusW, priority: setPriorityW, preds: setPredsW, start: setStartW, due: setDueW, duration: setDurW, notes: setNotesW };
    if (setters[colKey]) setters[colKey](maxW);
  };

  // Auto-fit all columns on first render
  const didAutoFit = useRef(false);
  useEffect(() => {
    if (didAutoFit.current || !tasks.length) return;
    didAutoFit.current = true;
    ["task", "assignee", "status", "priority", "preds", "start", "due", "duration", "notes"].forEach(autoFitCol);
  }, [tasks.length]);

  // Drag-to-link in gantt
  const [linking, setLinking] = useState(null);
  const [hoveredArrow, setHoveredArrow] = useState(null);
  const ganttBodyRef = useRef(null);

  // Bar selection and drag/resize
  const [selectedBarId, setSelectedBarId] = useState(null);
  const [barDrag, setBarDrag] = useState(null); // { id, mode: 'move'|'resizeLeft'|'resizeRight', startMouseX, origStart, origDue }

  const listScrollRef = useRef(null);
  const ganttScrollRef = useRef(null);
  const ganttHeaderRef = useRef(null);
  const ganttPanelRef = useRef(null);
  const [panelWidth, setPanelWidth] = useState(400);
  const autoFitDone = useRef(false);

  // Task numbers use array index (stable order), not chronological sort
  const taskNum = useMemo(() => {
    const m = {};
    allTasks.forEach((t, i) => (m[t.id] = i + 1));
    return m;
  }, [allTasks]);

  const visible = tasks.filter((t) => (fStatus === "All" || t.status === fStatus) && (fPri === "All" || t.priority === fPri));

  // Freeze sort order during bar drag to prevent tasks from jumping
  const frozenOrderRef = useRef(null);
  useEffect(() => {
    if (barDrag && !frozenOrderRef.current) {
      frozenOrderRef.current = visible.map((t) => t.id);
    } else if (!barDrag) {
      frozenOrderRef.current = null;
    }
  }, [!!barDrag]);

  const sorted = useMemo(() => {
    // During bar drag, use frozen order
    if (barDrag && frozenOrderRef.current) {
      const idOrder = frozenOrderRef.current;
      return [...visible].sort((a, b) => {
        const ai = idOrder.indexOf(a.id);
        const bi = idOrder.indexOf(b.id);
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      });
    }

    const s = [...visible];
    if (sort.field === "num") {
      s.sort((a, b) => {
        const ai = allTasks.findIndex((x) => x.id === a.id);
        const bi = allTasks.findIndex((x) => x.id === b.id);
        return sort.dir === "asc" ? ai - bi : bi - ai;
      });
    } else {
      s.sort((a, b) => {
        let av, bv;
        if (sort.field === "priority") { av = PRIORITIES.indexOf(a.priority); bv = PRIORITIES.indexOf(b.priority); }
        else if (sort.field === "status") { av = STATUSES.indexOf(a.status); bv = STATUSES.indexOf(b.status); }
        else if (sort.field === "assignee") { av = a.owner; bv = b.owner; }
        else if (sort.field === "due") { av = a.due || "9999"; bv = b.due || "9999"; }
        else if (sort.field === "start") { av = a.start || "9999"; bv = b.start || "9999"; }
        else if (sort.field === "duration") { av = calcDur(a.start, a.due) ?? 999; bv = calcDur(b.start, b.due) ?? 999; }
        else { av = (a[sort.field] || "").toString().toLowerCase(); bv = (b[sort.field] || "").toString().toLowerCase(); }
        return av < bv ? (sort.dir === "asc" ? -1 : 1) : av > bv ? (sort.dir === "asc" ? 1 : -1) : 0;
      });
    }
    return s;
  }, [visible, sort, allTasks, barDrag]);

  const toggle = (f) => setSort((p) => (p.field === f ? { field: f, dir: p.dir === "asc" ? "desc" : "asc" } : { field: f, dir: "asc" }));
  const thStyle = (field) => ({ padding: "10px 8px", textAlign: "left", fontSize: 10, fontWeight: 600, color: sort.field === field ? c.text : c.textMuted, textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap", cursor: "pointer", userSelect: "none", fontFamily: FONT, borderRight: `1px solid ${c.borderSubtle}` });
  const TH = ({ field, label }) => (<div onClick={() => toggle(field)} style={thStyle(field)}>{label}{sort.field === field ? (sort.dir === "asc" ? " \u2191" : " \u2193") : ""}</div>);
  const cs = { padding: "10px 10px", fontSize: 12, color: c.textSecondary, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: "flex", alignItems: "center", height: ROW_H, boxSizing: "border-box", borderRight: `1px solid ${c.borderSubtle}` };

  const inlineFieldChange = (taskId, field, value) => {
    const t = allTasks.find((x) => x.id === taskId); if (!t) return;
    const updated = { ...t };
    if (field === "start") { updated.start = value; const d = calcDur(t.start, t.due); if (d && d > 0) updated.due = addDays(value, d); }
    else if (field === "due") updated.due = value;
    else if (field === "duration") { const dur = parseInt(value); if (dur > 0 && t.start) updated.due = addDays(t.start, dur); }
    else if (field === "owner") updated.owner = value;
    else if (field === "status") updated.status = value;
    else if (field === "priority") updated.priority = value;
    else if (field === "deps") updated.deps = value;
    else if (field === "notes") updated.notes = value;
    onUpdateTask(updated); setEditCell(null);
  };

  const handleDragStart = (e, id) => { setDragId(id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); };
  const handleDragOver = (e, id) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (id !== dragId) setDragOverId(id); };
  const handleDrop = (e, targetId) => { e.preventDefault(); if (dragId && targetId && dragId !== targetId && onReorder) onReorder(dragId, targetId); setDragId(null); setDragOverId(null); };
  const handleDragEnd = () => { setDragId(null); setDragOverId(null); };
  const isEditing = (taskId, field) => editCell && editCell.id === taskId && editCell.field === field;
  const startEdit = (e, taskId, field) => { e.stopPropagation(); setEditCell({ id: taskId, field }); };

  // Dynamic grid columns from resizable widths
  const GRID_FULL = `32px 28px 40px ${taskW}px ${assigneeW}px ${statusW}px ${priorityW}px ${predsW}px ${startW}px ${dueW}px ${durW}px ${notesW}px`;
  const GRID_GANTT = `32px 28px 40px ${taskW}px ${assigneeW}px ${predsW}px ${startW}px ${dueW}px`;

  const toggleSelect = (id) => setSelectedIds((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const clearSelection = () => setSelectedIds(new Set());
  const handleDeleteSelected = () => { selectedIds.forEach((id) => onDeleteTask(id)); clearSelection(); };
  const handleEditSelected = () => { const id = [...selectedIds][0]; const t = sorted.find((x) => x.id === id); if (t) { onTaskClick(t); clearSelection(); } };

  // Draggable divider between list and gantt
  const [listPanelW, setListPanelW] = useState(null); // null = auto
  const dividerRef = useRef({ active: false, startX: 0, startW: 0 });
  const listPanelRef = useRef(null);
  const onDividerStart = useCallback((e) => {
    e.preventDefault();
    const el = listPanelRef.current;
    const w = el ? el.offsetWidth : 500;
    dividerRef.current = { active: true, startX: e.clientX, startW: w };
    const onMove = (ev) => { if (dividerRef.current.active) setListPanelW(Math.max(300, dividerRef.current.startW + ev.clientX - dividerRef.current.startX)); };
    const onUp = () => { dividerRef.current.active = false; document.removeEventListener("mousemove", onMove); document.removeEventListener("mouseup", onUp); };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, []);

  const grid = ganttOpen ? GRID_GANTT : GRID_FULL;

  // ── Gantt chart data ──
  const now = new Date();
  const ganttTasks = useMemo(() => sorted.filter((t) => t.start && t.due), [sorted]);

  const { minDate, maxDate, totalDays } = useMemo(() => {
    if (!ganttTasks.length) return { minDate: new Date(), maxDate: new Date(), totalDays: 30 };
    const ds = ganttTasks.flatMap((t) => [pD(t.start), pD(t.due)]);
    const mn = new Date(Math.min(...ds)); mn.setDate(mn.getDate() - 3);
    const dataMax = new Date(Math.max(...ds)); dataMax.setDate(dataMax.getDate() + 7);
    const ez = zoom || 16;
    const daysToFill = Math.ceil(panelWidth / ez);
    const actualDays = Math.max(dB(mn, dataMax), daysToFill);
    const mx = new Date(mn); mx.setDate(mx.getDate() + actualDays);
    return { minDate: mn, maxDate: mx, totalDays: actualDays };
  }, [ganttTasks, zoom, panelWidth]);

  const ez = zoom || 16;
  const chartWidth = totalDays * ez;
  const todayX = dB(minDate, now) * ez;

  // Measure gantt panel
  useEffect(() => {
    if (!ganttOpen) { autoFitDone.current = false; return; }
    const el = ganttPanelRef.current; if (!el) return;
    const ro = new ResizeObserver((entries) => { for (const entry of entries) setPanelWidth(entry.contentRect.width); });
    ro.observe(el); setPanelWidth(el.clientWidth);
    return () => ro.disconnect();
  }, [ganttOpen]);

  // Auto-fit zoom
  useEffect(() => {
    if (!ganttOpen || autoFitDone.current || panelWidth < 50 || !ganttTasks.length) return;
    const ds = ganttTasks.flatMap((t) => [pD(t.start), pD(t.due)]);
    const span = Math.max(dB(new Date(Math.min(...ds)), new Date(Math.max(...ds))) + 10, 14);
    setZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, panelWidth / span)));
    autoFitDone.current = true;
  }, [ganttOpen, panelWidth, ganttTasks]);

  const markers = useMemo(() => {
    const r = { top: [], bottom: [] };
    if (ez >= 25) {
      const d = new Date(minDate); d.setDate(d.getDate() - d.getDay());
      while (d <= maxDate) { r.top.push({ x: dB(minDate, d) * ez, label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) }); d.setDate(d.getDate() + 7); }
      const d2 = new Date(minDate);
      while (d2 <= maxDate) { r.bottom.push({ x: dB(minDate, d2) * ez, label: d2.getDate().toString() }); d2.setDate(d2.getDate() + 1); }
    } else if (ez >= 8) {
      const d = new Date(minDate); d.setDate(1);
      while (d <= maxDate) { r.top.push({ x: dB(minDate, new Date(Math.max(d, minDate))) * ez, label: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }) }); d.setMonth(d.getMonth() + 1); }
      const d2 = new Date(minDate); d2.setDate(d2.getDate() - d2.getDay());
      while (d2 <= maxDate) { r.bottom.push({ x: dB(minDate, d2) * ez, label: d2.toLocaleDateString("en-US", { month: "numeric", day: "numeric" }) }); d2.setDate(d2.getDate() + 7); }
    } else if (ez >= 4) {
      const sy = minDate.getFullYear(), ey = maxDate.getFullYear();
      for (let y = sy; y <= ey; y++) for (let q = 0; q < 4; q++) { const qs = new Date(y, q * 3, 1); if (qs > maxDate) break; r.top.push({ x: dB(minDate, new Date(Math.max(qs, minDate))) * ez, label: `Q${q + 1} ${y}` }); }
      const d2 = new Date(minDate); d2.setDate(1);
      while (d2 <= maxDate) { r.bottom.push({ x: dB(minDate, new Date(Math.max(d2, minDate))) * ez, label: d2.toLocaleDateString("en-US", { month: "short" }) }); d2.setMonth(d2.getMonth() + 1); }
    } else {
      const sy = minDate.getFullYear(), ey = maxDate.getFullYear() + 1;
      for (let y = sy; y <= ey; y++) { const ys = new Date(y, 0, 1); if (ys > maxDate) break; r.top.push({ x: dB(minDate, new Date(Math.max(ys, minDate))) * ez, label: `${y}` }); }
      for (let y = sy; y <= ey; y++) for (let q = 0; q < 4; q++) { const qs = new Date(y, q * 3, 1); if (qs > maxDate) break; r.bottom.push({ x: dB(minDate, new Date(Math.max(qs, minDate))) * ez, label: `Q${q + 1}` }); }
    }
    const filterOverlap = (arr, gap) => { const out = []; arr.forEach((m) => { if (!out.length || m.x - out[out.length - 1].x >= gap) out.push(m); }); return out; };
    r.top = filterOverlap(r.top, 60); r.bottom = filterOverlap(r.bottom, 30);
    return r;
  }, [minDate, maxDate, zoom]);

  // Dep arrows with IDs for deletion
  const depArrows = useMemo(() => {
    if (!ganttOpen) return [];
    const arrows = [];
    const rowIdx = {}; sorted.forEach((t, i) => { rowIdx[t.id] = i; });
    sorted.forEach((t) => {
      parseDeps(t.deps).forEach((depId) => {
        const pred = sorted.find((x) => x.id === depId);
        if (!pred || !pred.start || !pred.due || !t.start || rowIdx[depId] === undefined || rowIdx[t.id] === undefined) return;
        arrows.push({ fromId: depId, toId: t.id, fromX: dB(minDate, pD(pred.due)) * ez, fromY: rowIdx[depId] * ROW_H + ROW_H / 2, toX: dB(minDate, pD(t.start)) * ez, toY: rowIdx[t.id] * ROW_H + ROW_H / 2 });
      });
    });
    return arrows;
  }, [sorted, ganttOpen, minDate, zoom]);

  // Bar positions for link drop hit-testing
  const barPositions = useMemo(() => {
    if (!ganttOpen) return {};
    const positions = {};
    sorted.forEach((t, idx) => {
      if (!t.start || !t.due) return;
      const barLeft = dB(minDate, pD(t.start)) * ez;
      const barW = Math.max(dB(pD(t.start), pD(t.due)) * ez, 4);
      positions[t.id] = { left: barLeft, right: barLeft + barW, top: idx * ROW_H, bottom: (idx + 1) * ROW_H, centerY: idx * ROW_H + ROW_H / 2 };
    });
    return positions;
  }, [sorted, ganttOpen, minDate, zoom]);

  // Drag-to-link mouse handlers
  useEffect(() => {
    if (!linking) return;
    const onMove = (e) => {
      const rect = ganttBodyRef.current?.getBoundingClientRect(); if (!rect) return;
      const scrollEl = ganttScrollRef.current;
      setLinking((p) => p ? { ...p, mouseX: e.clientX - rect.left + (scrollEl?.scrollLeft || 0), mouseY: e.clientY - rect.top + (scrollEl?.scrollTop || 0) } : null);
    };
    const onUp = (e) => {
      const rect = ganttBodyRef.current?.getBoundingClientRect(); if (!rect) { setLinking(null); return; }
      const scrollEl = ganttScrollRef.current;
      const mx = e.clientX - rect.left + (scrollEl?.scrollLeft || 0);
      const my = e.clientY - rect.top + (scrollEl?.scrollTop || 0);
      let targetId = null;
      for (const [id, pos] of Object.entries(barPositions)) {
        if (id === linking.fromId) continue;
        if (mx >= pos.left - 10 && mx <= pos.right + 10 && my >= pos.top && my <= pos.bottom) { targetId = id; break; }
      }
      if (targetId && onUpdateTask) {
        const target = (allTasks || tasks).find((t) => t.id === targetId);
        if (target) { const existing = parseDeps(target.deps); if (!existing.includes(linking.fromId)) onUpdateTask({ ...target, deps: [...existing, linking.fromId].join(",") }); }
      }
      setLinking(null);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => { document.removeEventListener("mousemove", onMove); document.removeEventListener("mouseup", onUp); };
  }, [linking, barPositions, allTasks, tasks, onUpdateTask]);

  const deleteArrow = useCallback((arrow) => {
    const target = (allTasks || tasks).find((t) => t.id === arrow.toId);
    if (!target || !onUpdateTask) return;
    onUpdateTask({ ...target, deps: parseDeps(target.deps).filter((id) => id !== arrow.fromId).join(",") });
  }, [allTasks, tasks, onUpdateTask]);

  // Bar drag/resize handlers — only update if mouse moved > 2px (prevent click from changing dates)
  useEffect(() => {
    if (!barDrag) return;
    let hasMoved = false;
    const onMove = (e) => {
      const dx = e.clientX - barDrag.startMouseX;
      if (!hasMoved && Math.abs(dx) < 3) return;
      hasMoved = true;
      const daysDelta = Math.round(dx / ez);
      if (daysDelta === 0 && barDrag.mode === "move") return;
      const t = (allTasks || tasks).find((x) => x.id === barDrag.id);
      if (!t) return;

      if (barDrag.mode === "move") {
        const newStart = addDays(barDrag.origStart, daysDelta);
        const newDue = addDays(barDrag.origDue, daysDelta);
        onUpdateTask({ ...t, start: newStart, due: newDue });
      } else if (barDrag.mode === "resizeRight") {
        const newDue = addDays(barDrag.origDue, daysDelta);
        if (newDue >= barDrag.origStart) onUpdateTask({ ...t, due: newDue });
      } else if (barDrag.mode === "resizeLeft") {
        const newStart = addDays(barDrag.origStart, daysDelta);
        if (newStart <= barDrag.origDue) onUpdateTask({ ...t, start: newStart });
      }
    };
    const onUp = () => setBarDrag(null);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => { document.removeEventListener("mousemove", onMove); document.removeEventListener("mouseup", onUp); };
  }, [barDrag, ez, allTasks, tasks, onUpdateTask]);

  // Scroll sync
  const syncRef = useRef(false);
  const syncScroll = useCallback((src) => {
    if (syncRef.current) return;
    syncRef.current = true;
    requestAnimationFrame(() => {
      if (src === "list" && listScrollRef.current && ganttScrollRef.current) ganttScrollRef.current.scrollTop = listScrollRef.current.scrollTop;
      if (src === "gantt" && ganttScrollRef.current) {
        if (listScrollRef.current) listScrollRef.current.scrollTop = ganttScrollRef.current.scrollTop;
        if (ganttHeaderRef.current) ganttHeaderRef.current.scrollLeft = ganttScrollRef.current.scrollLeft;
      }
      syncRef.current = false;
    });
  }, []);

  if (!tasks.length) return <div style={{ color: c.textMuted, textAlign: "center", padding: 40, fontFamily: FONT }}>No tasks match filters</div>;

  const bodyHeight = sorted.length * ROW_H;

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }} onClick={() => { setMenuRow(null); setEditCell(null); }}>
      {/* Toolbar */}
      <div style={{ flexShrink: 0, display: "flex", gap: 8, marginBottom: 12, alignItems: "center" }}>
        <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} style={{ padding: "6px 10px", borderRadius: 6, border: `1px solid ${c.border}`, fontSize: 11, fontFamily: FONT, background: c.bgInput, color: c.textSecondary }}>
          <option value="All">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={fPri} onChange={(e) => setFPri(e.target.value)} style={{ padding: "6px 10px", borderRadius: 6, border: `1px solid ${c.border}`, fontSize: 11, fontFamily: FONT, background: c.bgInput, color: c.textSecondary }}>
          <option value="All">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <button onClick={() => { const lastTask = sorted[sorted.length - 1]; if (lastTask && onAddTaskAt) onAddTaskAt(lastTask.id, "below"); else if (onAddTaskAt) onAddTaskAt(null, "below"); }}
          style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 6, border: `1px solid ${c.border}`, background: c.bgCardHover, color: c.textSecondary, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = c.accent; e.currentTarget.style.color = c.accent; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textSecondary; }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          Add Task
        </button>
        <div style={{ flex: 1 }} />
        {ganttOpen && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 10, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", fontFamily: FONT }}>Zoom</span>
            <button onClick={() => setZoom(Math.max(MIN_ZOOM, ez / 1.4))} style={{ background: "none", border: "1px solid #e2e8f0", borderRadius: 4, padding: "1px 6px", cursor: "pointer", fontSize: 12, color: "#475569" }}>&minus;</button>
            <input type="range" min={MIN_ZOOM} max={MAX_ZOOM} step={0.5} value={ez} onChange={(e) => setZoom(parseFloat(e.target.value))} style={{ width: 80, accentColor: c.accent }} />
            <button onClick={() => setZoom(Math.min(MAX_ZOOM, ez * 1.4))} style={{ background: "none", border: "1px solid #e2e8f0", borderRadius: 4, padding: "1px 6px", cursor: "pointer", fontSize: 12, color: "#475569" }}>+</button>
          </div>
        )}
        <button onClick={() => setGanttOpen((p) => !p)}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 6, border: `1px solid ${c.border}`, background: ganttOpen ? c.accent : c.bgCardHover, color: ganttOpen ? "#fff" : c.textSecondary, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3h2v18H3V3zm4 2h6v3H7V5zm0 5h10v3H7v-3zm0 5h8v3H7v-3z" /></svg>
          Gantt
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: ganttOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}>
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </div>

      {/* Selection toolbar */}
      {selectedIds.size > 0 && (
        <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", marginBottom: 8, background: c.bgCard, borderRadius: 8, border: `1px solid ${c.border}` }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: c.textSecondary, fontFamily: FONT }}>{selectedIds.size} selected</span>
          {selectedIds.size === 1 && (
            <button onClick={handleEditSelected} style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 6, border: `1px solid ${c.border}`, background: c.bgCardHover, color: c.textSecondary, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = c.accentBlue; e.currentTarget.style.color = c.accentBlue; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textSecondary; }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
              Edit
            </button>
          )}
          <button onClick={handleDeleteSelected} style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 6, border: "none", background: c.bg === "#0a0a0a" ? "#2a1515" : "#fef2f2", color: "#ef4444", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>
            Delete
          </button>
          <button onClick={() => { const id = [...selectedIds][0]; if (id && onAddTaskAt) { onAddTaskAt(id, "above"); clearSelection(); } }}
            style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 6, border: `1px solid ${c.border}`, background: c.bgCardHover, color: c.textSecondary, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = c.accent; e.currentTarget.style.color = c.accent; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textSecondary; }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="19" x2="12" y2="5" /><polyline points="5 12 12 5 19 12" /></svg>
            Insert Above
          </button>
          <button onClick={() => { const id = [...selectedIds][selectedIds.size - 1]; if (id && onAddTaskAt) { onAddTaskAt(id, "below"); clearSelection(); } }}
            style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 6, border: `1px solid ${c.border}`, background: c.bgCardHover, color: c.textSecondary, fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = c.accent; e.currentTarget.style.color = c.accent; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textSecondary; }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><polyline points="19 12 12 19 5 12" /></svg>
            Insert Below
          </button>
          <button onClick={clearSelection} style={{ marginLeft: "auto", fontSize: 11, color: c.textMuted, background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>Clear</button>
        </div>
      )}

      {/* Main area: list + optional gantt */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden", borderRadius: 10, border: `1px solid ${c.border}` }}>
        {/* List table */}
        <div ref={listPanelRef} style={{ flex: ganttOpen ? "none" : 1, width: ganttOpen ? (listPanelW || "auto") : undefined, minWidth: ganttOpen ? 300 : undefined, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* Header */}
          <div style={{ display: "grid", gridTemplateColumns: grid, background: c.bgCardHover, borderBottom: `1px solid ${c.border}`, position: "sticky", top: 0, zIndex: 2, flexShrink: 0, height: ganttOpen ? 44 : undefined, alignItems: "center" }}>
            <div />
            <div />
            <TH field="num" label="#" />
            <div style={{ ...thStyle("title"), position: "relative" }} onClick={() => toggle("title")}>Task{sort.field === "title" ? (sort.dir === "asc" ? " \u2191" : " \u2193") : ""}<ColResizeHandle onMouseDown={taskResize} onDoubleClick={(e) => { e.stopPropagation(); autoFitCol("task"); }} /></div>
            <div style={{ ...thStyle("assignee"), position: "relative" }} onClick={() => toggle("assignee")}>Assignee{sort.field === "assignee" ? (sort.dir === "asc" ? " \u2191" : " \u2193") : ""}<ColResizeHandle onMouseDown={assigneeResize} onDoubleClick={(e) => { e.stopPropagation(); autoFitCol("assignee"); }} /></div>
            {!ganttOpen && <div style={{ ...thStyle("status"), position: "relative" }} onClick={() => toggle("status")}>Status{sort.field === "status" ? (sort.dir === "asc" ? " \u2191" : " \u2193") : ""}<ColResizeHandle onMouseDown={statusResize} onDoubleClick={(e) => { e.stopPropagation(); autoFitCol("status"); }} /></div>}
            {!ganttOpen && <div style={{ ...thStyle("priority"), position: "relative" }} onClick={() => toggle("priority")}>Priority{sort.field === "priority" ? (sort.dir === "asc" ? " \u2191" : " \u2193") : ""}<ColResizeHandle onMouseDown={priorityResize} onDoubleClick={(e) => { e.stopPropagation(); autoFitCol("priority"); }} /></div>}
            <div style={{ ...thStyle(null), position: "relative" }}>Preds<ColResizeHandle onMouseDown={predsResize} onDoubleClick={(e) => { e.stopPropagation(); autoFitCol("preds"); }} /></div>
            <div style={{ ...thStyle("start"), position: "relative" }} onClick={() => toggle("start")}>Start{sort.field === "start" ? (sort.dir === "asc" ? " \u2191" : " \u2193") : ""}<ColResizeHandle onMouseDown={startResize} onDoubleClick={(e) => { e.stopPropagation(); autoFitCol("start"); }} /></div>
            <div style={{ ...thStyle("due"), position: "relative" }} onClick={() => toggle("due")}>Due{sort.field === "due" ? (sort.dir === "asc" ? " \u2191" : " \u2193") : ""}<ColResizeHandle onMouseDown={dueResize} onDoubleClick={(e) => { e.stopPropagation(); autoFitCol("due"); }} /></div>
            {!ganttOpen && <div style={{ ...thStyle("duration"), position: "relative" }} onClick={() => toggle("duration")}>Duration{sort.field === "duration" ? (sort.dir === "asc" ? " \u2191" : " \u2193") : ""}<ColResizeHandle onMouseDown={durResize} onDoubleClick={(e) => { e.stopPropagation(); autoFitCol("duration"); }} /></div>}
            {!ganttOpen && <div style={{ ...thStyle(null), position: "relative" }}>Notes<ColResizeHandle onMouseDown={notesResize} onDoubleClick={(e) => { e.stopPropagation(); autoFitCol("notes"); }} /></div>}
          </div>
          {/* Rows */}
          <div ref={listScrollRef} style={{ flex: 1, overflow: "auto", overscrollBehavior: "contain" }} onScroll={() => { if (ganttOpen) syncScroll("list"); }}>
            {sorted.map((t) => {
              const depIds = parseDeps(t.deps);
              const depNums = depIds.map((id) => { const dt = allTasks.find((x) => x.id === id); return dt ? { num: taskNum[id], done: dt.status === "Done" } : null; }).filter(Boolean);
              const dur = calcDur(t.start, t.due);
              const num = taskNum[t.id];
              const isHov = hoveredRow === t.id;
              const isDragOver = dragOverId === t.id;
              const isDragging = dragId === t.id;

              return (
                <div key={t.id} draggable onDragStart={(e) => handleDragStart(e, t.id)} onDragOver={(e) => handleDragOver(e, t.id)} onDrop={(e) => handleDrop(e, t.id)} onDragEnd={handleDragEnd}
                  onMouseEnter={() => setHoveredRow(t.id)} onMouseLeave={() => setHoveredRow(null)}
                  style={{ display: "grid", gridTemplateColumns: grid, borderBottom: `1px solid ${c.borderSubtle}`, background: isDragOver ? "#eff6ff" : isHov ? c.bgCardHover : "transparent", borderTop: isDragOver ? "2px solid #3b82f6" : "none", opacity: isDragging ? 0.4 : 1, height: ROW_H }}>
                  <div style={{ ...cs, padding: "8px 4px 8px 8px", cursor: "grab", justifyContent: "center", borderRight: "none" }}><div style={{ opacity: isHov ? 1 : 0, transition: "opacity 0.1s" }}><DragHandle /></div></div>
                  <label style={{ display: "flex", alignItems: "center", justifyContent: "center", height: ROW_H, cursor: "pointer", borderRight: "none" }} onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" checked={selectedIds.has(t.id)} onChange={() => toggleSelect(t.id)} style={{ cursor: "pointer", accentColor: c.accent, width: 15, height: 15, margin: 0 }} />
                  </label>
                  <div style={{ ...cs, fontFamily: FONT_MONO, color: c.textMuted, fontSize: 11 }}>{num}</div>
                  <div onClick={() => onTaskClick(t)} style={{ ...cs, cursor: "pointer", fontWeight: 500, color: c.text }}>{t.title}</div>
                  <div style={{ ...cs, cursor: "pointer", position: "relative" }} onClick={(e) => startEdit(e, t.id, "owner")}>
                    {isEditing(t.id, "owner") ? <CellDropdown value={t.owner} options={projectTeam} onChange={(v) => inlineFieldChange(t.id, "owner", v)} c={c} /> : <span>{t.owner}</span>}
                  </div>
                  {!ganttOpen && <div style={{ ...cs, cursor: "pointer" }} onClick={(e) => startEdit(e, t.id, "status")}>
                    {isEditing(t.id, "status") ? <CellDropdown value={t.status} options={STATUSES} onChange={(v) => inlineFieldChange(t.id, "status", v)} c={c} /> : <span style={{ background: (c.statusColors?.[t.status] || STATUS_COLORS[t.status]).bg, color: (c.statusColors?.[t.status] || STATUS_COLORS[t.status]).text, padding: "3px 8px", borderRadius: 6, fontSize: 10, fontWeight: 500 }}>{t.status}</span>}
                  </div>}
                  {!ganttOpen && <div style={{ ...cs, cursor: "pointer" }} onClick={(e) => startEdit(e, t.id, "priority")}>
                    {isEditing(t.id, "priority") ? <CellDropdown value={t.priority} options={PRIORITIES} onChange={(v) => inlineFieldChange(t.id, "priority", v)} c={c} /> : <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 6, height: 6, borderRadius: "50%", background: PRIORITY_COLORS[t.priority] }} />{t.priority}</span>}
                  </div>}
                  <div style={{ ...cs, cursor: "pointer", position: "relative" }} onClick={(e) => { e.stopPropagation(); setEditCell(isEditing(t.id, "deps") ? null : { id: t.id, field: "deps" }); }}>
                    {depNums.length > 0 ? <div style={{ display: "flex", gap: 3 }}>{depNums.map((d, i) => <span key={i} style={{ fontFamily: FONT_MONO, fontSize: 10, color: d.done ? "#4caf6a" : (c.bg === "#0a0a0a" ? "#b088f0" : "#a855f7"), background: d.done ? (c.bg === "#0a0a0a" ? "#0f2a18" : "#f0fdf4") : (c.bg === "#0a0a0a" ? "#1e1530" : "#faf5ff"), padding: "1px 5px", borderRadius: 4 }}>#{d.num}</span>)}</div> : <span style={{ color: c.textMuted }}>{"\u2014"}</span>}
                    {isEditing(t.id, "deps") && <PredecessorPicker taskId={t.id} currentDeps={t.deps} allTasks={allTasks} taskNum={taskNum} onDone={(v) => inlineFieldChange(t.id, "deps", v)} c={c} />}
                  </div>
                  <div style={{ ...cs, cursor: "pointer" }} onClick={(e) => startEdit(e, t.id, "start")}>
                    {isEditing(t.id, "start") ? <input type="date" autoFocus value={t.start || ""} onChange={(e) => inlineFieldChange(t.id, "start", e.target.value)} onBlur={() => setEditCell(null)} onClick={(e) => e.stopPropagation()} style={{ fontSize: 11, fontFamily: FONT, border: "1px solid #3b82f6", borderRadius: 4, padding: "2px 4px", width: "100%", boxSizing: "border-box" }} /> : <span style={{ borderBottom: "1px dashed #e2e8f0" }}>{t.start ? fD(t.start) : "\u2014"}</span>}
                  </div>
                  <div style={{ ...cs, cursor: "pointer" }} onClick={(e) => startEdit(e, t.id, "due")}>
                    {isEditing(t.id, "due") ? <input type="date" autoFocus value={t.due || ""} onChange={(e) => inlineFieldChange(t.id, "due", e.target.value)} onBlur={() => setEditCell(null)} onClick={(e) => e.stopPropagation()} style={{ fontSize: 11, fontFamily: FONT, border: "1px solid #3b82f6", borderRadius: 4, padding: "2px 4px", width: "100%", boxSizing: "border-box" }} /> : <span style={{ borderBottom: "1px dashed #e2e8f0", color: t.due && pD(t.due) < now && t.status !== "Done" ? "#ef4444" : "#475569" }}>{t.due ? fD(t.due) : "\u2014"}</span>}
                  </div>
                  {!ganttOpen && <div style={{ ...cs, cursor: "pointer" }} onClick={(e) => startEdit(e, t.id, "duration")}>
                    {isEditing(t.id, "duration") ? <input type="number" autoFocus min="0" value={dur ?? ""} onChange={(e) => inlineFieldChange(t.id, "duration", e.target.value)} onBlur={() => setEditCell(null)} onClick={(e) => e.stopPropagation()} style={{ fontSize: 11, fontFamily: FONT, border: "1px solid #3b82f6", borderRadius: 4, padding: "2px 4px", width: "100%", boxSizing: "border-box" }} /> : <span style={{ borderBottom: "1px dashed #e2e8f0" }}>{dur !== null ? `${dur}d` : "\u2014"}</span>}
                  </div>}
                  {!ganttOpen && <div style={{ ...cs, cursor: "pointer", color: t.notes ? c.textSecondary : c.textMuted }} onClick={(e) => startEdit(e, t.id, "notes")}>
                    {isEditing(t.id, "notes") ? <input type="text" autoFocus value={t.notes || ""} onChange={(e) => inlineFieldChange(t.id, "notes", e.target.value)} onBlur={() => setEditCell(null)} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Enter") setEditCell(null); }} style={{ fontSize: 11, fontFamily: FONT, border: "1px solid #3b82f6", borderRadius: 4, padding: "2px 6px", width: "100%", boxSizing: "border-box" }} /> : <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.notes || "\u2014"}</span>}
                  </div>}
                </div>
              );
            })}
            {/* +Add Task row — left aligned with checkboxes */}
            <div
              onClick={() => { const lastTask = sorted[sorted.length - 1]; if (lastTask && onAddTaskAt) onAddTaskAt(lastTask.id, "below"); else if (onAddTaskAt) onAddTaskAt(null, "below"); }}
              style={{ display: "flex", alignItems: "center", height: ROW_H, paddingLeft: 12, cursor: "pointer", color: c.textMuted, fontSize: 12, fontWeight: 500, fontFamily: FONT, gap: 6 }}
              onMouseEnter={(e) => { e.currentTarget.style.color = c.accent; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = c.textMuted; }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              Add Task
            </div>
          </div>
        </div>

        {/* Draggable divider */}
        {ganttOpen && (
          <div onMouseDown={onDividerStart}
            style={{ width: 5, flexShrink: 0, cursor: "col-resize", background: c.border, zIndex: 3, position: "relative" }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "#3b82f6")}
            onMouseLeave={(e) => { if (!dividerRef.current.active) e.currentTarget.style.background = c.border; }} />
        )}

        {/* Gantt chart panel */}
        {ganttOpen && (
          <div ref={ganttPanelRef} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <div ref={ganttHeaderRef} className="gantt-header-scroll" style={{ flexShrink: 0, overflow: "hidden", height: 44, borderBottom: `1px solid ${c.border}` }}>
              <div style={{ width: chartWidth, height: 44, position: "relative" }}>
                <div style={{ height: 22, background: c.bgCardHover, borderBottom: `1px solid ${c.border}`, position: "relative", overflow: "hidden" }}>
                  {markers.top.map((m, i) => <div key={i} style={{ position: "absolute", left: m.x, padding: "4px 6px", fontSize: 9, fontWeight: 700, color: c.textSecondary, fontFamily: FONT, whiteSpace: "nowrap" }}>{m.label}</div>)}
                </div>
                <div style={{ height: 22, background: c.bgCard, position: "relative", overflow: "hidden" }}>
                  {markers.bottom.map((m, i) => <div key={i} style={{ position: "absolute", left: m.x, top: 0, bottom: 0, borderLeft: `1px solid ${c.border}` }}><span style={{ fontSize: 8, color: c.textMuted, fontFamily: FONT, marginLeft: 3, lineHeight: "22px" }}>{m.label}</span></div>)}
                </div>
              </div>
            </div>
            <div ref={(el) => { ganttScrollRef.current = el; ganttBodyRef.current = el?.firstChild || null; }} style={{ flex: 1, overflow: "auto", overscrollBehavior: "contain" }} onScroll={() => syncScroll("gantt")}>
              <div ref={ganttBodyRef} onClick={() => setSelectedBarId(null)} style={{ width: chartWidth, height: bodyHeight, position: "relative" }}>
                {todayX > 0 && <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: Math.min(todayX, chartWidth), background: "rgba(0,0,0,0.015)", pointerEvents: "none" }} />}
                {markers.bottom.map((m, i) => <div key={"gl" + i} style={{ position: "absolute", left: m.x, top: 0, bottom: 0, borderLeft: `1px solid ${c.borderSubtle}`, pointerEvents: "none" }} />)}
                {sorted.map((t, idx) => {
                  const ganttIsDragOver = dragOverId === t.id;
                  const ganttIsDragging = dragId === t.id;
                  const isHov = hoveredRow === t.id;

                  // Empty row — click to create a 5-day bar starting from today
                  if (!t.start || !t.due) return (
                    <div key={t.id}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        // Calculate click position as a date
                        const rect = ganttBodyRef.current?.getBoundingClientRect();
                        const scrollEl = ganttScrollRef.current;
                        if (!rect) return;
                        const clickX = ev.clientX - rect.left + (scrollEl?.scrollLeft || 0);
                        const dayOffset = Math.round(clickX / ez);
                        const clickDate = new Date(minDate);
                        clickDate.setDate(clickDate.getDate() + dayOffset);
                        const startStr = clickDate.toISOString().slice(0, 10);
                        const dueDate = new Date(clickDate);
                        dueDate.setDate(dueDate.getDate() + 5);
                        const dueStr = dueDate.toISOString().slice(0, 10);
                        onUpdateTask({ ...t, start: startStr, due: dueStr });
                      }}
                      onMouseEnter={() => setHoveredRow(t.id)} onMouseLeave={() => setHoveredRow(null)}
                      onDragOver={(ev) => handleDragOver(ev, t.id)} onDrop={(ev) => handleDrop(ev, t.id)}
                      style={{ position: "absolute", left: 0, width: chartWidth, top: idx * ROW_H, height: ROW_H, borderBottom: `1px solid ${c.borderSubtle}`, borderTop: ganttIsDragOver ? "2px solid #3b82f6" : "none", background: ganttIsDragOver ? c.badgeActiveBg : isHov ? c.bgCardHover : "transparent", opacity: ganttIsDragging ? 0.4 : 1, cursor: "crosshair" }} />
                  );

                  const s = pD(t.start), e = pD(t.due);
                  const barLeft = dB(minDate, s) * ez;
                  const barW = Math.max(dB(s, e) * ez, ez); // minimum 1 day width
                  const pi = PHASES.indexOf(t.phase);
                  const colors = barColors(pi, t.status === "Done", c.bg === "#0a0a0a");
                  const od = e < now && t.status !== "Done";
                  const progress = STATUS_PROGRESS[t.status] || 0;
                  const barRight = barLeft + barW;
                  const isSel = selectedBarId === t.id;
                  const barTop = 9;
                  const barH = ROW_H - 18;
                  const gripW = 6;

                  const startBarDrag = (ev, mode) => {
                    ev.stopPropagation(); ev.preventDefault();
                    setSelectedBarId(t.id);
                    setBarDrag({ id: t.id, mode, startMouseX: ev.clientX, origStart: t.start, origDue: t.due });
                  };

                  return (
                    <div key={t.id}
                      onMouseEnter={() => setHoveredRow(t.id)} onMouseLeave={() => setHoveredRow(null)}
                      onDragOver={(ev) => handleDragOver(ev, t.id)}
                      onDrop={(ev) => handleDrop(ev, t.id)}
                      style={{ position: "absolute", left: 0, width: chartWidth, top: idx * ROW_H, height: ROW_H, borderBottom: `1px solid ${c.borderSubtle}`, borderTop: ganttIsDragOver ? "2px solid #3b82f6" : "none", background: ganttIsDragOver ? c.badgeActiveBg : isHov ? c.bgCardHover : "transparent", opacity: ganttIsDragging ? 0.4 : 1, pointerEvents: barDrag && barDrag.id !== t.id ? "none" : "auto" }}>
                        <>
                          {/* Main bar — click-and-drag to move immediately */}
                          <div
                            onMouseDown={(ev) => startBarDrag(ev, "move")}
                            onDoubleClick={(ev) => { ev.stopPropagation(); onTaskClick(t); }}
                            onClick={(ev) => { ev.stopPropagation(); setSelectedBarId(t.id); }}
                            style={{
                              position: "absolute", left: barLeft, top: barTop, width: barW, height: barH,
                              background: isSel ? colors.text : colors.bg, borderRadius: 4,
                              border: isSel ? "2px solid #0f172a" : od ? "2px solid #ef4444" : `1px solid ${colors.text}30`,
                              boxSizing: "border-box", overflow: "hidden", opacity: t.status === "Done" ? 0.6 : 1,
                              cursor: barDrag ? "grabbing" : "grab",
                            }}>
                            {/* Progress fill (only when not selected) */}
                            {!isSel && progress > 0 && <div style={{ width: `${progress * 100}%`, height: "100%", background: colors.progress, borderRadius: "3px 0 0 3px" }} />}
                            {/* Selected: dark fill with vertical grip lines */}
                            {isSel && (
                              <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 3 }}>
                                {[0, 1, 2].map((i) => <div key={i} style={{ width: 1.5, height: "60%", background: "rgba(255,255,255,0.5)", borderRadius: 1 }} />)}
                              </div>
                            )}
                          </div>
                          {/* Resize handles (only when selected) */}
                          {isSel && (
                            <>
                              <div onMouseDown={(ev) => startBarDrag(ev, "resizeLeft")} style={{ position: "absolute", left: barLeft - 2, top: barTop, width: gripW, height: barH, cursor: "ew-resize", zIndex: 7, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <div style={{ width: 3, height: "60%", background: "#0f172a", borderRadius: 2, opacity: 0.6 }} />
                              </div>
                              <div onMouseDown={(ev) => startBarDrag(ev, "resizeRight")} style={{ position: "absolute", left: barLeft + barW - gripW + 2, top: barTop, width: gripW, height: barH, cursor: "ew-resize", zIndex: 7, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <div style={{ width: 3, height: "60%", background: "#0f172a", borderRadius: 2, opacity: 0.6 }} />
                              </div>
                            </>
                          )}
                        </>
                      {/* Drag-to-link handle */}
                      {isHov && !linking && !barDrag && !isSel && (
                        <div onMouseDown={(ev) => {
                          ev.stopPropagation(); ev.preventDefault();
                          const rect = ganttBodyRef.current?.getBoundingClientRect();
                          const scrollEl = ganttScrollRef.current;
                          if (!rect) return;
                          setLinking({ fromId: t.id, startX: barRight, startY: idx * ROW_H + ROW_H / 2, mouseX: ev.clientX - rect.left + (scrollEl?.scrollLeft || 0), mouseY: ev.clientY - rect.top + (scrollEl?.scrollTop || 0) });
                        }}
                          style={{ position: "absolute", left: barRight + 4, top: ROW_H / 2 - 8, width: 16, height: 16, borderRadius: "50%", background: "#a855f7", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, cursor: "grab", lineHeight: 1, boxShadow: "0 2px 6px rgba(168,85,247,0.4)", zIndex: 6 }}>
                          +
                        </div>
                      )}
                    </div>
                  );
                })}
                {/* Dep arrows with delete */}
                <svg style={{ position: "absolute", top: 0, left: 0, width: chartWidth, height: bodyHeight, pointerEvents: "none", zIndex: 4 }}>
                  <defs><marker id="ah2" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto"><polygon points="0 0, 6 2, 0 4" fill="#a855f7" /></marker></defs>
                  {depArrows.map((a, i) => {
                    const isAH = hoveredArrow === i;
                    return (
                      <g key={i}>
                        <path d={`M ${a.fromX} ${a.fromY} H ${a.fromX + 10} V ${a.toY} H ${a.toX}`} fill="none" stroke="transparent" strokeWidth="12" style={{ pointerEvents: "stroke", cursor: "pointer" }}
                          onMouseEnter={() => setHoveredArrow(i)} onMouseLeave={() => setHoveredArrow(null)}
                          onClick={(ev) => { ev.stopPropagation(); deleteArrow(a); setHoveredArrow(null); }} />
                        <path d={`M ${a.fromX} ${a.fromY} H ${a.fromX + 10} V ${a.toY} H ${a.toX}`} fill="none" stroke={isAH ? "#ef4444" : "#a855f7"} strokeWidth={isAH ? 2.5 : 1.5} strokeDasharray={isAH ? "none" : "4 2"} markerEnd="url(#ah2)" opacity={isAH ? 1 : 0.6} style={{ pointerEvents: "none" }} />
                      </g>
                    );
                  })}
                  {linking && <line x1={linking.startX} y1={linking.startY} x2={linking.mouseX} y2={linking.mouseY} stroke="#a855f7" strokeWidth="2" strokeDasharray="6 3" opacity="0.8" />}
                </svg>
                {/* Delete button on hovered arrow — placed on the vertical segment of the path */}
                {hoveredArrow !== null && depArrows[hoveredArrow] && (() => {
                  const a = depArrows[hoveredArrow];
                  const midX = a.fromX + 10;
                  const midY = (a.fromY + a.toY) / 2;
                  return (
                    <div style={{ position: "absolute", left: midX - 9, top: midY - 9, width: 18, height: 18, borderRadius: "50%", background: "#ef4444", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, cursor: "pointer", lineHeight: 1, boxShadow: "0 2px 6px rgba(239,68,68,0.4)", zIndex: 10 }}
                      onClick={(ev) => { ev.stopPropagation(); deleteArrow(a); setHoveredArrow(null); }}
                      onMouseEnter={() => setHoveredArrow(hoveredArrow)} onMouseLeave={() => setHoveredArrow(null)}>
                      &minus;
                    </div>
                  );
                })()}
                {todayX > 0 && todayX < chartWidth && (
                  <div style={{ position: "absolute", left: todayX, top: 0, bottom: 0, width: 2, background: "#ef4444", zIndex: 5, pointerEvents: "none" }}>
                    <div style={{ position: "sticky", top: 2, background: "#ef4444", color: "#fff", fontSize: 8, fontWeight: 700, padding: "1px 4px", borderRadius: 3, fontFamily: FONT, marginLeft: -12 }}>TODAY</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
