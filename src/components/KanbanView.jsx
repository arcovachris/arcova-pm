import { useState } from "react";
import { STATUSES, PRIORITIES, STATUS_COLORS, FONT } from "../utils/constants";
import { useColors } from "../lib/theme.jsx";
import { useProjectTeam } from "../lib/projectTeam";
import TaskCard from "./TaskCard";

export default function KanbanView({ tasks, allTasks, onTaskClick, onAddTask, onStatusChange, projectId }) {
  const { team } = useProjectTeam(projectId);
  const [dragOver, setDragOver] = useState(null);
  const [colCfg, setColCfg] = useState({});
  const c = useColors();
  const getCfg = (st) => colCfg[st] || { dim: "priority", val: "All" };
  const setCfg = (st, k, v) => {
    const cur = getCfg(st);
    if (k === "dim") setColCfg((p) => ({ ...p, [st]: { dim: v, val: "All" } }));
    else setColCfg((p) => ({ ...p, [st]: { ...cur, [k]: v } }));
  };

  return (
    <div style={{ overflowX: "auto", height: "100%" }}>
      <div style={{ display: "flex", gap: 16, padding: "4px 0 20px", height: "100%" }}>
        {STATUSES.map((st) => {
          const cfg = getCfg(st);
          let ct = tasks.filter((t) => t.status === st);
          if (cfg.val !== "All") {
            if (cfg.dim === "assignee") ct = ct.filter((t) => t.owner === cfg.val);
            else ct = ct.filter((t) => t.priority === cfg.val);
          }
          ct = ct.sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
          const opts2 = cfg.dim === "assignee" ? team.filter((t) => t !== "Unassigned") : PRIORITIES;

          return (
            <div
              key={st}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setDragOver(st); }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => { e.preventDefault(); setDragOver(null); const id = e.dataTransfer.getData("text/plain"); if (id && onStatusChange) onStatusChange(id, st); }}
              style={{
                minWidth: 260, maxWidth: 300, flex: 1, borderRadius: 10,
                display: "flex", flexDirection: "column",
                padding: dragOver === st ? 8 : 0,
                background: dragOver === st ? STATUS_COLORS[st].bg : "transparent",
                border: dragOver === st ? `2px dashed ${STATUS_COLORS[st].dot}` : "2px dashed transparent",
                transition: "background 0.15s",
              }}
            >
              {/* Column header — pinned */}
              <div style={{ flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, padding: "0 4px" }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: STATUS_COLORS[st].dot }} />
                  <span style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT }}>{st}</span>
                  <span style={{ fontSize: 11, fontWeight: 600, color: c.textMuted, background: c.borderSubtle, borderRadius: 10, padding: "1px 8px", fontFamily: FONT }}>{ct.length}</span>
                </div>
                <div style={{ display: "flex", gap: 4, padding: "0 4px", marginBottom: 10 }}>
                  <select value={cfg.dim} onChange={(e) => setCfg(st, "dim", e.target.value)} style={{ padding: "3px 6px", borderRadius: 5, border: `1px solid ${c.border}`, fontSize: 10, fontFamily: FONT, background: c.bgInput, color: c.textSecondary, flex: 1 }}>
                    <option value="priority">Priority</option>
                    <option value="assignee">Assignee</option>
                  </select>
                  <select value={cfg.val} onChange={(e) => setCfg(st, "val", e.target.value)} style={{ padding: "3px 6px", borderRadius: 5, border: `1px solid ${c.border}`, fontSize: 10, fontFamily: FONT, background: c.bgInput, color: c.textSecondary, flex: 1 }}>
                    <option value="All">All</option>
                    {opts2.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              </div>

              {/* Scrollable card area — overscroll-behavior keeps scroll inside the column */}
              <div
                data-col={st}
                style={{
                  flex: 1,
                  overflowY: "auto",
                  overflowX: "hidden",
                  overscrollBehavior: "contain",
                  paddingRight: 4,
                  scrollbarWidth: "thin",
                  scrollbarColor: `${c.textMuted} transparent`,
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {ct.map((t) => (
                    <TaskCard key={t.id} task={t} onClick={() => onTaskClick(t)} />
                  ))}
                  <button
                    onClick={() => onAddTask(st)}
                    style={{ border: `2px dashed ${c.border}`, borderRadius: 10, padding: 12, background: "transparent", color: c.textMuted, fontSize: 13, cursor: "pointer", fontFamily: FONT, flexShrink: 0 }}
                    onMouseEnter={(e) => (e.currentTarget.style.borderColor = c.textMuted)}
                    onMouseLeave={(e) => (e.currentTarget.style.borderColor = c.border)}
                  >
                    + Add task
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
