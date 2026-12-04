import { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { TEAM, FONT } from "../utils/constants";
import { useColors } from "../lib/theme.jsx";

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

function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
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
      width: size, height: size, minWidth: size, minHeight: size, borderRadius: "50%", background: color,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: size * 0.42, fontWeight: 700, color: "#fff", fontFamily: FONT, flexShrink: 0,
      aspectRatio: "1 / 1",
    }}>
      {initial}
    </div>
  );
}

function RenderBody({ text }) {
  const parts = (text || "").split(/(@[\w. ]+)/g);
  return (
    <span>
      {parts.map((part, i) => {
        if (part.startsWith("@") && TEAM.some((t) => part === `@${t}`)) {
          return <span key={i} style={{ color: "#3f7186", fontWeight: 600 }}>{part}</span>;
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

function typeIcon(type, size = 14) {
  if (type === "mention") return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#3f7186" strokeWidth="2"><circle cx="12" cy="12" r="4" /><path d="M16 8v5a3 3 0 006 0v-1a10 10 0 10-4 8" /></svg>;
  if (type === "comment") return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#a855f7" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></svg>;
  if (type === "assignment") return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>;
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="12" cy="12" r="10" /></svg>;
}

export default function NotificationsView({ allTasks, onTaskClick, projectId, user }) {
  const c = useColors();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all"); // all | unread
  const myName = resolveAuthor(user);
  const myEmail = user?.email || "";

  useEffect(() => {
    (async () => {
      let q = supabase.from("notifications").select("*").order("created_at", { ascending: false });
      if (myEmail) q = q.eq("user_email", myEmail);
      if (projectId) q = q.eq("project_id", projectId);
      const { data } = await q;
      setNotifications(data || []);
      setLoading(false);
    })();
  }, [projectId, myEmail]);

  const taskMap = useMemo(() => { const m = {}; allTasks.forEach((t) => (m[t.id] = t)); return m; }, [allTasks]);

  const filtered = useMemo(() => {
    if (filter === "unread") return notifications.filter((n) => !n.read);
    return notifications;
  }, [notifications, filter]);

  const grouped = useMemo(() => {
    const groups = [];
    let currentDate = null;
    filtered.forEach((n) => {
      const d = new Date(n.created_at).toDateString();
      if (d !== currentDate) { currentDate = d; groups.push({ date: n.created_at, items: [] }); }
      groups[groups.length - 1].items.push(n);
    });
    return groups;
  }, [filtered]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = async () => {
    const ids = notifications.filter((n) => !n.read).map((n) => n.id);
    if (!ids.length) return;
    setNotifications((p) => p.map((n) => ids.includes(n.id) ? { ...n, read: true } : n));
    await supabase.from("notifications").update({ read: true }).in("id", ids);
  };

  const markRead = async (id) => {
    setNotifications((p) => p.map((n) => n.id === id ? { ...n, read: true } : n));
    await supabase.from("notifications").update({ read: true }).eq("id", id);
  };

  const handleClick = (n) => {
    if (!n.read) markRead(n.id);
    const task = taskMap[n.task_id];
    if (task) onTaskClick(task);
  };

  const card = { background: c.bgCard, borderRadius: 10, border: `1px solid ${c.border}` };

  if (loading) return <div style={{ color: c.textMuted, textAlign: "center", padding: 40, fontFamily: FONT }}>Loading notifications...</div>;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: c.text, fontFamily: FONT }}>Notifications</h2>
          <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>
            {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ display: "flex", gap: 4, background: c.border, borderRadius: 6, padding: 2 }}>
            {["all", "unread"].map((v) => (
              <button key={v} onClick={() => setFilter(v)} style={{
                padding: "4px 12px", borderRadius: 4, border: "none", fontSize: 11, fontWeight: 600,
                cursor: "pointer", fontFamily: FONT,
                background: filter === v ? c.bgCard : "transparent",
                color: filter === v ? c.text : c.textSecondary,
                textTransform: "capitalize",
              }}>{v}</button>
            ))}
          </div>
          {unreadCount > 0 && (
            <button onClick={markAllRead}
              style={{ fontSize: 11, fontWeight: 600, color: c.textSecondary, background: c.bgCardHover, border: `1px solid ${c.border}`, borderRadius: 6, padding: "5px 12px", cursor: "pointer", fontFamily: FONT }}>
              Mark all read
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ ...card, padding: "48px 24px", textAlign: "center" }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>&#128276;</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: c.text, fontFamily: FONT, marginBottom: 6 }}>
            {filter === "unread" ? "No unread notifications" : "No notifications yet"}
          </div>
          <div style={{ fontSize: 13, color: c.textMuted, fontFamily: FONT }}>
            You'll see new comments, mentions, and task assignments here.
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {grouped.map((group, gi) => (
            <div key={gi}>
              <div style={{ fontSize: 12, fontWeight: 700, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, marginBottom: 10, paddingLeft: 4 }}>
                {formatDate(group.date)}
              </div>
              <div style={{ ...card, overflow: "hidden" }}>
                {group.items.map((n, i) => {
                  const task = taskMap[n.task_id];
                  return (
                    <div key={n.id} onClick={() => handleClick(n)}
                      style={{
                        display: "flex", gap: 12, padding: "14px 18px",
                        borderBottom: i < group.items.length - 1 ? `1px solid ${c.borderSubtle}` : "none",
                        background: !n.read ? c.badgeActiveBg : "transparent",
                        cursor: task ? "pointer" : "default",
                        position: "relative",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = !n.read ? c.badgeActiveBg : c.bgCardHover)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = !n.read ? c.badgeActiveBg : "transparent")}>
                      {!n.read && <div style={{ position: "absolute", left: 6, top: "50%", transform: "translateY(-50%)", width: 6, height: 6, borderRadius: "50%", background: c.accentBlue }} />}
                      {n.actor ? <AvatarInitial name={n.actor} /> : <div style={{ width: 32, height: 32, minWidth: 32, minHeight: 32, borderRadius: "50%", background: c.bgCardHover, display: "flex", alignItems: "center", justifyContent: "center", aspectRatio: "1 / 1" }}>{typeIcon(n.type, 16)}</div>}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: c.text, fontFamily: FONT }}>{n.actor || "System"}</span>
                          <span style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT }}>
                            {n.type === "mention" && "mentioned you in"}
                            {n.type === "comment" && "commented on"}
                            {n.type === "assignment" && "assigned you to"}
                            {n.type === "stalled" && "is waiting on you:"}
                          </span>
                          {task ? (
                            <span style={{ fontSize: 12, fontWeight: 600, color: c.linkText, background: c.linkBg, borderRadius: 4, padding: "1px 8px", fontFamily: FONT }}>
                              {task.title}
                            </span>
                          ) : (
                            <span style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, fontStyle: "italic" }}>deleted task</span>
                          )}
                          <span style={{ fontSize: 10, color: c.textMuted, fontFamily: FONT, marginLeft: "auto" }}>{timeAgo(n.created_at)}</span>
                        </div>
                        {n.body && (
                          <div style={{ fontSize: 13, color: c.textSecondary, fontFamily: FONT, marginTop: 4, lineHeight: 1.5 }}>
                            <RenderBody text={n.body} />
                          </div>
                        )}
                      </div>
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
