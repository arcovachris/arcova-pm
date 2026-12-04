import { FONT } from "../utils/constants";
import { useColors } from "../lib/theme.jsx";

// Icon paths (Feather-style, single path each)
const ICONS = {
  mystuff: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 3a4 4 0 110 8 4 4 0 010-8z",
  board: "M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z",
  timeline: "M3 3h2v18H3V3zm4 4h8v3H7V7zm0 5h12v3H7v-2zm0 5h6v3H7v-2z",
  hitlist: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
  meeting: "M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m-4-1h8M12 4a3 3 0 110 6 3 3 0 010-6z",
  notifications: "M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0",
  projects: "M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z",
  settings: "M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.49 7.49 0 00-.1-1.2l2-1.6-2-3.4-2.4.9a7.5 7.5 0 00-2.1-1.2L14.4 3h-4l-.4 2.5a7.5 7.5 0 00-2.1 1.2l-2.4-.9-2 3.4 2 1.6a7.5 7.5 0 000 2.4l-2 1.6 2 3.4 2.4-.9a7.5 7.5 0 002.1 1.2l.4 2.5h4l.4-2.5a7.5 7.5 0 002.1-1.2l2.4.9 2-3.4-2-1.6c.07-.4.1-.8.1-1.2z",
};

function FeatureIcon({ path, color }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

function FeatureCard({ icon, title, description, bullets, onClick, c, accent }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: c.bgCard,
        border: `1px solid ${c.border}`,
        borderRadius: 12,
        padding: 20,
        cursor: onClick ? "pointer" : "default",
        transition: "transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
      onMouseEnter={(e) => {
        if (!onClick) return;
        e.currentTarget.style.borderColor = accent;
        e.currentTarget.style.transform = "translateY(-2px)";
        e.currentTarget.style.boxShadow = `0 8px 24px rgba(0,0,0,0.08)`;
      }}
      onMouseLeave={(e) => {
        if (!onClick) return;
        e.currentTarget.style.borderColor = c.border;
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: `${accent}15`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <FeatureIcon path={icon} color={accent} />
        </div>
        <div style={{ fontSize: 15, fontWeight: 700, color: c.text, fontFamily: FONT }}>{title}</div>
      </div>
      <div style={{ fontSize: 13, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.55 }}>{description}</div>
      <ul style={{ margin: 0, paddingLeft: 18, color: c.textMuted, fontSize: 12, fontFamily: FONT, lineHeight: 1.7 }}>
        {bullets.map((b, i) => (
          <li key={i}>{b}</li>
        ))}
      </ul>
    </div>
  );
}

export default function GetStartedView({ user, onNavigate }) {
  const c = useColors();
  const firstName = user?.email?.split("@")[0]?.split(".")[0] || "there";
  const capitalized = firstName.charAt(0).toUpperCase() + firstName.slice(1);

  const features = [
    {
      id: "mystuff",
      icon: ICONS.mystuff,
      accent: "#3b82f6",
      title: "My Stuff",
      description: "Your personal dashboard — everything assigned to you in one view.",
      bullets: [
        "Calendar (week or month) showing your tasks on their due dates",
        "Priority, overdue, blocked, and in-progress sections",
        "AI assistant that can summarize your week or draft updates",
        "Add personal tasks that only you see",
      ],
    },
    {
      id: "board",
      icon: ICONS.board,
      accent: "#22c55e",
      title: "Board",
      description: "Kanban view of all project tasks, grouped by status.",
      bullets: [
        "Drag tasks between columns (Backlog, To Do, In Progress, In Review, Done)",
        "Click any card to open the full task editor",
        "Filter by owner, priority, or phase",
        "Add tasks directly into any column",
      ],
    },
    {
      id: "list",
      icon: ICONS.timeline,
      accent: "#f59e0b",
      title: "Timeline",
      description: "Full task list plus a Gantt-style view of the project schedule.",
      bullets: [
        "Reorder tasks, edit inline, or collapse by phase",
        "Drag Gantt bars to change start/due dates or resize duration",
        "Draw arrows between bars to create dependencies",
        "Export to PDF for status reports",
      ],
    },
    {
      id: "hitlist",
      icon: ICONS.hitlist,
      accent: "#ef4444",
      title: "Hit List",
      description: "What needs attention right now, across the whole project.",
      bullets: [
        "Overdue items, blocked tasks, and at-risk work up top",
        "Due this week / next week buckets",
        "Quick stats: total, active, done, overdue, blocked",
        "Click any task to jump straight into it",
      ],
    },
    {
      id: "transcript",
      icon: ICONS.meeting,
      accent: "#a855f7",
      title: "Meeting Notes",
      description: "Record a meeting or paste a transcript — AI pulls out the action items.",
      bullets: [
        "Record in-person meetings directly in the browser (or paste a transcript)",
        "AI extracts tasks, decisions, risks, and opportunities automatically",
        "Review and edit each extracted task before adding to the project",
        "Transcripts are stored per-project",
      ],
    },
    {
      id: "updates",
      icon: ICONS.notifications,
      accent: "#06b6d4",
      title: "Notifications",
      description: "Stay on top of what's happening across your tasks.",
      bullets: [
        "Get notified when you're @mentioned in a comment",
        "Alerts when a task is assigned to you",
        "Updates when someone comments on your tasks",
        "Unread count shows on the sidebar icon",
      ],
    },
    {
      id: "projects",
      icon: ICONS.projects,
      accent: "#14b8a6",
      title: "Projects & Sharing",
      description: "Spin up new client projects and share them with people outside the tool.",
      bullets: [
        "Create new projects from the sidebar dropdown or Projects page",
        "Choose Private (internal only) or Shareable (public read-only link)",
        "Copy or regenerate share links anytime — disabling revokes access instantly",
        "Grant per-user access from the Projects page",
      ],
    },
  ];

  const tips = [
    "Use @ in any comment to mention a teammate — they'll get notified.",
    "Projects are isolated — switching projects from the sidebar changes everything you see.",
    "Personal tasks (added from My Stuff) only show up for you.",
    "Shareable links are read-only and don't require a login — great for client updates. You can disable or regenerate them anytime.",
    "Admins grant project access from Settings → User Management and Projects → Access.",
    "Almost every field is editable — click into tables, bars, or cells to change values.",
  ];

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto" }}>
      {/* Hero */}
      <div
        style={{
          background: `linear-gradient(135deg, ${c.accentBlue || "#3b82f6"}, #8b5cf6)`,
          borderRadius: 16,
          padding: "32px 36px",
          color: "#fff",
          marginBottom: 28,
          boxShadow: "0 12px 32px rgba(59, 130, 246, 0.25)",
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.85, fontFamily: FONT, marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.08em" }}>
          Welcome{user?.email ? `, ${capitalized}` : ""}
        </div>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, fontFamily: FONT, marginBottom: 10, lineHeight: 1.2 }}>
          Get started with Arcova PM
        </h1>
        <div style={{ fontSize: 14, opacity: 0.92, fontFamily: FONT, lineHeight: 1.6, maxWidth: 640 }}>
          Arcova PM is our internal project management tool. Below are the core features and what you can do in each. Click any card to jump straight to that view.
        </div>
      </div>

      {/* Feature grid */}
      <div style={{ fontSize: 11, fontWeight: 700, color: c.textMuted, letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: FONT, marginBottom: 12 }}>
        Core features
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: 16,
          marginBottom: 36,
        }}
      >
        {features.map((f) => (
          <FeatureCard
            key={f.id}
            icon={f.icon}
            title={f.title}
            description={f.description}
            bullets={f.bullets}
            accent={f.accent}
            c={c}
            onClick={() => onNavigate?.(f.id)}
          />
        ))}
      </div>

      {/* Super user abilities */}
      <div style={{ fontSize: 11, fontWeight: 700, color: c.textMuted, letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: FONT, marginBottom: 12 }}>
        What you can do as a super user
      </div>
      <div
        style={{
          background: c.bgCard,
          border: `1px solid ${c.border}`,
          borderRadius: 12,
          padding: 24,
          marginBottom: 36,
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 6 }}>Create & edit tasks</div>
            <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.6 }}>Add tasks from any view, edit in place, change owners, priorities, dates, and dependencies.</div>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 6 }}>Move work forward</div>
            <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.6 }}>Drag tasks between statuses on the Board, drag Gantt bars to reschedule, and link dependencies on the Timeline.</div>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 6 }}>Comment & @mention</div>
            <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.6 }}>Discussions happen on each task. Type @ to mention someone — they get a notification.</div>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 6 }}>Process meeting transcripts</div>
            <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.6 }}>Record or upload a meeting — AI extracts tasks, decisions, and risks for you to approve.</div>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 6 }}>Plan personal work</div>
            <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.6 }}>Add personal tasks from My Stuff that show up only for you — not on the shared timeline.</div>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 6 }}>Create new projects</div>
            <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.6 }}>Spin up a new project from the sidebar dropdown. Pick Private for internal work or Shareable to hand out a public read-only link.</div>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 6 }}>Share outside the tool</div>
            <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.6 }}>Toggle any project public from the Projects page and copy the /shared/... URL. Anyone with the link can view tasks without signing in.</div>
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 6 }}>Customize your profile</div>
            <div style={{ fontSize: 12, color: c.textSecondary, fontFamily: FONT, lineHeight: 1.6 }}>Set your name, avatar, notification preferences, and toggle dark/light mode in Settings.</div>
          </div>
        </div>
      </div>

      {/* Tips */}
      <div style={{ fontSize: 11, fontWeight: 700, color: c.textMuted, letterSpacing: "0.08em", textTransform: "uppercase", fontFamily: FONT, marginBottom: 12 }}>
        Tips worth knowing
      </div>
      <div
        style={{
          background: c.bgCard,
          border: `1px solid ${c.border}`,
          borderRadius: 12,
          padding: "18px 24px",
          marginBottom: 36,
        }}
      >
        <ul style={{ margin: 0, paddingLeft: 18, color: c.textSecondary, fontSize: 13, fontFamily: FONT, lineHeight: 1.9 }}>
          {tips.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      </div>

      {/* CTA row */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
        <button
          onClick={() => onNavigate?.("mystuff")}
          style={{
            padding: "12px 24px",
            borderRadius: 10,
            border: "none",
            background: c.accentBlue || "#3b82f6",
            color: "#fff",
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: FONT,
          }}
        >
          Jump into My Stuff →
        </button>
        <button
          onClick={() => onNavigate?.("board")}
          style={{
            padding: "12px 24px",
            borderRadius: 10,
            border: `1px solid ${c.border}`,
            background: c.bgCard,
            color: c.text,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: FONT,
          }}
        >
          See the Board
        </button>
        <button
          onClick={() => onNavigate?.("settings")}
          style={{
            padding: "12px 24px",
            borderRadius: 10,
            border: `1px solid ${c.border}`,
            background: c.bgCard,
            color: c.text,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: FONT,
          }}
        >
          Set up your profile
        </button>
      </div>

      <div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, textAlign: "center", marginTop: 32, paddingTop: 20, borderTop: `1px solid ${c.borderSubtle || c.border}` }}>
        Questions or feedback? Reach out to Chris directly — this tool is built for the Arcova team.
      </div>
    </div>
  );
}
