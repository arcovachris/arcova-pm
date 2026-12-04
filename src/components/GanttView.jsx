import { useMemo, useState, useRef, useCallback, useEffect } from "react";
import { DEFAULT_PHASES, PRIORITY_COLORS, PHASE_COLORS, FONT, FONT_MONO } from "../utils/constants";
import { pD, fD, dB, parseDeps, calcDur, buildTaskNumMap } from "../utils/helpers";

const ROW_H = 34;
const PHASE_ROW_H = 28;
const MIN_COL = 40;
const MAX_COL = 400;
const MIN_ZOOM = 2;
const MAX_ZOOM = 80;
const DEFAULT_ZOOM = 16;

const STATUS_PROGRESS = { Backlog: 0, "To Do": 0.1, "In Progress": 0.5, "In Review": 0.8, Done: 1 };

function barColors(pi, isDone) {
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

function zoomLabel(ppd) {
  if (ppd >= 50) return "Day";
  if (ppd >= 25) return "Week";
  if (ppd >= 10) return "Month";
  if (ppd >= 4) return "Quarter";
  return "Year";
}

function useColResize(initial, min = MIN_COL, max = MAX_COL) {
  const [w, setW] = useState(initial);
  const ref = useRef({ active: false, startX: 0, startW: 0 });
  const onStart = useCallback((e) => {
    e.preventDefault();
    ref.current = { active: true, startX: e.clientX, startW: w };
    const onMove = (ev) => { if (ref.current.active) setW(Math.max(min, Math.min(max, ref.current.startW + ev.clientX - ref.current.startX))); };
    const onUp = () => { ref.current.active = false; document.removeEventListener("mousemove", onMove); document.removeEventListener("mouseup", onUp); };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, [w, min, max]);
  return [w, onStart];
}

function ResizeHandle({ onMouseDown }) {
  return (
    <div onMouseDown={onMouseDown} style={{ position: "absolute", right: -2, top: 0, bottom: 0, width: 5, cursor: "col-resize", zIndex: 3 }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#3b82f640")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")} />
  );
}

export default function GanttView({ tasks, allTasks, onTaskClick, onUpdateTask, onReorder, projectPhases }) {
  const PHASES = Array.isArray(projectPhases) && projectPhases.length > 0 ? projectPhases : DEFAULT_PHASES;
  const [zoom, setZoom] = useState(null);
  const autoFitDone = useRef(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [hoveredArrow, setHoveredArrow] = useState(null);
  const [sort, setSort] = useState({ field: "start", dir: "asc" });

  // Drag-to-link state
  const [dragging, setDragging] = useState(null);
  const chartBodyRef = useRef(null);

  // Drag-to-reorder state
  const [dragRowId, setDragRowId] = useState(null);
  const [dragOverRowId, setDragOverRowId] = useState(null);

  const [numW, numResize] = useColResize(36, 30, 60);
  const [taskW, taskResize] = useColResize(160);
  const [assigneeW, assigneeResize] = useColResize(80);
  const [startW, startResize] = useColResize(75);
  const [dueW, dueResize] = useColResize(75);
  const [predW, predResize] = useColResize(70, 50, 150);
  const leftW = numW + taskW + assigneeW + startW + dueW + predW;

  const leftScrollRef = useRef(null);
  const chartScrollRef = useRef(null);
  const headerScrollRef = useRef(null);
  const chartPanelRef = useRef(null);
  const [panelWidth, setPanelWidth] = useState(800);

  useEffect(() => {
    const el = chartPanelRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => { for (const entry of entries) setPanelWidth(entry.contentRect.width); });
    ro.observe(el);
    setPanelWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const dataSpanRef = useRef(30);
  const taskNum = useMemo(() => buildTaskNumMap(allTasks || tasks), [allTasks, tasks]);

  const toggleSort = (field) => setSort((p) => p.field === field ? { field, dir: p.dir === "asc" ? "desc" : "asc" } : { field, dir: "asc" });

  const gt = useMemo(() => {
    const filtered = tasks.filter((t) => t.start && t.due);
    return filtered.sort((a, b) => {
      let av, bv;
      if (sort.field === "num") { av = taskNum[a.id] || 999; bv = taskNum[b.id] || 999; }
      else if (sort.field === "title") { av = a.title.toLowerCase(); bv = b.title.toLowerCase(); }
      else if (sort.field === "assignee") { av = a.owner; bv = b.owner; }
      else if (sort.field === "start") { av = a.start || "9999"; bv = b.start || "9999"; }
      else if (sort.field === "due") { av = a.due || "9999"; bv = b.due || "9999"; }
      else if (sort.field === "pred") { av = parseDeps(a.deps).length; bv = parseDeps(b.deps).length; }
      else { av = a.start || "9999"; bv = b.start || "9999"; }
      return av < bv ? (sort.dir === "asc" ? -1 : 1) : av > bv ? (sort.dir === "asc" ? 1 : -1) : 0;
    });
  }, [tasks, sort, taskNum]);

  const rowData = useMemo(() => {
    // When sorting by something other than default, skip phase grouping
    const groupByPhase = sort.field === "start" && sort.dir === "asc";
    const rows = [];
    let lp = null;
    gt.forEach((t) => {
      if (groupByPhase && t.phase !== lp) { lp = t.phase; rows.push({ type: "phase", phase: t.phase, pi: PHASES.indexOf(t.phase) }); }
      rows.push({ type: "task", task: t, pi: PHASES.indexOf(t.phase) });
    });
    return rows;
  }, [gt, sort]);

  const dataSpan = useMemo(() => {
    if (!gt.length) return 30;
    const ds = gt.flatMap((t) => [pD(t.start), pD(t.due)]);
    return Math.max(dB(new Date(Math.min(...ds)), new Date(Math.max(...ds))) + 10, 14);
  }, [gt]);
  dataSpanRef.current = dataSpan;

  useEffect(() => {
    if (autoFitDone.current || !panelWidth || panelWidth < 100 || !gt.length) return;
    setZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, panelWidth / dataSpanRef.current)));
    autoFitDone.current = true;
  }, [panelWidth, gt.length]);

  const ez = zoom || DEFAULT_ZOOM;

  const { minDate, maxDate, totalDays } = useMemo(() => {
    if (!gt.length) return { minDate: new Date(), maxDate: new Date(), totalDays: 90 };
    const ds = gt.flatMap((t) => [pD(t.start), pD(t.due)]);
    const mn = new Date(Math.min(...ds));
    mn.setDate(mn.getDate() - 3);
    const dataMax = new Date(Math.max(...ds));
    dataMax.setDate(dataMax.getDate() + 7);
    const daysToFill = Math.ceil(panelWidth / (zoom || DEFAULT_ZOOM));
    const actualDays = Math.max(dB(mn, dataMax), daysToFill);
    const mx = new Date(mn); mx.setDate(mx.getDate() + actualDays);
    return { minDate: mn, maxDate: mx, totalDays: actualDays };
  }, [gt, zoom, panelWidth]);

  const chartWidth = totalDays * ez;
  const now = new Date();
  const todayX = dB(minDate, now) * ez;
  const bodyHeight = useMemo(() => rowData.reduce((h, r) => h + (r.type === "phase" ? PHASE_ROW_H : ROW_H), 0), [rowData]);

  const weekends = useMemo(() => {
    if (ez < 8) return [];
    const bands = [];
    const d = new Date(minDate);
    while (d <= maxDate) { if (d.getDay() === 0 || d.getDay() === 6) bands.push(dB(minDate, d) * ez); d.setDate(d.getDate() + 1); }
    return bands;
  }, [minDate, maxDate, zoom]);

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
      for (let y = sy; y <= ey; y++) for (let q = 0; q < 4; q++) {
        const qs = new Date(y, q * 3, 1); if (qs > maxDate) break;
        if (qs < minDate && new Date(y, q * 3 + 3, 0) < minDate) continue;
        r.top.push({ x: dB(minDate, new Date(Math.max(qs, minDate))) * ez, label: `Q${q + 1} ${y}` });
      }
      const d2 = new Date(minDate); d2.setDate(1);
      while (d2 <= maxDate) { r.bottom.push({ x: dB(minDate, new Date(Math.max(d2, minDate))) * ez, label: d2.toLocaleDateString("en-US", { month: "short" }) }); d2.setMonth(d2.getMonth() + 1); }
    } else {
      const sy = minDate.getFullYear(), ey = maxDate.getFullYear() + 1;
      for (let y = sy; y <= ey; y++) { const ys = new Date(y, 0, 1); if (ys > maxDate) break; r.top.push({ x: dB(minDate, new Date(Math.max(ys, minDate))) * ez, label: `${y}` }); }
      for (let y = sy; y <= ey; y++) for (let q = 0; q < 4; q++) {
        const qs = new Date(y, q * 3, 1); if (qs > maxDate) break;
        if (qs < minDate && new Date(y, q * 3 + 3, 0) < minDate) continue;
        r.bottom.push({ x: dB(minDate, new Date(Math.max(qs, minDate))) * ez, label: `Q${q + 1}` });
      }
    }
    const filterOverlap = (arr, minGap) => { const out = []; arr.forEach((m) => { if (!out.length || m.x - out[out.length - 1].x >= minGap) out.push(m); }); return out; };
    r.top = filterOverlap(r.top, 60);
    r.bottom = filterOverlap(r.bottom, 30);
    return r;
  }, [minDate, maxDate, zoom]);

  // Dependency arrows with IDs for deletion
  const depArrows = useMemo(() => {
    const arrows = [];
    const taskY = {};
    let y = 0;
    rowData.forEach((r) => { if (r.type === "phase") y += PHASE_ROW_H; else { taskY[r.task.id] = y; y += ROW_H; } });
    gt.forEach((t) => {
      parseDeps(t.deps).forEach((depId) => {
        const pred = gt.find((x) => x.id === depId);
        if (!pred || taskY[depId] === undefined || taskY[t.id] === undefined) return;
        arrows.push({
          fromId: depId, toId: t.id,
          fromX: dB(minDate, pD(pred.due)) * ez, fromY: taskY[depId] + ROW_H / 2,
          toX: dB(minDate, pD(t.start)) * ez, toY: taskY[t.id] + ROW_H / 2,
        });
      });
    });
    return arrows;
  }, [gt, rowData, minDate, zoom]);

  // Task bar positions for hit-testing drag drop
  const barPositions = useMemo(() => {
    const positions = {};
    let y = 0;
    rowData.forEach((r) => {
      if (r.type === "phase") { y += PHASE_ROW_H; return; }
      const t = r.task;
      const barLeft = dB(minDate, pD(t.start)) * ez;
      const barW = Math.max(dB(pD(t.start), pD(t.due)) * ez, 4);
      positions[t.id] = { left: barLeft, right: barLeft + barW, top: y, bottom: y + ROW_H, centerY: y + ROW_H / 2 };
      y += ROW_H;
    });
    return positions;
  }, [rowData, minDate, zoom]);

  // Drag-to-link: mouse move + mouse up handlers
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      const rect = chartBodyRef.current?.getBoundingClientRect();
      if (!rect) return;
      const scrollEl = chartScrollRef.current;
      const mx = e.clientX - rect.left + (scrollEl?.scrollLeft || 0);
      const my = e.clientY - rect.top + (scrollEl?.scrollTop || 0);
      setDragging((p) => p ? { ...p, mouseX: mx, mouseY: my } : null);
    };
    const onUp = (e) => {
      const rect = chartBodyRef.current?.getBoundingClientRect();
      if (!rect) { setDragging(null); return; }
      const scrollEl = chartScrollRef.current;
      const mx = e.clientX - rect.left + (scrollEl?.scrollLeft || 0);
      const my = e.clientY - rect.top + (scrollEl?.scrollTop || 0);
      // Find which task bar the mouse is over
      let targetId = null;
      for (const [id, pos] of Object.entries(barPositions)) {
        if (id === dragging.fromId) continue;
        if (mx >= pos.left - 10 && mx <= pos.right + 10 && my >= pos.top && my <= pos.bottom) {
          targetId = id;
          break;
        }
      }
      if (targetId && onUpdateTask) {
        const target = (allTasks || tasks).find((t) => t.id === targetId);
        if (target) {
          const existing = parseDeps(target.deps);
          if (!existing.includes(dragging.fromId)) {
            onUpdateTask({ ...target, deps: [...existing, dragging.fromId].join(",") });
          }
        }
      }
      setDragging(null);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => { document.removeEventListener("mousemove", onMove); document.removeEventListener("mouseup", onUp); };
  }, [dragging, barPositions, allTasks, tasks, onUpdateTask]);

  // Delete a dependency arrow
  const deleteArrow = useCallback((arrow) => {
    const target = (allTasks || tasks).find((t) => t.id === arrow.toId);
    if (!target || !onUpdateTask) return;
    const existing = parseDeps(target.deps).filter((id) => id !== arrow.fromId);
    onUpdateTask({ ...target, deps: existing.join(",") });
  }, [allTasks, tasks, onUpdateTask]);

  // Scroll sync
  const syncRef = useRef(false);
  const sync = useCallback((src) => {
    if (syncRef.current) return;
    syncRef.current = true;
    requestAnimationFrame(() => {
      if (src === "chart" && chartScrollRef.current) {
        if (leftScrollRef.current) leftScrollRef.current.scrollTop = chartScrollRef.current.scrollTop;
        if (headerScrollRef.current) headerScrollRef.current.scrollLeft = chartScrollRef.current.scrollLeft;
      } else if (src === "left" && leftScrollRef.current && chartScrollRef.current) {
        chartScrollRef.current.scrollTop = leftScrollRef.current.scrollTop;
      }
      syncRef.current = false;
    });
  }, []);

  if (!gt.length) return <div style={{ textAlign: "center", padding: "40px 20px", color: "#94a3b8", fontFamily: FONT }}>No tasks with start and end dates</div>;

  const gridCols = `${numW}px ${taskW}px ${assigneeW}px ${startW}px ${dueW}px ${predW}px`;
  const colDefs = [
    { label: "#", field: "num", onResize: numResize },
    { label: "Task", field: "title", onResize: taskResize },
    { label: "Assignee", field: "assignee", onResize: assigneeResize },
    { label: "Start Date", field: "start", onResize: startResize },
    { label: "Due Date", field: "due", onResize: dueResize },
    { label: "Pred.", field: "pred", onResize: predResize },
  ];

  return (
    <div style={{ borderRadius: 10, border: "1px solid #e8ecf1", background: "#fff", height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* Zoom toolbar — right */}
      <div style={{ flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 12, padding: "8px 14px", borderBottom: "1px solid #e8ecf1", background: "#f8fafc" }}>
        <span style={{ fontSize: 10, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT }}>Zoom</span>
        <button onClick={() => setZoom(Math.max(MIN_ZOOM, ez / 1.4))} style={{ background: "none", border: "1px solid #e2e8f0", borderRadius: 4, padding: "2px 8px", cursor: "pointer", fontSize: 14, color: "#475569", lineHeight: 1 }}>&minus;</button>
        <input type="range" min={MIN_ZOOM} max={MAX_ZOOM} step={0.5} value={ez} onChange={(e) => setZoom(parseFloat(e.target.value))} style={{ width: 120, accentColor: "#0f172a" }} />
        <button onClick={() => setZoom(Math.min(MAX_ZOOM, ez * 1.4))} style={{ background: "none", border: "1px solid #e2e8f0", borderRadius: 4, padding: "2px 8px", cursor: "pointer", fontSize: 14, color: "#475569", lineHeight: 1 }}>+</button>
        <span style={{ fontSize: 11, color: "#64748b", fontFamily: FONT, fontWeight: 600, minWidth: 50 }}>{zoomLabel(ez)}</span>
      </div>

      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* LEFT PANEL */}
        <div style={{ width: leftW, minWidth: leftW, maxWidth: leftW, flexShrink: 0, display: "flex", flexDirection: "column", borderRight: "2px solid #e8ecf1", overflow: "hidden" }}>
          <div style={{ flexShrink: 0, display: "grid", gridTemplateColumns: gridCols, borderBottom: "1px solid #e8ecf1", background: "#f8fafc", height: 44 }}>
            {colDefs.map((col) => (
              <div key={col.label} onClick={() => toggleSort(col.field)}
                style={{ position: "relative", padding: "0 6px", display: "flex", alignItems: "center", fontSize: 9, fontWeight: 600, color: sort.field === col.field ? "#0f172a" : "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, borderRight: "1px solid #e8ecf1", overflow: "hidden", whiteSpace: "nowrap", cursor: "pointer", userSelect: "none", gap: 2 }}>
                {col.label}
                {sort.field === col.field && <span style={{ fontSize: 8 }}>{sort.dir === "asc" ? "\u2191" : "\u2193"}</span>}
                <ResizeHandle onMouseDown={col.onResize} />
              </div>
            ))}
          </div>
          <div ref={leftScrollRef} className="gantt-left-scroll" style={{ flex: 1, overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain" }} onScroll={() => sync("left")}>
            {rowData.map((r) => {
              if (r.type === "phase") {
                return (
                  <div key={"ph-" + r.phase} style={{ height: PHASE_ROW_H, background: "#f8fafc", borderBottom: "1px solid #e8ecf1", display: "flex", alignItems: "center", padding: "0 6px", gap: 5 }}>
                    <span style={{ width: 10, height: 3, borderRadius: 2, background: PHASE_COLORS[r.pi] || "#94a3b8", flexShrink: 0 }} />
                    <span style={{ fontSize: 10, fontWeight: 700, color: PHASE_COLORS[r.pi] || "#64748b", fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.phase}</span>
                  </div>
                );
              }
              const t = r.task;
              const isHov = hoveredId === t.id;
              const isDragOver = dragOverRowId === t.id;
              const isDragging = dragRowId === t.id;
              const depNums = parseDeps(t.deps).map((id) => taskNum[id]).filter(Boolean);
              return (
                <div key={t.id + "-l"}
                  draggable
                  onDragStart={(ev) => { setDragRowId(t.id); ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", t.id); }}
                  onDragOver={(ev) => { ev.preventDefault(); ev.dataTransfer.dropEffect = "move"; if (t.id !== dragRowId) setDragOverRowId(t.id); }}
                  onDrop={(ev) => { ev.preventDefault(); if (dragRowId && dragRowId !== t.id && onReorder) onReorder(dragRowId, t.id); setDragRowId(null); setDragOverRowId(null); }}
                  onDragEnd={() => { setDragRowId(null); setDragOverRowId(null); }}
                  onClick={() => onTaskClick(t)} onMouseEnter={() => setHoveredId(t.id)} onMouseLeave={() => setHoveredId(null)}
                  style={{
                    display: "grid", gridTemplateColumns: gridCols, height: ROW_H, borderBottom: "1px solid #f1f5f9",
                    cursor: "grab", background: isDragOver ? "#eff6ff" : isHov ? "#f8fafc" : "#fff",
                    borderTop: isDragOver ? "2px solid #3b82f6" : "none", opacity: isDragging ? 0.4 : 1,
                  }}>
                  <div style={{ padding: "0 6px", display: "flex", alignItems: "center", fontSize: 10, color: "#94a3b8", fontFamily: FONT_MONO, borderRight: "1px solid #f8fafc" }}>{taskNum[t.id]}</div>
                  <div style={{ padding: "0 6px", display: "flex", alignItems: "center", gap: 4, overflow: "hidden", borderRight: "1px solid #f8fafc" }}>
                    <span style={{ width: 4, height: 4, borderRadius: "50%", background: PRIORITY_COLORS[t.priority], flexShrink: 0 }} />
                    <span style={{ fontSize: 11, color: "#0f172a", fontFamily: FONT, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</span>
                  </div>
                  <div style={{ padding: "0 5px", display: "flex", alignItems: "center", fontSize: 10, color: "#64748b", fontFamily: FONT, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", borderRight: "1px solid #f8fafc" }}>{t.owner}</div>
                  <div style={{ padding: "0 5px", display: "flex", alignItems: "center", fontSize: 10, color: "#64748b", fontFamily: FONT, whiteSpace: "nowrap", borderRight: "1px solid #f8fafc" }}>{fD(t.start)}</div>
                  <div style={{ padding: "0 5px", display: "flex", alignItems: "center", fontSize: 10, color: t.due && pD(t.due) < now && t.status !== "Done" ? "#ef4444" : "#64748b", fontFamily: FONT, whiteSpace: "nowrap", borderRight: "1px solid #f8fafc" }}>{fD(t.due)}</div>
                  <div style={{ padding: "0 5px", display: "flex", alignItems: "center", fontSize: 10, fontFamily: FONT_MONO, color: "#a855f7", overflow: "hidden", whiteSpace: "nowrap" }}>
                    {depNums.length > 0 ? depNums.map((n) => `#${n}`).join(", ") : "\u2014"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT PANEL: CHART */}
        <div ref={chartPanelRef} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div ref={headerScrollRef} className="gantt-header-scroll" style={{ flexShrink: 0, overflow: "hidden", height: 44, borderBottom: "1px solid #e8ecf1" }}>
            <div style={{ width: chartWidth, height: 44, position: "relative" }}>
              <div style={{ height: 24, background: "#f8fafc", borderBottom: "1px solid #e8ecf1", position: "relative", overflow: "hidden" }}>
                {markers.top.map((m, i) => <div key={i} style={{ position: "absolute", left: m.x, padding: "4px 6px", fontSize: 10, fontWeight: 700, color: "#475569", fontFamily: FONT, whiteSpace: "nowrap" }}>{m.label}</div>)}
              </div>
              <div style={{ height: 20, background: "#fcfcfd", position: "relative", overflow: "hidden" }}>
                {markers.bottom.map((m, i) => <div key={i} style={{ position: "absolute", left: m.x, top: 0, bottom: 0, borderLeft: "1px solid #e8ecf1" }}><span style={{ fontSize: 9, color: "#94a3b8", fontFamily: FONT, marginLeft: 3, whiteSpace: "nowrap" }}>{m.label}</span></div>)}
              </div>
            </div>
          </div>

          <div ref={chartScrollRef} style={{ flex: 1, overflow: "auto", overscrollBehavior: "contain" }} onScroll={() => sync("chart")}>
            <div ref={chartBodyRef} style={{ width: chartWidth, height: bodyHeight, position: "relative" }}>
              {todayX > 0 && <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: Math.min(todayX, chartWidth), background: "rgba(0,0,0,0.015)", pointerEvents: "none" }} />}
              {weekends.map((x, i) => <div key={"we" + i} style={{ position: "absolute", left: x, top: 0, bottom: 0, width: ez, background: "rgba(0,0,0,0.025)", pointerEvents: "none" }} />)}
              {markers.bottom.map((m, i) => <div key={"gl" + i} style={{ position: "absolute", left: m.x, top: 0, bottom: 0, borderLeft: "1px solid #f1f5f9", pointerEvents: "none" }} />)}

              {/* Task rows + bars */}
              {(() => {
                let y = 0;
                return rowData.map((r) => {
                  if (r.type === "phase") { const top = y; y += PHASE_ROW_H; return <div key={"ph-" + r.phase} style={{ position: "absolute", left: 0, right: 0, top, height: PHASE_ROW_H, background: "#f8fafc", borderBottom: "1px solid #e8ecf1" }} />; }
                  const t = r.task;
                  const top = y; y += ROW_H;
                  const s = pD(t.start), e = pD(t.due);
                  const barLeft = dB(minDate, s) * ez;
                  const barW = Math.max(dB(s, e) * ez, 4);
                  const isMilestone = t.start === t.due;
                  const colors = barColors(r.pi, t.status === "Done");
                  const od = e < now && t.status !== "Done";
                  const progress = STATUS_PROGRESS[t.status] || 0;
                  const isHov = hoveredId === t.id;
                  const barRight = barLeft + (isMilestone ? 12 : barW);

                  return (
                    <div
                      key={t.id}
                      onClick={() => { if (!dragging) onTaskClick(t); }}
                      onMouseEnter={() => setHoveredId(t.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      style={{ position: "absolute", left: 0, width: chartWidth, top, height: ROW_H, borderBottom: "1px solid #f1f5f9", cursor: dragging ? "crosshair" : "pointer", background: isHov ? "#f8fafc" : "transparent" }}
                    >
                      {isMilestone ? (
                        <div style={{ position: "absolute", left: barLeft - 6, top: ROW_H / 2 - 6, width: 12, height: 12, background: colors.text, transform: "rotate(45deg)", borderRadius: 2, opacity: t.status === "Done" ? 0.5 : 1, border: od ? "2px solid #ef4444" : "none" }} />
                      ) : (
                        <div style={{ position: "absolute", left: barLeft, top: 8, width: barW, height: ROW_H - 16, background: colors.bg, borderRadius: 4, border: od ? "2px solid #ef4444" : `1px solid ${colors.text}30`, boxSizing: "border-box", overflow: "hidden", opacity: t.status === "Done" ? 0.6 : 1 }}>
                          {progress > 0 && <div style={{ width: `${progress * 100}%`, height: "100%", background: colors.progress, borderRadius: "3px 0 0 3px" }} />}
                        </div>
                      )}
                      {/* Drag handle: "+" on hover, mousedown starts drag */}
                      {isHov && !dragging && (
                        <div
                          onMouseDown={(ev) => {
                            ev.stopPropagation();
                            ev.preventDefault();
                            const rect = chartBodyRef.current?.getBoundingClientRect();
                            const scrollEl = chartScrollRef.current;
                            if (!rect) return;
                            setDragging({
                              fromId: t.id,
                              startX: barRight,
                              startY: top + ROW_H / 2,
                              mouseX: ev.clientX - rect.left + (scrollEl?.scrollLeft || 0),
                              mouseY: ev.clientY - rect.top + (scrollEl?.scrollTop || 0),
                            });
                          }}
                          style={{
                            position: "absolute", left: barRight + 4, top: ROW_H / 2 - 9, width: 18, height: 18,
                            borderRadius: "50%", background: "#a855f7", color: "#fff",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            fontSize: 14, fontWeight: 700, cursor: "grab", lineHeight: 1,
                            boxShadow: "0 2px 6px rgba(168,85,247,0.4)", zIndex: 6,
                          }}
                        >
                          +
                        </div>
                      )}
                    </div>
                  );
                });
              })()}

              {/* Dependency arrows + delete button */}
              <svg style={{ position: "absolute", top: 0, left: 0, width: chartWidth, height: bodyHeight, pointerEvents: "none", zIndex: 4 }}>
                <defs><marker id="ah" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto"><polygon points="0 0, 6 2, 0 4" fill="#a855f7" /></marker></defs>
                {depArrows.map((a, i) => {
                  const mx = a.fromX + 10;
                  const isArrowHov = hoveredArrow === i;
                  return (
                    <g key={i}>
                      {/* Invisible fat hit area */}
                      <path
                        d={`M ${a.fromX} ${a.fromY} H ${mx} V ${a.toY} H ${a.toX}`}
                        fill="none" stroke="transparent" strokeWidth="12"
                        style={{ pointerEvents: "stroke", cursor: "pointer" }}
                        onMouseEnter={() => setHoveredArrow(i)}
                        onMouseLeave={() => setHoveredArrow(null)}
                        onClick={(ev) => { ev.stopPropagation(); deleteArrow(a); setHoveredArrow(null); }}
                      />
                      {/* Visible line */}
                      <path
                        d={`M ${a.fromX} ${a.fromY} H ${mx} V ${a.toY} H ${a.toX}`}
                        fill="none" stroke={isArrowHov ? "#ef4444" : "#a855f7"}
                        strokeWidth={isArrowHov ? 2.5 : 1.5}
                        strokeDasharray={isArrowHov ? "none" : "4 2"}
                        markerEnd="url(#ah)" opacity={isArrowHov ? 1 : 0.6}
                        style={{ pointerEvents: "none" }}
                      />
                    </g>
                  );
                })}
                {/* Live drag line */}
                {dragging && (
                  <line x1={dragging.startX} y1={dragging.startY} x2={dragging.mouseX} y2={dragging.mouseY}
                    stroke="#a855f7" strokeWidth="2" strokeDasharray="6 3" opacity="0.8" />
                )}
              </svg>

              {/* Delete button on hovered arrow */}
              {hoveredArrow !== null && depArrows[hoveredArrow] && (
                <div
                  style={{
                    position: "absolute",
                    left: (depArrows[hoveredArrow].fromX + depArrows[hoveredArrow].toX) / 2 - 10,
                    top: (depArrows[hoveredArrow].fromY + depArrows[hoveredArrow].toY) / 2 - 10,
                    width: 20, height: 20, borderRadius: "50%",
                    background: "#ef4444", color: "#fff",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 16, fontWeight: 700, cursor: "pointer", lineHeight: 1,
                    boxShadow: "0 2px 6px rgba(239,68,68,0.4)", zIndex: 10,
                  }}
                  onClick={(ev) => { ev.stopPropagation(); deleteArrow(depArrows[hoveredArrow]); setHoveredArrow(null); }}
                  onMouseEnter={() => setHoveredArrow(hoveredArrow)}
                  onMouseLeave={() => setHoveredArrow(null)}
                >
                  &minus;
                </div>
              )}

              {/* Today line */}
              {todayX > 0 && todayX < chartWidth && (
                <div style={{ position: "absolute", left: todayX, top: 0, bottom: 0, width: 2, background: "#ef4444", zIndex: 5, pointerEvents: "none" }}>
                  <div style={{ position: "sticky", top: 4, background: "#ef4444", color: "#fff", fontSize: 9, fontWeight: 700, padding: "2px 5px", borderRadius: 3, fontFamily: FONT, marginLeft: -15 }}>TODAY</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
