import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { PHASES, FONT } from "../utils/constants";
import { uid } from "../utils/helpers";
import { getTaskRisks } from "../utils/risks";
import { useColors } from "../lib/theme.jsx";
import { notifyAssignment } from "../utils/notifications";
import { fromDb, toDb } from "../lib/taskMapper";
import { checkStalledReminders } from "../utils/reminders";
import KanbanView from "./KanbanView";
import TaskModal from "./TaskModal";
import HitListView from "./HitListView";
import AdminView from "./AdminView";
import WorkflowsView from "./WorkflowsView";
import NotificationsView from "./NotificationsView";
import MyStuffView from "./MyStuffView";
import GetStartedView from "./GetStartedView";
import Sidebar, { EXPANDED_W, COLLAPSED_W } from "./Sidebar";
import ProjectsView, { CreateProjectModal } from "./ProjectsView";
import SettingsView from "./SettingsView";
import ProofsView from "./proofing/ProofsView";
import ProjectPage from "./ProjectPage";
import SprintsView from "./SprintsView";
import IntakeFormsView from "./intake/IntakeFormsView";
import LibraryView from "./LibraryView";
import MakeStudioView from "./make/MakeStudioView";
import { ProofLinkContext } from "../lib/proofLinks.jsx";

export default function Board({ user, onSignOut }) {
  const c = useColors();
  const [tasks, setTasks] = useState([]);
  const [view, setView] = useState("mystuff");
  const [intakeVisit, setIntakeVisit] = useState(0);
  const [libraryTarget, setLibraryTarget] = useState({ page: "home", n: 0 }); // page the sidebar asked the library to open
  const [libraryPage, setLibraryPage] = useState("home"); // page the library is showing (reported back by it)
  const [mode, setMode] = useState("user"); // 'user' | 'admin'
  const [modal, setModal] = useState(null);
  const [proofFocus, setProofFocus] = useState(null);
  const [pendingNewTaskId, setPendingNewTaskId] = useState(null);
  const [defSt, setDefSt] = useState("Not Started");
  const [loaded, setLoaded] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [userRole, setUserRole] = useState(null); // 'admin' | 'super_user' | 'guest'
  const [accessibleProjectIds, setAccessibleProjectIds] = useState(new Set());
  const [accessLoaded, setAccessLoaded] = useState(false);

  // Projects — Chrome-style tabs
  const [projects, setProjects] = useState([]);
  const [openProjectIds, setOpenProjectIds] = useState([]); // ordered tab list
  const [activeProjectId, setActiveProjectId] = useState(null); // focused tab
  const [showCreateProject, setShowCreateProject] = useState(false);

  // Open or focus a project tab (dedup — no duplicate tabs)
  const openProject = useCallback((id) => {
    setOpenProjectIds((prev) => prev.includes(id) ? prev : [...prev, id]);
    setActiveProjectId(id);
  }, []);

  // Close a project tab
  const closeProject = useCallback((id) => {
    setOpenProjectIds((prev) => {
      const next = prev.filter((pid) => pid !== id);
      // If we closed the active tab, switch to nearest neighbor
      setActiveProjectId((current) => {
        if (current !== id) return current;
        if (next.length === 0) return null;
        const oldIdx = prev.indexOf(id);
        return next[Math.min(oldIdx, next.length - 1)];
      });
      return next;
    });
  }, []);

  // Load user's role and accessible projects
  useEffect(() => {
    if (!user?.email) return;
    (async () => {
      const { data: tm } = await supabase.from("team_members").select("role").eq("email", user.email).maybeSingle();
      setUserRole(tm?.role || "guest");
      const { data: access } = await supabase.from("project_access").select("project_id").eq("user_email", user.email);
      setAccessibleProjectIds(new Set((access || []).map((a) => a.project_id)));
      setAccessLoaded(true);
    })();
  }, [user?.email]);

  // Poll unread notifications count for this user
  useEffect(() => {
    if (!user?.email) return;
    const load = async () => {
      const { count } = await supabase.from("notifications").select("*", { count: "exact", head: true }).eq("user_email", user.email).eq("read", false);
      setUnreadNotifCount(count || 0);
    };
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [user?.email, view]);

  // Load projects then tasks (after access is loaded)
  useEffect(() => {
    if (!accessLoaded) return;
    (async () => {
      // Load projects, filtered to those the user has access to (admins see all)
      const { data: projData } = await supabase.from("projects").select("*").eq("status", "active").order("created_at");
      const allProjs = projData || [];
      const isAdmin = userRole === "admin";
      const projs = isAdmin ? allProjs : allProjs.filter((p) => accessibleProjectIds.has(p.id));
      setProjects(projs);
      // Do NOT auto-select a project — users land on My Stuff with no project focused.
      // They pick one from the sidebar dropdown or by clicking into a task.

      // Load all tasks
      const { data, error } = await supabase.from("tasks").select("*");
      if (error) {
        console.error("Failed to load tasks:", error);
        setTasks([]);
      } else {
        setTasks((data || []).map(fromDb));
      }
      setLoaded(true);
    })();
  }, [accessLoaded, userRole, accessibleProjectIds]);

  const isGuest = userRole === "guest";
  // Admin tab: real admins, plus the local-dev bypass user so the view can be built without a login
  const canSeeAdmin = userRole === "admin" || user?.id === "dev-user";

  // Once per session, remind the user about their own stalled tasks (in-app notification)
  const [remindersChecked, setRemindersChecked] = useState(false);
  useEffect(() => {
    if (!loaded || remindersChecked || !user?.email) return;
    setRemindersChecked(true);
    const myName = user.user_metadata?.full_name || user.user_metadata?.name || user.email.split("@")[0];
    checkStalledReminders({ tasks, myName, user }).then((n) => { if (n > 0) setUnreadNotifCount((c) => c + n); });
  }, [loaded, remindersChecked, tasks, user]);

  const save = useCallback(async (t) => {
    if (isGuest) return;
    let prevAssignee = null;
    setTasks((p) => {
      const i = p.findIndex((x) => x.id === t.id);
      const stamped = { ...t, updated: new Date().toISOString() };
      if (i >= 0) { prevAssignee = p[i].owner; const n = [...p]; n[i] = stamped; return n; }
      return [...p, stamped];
    });
    setModal(null);
    setPendingNewTaskId(null);
    const { error } = await supabase.from("tasks").upsert(toDb(t, activeProjectId));
    if (error) console.error("Failed to save task:", error);
    // Trigger assignment notification if assignee changed or newly set
    if (t.owner && t.owner !== "Unassigned" && t.owner !== prevAssignee) {
      const actor = user?.email ? (user.user_metadata?.full_name || user.email.split("@")[0]) : null;
      notifyAssignment({ assigneeName: t.owner, taskId: t.id, projectId: activeProjectId, taskTitle: t.title, actor });
    }
  }, [activeProjectId, user]);

  const del = useCallback(async (id) => {
    if (isGuest) return;
    setTasks((p) => p.filter((t) => t.id !== id));
    setModal(null);
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) console.error("Failed to delete task:", error);
  }, [isGuest]);

  const changeStatus = useCallback(async (id, ns) => {
    if (isGuest) return;
    setTasks((p) => p.map((t) => (t.id === id ? { ...t, status: ns, updated: new Date().toISOString() } : t)));
    const { error } = await supabase.from("tasks").update({ status: ns, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) console.error("Failed to update status:", error);
  }, [isGuest]);

  const updateTask = useCallback(async (t) => {
    if (isGuest) return;
    setTasks((p) => p.map((x) => (x.id === t.id ? t : x)));
    const { error } = await supabase.from("tasks").upsert(toDb(t, activeProjectId));
    if (error) console.error("Failed to update task:", error);
  }, [activeProjectId, isGuest]);

  const addTasks = useCallback(async (newTasks) => {
    if (isGuest) return;
    const tagged = newTasks.map((t) => ({ ...t, project_id: activeProjectId }));
    setTasks((p) => [...p, ...tagged]);
    const rows = tagged.map((t) => toDb(t, activeProjectId));
    const { error } = await supabase.from("tasks").upsert(rows);
    if (error) console.error("Failed to add tasks:", error);
  }, [activeProjectId, isGuest]);

  const reorderTask = useCallback((fromId, toId) => {
    if (isGuest) return;
    setTasks((p) => {
      const arr = [...p];
      const fromIdx = arr.findIndex((t) => t.id === fromId);
      const toIdx = arr.findIndex((t) => t.id === toId);
      if (fromIdx < 0 || toIdx < 0) return p;
      const [moved] = arr.splice(fromIdx, 1);
      arr.splice(toIdx, 0, moved);
      return arr;
    });
  }, [isGuest]);

  const addTaskAt = useCallback(async (refId, position) => {
    if (isGuest) return;
    const newTask = {
      id: uid(), title: "", owner: "Unassigned", status: "Not Started", priority: "Normal",
      phase: "Unphased", start: "", due: "", notes: "",
      created: new Date().toISOString().slice(0, 10), deps: "", project_id: activeProjectId,
    };
    setTasks((p) => {
      const arr = [...p];
      const idx = arr.findIndex((t) => t.id === refId);
      if (idx < 0) return [...p, newTask];
      arr.splice(position === "above" ? idx : idx + 1, 0, newTask);
      return arr;
    });
    setPendingNewTaskId(newTask.id);
    setModal(newTask);
  }, [activeProjectId, isGuest]);

  const deleteTask = useCallback(async (id) => {
    if (isGuest) return;
    setTasks((p) => p.filter((t) => t.id !== id));
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) console.error("Failed to delete task:", error);
  }, [isGuest]);

  // Filter to tasks in projects the user can see (when no project is active, My Stuff pulls from ALL accessible projects)
  const accessibleIds = new Set(projects.map((p) => p.id));
  const projectTasks = activeProjectId
    ? tasks.filter((t) => t.project_id === activeProjectId && !t.is_personal)
    : tasks.filter((t) => !t.is_personal && accessibleIds.has(t.project_id));
  const allProjectTasks = tasks.filter((t) => !t.is_personal && accessibleIds.has(t.project_id));
  const personalTasks = tasks.filter((t) => t.is_personal);
  const filtered = projectTasks;
  const activeProject = projects.find((p) => p.id === activeProjectId);
  const riskyCount = tasks.filter((t) => getTaskRisks(t, tasks).some((r) => ["overdue", "stale", "dep"].includes(r.type))).length;
  const counts = {
    total: tasks.length,
    done: tasks.filter((t) => t.status === "Complete").length,
    active: tasks.filter((t) => t.status === "In Progress").length,
    overdue: tasks.filter((t) => t.due && new Date(t.due) < new Date() && !["Complete", "Canceled"].includes(t.status)).length,
    risk: riskyCount,
  };

  if (!loaded) return null;

  // Proofs <-> tasks/projects: the Proofs module calls these to jump back to where a proof came from.
  const proofLinks = {
    projects,
    tasks,
    openProject: (id) => { openProject(id); setMode("user"); setView("project"); },
    openTask: (t) => { if (t.project_id) openProject(t.project_id); setMode("user"); setView("project"); setModal(t); },
    openProof: (id) => { setModal(null); setMode("user"); setView("proofs"); setProofFocus({ openId: id }); },
    newProofFor: (t) => { setModal(null); setMode("user"); setView("proofs"); setProofFocus({ newFor: { projectId: t.project_id, taskId: t.id } }); },
  };

  const handleNavigate = (id) => {
    if (id === "library") setLibraryTarget({ page: "home", n: Date.now() }); // the nav item itself opens the library home
    if (id === "intake") setIntakeVisit((n) => n + 1); // the nav item always lands on the forms overview
    setView(id);
  };

  return (
    <ProofLinkContext.Provider value={proofLinks}>
    <div style={{ fontFamily: FONT, background: c.bg, minHeight: "100vh", color: c.text, "--card-bg": c.bgCard, "--card-hover": c.bgCardHover, "--border": c.border, "--border-subtle": c.borderSubtle, "--text": c.text, "--text-secondary": c.textSecondary, "--text-muted": c.textMuted, "--bg": c.bg, "--bg-input": c.bgInput }}>
      <Sidebar view={view === "project" ? "projects" : view} onNavigate={handleNavigate} user={user} onSignOut={onSignOut} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((p) => !p)} projects={projects} activeProjectId={activeProjectId} onProjectChange={openProject} onCreateProject={() => setShowCreateProject(true)} unreadNotifCount={unreadNotifCount} userRole={userRole} libraryPage={libraryPage} onLibraryNavigate={(p) => { setMode("user"); setView("library"); setLibraryTarget({ page: p, n: Date.now() }); }} />

      {/* Main content — offset for fixed sidebar, full viewport height, no page scroll */}
      <div style={{ marginLeft: sidebarCollapsed ? COLLAPSED_W : EXPANDED_W, transition: "margin-left 0.2s ease", height: "100vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Top-level mode tabs — User view (everyone) / Admin view (admins) */}
        <div style={{ flexShrink: 0, background: c.bg, borderBottom: `1px solid ${c.border}`, display: "flex", alignItems: "flex-end", padding: "10px 20px 0", gap: 4 }}>
          {[{ id: "user", label: "User" }, ...(canSeeAdmin ? [{ id: "admin", label: "Admin" }] : [])].map((m) => {
            const on = mode === m.id;
            return (
              <button key={m.id} onClick={() => setMode(m.id)} style={{ padding: "8px 22px 9px", fontFamily: FONT, fontSize: 13, fontWeight: on ? 600 : 500, color: on ? c.text : c.textSecondary, background: on ? c.bgCard : "transparent", border: `1px solid ${on ? c.border : "transparent"}`, borderBottom: on ? `1px solid ${c.bgCard}` : "1px solid transparent", borderTopLeftRadius: 10, borderTopRightRadius: 10, marginBottom: -1, cursor: "pointer" }}>
                {m.label}
              </button>
            );
          })}
        </div>
        {/* Project tab bar — Chrome-style tabs */}
        <div style={{ flexShrink: 0, background: c.bgCardHover || c.bg, borderBottom: `1px solid ${c.border}`, display: mode === "admin" || view === "library" ? "none" : "flex", alignItems: "flex-end", padding: "8px 20px 0", overflowX: "auto", overflowY: "hidden", gap: 4 }}>
          {openProjectIds.map((pid) => {
            const proj = projects.find((p) => p.id === pid);
            const isActive = pid === activeProjectId;
            return (
              <div
                key={pid}
                onClick={() => { setActiveProjectId(pid); if (view !== "board") setView("project"); }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 14px 9px",
                  cursor: "pointer",
                  fontFamily: FONT,
                  fontSize: 13,
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? c.text : c.textSecondary,
                  background: isActive ? c.bgCard : "transparent",
                  border: `1px solid ${isActive ? c.border : "transparent"}`,
                  borderBottom: isActive ? `1px solid ${c.bgCard}` : `1px solid transparent`,
                  borderTopLeftRadius: 10,
                  borderTopRightRadius: 10,
                  marginBottom: -1,
                  maxWidth: 240,
                  minWidth: 120,
                  position: "relative",
                  whiteSpace: "nowrap",
                  transition: "background 0.12s, color 0.12s, border-color 0.12s",
                  userSelect: "none",
                  boxShadow: isActive ? "0 -1px 3px rgba(0,0,0,0.04)" : "none",
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = c.bgCard;
                    e.currentTarget.style.color = c.text;
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.color = c.textSecondary;
                  }
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{proj?.name || "Unknown"}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); closeProject(pid); }}
                  title="Close tab"
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: c.textMuted,
                    padding: 2,
                    marginLeft: 4,
                    lineHeight: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 4,
                    width: 18,
                    height: 18,
                    flexShrink: 0,
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = c.accentRed || "#ef4444"; e.currentTarget.style.color = "#fff"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "none"; e.currentTarget.style.color = c.textMuted; }}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                </button>
              </div>
            );
          })}
          {openProjectIds.length === 0 && (
            <div style={{ padding: "10px 16px", fontSize: 13, color: c.textMuted, fontFamily: FONT, fontStyle: "italic" }}>
              No project selected &mdash; pick one from the sidebar dropdown or click a task on My Stuff
            </div>
          )}
        </div>

        {/* View area — fills remaining height, scrolls internally */}
        {/* Content Library fills the whole view area; its page brings its own layout */}
        {mode !== "admin" && view === "library" ? (
          <div style={{ flex: 1, minHeight: 0 }}><LibraryView target={libraryTarget} onPageChange={setLibraryPage} /></div>
        ) : (
        <div style={{ flex: 1, overflow: "auto", padding: "20px 28px 40px", overscrollBehavior: "contain" }}>
          {mode === "admin" ? (
            <AdminView tasks={tasks.filter((t) => !t.is_personal)} projects={projects} />
          ) : view === "get-started" ? (
            <GetStartedView user={user} onNavigate={setView} />
          ) : view === "settings" ? (
            <SettingsView user={user} />
          ) : view === "proofs" ? (
            <ProofsView projects={projects} focus={proofFocus} onFocusHandled={() => setProofFocus(null)} />
          ) : view === "make" ? (
            <MakeStudioView />
          ) : view === "intake" ? (
            <IntakeFormsView key={intakeVisit} user={user} />
          ) : projects.length === 0 && userRole !== "admin" && !["workflows", "projects", "project"].includes(view) ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", padding: "60px 20px", textAlign: "center" }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>&#128274;</div>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 8 }}>No projects yet</h2>
              <div style={{ fontSize: 14, color: c.textMuted, fontFamily: FONT, maxWidth: 400, lineHeight: 1.5, marginBottom: 20 }}>
                You don't have access to any projects. An admin needs to grant you access before you can view or comment on tasks.
              </div>
              <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginBottom: 16 }}>
                Logged in as <strong style={{ color: c.textSecondary }}>{user?.email}</strong>
              </div>
              <button
                onClick={() => setView("get-started")}
                style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: c.accentBlue || "#3f7186", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
              >
                View Get Started guide
              </button>
            </div>
          ) : !activeProjectId && view === "board" ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", padding: "60px 20px", textAlign: "center" }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>&#128269;</div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 6 }}>Pick a project first</h2>
              <div style={{ fontSize: 13, color: c.textMuted, fontFamily: FONT, maxWidth: 420, lineHeight: 1.55, marginBottom: 18 }}>
                The Board is per project. Open the project dropdown in the sidebar, pick a project from Projects, or click a task on My Stuff to jump into one.
              </div>
              <button
                onClick={() => setView("mystuff")}
                style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: c.accentBlue || "#3f7186", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
              >
                Back to My Stuff
              </button>
            </div>
          ) : (<>
          {view === "board" && <KanbanView tasks={filtered} allTasks={projectTasks} onTaskClick={(t) => setModal(t)} onAddTask={(s) => { setDefSt(s); setModal("new"); }} onStatusChange={changeStatus} projectId={activeProjectId} />}

          {view === "hitlist" && <HitListView tasks={allProjectTasks} onTaskClick={(t) => { if (t.project_id && t.project_id !== activeProjectId) openProject(t.project_id); setModal(t); }} />}
          {view === "updates" && <NotificationsView allTasks={projectTasks} onTaskClick={(t) => { if (t.project_id && t.project_id !== activeProjectId) openProject(t.project_id); setModal(t); }} projectId={activeProjectId} user={user} />}
          {view === "mystuff" && <MyStuffView user={user} tasks={allProjectTasks} personalTasks={personalTasks} onTaskClick={(t) => { if (t.project_id && t.project_id !== activeProjectId) openProject(t.project_id); setModal(t); }} projectId={null} onAddPersonalTask={(t) => { const newTask = { ...t, is_personal: true, project_id: activeProjectId || null }; save(newTask); }} />}
          {view === "workflows" && <WorkflowsView user={user} projects={projects} onProjectCreated={(p, newTasks) => { setProjects((prev) => [...prev, p]); setTasks((prev) => [...prev, ...newTasks]); openProject(p.id); setView("project"); }} userRole={userRole} />}
          {view === "sprints" && <SprintsView projects={projects} tasks={tasks} onTaskClick={(t) => { if (t.project_id && t.project_id !== activeProjectId) openProject(t.project_id); setModal(t); }} onOpenProject={(id) => { openProject(id); setView("project"); }} />}
          {view === "projects" && <ProjectsView projects={projects} tasks={tasks} onOpenProject={(id) => { openProject(id); setView("project"); }} onProjectsUpdate={setProjects} userRole={userRole} />}
          {view === "project" && (activeProject
            ? <ProjectPage key={activeProject.id} project={activeProject} tasks={projectTasks} projects={projects} userRole={userRole} onProjectsUpdate={setProjects}
                onTaskClick={(t) => setModal(t)} onAddTask={() => { setDefSt("Not Started"); setModal("new"); }}
                onDeleted={(id) => { closeProject(id); setView("projects"); }} />
            : <ProjectsView projects={projects} tasks={tasks} onOpenProject={(id) => { openProject(id); setView("project"); }} onProjectsUpdate={setProjects} userRole={userRole} />)}
          </>)}
        </div>
        )}
      </div>

      {/* Modals */}
      {modal && (
        <TaskModal
          task={modal === "new" ? { id: uid(), title: "", owner: "Unassigned", status: defSt, priority: "Normal", phase: "Unphased", start: "", due: "", notes: "", created: new Date().toISOString().slice(0, 10), deps: "", project_id: activeProjectId } : modal}
          projectId={activeProjectId}
          projectPhases={activeProject?.phases}
          onSave={save}
          onDelete={del}
          onClose={() => { if (pendingNewTaskId) { setTasks((p) => p.filter((t) => t.id !== pendingNewTaskId)); setPendingNewTaskId(null); } setModal(null); }}
          allTasks={tasks}
          onOpenTask={(t) => setModal(t)}
          user={user}
        />
      )}
      {showCreateProject && (
        <CreateProjectModal
          onClose={() => setShowCreateProject(false)}
          onCreate={(project) => { setProjects((p) => [...p, project]); openProject(project.id); }}
        />
      )}
    </div>
    </ProofLinkContext.Provider>
  );
}
