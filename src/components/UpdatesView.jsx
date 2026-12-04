import { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { TEAM, FONT } from "../utils/constants";
import { useColors } from "../lib/theme.jsx";

function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(date).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function formatDate(date) {
  const d = new Date(date);
  const now = new Date();
  const diff = Math.floor((now - d) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

function AvatarInitial({ name, size = 32 }) {
  const initial = (name || "?")[0].toUpperCase();
  const colors = ["#6366f1", "#3f7186", "#0ea5e9", "#14b8a6", "#f97316", "#ef4444", "#8b5cf6"];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", background: color,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: size * 0.42, fontWeight: 700, color: "#fff", fontFamily: FONT, flexShrink: 0,
    }}>
      {initial}
    </div>
  );
}

function RenderBody({ text }) {
  const parts = text.split(/(@[\w. ]+)/g);
  return (
    <span>
      {parts.map((part, i) => {
        if (part.startsWith("@") && TEAM.some((t) => part === `@${t}`)) {
          return <span key={i} style={{ color: "#3f7186", fontWeight: 600, background: "#e8f0f2", padding: "0 3px", borderRadius: 3 }}>{part}</span>;
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

export default function UpdatesView({ allTasks, onTaskClick, projectId }) {
  const c = useColors();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterAuthor, setFilterAuthor] = useState("All");

  useEffect(() => {
    (async () => {
      let q = supabase.from("comments").select("*").order("created_at", { ascending: false });
      if (projectId) q = q.eq("project_id", projectId);
      const { data } = await q;
      setComments(data || []);
      setLoading(false);
    })();
  }, [projectId]);

  // Build task title lookup
  const taskMap = useMemo(() => {
    const m = {};
    allTasks.forEach((t) => (m[t.id] = t));
    return m;
  }, [allTasks]);

  // Filter
  const filtered = useMemo(() => {
    if (filterAuthor === "All") return comments;
    return comments.filter((c) => c.author === filterAuthor || c.body.includes(`@${filterAuthor}`));
  }, [comments, filterAuthor]);

  // Group by date
  const grouped = useMemo(() => {
    const groups = [];
    let currentDate = null;
    filtered.forEach((c) => {
      const d = new Date(c.created_at).toDateString();
      if (d !== currentDate) {
        currentDate = d;
        groups.push({ date: c.created_at, items: [] });
      }
      groups[groups.length - 1].items.push(c);
    });
    return groups;
  }, [filtered]);

  // Unique authors
  const authors = useMemo(() => [...new Set(comments.map((c) => c.author))], [comments]);

  const card = { background: c.bgCard, borderRadius: 10, border: `1px solid ${c.border}` };

  if (loading) return <div style={{ color: c.textMuted, textAlign: "center", padding: 40, fontFamily: FONT }}>Loading updates...</div>;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: c.text, fontFamily: FONT }}>Updates</h2>
          <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>
            {comments.length} comment{comments.length !== 1 ? "s" : ""} across all tasks
          </div>
        </div>
        <select
          value={filterAuthor}
          onChange={(e) => setFilterAuthor(e.target.value)}
          style={{ padding: "7px 12px", borderRadius: 8, border: `1px solid ${c.border}`, fontSize: 12, fontFamily: FONT, background: c.bgInput, color: c.textSecondary }}
        >
          <option value="All">All team members</option>
          {authors.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div style={{ ...card, padding: "48px 24px", textAlign: "center" }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>&#128172;</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: c.text, fontFamily: FONT, marginBottom: 6 }}>No updates yet</div>
          <div style={{ fontSize: 13, color: c.textMuted, fontFamily: FONT }}>
            Comments on tasks will appear here. Open a task and leave a comment to get started.
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {grouped.map((group, gi) => (
            <div key={gi}>
              {/* Date header */}
              <div style={{ fontSize: 12, fontWeight: 700, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, marginBottom: 10, paddingLeft: 4 }}>
                {formatDate(group.date)}
              </div>
              <div style={{ ...card, overflow: "hidden" }}>
                {group.items.map((cm, i) => {
                  const task = taskMap[cm.task_id];
                  const isReply = !!cm.reply_to;
                  return (
                    <div
                      key={cm.id}
                      style={{
                        display: "flex", gap: 12, padding: "10px 18px", alignItems: "center",
                        borderBottom: i < group.items.length - 1 ? `1px solid ${c.borderSubtle}` : "none",
                        background: isReply ? c.bgCardHover : c.bgCard,
                      }}
                    >
                      <span style={{ fontSize: 10, color: c.textMuted, fontFamily: FONT, whiteSpace: "nowrap", minWidth: 48 }}>{timeAgo(cm.created_at)}</span>
                      <AvatarInitial name={cm.author} size={28} />
                      <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: c.text, fontFamily: FONT, whiteSpace: "nowrap" }}>{cm.author}</span>
                        <span style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                          <RenderBody text={cm.body} />
                        </span>
                      </div>
                      {task && (
                        <button
                          onClick={() => onTaskClick(task)}
                          style={{
                            fontSize: 10, fontWeight: 600, color: c.accentBlue, background: "none",
                            border: `1px solid ${c.border}`, borderRadius: 5, padding: "4px 10px", cursor: "pointer", fontFamily: FONT, whiteSpace: "nowrap", flexShrink: 0,
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = c.accentBlue; e.currentTarget.style.background = c.bgCardHover; }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.background = "none"; }}
                        >
                          View
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
