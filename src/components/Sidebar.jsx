import { useState } from "react";
import { FONT } from "../utils/constants";
import { useTheme, useColors } from "../lib/theme.jsx";

const NAV_ITEMS = [
  { id: "get-started", label: "Get Started", icon: "M12 2a10 10 0 100 20 10 10 0 000-20zm-2 6l6 4-6 4V8z" },
  { id: "mystuff", label: "My Stuff", icon: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 3a4 4 0 110 8 4 4 0 010-8z" },
  { id: "board", label: "Board", icon: "M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" },
  { id: "list", label: "Timeline", icon: "M3 3h2v18H3V3zm4 4h8v3H7V7zm0 5h12v3H7v-2zm0 5h6v3H7v-2z" },
  { id: "hitlist", label: "Hit List", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" },
  { id: "transcript", label: "Meeting Notes", icon: "M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m-4-1h8M12 4a3 3 0 110 6 3 3 0 010-6z" },
  { id: "updates", label: "Notifications", icon: "M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" },
];

const EXPANDED_W = 240;
const COLLAPSED_W = 56;

function NavIcon({ path, active }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={active ? "#fff" : "#94a3b8"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

export default function Sidebar({ view, onNavigate, user, onSignOut, collapsed, onToggle, projects, activeProjectId, onProjectChange, onCreateProject, unreadNotifCount = 0, userRole }) {
  const canCreateProjects = userRole === "admin" || userRole === "super_user";
  const [projDropdownOpen, setProjDropdownOpen] = useState(false);
  const { dark, toggle: toggleTheme } = useTheme();
  const c = useColors();
  const w = collapsed ? COLLAPSED_W : EXPANDED_W;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: w,
        height: "100vh",
        background: c.bgSidebar,
        display: "flex",
        flexDirection: "column",
        fontFamily: FONT,
        zIndex: 100,
        overflowY: "auto",
        overflowX: "hidden",
        transition: "width 0.2s ease",
      }}
    >
      {/* Branding + collapse toggle */}
      <div style={{ padding: collapsed ? "20px 0" : "24px 20px 20px", display: "flex", alignItems: "center", justifyContent: collapsed ? "center" : "space-between" }}>
        {!collapsed && (
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: "#fff", letterSpacing: "-0.02em" }}>Arcova PM</div>
          </div>
        )}
        <button
          onClick={onToggle}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          style={{
            background: "none", border: "none", cursor: "pointer", color: "#64748b",
            padding: 4, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#94a3b8")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#64748b")}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {collapsed
              ? <><path d="M13 17l5-5-5-5" /><path d="M6 17l5-5-5-5" /></>
              : <><path d="M11 17l-5-5 5-5" /><path d="M18 17l-5-5 5-5" /></>
            }
          </svg>
        </button>
      </div>

      {/* Project switcher */}
      {!collapsed && projects && projects.length > 0 && (
        <div style={{ padding: "0 10px 10px", position: "relative" }}>
          <div
            onClick={() => setProjDropdownOpen((p) => !p)}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderRadius: 8, background: "#1e293b", cursor: "pointer", border: "1px solid #334155" }}
            onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#475569")}
            onMouseLeave={(e) => (e.currentTarget.style.borderColor = "#334155")}
          >
            <div style={{ overflow: "hidden" }}>
              <div style={{ fontSize: 11, color: "#94a3b8", fontFamily: FONT }}>Project</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: activeProjectId ? "#fff" : "#94a3b8", fontFamily: FONT, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontStyle: activeProjectId ? "normal" : "italic" }}>
                {projects.find((p) => p.id === activeProjectId)?.name || (canCreateProjects ? "Select or create a project" : "Select a project")}
              </div>
            </div>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" style={{ flexShrink: 0, transform: projDropdownOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}><path d="M6 9l6 6 6-6" /></svg>
          </div>
          {projDropdownOpen && (
            <div style={{ position: "absolute", left: 10, right: 10, top: "100%", marginTop: 4, background: "#1e293b", border: "1px solid #334155", borderRadius: 8, boxShadow: "0 8px 24px rgba(0,0,0,0.3)", zIndex: 20, overflow: "hidden" }}>
              {projects.map((p) => (
                <div key={p.id} onClick={() => { onProjectChange(p.id); setProjDropdownOpen(false); }}
                  style={{ padding: "8px 12px", fontSize: 12, fontFamily: FONT, color: p.id === activeProjectId ? "#fff" : "#94a3b8", fontWeight: p.id === activeProjectId ? 600 : 400, background: p.id === activeProjectId ? "#334155" : "transparent", cursor: "pointer" }}
                  onMouseEnter={(e) => { if (p.id !== activeProjectId) e.currentTarget.style.background = "#334155"; }}
                  onMouseLeave={(e) => { if (p.id !== activeProjectId) e.currentTarget.style.background = "transparent"; }}>
                  {p.name}
                </div>
              ))}
              <div style={{ borderTop: "1px solid #334155" }}>
                {canCreateProjects && (
                  <div onClick={() => { setProjDropdownOpen(false); if (onCreateProject) onCreateProject(); }}
                    style={{ padding: "8px 12px", fontSize: 12, fontFamily: FONT, color: "#6366f1", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#334155")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                    Create New Project
                  </div>
                )}
                <div onClick={() => { setProjDropdownOpen(false); onNavigate("projects"); }}
                  style={{ padding: "8px 12px", fontSize: 12, fontFamily: FONT, color: "#94a3b8", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#334155")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" /></svg>
                  Manage Projects
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Nav items */}
      <div style={{ padding: collapsed ? "0 6px" : "0 10px", display: "flex", flexDirection: "column", gap: 2 }}>
        {NAV_ITEMS.map((item) => {
          const active = view === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              title={collapsed ? item.label : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: collapsed ? "9px 0" : "9px 12px",
                justifyContent: collapsed ? "center" : "flex-start",
                borderRadius: 8,
                border: "none",
                background: active ? "#1e293b" : "transparent",
                color: active ? "#fff" : "#94a3b8",
                fontSize: 13,
                fontWeight: active ? 600 : 500,
                cursor: "pointer",
                fontFamily: FONT,
                textAlign: "left",
                width: "100%",
                transition: "background 0.12s",
                whiteSpace: "nowrap",
                overflow: "hidden",
              }}
              onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = "#1e293b80"; }}
              onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
            >
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <NavIcon path={item.icon} active={active} />
                {item.id === "updates" && unreadNotifCount > 0 && collapsed && (
                  <span style={{ position: "absolute", top: -4, right: -6, background: "#ef4444", color: "#fff", fontSize: 8, fontWeight: 700, minWidth: 14, height: 14, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 3px" }}>
                    {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                  </span>
                )}
              </div>
              {!collapsed && (
                <>
                  {item.label}
                  {item.id === "updates" && unreadNotifCount > 0 && (
                    <span style={{ marginLeft: "auto", background: "#ef4444", color: "#fff", fontSize: 10, fontWeight: 700, minWidth: 18, height: 18, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 5px" }}>
                      {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Bottom section */}
      <div style={{ padding: collapsed ? "16px 6px 20px" : "16px 14px 20px", borderTop: `1px solid ${c.border}` }}>
        {!collapsed && (
          <div
            style={{
              fontSize: 12, color: "#94a3b8", padding: "6px 8px",
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: 4,
            }}
          >
            {user?.email}
          </div>
        )}
        <button
          onClick={() => onNavigate("settings")}
          title={collapsed ? "Settings" : undefined}
          style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: collapsed ? "8px 0" : "8px 8px",
            justifyContent: collapsed ? "center" : "flex-start",
            borderRadius: 6, border: "none", background: "transparent",
            color: "#64748b", fontSize: 12, fontWeight: 500, cursor: "pointer",
            fontFamily: FONT, width: "100%", textAlign: "left",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#94a3b8")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#64748b")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
          {!collapsed && "Settings"}
        </button>
        <button
          onClick={toggleTheme}
          title={collapsed ? (dark ? "Light mode" : "Dark mode") : undefined}
          style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: collapsed ? "8px 0" : "8px 8px",
            justifyContent: collapsed ? "center" : "flex-start",
            borderRadius: 6, border: "none", background: "transparent",
            color: "#64748b", fontSize: 12, fontWeight: 500, cursor: "pointer",
            fontFamily: FONT, width: "100%", textAlign: "left",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#94a3b8")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#64748b")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {dark
              ? <><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></>
              : <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
            }
          </svg>
          {!collapsed && (dark ? "Light Mode" : "Dark Mode")}
        </button>
        <button
          onClick={onSignOut}
          title={collapsed ? "Sign out" : undefined}
          style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: collapsed ? "8px 0" : "8px 8px",
            justifyContent: collapsed ? "center" : "flex-start",
            borderRadius: 6, border: "none", background: "transparent",
            color: "#64748b", fontSize: 12, fontWeight: 500, cursor: "pointer",
            fontFamily: FONT, width: "100%", textAlign: "left",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#94a3b8")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#64748b")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          {!collapsed && "Sign out"}
        </button>
      </div>
    </div>
  );
}

export { EXPANDED_W, COLLAPSED_W };
