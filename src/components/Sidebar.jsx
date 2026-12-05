import { useState, Fragment } from "react";
import { FONT } from "../utils/constants";
import { useTheme, useColors } from "../lib/theme.jsx";

const NAV_ITEMS = [
  { id: "mystuff", label: "My Stuff", icon: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 3a4 4 0 110 8 4 4 0 010-8z" },
  { id: "hitlist", label: "Hit List", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" },
  { id: "board", label: "Board", icon: "M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" },
  { id: "sprints", label: "Sprints", icon: "M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zm4 10l2 2 4-4" },
  { id: "projects", label: "Projects", icon: "M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" },
  { id: "workflows", label: "Workflows", icon: "M6 3v6m0 0a3 3 0 100 6 3 3 0 000-6zm0 6v3a3 3 0 003 3h3m6-3a3 3 0 100 6 3 3 0 000-6zm0-6V9a3 3 0 00-3-3h-3" },
  { id: "proofs", label: "Proofs", icon: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M9 15l2 2 4-4" },
  { id: "intake", label: "Intake Forms", icon: "M9 3h6a1 1 0 011 1v1h2a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h2V4a1 1 0 011-1zM8 11h8M8 15h5" },
  { id: "library", label: "Content Library", icon: "M4 19.5A2.5 2.5 0 016.5 17H20M4 19.5A2.5 2.5 0 006.5 22H20V2H6.5A2.5 2.5 0 004 4.5v15zM9 7h7M9 11h5" },
  { id: "make", label: "Make Studio", icon: "M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z" },
  { id: "updates", label: "Notifications", icon: "M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" },
];

const SECTIONS = [
  { label: "Work", ids: ["mystuff", "hitlist", "sprints", "board"] },
  { label: "Manage", ids: ["projects", "workflows", "proofs", "intake", "updates"] },
  { label: "Library", ids: ["library", "make"] },
];

// Content Library sub-pages shown under the nav item while the library is open.
// ids match the library page's own views (content-library/content-library-prototype.html).
const LIBRARY_PAGES = [
  { id: "all", label: "All assets" },
  { id: "new", label: "New this week" },
  { id: "popular", label: "Most popular" },
  { id: "collections", label: "Collections" },
  { id: "selections", label: "My selections" },
  { id: "mycolls", label: "My collections" },
  { id: "favorites", label: "Favorites" },
  { id: "recent", label: "Recently viewed" },
];

const GET_STARTED_ICON = "M12 2a10 10 0 100 20 10 10 0 000-20zm-2 6l6 4-6 4V8z";

const EXPANDED_W = 272;
const COLLAPSED_W = 56;

const GEAR = "M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z";

function NavIcon({ path, color }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

export default function Sidebar({ view, onNavigate, user, onSignOut, collapsed, onToggle, projects, activeProjectId, onProjectChange, onCreateProject, unreadNotifCount = 0, userRole, libraryPage, onLibraryNavigate }) {
  const canCreateProjects = userRole === "admin" || userRole === "super_user";
  const [projDropdownOpen, setProjDropdownOpen] = useState(false);
  const [closedSections, setClosedSections] = useState({});
  const [logoOk, setLogoOk] = useState(true);
  const { dark, toggle: toggleTheme } = useTheme();
  const c = useColors();
  const w = collapsed ? COLLAPSED_W : EXPANDED_W;

  const footerBtn = (collapsedNow) => ({
    display: "flex", alignItems: "center", gap: 10,
    padding: collapsedNow ? "8px 0" : "8px 8px",
    justifyContent: collapsedNow ? "center" : "flex-start",
    borderRadius: 6, border: "none", background: "transparent",
    color: c.sidebarMuted, fontSize: 12.5, fontWeight: 400, cursor: "pointer",
    fontFamily: FONT, width: "100%", textAlign: "left",
  });
  const hoverOn = (e) => (e.currentTarget.style.color = c.sidebarText);
  const hoverOff = (e) => (e.currentTarget.style.color = c.sidebarMuted);

  return (
    <div
      style={{
        position: "fixed", top: 0, left: 0, width: w, height: "100vh",
        background: c.bgSidebar, borderRight: `1px solid ${c.sidebarBorder}`,
        display: "flex", flexDirection: "column", fontFamily: FONT, zIndex: 100,
        overflowY: "auto", overflowX: "hidden", transition: "width 0.2s ease",
      }}
    >
      {/* Branding + collapse toggle */}
      <div style={{ padding: collapsed ? "20px 0" : "22px 18px 18px 22px", display: "flex", alignItems: "center", justifyContent: collapsed ? "center" : "space-between" }}>
        {!collapsed && (
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {logoOk && (
              <>
                <img src={dark ? "/brand/logo-light.svg" : "/brand/logo.svg"} alt="Logo" height="23" onError={() => setLogoOk(false)} style={{ height: 23, width: "auto", display: "block" }} />
                <span style={{ width: 1, height: 18, background: c.sidebarBorder }} />
              </>
            )}
            <span style={{ fontFamily: FONT, fontSize: 11, fontWeight: 500, color: c.sidebarMuted, letterSpacing: "0.14em", whiteSpace: "nowrap" }}>PROJECT HQ</span>
          </div>
        )}
        <button
          onClick={onToggle}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          style={{ background: c.bgCard, border: `1px solid ${c.sidebarBorder}`, cursor: "pointer", color: c.sidebarMuted, width: 22, height: 22, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}
          onMouseEnter={hoverOn}
          onMouseLeave={hoverOff}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            {collapsed ? <path d="M9 6l6 6-6 6" /> : <path d="M15 6l-6 6 6 6" />}
          </svg>
        </button>
      </div>

      {/* Project switcher */}
      {!collapsed && projects && projects.length > 0 && (
        <div style={{ padding: "0 12px 12px", position: "relative" }}>
          <div
            onClick={() => setProjDropdownOpen((p) => !p)}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderRadius: 8, background: c.bgCard, cursor: "pointer", border: `1px solid ${c.sidebarBorder}` }}
            onMouseEnter={(e) => (e.currentTarget.style.borderColor = c.sidebarMuted)}
            onMouseLeave={(e) => (e.currentTarget.style.borderColor = c.sidebarBorder)}
          >
            <div style={{ overflow: "hidden" }}>
              <div style={{ fontSize: 10, color: c.sidebarMuted, fontFamily: FONT, letterSpacing: "0.12em", textTransform: "uppercase" }}>Project</div>
              <div style={{ fontSize: 13, fontWeight: 500, color: activeProjectId ? c.sidebarText : c.sidebarMuted, fontFamily: FONT, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontStyle: activeProjectId ? "normal" : "italic" }}>
                {projects.find((p) => p.id === activeProjectId)?.name || (canCreateProjects ? "Select or create a project" : "Select a project")}
              </div>
            </div>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={c.sidebarMuted} strokeWidth="2" style={{ flexShrink: 0, transform: projDropdownOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}><path d="M6 9l6 6 6-6" /></svg>
          </div>
          {projDropdownOpen && (
            <div style={{ position: "absolute", left: 12, right: 12, top: "100%", marginTop: 4, background: c.bgCard, border: `1px solid ${c.sidebarBorder}`, borderRadius: 8, boxShadow: "0 8px 24px rgba(40,30,10,0.12)", zIndex: 20, overflow: "hidden" }}>
              {projects.map((p) => (
                <div key={p.id} onClick={() => { onProjectChange(p.id); setProjDropdownOpen(false); }}
                  style={{ padding: "8px 12px", fontSize: 12.5, fontFamily: FONT, color: p.id === activeProjectId ? c.sidebarText : c.sidebarMuted, fontWeight: p.id === activeProjectId ? 500 : 400, background: p.id === activeProjectId ? c.sidebarHoverBg : "transparent", cursor: "pointer" }}
                  onMouseEnter={(e) => { if (p.id !== activeProjectId) e.currentTarget.style.background = c.sidebarHoverBg; }}
                  onMouseLeave={(e) => { if (p.id !== activeProjectId) e.currentTarget.style.background = "transparent"; }}>
                  {p.name}
                </div>
              ))}
              <div style={{ borderTop: `1px solid ${c.sidebarBorder}` }}>
                {canCreateProjects && (
                  <div onClick={() => { setProjDropdownOpen(false); if (onCreateProject) onCreateProject(); }}
                    style={{ padding: "8px 12px", fontSize: 12.5, fontFamily: FONT, color: c.accent, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = c.sidebarHoverBg)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                    Create New Project
                  </div>
                )}
                <div onClick={() => { setProjDropdownOpen(false); onNavigate("projects"); }}
                  style={{ padding: "8px 12px", fontSize: 12.5, fontFamily: FONT, color: c.sidebarMuted, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = c.sidebarHoverBg)}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d={GEAR} /></svg>
                  Manage Projects
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Nav sections */}
      <div style={{ padding: collapsed ? "6px 6px 0" : "6px 12px 0", display: "flex", flexDirection: "column", gap: collapsed ? 2 : 14 }}>
        {SECTIONS.map((sec) => {
          const isClosed = !collapsed && closedSections[sec.label];
          return (
            <div key={sec.label} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {!collapsed && (
                <button
                  onClick={() => setClosedSections((p) => ({ ...p, [sec.label]: !p[sec.label] }))}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "none", border: "none", cursor: "pointer", padding: "4px 10px 6px", fontFamily: FONT, fontSize: 11, fontWeight: 500, letterSpacing: "0.16em", textTransform: "uppercase", color: c.sidebarMuted }}
                >
                  {sec.label}
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: isClosed ? "rotate(-90deg)" : "none", transition: "transform 0.15s" }}><path d="M6 9l6 6 6-6" /></svg>
                </button>
              )}
              {!isClosed && sec.ids.map((id) => {
                const item = NAV_ITEMS.find((n) => n.id === id);
                const active = view === item.id;
                return (
                  <Fragment key={item.id}>
                  <button
                    onClick={() => onNavigate(item.id)}
                    title={collapsed ? item.label : undefined}
                    style={{
                      display: "flex", alignItems: "center", gap: 12,
                      padding: collapsed ? "9px 0" : "9px 12px",
                      justifyContent: collapsed ? "center" : "flex-start",
                      borderRadius: 8,
                      border: `1px solid ${active ? c.sidebarActiveBorder : "transparent"}`,
                      background: active ? c.sidebarActiveBg : "transparent",
                      boxShadow: active ? "0 1px 2px rgba(60,45,20,0.05)" : "none",
                      color: active ? c.sidebarText : c.sidebarMuted,
                      fontSize: 13.5, fontWeight: active ? 500 : 400,
                      cursor: "pointer", fontFamily: FONT, textAlign: "left", width: "100%",
                      transition: "background 0.12s", whiteSpace: "nowrap", overflow: "hidden",
                    }}
                    onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = c.sidebarHoverBg; }}
                    onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
                  >
                    <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                      <NavIcon path={item.icon} color={active ? c.sidebarText : c.sidebarMuted} />
                      {item.id === "updates" && unreadNotifCount > 0 && collapsed && (
                        <span style={{ position: "absolute", top: -4, right: -6, background: c.accentRed, color: "#fff", fontSize: 8, fontWeight: 700, minWidth: 14, height: 14, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 3px" }}>
                          {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                        </span>
                      )}
                    </div>
                    {!collapsed && (
                      <>
                        {item.label}
                        {item.id === "updates" && unreadNotifCount > 0 && (
                          <span style={{ marginLeft: "auto", background: c.accentRed, color: "#fff", fontSize: 10, fontWeight: 700, minWidth: 18, height: 18, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 5px" }}>
                            {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                  {item.id === "library" && active && !collapsed && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 1, margin: "2px 0 4px 21px", paddingLeft: 12, borderLeft: `1px solid ${c.sidebarBorder}` }}>
                      {LIBRARY_PAGES.map((p) => {
                        const on = libraryPage === p.id;
                        return (
                          <button key={p.id} onClick={() => onLibraryNavigate && onLibraryNavigate(p.id)}
                            style={{ display: "block", textAlign: "left", width: "100%", padding: "6px 10px", borderRadius: 6, border: "none", background: on ? c.sidebarActiveBg : "transparent", color: on ? c.sidebarText : c.sidebarMuted, fontSize: 13, fontWeight: on ? 500 : 400, fontFamily: FONT, cursor: "pointer", whiteSpace: "nowrap" }}
                            onMouseEnter={(e) => { if (!on) e.currentTarget.style.background = c.sidebarHoverBg; }}
                            onMouseLeave={(e) => { if (!on) e.currentTarget.style.background = "transparent"; }}>
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  </Fragment>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Bottom section */}
      <div style={{ padding: collapsed ? "16px 6px 20px" : "16px 14px 20px", borderTop: `1px solid ${c.sidebarBorder}` }}>
        {!collapsed && (
          <div style={{ fontSize: 12, color: c.sidebarMuted, padding: "6px 8px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: 4 }}>
            {user?.email}
          </div>
        )}
        <button onClick={() => onNavigate("get-started")} title={collapsed ? "Get Started" : undefined} style={{ ...footerBtn(collapsed), color: view === "get-started" ? c.sidebarText : c.sidebarMuted }} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={GET_STARTED_ICON} /></svg>
          {!collapsed && "Get Started"}
        </button>
        <button onClick={() => onNavigate("settings")} title={collapsed ? "Settings" : undefined} style={footerBtn(collapsed)} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d={GEAR} />
          </svg>
          {!collapsed && "Settings"}
        </button>
        <button onClick={toggleTheme} title={collapsed ? (dark ? "Light mode" : "Dark mode") : undefined} style={footerBtn(collapsed)} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {dark
              ? <><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></>
              : <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
            }
          </svg>
          {!collapsed && (dark ? "Light Mode" : "Dark Mode")}
        </button>
        <button onClick={onSignOut} title={collapsed ? "Sign out" : undefined} style={footerBtn(collapsed)} onMouseEnter={hoverOn} onMouseLeave={hoverOff}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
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
