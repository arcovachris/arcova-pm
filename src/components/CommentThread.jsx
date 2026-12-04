import { useState, useEffect, useRef, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { FONT } from "../utils/constants";
import { uid } from "../utils/helpers";
import { useColors } from "../lib/theme.jsx";
import { useProjectTeam } from "../lib/projectTeam";
import { notifyMentions, notifyCommentOnTask } from "../utils/notifications";

// Resolve logged-in user to a display name, preferring the project team's name format
function resolveAuthor(user, team) {
  if (!user) return "Unknown";
  const email = user.email || "";
  const name = user.user_metadata?.full_name || user.user_metadata?.name || "";
  // Try matching against the project's team list
  for (const t of team) {
    if (t === "Unassigned") continue;
    const last = t.split(". ")[1]?.toLowerCase() || t.toLowerCase();
    if (last && (email.toLowerCase().includes(last) || name.toLowerCase().includes(last))) return t;
  }
  return name || email.split("@")[0];
}

// Render body text with @mentions highlighted (any name that matches a team member)
function RenderBody({ text, team }) {
  const parts = text.split(/(@[\w. ]+)/g);
  return (
    <span>
      {parts.map((part, i) => {
        if (part.startsWith("@") && team.some((t) => part === `@${t}`)) {
          return <span key={i} style={{ color: "#3f7186", fontWeight: 600, background: "#e8f0f2", padding: "0 3px", borderRadius: 3 }}>{part}</span>;
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

function timeAgo(date) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function AvatarInitial({ name, size = 28 }) {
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

export default function CommentThread({ taskId, user, projectId, taskAssignee }) {
  const c = useColors();
  const { team } = useProjectTeam(projectId);
  const [comments, setComments] = useState([]);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mentionQuery, setMentionQuery] = useState(null);
  const [mentionIdx, setMentionIdx] = useState(0);
  const inputRef = useRef();
  const authorName = resolveAuthor(user, team);

  // Load comments
  useEffect(() => {
    if (!taskId) return;
    (async () => {
      const { data } = await supabase.from("comments").select("*").eq("task_id", taskId).order("created_at");
      setComments(data || []);
      setLoading(false);
    })();
  }, [taskId]);

  // @mention detection
  const handleInput = (e) => {
    const val = e.target.value;
    setBody(val);
    const cursor = e.target.selectionStart;
    const before = val.slice(0, cursor);
    const match = before.match(/@([\w. ]*)$/);
    if (match) {
      setMentionQuery(match[1]);
      setMentionIdx(0);
    } else {
      setMentionQuery(null);
    }
  };

  const filteredTeam = useMemo(() => {
    if (mentionQuery === null) return [];
    return team.filter((t) => t !== "Unassigned" && t.toLowerCase().includes(mentionQuery.toLowerCase()));
  }, [mentionQuery, team]);

  const insertMention = (name) => {
    const cursor = inputRef.current.selectionStart;
    const before = body.slice(0, cursor);
    const after = body.slice(cursor);
    const atIdx = before.lastIndexOf("@");
    const newBody = before.slice(0, atIdx) + `@${name} ` + after;
    setBody(newBody);
    setMentionQuery(null);
    setTimeout(() => {
      const pos = atIdx + name.length + 2;
      inputRef.current.focus();
      inputRef.current.setSelectionRange(pos, pos);
    }, 0);
  };

  const handleKeyDown = (e) => {
    if (mentionQuery !== null && filteredTeam.length > 0) {
      if (e.key === "ArrowDown") { e.preventDefault(); setMentionIdx((i) => Math.min(i + 1, filteredTeam.length - 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setMentionIdx((i) => Math.max(i - 1, 0)); }
      else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); insertMention(filteredTeam[mentionIdx]); }
      else if (e.key === "Escape") { setMentionQuery(null); }
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
  };

  const handleSubmit = async () => {
    if (!body.trim()) return;
    const comment = {
      id: uid(),
      task_id: taskId,
      project_id: projectId || null,
      author: authorName,
      body: body.trim(),
      reply_to: replyTo,
      created_at: new Date().toISOString(),
    };
    setComments((p) => [...p, comment]);
    setBody("");
    setReplyTo(null);
    setMentionQuery(null);
    await supabase.from("comments").insert(comment);
    // Fire notifications
    await notifyMentions({ body: comment.body, taskId, projectId, actor: authorName });
    if (taskAssignee) await notifyCommentOnTask({ assigneeName: taskAssignee, taskId, projectId, body: comment.body, actor: authorName });
  };

  // Organize: top-level + replies
  const topLevel = comments.filter((c) => !c.reply_to);
  const replies = comments.filter((c) => c.reply_to);
  const repliesFor = (id) => replies.filter((r) => r.reply_to === id);

  const replyTarget = replyTo ? comments.find((c) => c.id === replyTo) : null;

  if (loading) return <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, padding: "12px 0" }}>Loading comments...</div>;

  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.05em", fontFamily: FONT, marginBottom: 10 }}>
        Comments ({comments.length})
      </div>

      {/* Comment list */}
      <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
        {topLevel.length === 0 && (
          <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginBottom: 12 }}>No comments yet</div>
        )}
        {topLevel.map((cm) => (
          <div key={cm.id}>
            {/* Top-level comment */}
            <div style={{ display: "flex", gap: 10, padding: "8px 0", borderBottom: `1px solid ${c.borderSubtle}` }}>
              <AvatarInitial name={cm.author} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: c.text, fontFamily: FONT }}>{cm.author}</span>
                  <span style={{ fontSize: 10, color: c.textMuted, fontFamily: FONT }}>{timeAgo(cm.created_at)}</span>
                </div>
                <div style={{ fontSize: 13, color: c.textSecondary, fontFamily: FONT, marginTop: 2, lineHeight: 1.5 }}>
                  <RenderBody text={cm.body} team={team} />
                </div>
                <button
                  onClick={() => { setReplyTo(cm.id); inputRef.current?.focus(); }}
                  style={{ fontSize: 10, fontWeight: 600, color: c.textMuted, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, padding: "4px 0 0", marginTop: 2 }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "#3f7186")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = c.textMuted)}
                >
                  Reply
                </button>
              </div>
            </div>
            {/* Replies */}
            {repliesFor(cm.id).map((r) => (
              <div key={r.id} style={{ display: "flex", gap: 10, padding: "6px 0 6px 38px", borderBottom: `1px solid ${c.borderSubtle}`, borderLeft: `2px solid ${c.border}`, marginLeft: 14 }}>
                <AvatarInitial name={r.author} size={22} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: c.text, fontFamily: FONT }}>{r.author}</span>
                    <span style={{ fontSize: 10, color: c.textMuted, fontFamily: FONT }}>{timeAgo(r.created_at)}</span>
                  </div>
                  <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, marginTop: 1, lineHeight: 1.4 }}>
                    <RenderBody text={r.body} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Reply indicator */}
      {replyTarget && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", background: c.bgCardHover, borderRadius: "8px 8px 0 0", marginTop: 10, border: `1px solid ${c.border}`, borderBottom: "none" }}>
          <span style={{ fontSize: 11, color: c.textSecondary, fontFamily: FONT }}>Replying to <strong>{replyTarget.author}</strong></span>
          <button onClick={() => setReplyTo(null)} style={{ background: "none", border: "none", color: c.textMuted, cursor: "pointer", fontSize: 14, marginLeft: "auto" }}>&times;</button>
        </div>
      )}

      {/* Input */}
      <div style={{ position: "relative", marginTop: replyTarget ? 0 : 10 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          <div style={{ flex: 1, position: "relative" }}>
            <textarea
              ref={inputRef}
              value={body}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              placeholder="Add a comment... (@ to mention)"
              rows={2}
              style={{
                width: "100%", padding: "8px 10px", border: `1px solid ${c.border}`, background: c.bgInput, color: c.text,
                borderRadius: replyTarget ? "0 0 8px 8px" : 8,
                fontSize: 12, fontFamily: FONT, resize: "none", boxSizing: "border-box",
                outline: "none",
              }}
              onFocus={(e) => (e.currentTarget.style.borderColor = "#3f7186")}
              onBlur={(e) => (e.currentTarget.style.borderColor = c.border)}
            />
            {/* @mention picker */}
            {mentionQuery !== null && filteredTeam.length > 0 && (
              <div style={{
                position: "absolute", bottom: "100%", left: 0, marginBottom: 4,
                background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 8,
                boxShadow: "0 8px 24px rgba(0,0,0,0.12)", overflow: "hidden", zIndex: 10, minWidth: 180,
              }}>
                {filteredTeam.map((name, i) => (
                  <div
                    key={name}
                    onClick={() => insertMention(name)}
                    style={{
                      padding: "7px 12px", fontSize: 12, fontFamily: FONT, cursor: "pointer",
                      display: "flex", alignItems: "center", gap: 8,
                      background: i === mentionIdx ? "#e8f0f2" : "transparent",
                      color: c.text,
                    }}
                    onMouseEnter={() => setMentionIdx(i)}
                  >
                    <AvatarInitial name={name} size={20} />
                    {name}
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={handleSubmit}
            disabled={!body.trim()}
            style={{
              padding: "8px 14px", borderRadius: 8, border: "none",
              background: body.trim() ? c.accent : c.border,
              color: "#fff", fontSize: 12, fontWeight: 600, cursor: body.trim() ? "pointer" : "not-allowed",
              fontFamily: FONT, flexShrink: 0, marginBottom: 1,
            }}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
