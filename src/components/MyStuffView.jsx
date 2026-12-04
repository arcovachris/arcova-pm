import { useState, useEffect, useMemo, useRef } from "react";
import { supabase } from "../lib/supabase";
import { callClaude } from "../lib/api";
import { TEAM, PRIORITIES, PRIORITY_COLORS, STATUS_COLORS, FONT } from "../utils/constants";
import { pD, fD, dB, parseDeps } from "../utils/helpers";
import { getTaskRisks } from "../utils/risks";
import { useColors, useStatusStyle } from "../lib/theme.jsx";

function resolveAuthor(user) {
  if (!user) return "Unknown";
  const email = user.email || "";
  const name = user.user_metadata?.full_name || user.user_metadata?.name || "";
  for (const t of TEAM) {
    if (t === "Unassigned") continue;
    const last = t.split(". ")[1]?.toLowerCase();
    if (last && (email.toLowerCase().includes(last) || name.toLowerCase().includes(last))) return t;
  }
  return name || email.split("@")[0];
}

function RenderBody({ text }) {
  const parts = text.split(/(@[\w. ]+)/g);
  return <span>{parts.map((part, i) => {
    if (part.startsWith("@") && TEAM.some((t) => part === `@${t}`))
      return <span key={i} style={{ color: "#3f7186", fontWeight: 600, background: "#e8f0f2", padding: "0 3px", borderRadius: 3 }}>{part}</span>;
    return <span key={i}>{part}</span>;
  })}</span>;
}

function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getDueCallout(due, status) {
  if (!due || ["Complete", "Canceled"].includes(status)) return null;
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const d = pD(due); d.setHours(0, 0, 0, 0);
  const diff = Math.round((d - now) / 86400000);
  if (diff < 0) return { label: "Overdue", color: "#ef4444" };
  if (diff === 0) return { label: "Due today", color: "#f97316" };
  if (diff === 1) return { label: "Tomorrow", color: "#eab308" };
  if (diff <= 3) return { label: `${diff}d left`, color: "#eab308" };
  return null;
}

// Calendar helpers
function getWeekDays(refDate) {
  const d = new Date(refDate);
  d.setDate(d.getDate() - d.getDay()); // Sunday
  const days = [];
  for (let i = 0; i < 7; i++) { days.push(new Date(d)); d.setDate(d.getDate() + 1); }
  return days;
}

function getMonthDays(year, month) {
  const first = new Date(year, month, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = [];
  // Pad start
  for (let i = 0; i < startDay; i++) {
    const d = new Date(year, month, 1 - startDay + i);
    days.push({ date: d, inMonth: false });
  }
  for (let i = 1; i <= daysInMonth; i++) {
    days.push({ date: new Date(year, month, i), inMonth: true });
  }
  // Pad end to fill 6 rows
  while (days.length < 42) {
    const d = new Date(year, month, daysInMonth + (days.length - startDay - daysInMonth + 1));
    days.push({ date: d, inMonth: false });
  }
  return days;
}

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function MyStuffView({ user, tasks, personalTasks = [], onTaskClick, projectId, onAddPersonalTask }) {
  const c = useColors();
  const [calView, setCalView] = useState("week");
  const [refDate, setRefDate] = useState(new Date());
  const [comments, setComments] = useState([]);
  const [showPersonalForm, setShowPersonalForm] = useState(false);
  const [pTitle, setPTitle] = useState("");
  const [pDue, setPDue] = useState("");

  const myName = resolveAuthor(user);
  const myTasks = useMemo(() => tasks.filter((t) => t.owner === myName), [tasks, myName]);

  // Load comments for my tasks + @mentions
  useEffect(() => {
    (async () => {
      let q = supabase.from("comments").select("*").order("created_at", { ascending: false });
      if (projectId) q = q.eq("project_id", projectId);
      const { data } = await q;
      setComments(data || []);
    })();
  }, [projectId]);

  const myTaskIds = useMemo(() => new Set(myTasks.map((t) => t.id)), [myTasks]);
  const relevantComments = useMemo(() =>
    comments.filter((c) => myTaskIds.has(c.task_id) || c.body.includes(`@${myName}`)).slice(0, 15),
    [comments, myTaskIds, myName]
  );

  // Task map for comment lookups
  const taskMap = useMemo(() => { const m = {}; tasks.forEach((t) => (m[t.id] = t)); return m; }, [tasks]);

  // Stats
  const stats = useMemo(() => ({
    total: myTasks.length,
    inProgress: myTasks.filter((t) => t.status === "In Progress").length,
    done: myTasks.filter((t) => t.status === "Complete").length,
    overdue: myTasks.filter((t) => t.due && pD(t.due) < new Date() && !["Complete", "Canceled"].includes(t.status)).length,
    blocked: myTasks.filter((t) => {
      const ids = parseDeps(t.deps);
      return ids.some((id) => { const b = tasks.find((x) => x.id === id); return b && !["Complete", "Canceled"].includes(b.status); });
    }).length,
  }), [myTasks, tasks]);

  // HitList-style breakdowns for my tasks
  const myOverdue = useMemo(() => myTasks.filter((t) => t.due && pD(t.due) < new Date() && !["Complete", "Canceled"].includes(t.status)), [myTasks]);
  const myBlocked = useMemo(() => myTasks.filter((t) => { const ids = parseDeps(t.deps); return ids.some((id) => { const b = tasks.find((x) => x.id === id); return b && !["Complete", "Canceled"].includes(b.status); }); }), [myTasks, tasks]);
  const myDueThisWeek = useMemo(() => {
    const now = new Date(); const end = new Date(); end.setDate(end.getDate() + (7 - end.getDay()));
    return myTasks.filter((t) => t.due && !["Complete", "Canceled"].includes(t.status) && (() => { const d = pD(t.due); return d >= now && d <= end; })()).sort((a, b) => new Date(a.due) - new Date(b.due));
  }, [myTasks]);
  const myInProgress = useMemo(() => myTasks.filter((t) => t.status === "In Progress"), [myTasks]);
  const myMilestones = useMemo(() => myTasks.filter((t) => t.due && !["Complete", "Canceled"].includes(t.status) && t.priority !== "Low" && pD(t.due) >= new Date()).sort((a, b) => new Date(a.due) - new Date(b.due)).slice(0, 10), [myTasks]);
  const blockedTasks = myBlocked;

  // Calendar task map: dateKey -> tasks due/spanning that date (includes personal)
  const calTaskMap = useMemo(() => {
    const m = {};
    const allMyItems = [...myTasks, ...personalTasks.filter((t) => t.owner === myName || t.owner === "Unassigned")];
    allMyItems.forEach((t) => {
      if (!t.due) return;
      const k = t.due;
      if (!m[k]) m[k] = [];
      m[k].push(t);
    });
    return m;
  }, [myTasks]);

  // AI Chat
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  const buildTaskContext = () => {
    const overdue = myTasks.filter((t) => t.due && pD(t.due) < new Date() && !["Complete", "Canceled"].includes(t.status));
    const inProg = myTasks.filter((t) => t.status === "In Progress");
    const upcoming = myTasks.filter((t) => t.due && !["Complete", "Canceled"].includes(t.status)).sort((a, b) => new Date(a.due) - new Date(b.due)).slice(0, 10);
    const blocked = myTasks.filter((t) => { const ids = parseDeps(t.deps); return ids.some((id) => { const b = tasks.find((x) => x.id === id); return b && !["Complete", "Canceled"].includes(b.status); }); });
    return `You are an AI assistant for ${myName} on the PROJECT HQ tool.
Today is ${new Date().toISOString().slice(0, 10)}.

${myName}'s tasks (${myTasks.length} total, ${myTasks.filter((t) => t.status === "Complete").length} done):
${myTasks.map((t) => `- "${t.title}" | Status: ${t.status} | Priority: ${t.priority} | Due: ${t.due || "none"} | Phase: ${t.phase}`).join("\n")}

Overdue (${overdue.length}): ${overdue.map((t) => t.title).join(", ") || "none"}
In Progress (${inProg.length}): ${inProg.map((t) => t.title).join(", ") || "none"}
Blocked (${blocked.length}): ${blocked.map((t) => t.title).join(", ") || "none"}
Upcoming deadlines: ${upcoming.map((t) => `${t.title} (${fD(t.due)})`).join(", ") || "none"}

Be concise, direct, and actionable. Reference specific task names and dates.`;
  };

  const sendChat = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    setChatMessages((p) => [...p, { role: "user", content: userMsg }]);
    setChatLoading(true);
    try {
      const history = [...chatMessages, { role: "user", content: userMsg }].slice(-10);
      const res = await callClaude({ model: "claude-sonnet-4-20250514", max_tokens: 1000, system: buildTaskContext(), messages: history });
      const data = await res.json();
      const reply = data.content?.map((c) => c.text || "").join("") || "Sorry, I couldn't process that.";
      setChatMessages((p) => [...p, { role: "assistant", content: reply }]);
    } catch { setChatMessages((p) => [...p, { role: "assistant", content: "Failed to connect. Check your API key." }]); }
    setChatLoading(false);
  };

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatMessages]);

  const now = new Date();
  const card = { background: c.bgCard, borderRadius: 10, border: `1px solid ${c.border}`, padding: 16 };
  const sectionTitle = { fontSize: 11, fontWeight: 700, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, marginBottom: 10 };

  // Navigation
  const navPrev = () => {
    const d = new Date(refDate);
    if (calView === "week") d.setDate(d.getDate() - 7);
    else d.setMonth(d.getMonth() - 1);
    setRefDate(d);
  };
  const navNext = () => {
    const d = new Date(refDate);
    if (calView === "week") d.setDate(d.getDate() + 7);
    else d.setMonth(d.getMonth() + 1);
    setRefDate(d);
  };
  const navToday = () => setRefDate(new Date());

  const weekDays = calView === "week" ? getWeekDays(refDate) : [];
  const monthDays = calView === "month" ? getMonthDays(refDate.getFullYear(), refDate.getMonth()) : [];

  const headerLabel = calView === "week"
    ? `${weekDays[0]?.toLocaleDateString("en-US", { month: "short", day: "numeric" })} \u2013 ${weekDays[6]?.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
    : refDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: c.text, fontFamily: FONT }}>My Stuff</h2>
          <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>{myName} &middot; {stats.total} tasks assigned</div>
        </div>
      </div>

      {/* Split: Calendar (left) + AI Assistant (right) */}
      <div style={{ display: "flex", gap: 16, marginBottom: 20 }}>
        {/* Calendar */}
        <div style={{ ...card, flex: 1, padding: 0, minWidth: 0, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderBottom: `1px solid ${c.borderSubtle}` }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button onClick={navPrev} style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 13, color: c.textSecondary }}>&larr;</button>
              <button onClick={navToday} style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 11, fontWeight: 600, color: c.textSecondary, fontFamily: FONT }}>Today</button>
              <button onClick={navNext} style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 13, color: c.textSecondary }}>&rarr;</button>
              <span style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT, marginLeft: 8 }}>{headerLabel}</span>
            </div>
            <div style={{ display: "flex", gap: 4, background: c.border, borderRadius: 6, padding: 2 }}>
              {["week", "month"].map((v) => (
                <button key={v} onClick={() => setCalView(v)} style={{
                  padding: "4px 12px", borderRadius: 4, border: "none", fontSize: 11, fontWeight: 600,
                  cursor: "pointer", fontFamily: FONT,
                  background: calView === v ? c.bgCard : "transparent",
                  color: calView === v ? c.text : c.textSecondary,
                  boxShadow: calView === v ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
                  textTransform: "capitalize",
                }}>{v}</button>
              ))}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", borderBottom: `1px solid ${c.borderSubtle}` }}>
            {DAYS.map((d) => (
              <div key={d} style={{ padding: "6px 8px", fontSize: 10, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", textAlign: "center", fontFamily: FONT }}>{d}</div>
            ))}
          </div>
          {calView === "week" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", flex: 1, minHeight: 140 }}>
              {weekDays.map((day) => {
                const k = dateKey(day);
                const dayTasks = calTaskMap[k] || [];
                const isToday = dateKey(now) === k;
                const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                return (
                  <div key={k} style={{ borderRight: `1px solid ${c.borderSubtle}`, padding: "6px 4px", background: isWeekend ? c.bgCardHover : c.bgCard, minWidth: 0, overflow: "hidden" }}>
                    <div style={{ fontSize: 12, fontWeight: isToday ? 700 : 500, color: isToday ? "#fff" : c.textSecondary, fontFamily: FONT, textAlign: "left", marginBottom: 6, paddingLeft: 2 }}>
                      <span style={{ display: "inline-block", width: 24, height: 24, lineHeight: "24px", borderRadius: "50%", background: isToday ? c.accent : "transparent", textAlign: "center" }}>
                        {day.getDate()}
                      </span>
                    </div>
                    {dayTasks.slice(0, 3).map((t) => (
                      <div key={t.id} onClick={() => onTaskClick(t)} style={{
                        fontSize: 10, padding: "2px 5px", borderRadius: 4, marginBottom: 2, cursor: "pointer",
                        background: PRIORITY_COLORS[t.priority] + "20", color: PRIORITY_COLORS[t.priority],
                        fontWeight: 600, fontFamily: FONT, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                      }}>
                        {t.title}
                      </div>
                    ))}
                    {dayTasks.length > 3 && <div style={{ fontSize: 9, color: c.textMuted, textAlign: "center", fontFamily: FONT }}>+{dayTasks.length - 3} more</div>}
                  </div>
                );
              })}
            </div>
          )}
          {calView === "month" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", flex: 1 }}>
              {monthDays.map(({ date: day, inMonth }, i) => {
                const k = dateKey(day);
                const dayTasks = calTaskMap[k] || [];
                const isToday = dateKey(now) === k;
                return (
                  <div key={i} style={{ borderRight: `1px solid ${c.borderSubtle}`, borderBottom: `1px solid ${c.borderSubtle}`, padding: "4px 3px", minHeight: 60, background: inMonth ? c.bgCard : c.bgCardHover, minWidth: 0, overflow: "hidden" }}>
                    <div style={{ fontSize: 11, fontWeight: isToday ? 700 : 400, color: inMonth ? (isToday ? "#fff" : c.textSecondary) : c.textMuted, fontFamily: FONT, textAlign: "left", marginBottom: 3, paddingLeft: 2 }}>
                      <span style={{ display: "inline-block", width: 22, height: 22, lineHeight: "22px", borderRadius: "50%", background: isToday ? c.accent : "transparent", textAlign: "center" }}>
                        {day.getDate()}
                      </span>
                    </div>
                    {dayTasks.slice(0, 2).map((t) => (
                      <div key={t.id} onClick={() => onTaskClick(t)} style={{
                        fontSize: 9, padding: "1px 4px", borderRadius: 3, marginBottom: 1, cursor: "pointer",
                        background: PRIORITY_COLORS[t.priority] + "20", color: PRIORITY_COLORS[t.priority],
                        fontWeight: 600, fontFamily: FONT, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                      }}>
                        {t.title}
                      </div>
                    ))}
                    {dayTasks.length > 2 && <div style={{ fontSize: 8, color: c.textMuted, textAlign: "center", fontFamily: FONT }}>+{dayTasks.length - 2}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* AI Assistant */}
        <div style={{ ...card, flex: 1, padding: 0, display: "flex", flexDirection: "column", minWidth: 0 }}>
          <div style={{ padding: "12px 16px 8px", borderBottom: `1px solid ${c.borderSubtle}`, display: "flex", alignItems: "center", gap: 8 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></svg>
            <span style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT }}>AI Assistant</span>
          </div>
          <div style={{ flex: 1, overflow: "auto", padding: "10px 16px", display: "flex", flexDirection: "column", gap: 10, minHeight: 60 }}>
            {chatMessages.length === 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "6px 0" }}>
                {["What should I focus on today?", "Which tasks are overdue?", "What's blocking me?", "Summarize my week"].map((q) => (
                  <button key={q} onClick={() => setChatInput(q)}
                    style={{ fontSize: 10, padding: "4px 10px", borderRadius: 14, border: `1px solid ${c.border}`, background: c.bgCard, color: c.textSecondary, cursor: "pointer", fontFamily: FONT }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = c.bgCardHover; e.currentTarget.style.borderColor = "#6366f1"; e.currentTarget.style.color = "#6366f1"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = c.bgCard; e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textSecondary; }}>
                    {q}
                  </button>
                ))}
              </div>
            )}
            {chatMessages.map((msg, i) => (
              <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                <div style={{ maxWidth: "85%", padding: "7px 12px", borderRadius: 10, background: msg.role === "user" ? c.accent : c.borderSubtle, color: msg.role === "user" ? "#fff" : c.text, fontSize: 12, fontFamily: FONT, lineHeight: 1.5, borderBottomRightRadius: msg.role === "user" ? 3 : 10, borderBottomLeftRadius: msg.role === "assistant" ? 3 : 10, whiteSpace: "pre-wrap" }}>
                  {msg.content}
                </div>
              </div>
            ))}
            {chatLoading && <div style={{ display: "flex" }}><div style={{ padding: "7px 12px", borderRadius: 10, background: c.borderSubtle, fontSize: 12, color: c.textMuted, fontFamily: FONT }}>Thinking...</div></div>}
            <div ref={chatEndRef} />
          </div>
          <div style={{ padding: "8px 12px", borderTop: `1px solid ${c.borderSubtle}`, display: "flex", gap: 6 }}>
            <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } }} placeholder="Ask about your tasks..."
              style={{ flex: 1, padding: "7px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, outline: "none" }}
              onFocus={(e) => (e.currentTarget.style.borderColor = "#6366f1")} onBlur={(e) => (e.currentTarget.style.borderColor = c.border)} />
            <button onClick={sendChat} disabled={!chatInput.trim() || chatLoading}
              style={{ padding: "7px 14px", borderRadius: 6, border: "none", background: chatInput.trim() && !chatLoading ? c.accent : c.border, color: "#fff", fontSize: 11, fontWeight: 600, cursor: chatInput.trim() && !chatLoading ? "pointer" : "not-allowed", fontFamily: FONT }}>
              Send
            </button>
          </div>
        </div>

      </div>

      {/* Task sections — HitList style */}
      {(() => {
        const thS = { padding: "6px 8px", fontSize: 9, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT };
        const tdS = { padding: "8px 8px", fontSize: 11, fontFamily: FONT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
        const bdg = (color) => ({ fontSize: 10, fontWeight: 600, color, background: color + "15", padding: "2px 8px", borderRadius: 4, fontFamily: FONT, whiteSpace: "nowrap" });
        const tbl = { borderRadius: 6, border: `1px solid ${c.border}`, overflow: "hidden" };
        const hdr = (cols) => (
          <div style={{ display: "grid", gridTemplateColumns: cols, background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
            <div style={thS}>Due</div><div style={thS}>Description</div><div style={thS}>Assignee</div><div style={thS}>Dependencies</div>
          </div>
        );
        const cols = "68px 1fr 80px 1fr";
        const row = (t, i, arr, accentColor) => {
          const depIds = parseDeps(t.deps);
          const deps = depIds.map((id) => tasks.find((x) => x.id === id)).filter(Boolean);
          return (
            <div key={t.id} onClick={() => onTaskClick(t)} style={{ display: "grid", gridTemplateColumns: cols, borderBottom: i < arr.length - 1 ? `1px solid ${c.borderSubtle}` : "none", cursor: "pointer" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
              <div style={tdS}>{t.due ? <span style={bdg(accentColor)}>{fD(t.due)}</span> : <span style={{ color: c.textMuted }}>—</span>}</div>
              <div style={{ ...tdS, color: c.text, fontWeight: 500 }}>{t.title}</div>
              <div style={{ ...tdS, color: c.textMuted }}>{t.owner}</div>
              <div style={tdS}>{deps.length === 0 ? <span style={{ color: c.textMuted }}>—</span> : deps.map((dep, di) => (
                <span key={di}>{di > 0 && ", "}<button onClick={(e) => { e.stopPropagation(); onTaskClick(dep); }} style={{ fontSize: 11, color: "#3f7186", background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontWeight: 600, padding: 0 }}>{dep.title}</button></span>
              ))}</div>
            </div>
          );
        };
        return (
          <>
            {/* Row 1: Overdue + Blocked */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
              <div style={card}>
                <div style={{ ...sectionTitle, color: "#ef4444" }}>Overdue ({myOverdue.length})</div>
                {myOverdue.length === 0 ? <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div> : (
                  <div style={tbl}>{hdr(cols)}{myOverdue.map((t, i) => row(t, i, myOverdue, "#ef4444"))}</div>
                )}
              </div>
              <div style={card}>
                <div style={{ ...sectionTitle, color: "#f97316" }}>Blocked ({myBlocked.length})</div>
                {myBlocked.length === 0 ? <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div> : (
                  <div style={tbl}>{hdr(cols)}{myBlocked.map((t, i) => row(t, i, myBlocked, "#f97316"))}</div>
                )}
              </div>
            </div>

            {/* Row 2: Due This Week + In Progress + Upcoming Milestones */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 16 }}>
              <div style={card}>
                <div style={{ ...sectionTitle, color: "#3f7186" }}>Due This Week ({myDueThisWeek.length})</div>
                {myDueThisWeek.length === 0 ? <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div> : (
                  <div style={tbl}>{hdr(cols)}{myDueThisWeek.map((t, i) => row(t, i, myDueThisWeek, "#3f7186"))}</div>
                )}
              </div>
              <div style={card}>
                <div style={{ ...sectionTitle, color: "#22c55e" }}>In Progress ({myInProgress.length})</div>
                {myInProgress.length === 0 ? <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div> : (
                  <div style={tbl}>{hdr(cols)}{myInProgress.map((t, i) => row(t, i, myInProgress, "#22c55e"))}</div>
                )}
              </div>
              <div style={card}>
                <div style={{ ...sectionTitle, color: "#0ea5e9" }}>Upcoming Milestones ({myMilestones.length})</div>
                {myMilestones.length === 0 ? <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>None</div> : (
                  <div style={tbl}>{hdr(cols)}{myMilestones.map((t, i) => row(t, i, myMilestones, "#0ea5e9"))}</div>
                )}
              </div>
            </div>

            {/* Row 3: Recent Messages + Personal Tasks side by side */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              {/* Recent Messages */}
              <div style={card}>
                <div style={sectionTitle}>Recent Messages ({relevantComments.length})</div>
                {relevantComments.length === 0 ? (
                  <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>No recent messages</div>
                ) : (
                  <div style={tbl}>
                    <div style={{ display: "grid", gridTemplateColumns: "54px 70px 1fr 80px", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                      <div style={thS}>Date</div><div style={thS}>Author</div><div style={thS}>Comment</div><div style={thS}></div>
                    </div>
                    {relevantComments.slice(0, 8).map((cm, i) => {
                      const task = taskMap[cm.task_id];
                      return (
                        <div key={cm.id} style={{ display: "grid", gridTemplateColumns: "54px 70px 1fr 80px", borderBottom: i < Math.min(relevantComments.length, 8) - 1 ? `1px solid ${c.borderSubtle}` : "none", alignItems: "center" }}>
                          <div style={{ ...tdS, color: c.textMuted, fontSize: 10 }}>{timeAgo(cm.created_at)}</div>
                          <div style={{ ...tdS, fontWeight: 600, color: c.text, fontSize: 10 }}>{cm.author}</div>
                          <div style={{ ...tdS, color: c.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><RenderBody text={cm.body} /></div>
                          <div style={tdS}>
                            {task && (
                              <button onClick={() => onTaskClick(task)} style={{ fontSize: 10, fontWeight: 600, color: c.accentBlue, background: "none", border: `1px solid ${c.border}`, borderRadius: 5, padding: "3px 8px", cursor: "pointer", fontFamily: FONT, whiteSpace: "nowrap" }}
                                onMouseEnter={(e) => { e.currentTarget.style.borderColor = c.accentBlue; e.currentTarget.style.background = c.bgCardHover; }}
                                onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.background = "none"; }}>
                                View
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Personal Tasks */}
              <div style={card}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <div style={{ ...sectionTitle, color: "#6366f1", marginBottom: 0 }}>Personal Tasks ({personalTasks.length})</div>
                  <button onClick={() => setShowPersonalForm((p) => !p)}
                    style={{ fontSize: 11, fontWeight: 600, color: "#6366f1", background: "none", border: "none", cursor: "pointer", fontFamily: FONT }}>
                    {showPersonalForm ? "Cancel" : "+ Add"}
                  </button>
                </div>
                {showPersonalForm && (
                  <div style={{ display: "flex", gap: 8, marginBottom: 12, alignItems: "flex-end" }}>
                    <div style={{ flex: 1 }}>
                      <input value={pTitle} onChange={(e) => setPTitle(e.target.value)} placeholder="Task title..."
                        style={{ width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT, boxSizing: "border-box" }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && pTitle.trim()) {
                            onAddPersonalTask({ id: `p-${Date.now().toString(36)}`, title: pTitle.trim(), owner: myName, status: "Not Started", priority: "Normal", phase: "Unphased", start: new Date().toISOString().slice(0, 10), due: pDue || "", notes: "", created: new Date().toISOString().slice(0, 10), deps: "" });
                            setPTitle(""); setPDue(""); setShowPersonalForm(false);
                          }
                        }} />
                    </div>
                    <input type="date" value={pDue} onChange={(e) => setPDue(e.target.value)}
                      style={{ padding: "8px 8px", border: `1px solid ${c.border}`, borderRadius: 6, fontSize: 12, fontFamily: FONT }} />
                    <button onClick={() => {
                      if (!pTitle.trim()) return;
                      onAddPersonalTask({ id: `p-${Date.now().toString(36)}`, title: pTitle.trim(), owner: myName, status: "Not Started", priority: "Normal", phase: "Unphased", start: new Date().toISOString().slice(0, 10), due: pDue || "", notes: "", created: new Date().toISOString().slice(0, 10), deps: "" });
                      setPTitle(""); setPDue(""); setShowPersonalForm(false);
                    }}
                      style={{ padding: "8px 14px", borderRadius: 6, border: "none", background: pTitle.trim() ? c.accent : c.border, color: "#fff", fontSize: 12, fontWeight: 600, cursor: pTitle.trim() ? "pointer" : "not-allowed", fontFamily: FONT, whiteSpace: "nowrap" }}>
                      Add
                    </button>
                  </div>
                )}
                {personalTasks.length === 0 && !showPersonalForm ? (
                  <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>No personal tasks</div>
                ) : personalTasks.length > 0 && (
                  <div style={tbl}>
                    <div style={{ display: "grid", gridTemplateColumns: "68px 1fr 70px", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                      <div style={thS}>Due</div><div style={thS}>Description</div><div style={thS}>Status</div>
                    </div>
                    {personalTasks.map((t, i) => (
                      <div key={t.id} onClick={() => onTaskClick(t)} style={{ display: "grid", gridTemplateColumns: "68px 1fr 70px", borderBottom: i < personalTasks.length - 1 ? `1px solid ${c.borderSubtle}` : "none", cursor: "pointer" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = c.bgCardHover)} onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                        <div style={tdS}>{t.due ? <span style={bdg("#6366f1")}>{fD(t.due)}</span> : <span style={{ color: c.textMuted }}>—</span>}</div>
                        <div style={{ ...tdS, color: c.text, fontWeight: 500 }}>{t.title}</div>
                        <div style={tdS}><span style={{ fontSize: 10, fontWeight: 500, color: (STATUS_COLORS[t.status] || {}).text || c.textMuted, background: (STATUS_COLORS[t.status] || {}).bg || c.badgeBg, padding: "2px 6px", borderRadius: 4 }}>{t.status}</span></div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        );
      })()}
    </div>
  );
}
