import { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { authHeader } from "../lib/api";
import { FONT, STATUSES, PHASES } from "../utils/constants";
import { uid } from "../utils/helpers";
import { useColors, useTheme } from "../lib/theme.jsx";

const TABS = ["Profile", "Notifications", "Workspace", "User Management"];

function Toggle({ on, onChange, c }) {
  return (
    <button onClick={() => onChange(!on)} style={{ width: 40, height: 22, borderRadius: 11, border: "none", background: on ? "#22c55e" : c.border, cursor: "pointer", position: "relative", transition: "background 0.2s", padding: 0 }}>
      <div style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", position: "absolute", top: 2, left: on ? 20 : 2, transition: "left 0.2s", boxShadow: "0 1px 3px rgba(0,0,0,0.15)" }} />
    </button>
  );
}

function AvatarPreview({ url, name, size = 48, c }) {
  const dims = { width: size, height: size, minWidth: size, maxWidth: size, minHeight: size, maxHeight: size, borderRadius: "50%", flexShrink: 0, aspectRatio: "1 / 1" };
  if (url) return <img src={url} alt="" style={{ ...dims, objectFit: "cover", display: "block" }} />;
  const initial = (name || "?")[0].toUpperCase();
  return (
    <div style={{ ...dims, background: c.accentBlue, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.4, fontWeight: 700, color: "#fff", fontFamily: FONT, lineHeight: 1 }}>{initial}</div>
  );
}

export default function SettingsView({ user }) {
  const c = useColors();
  const { dark, toggle: toggleTheme } = useTheme();
  const [tab, setTab] = useState("Profile");

  // Current user profile from team_members
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileForm, setProfileForm] = useState({});
  const [profileSaved, setProfileSaved] = useState(false);

  // Team members for User Management
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [showAddUser, setShowAddUser] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [addForm, setAddForm] = useState({ first_name: "", last_name: "", email: "", role: "super_user", avatar_url: "" });

  // Notifications (localStorage for MVP)
  const [notifs, setNotifs] = useState(() => {
    try { return JSON.parse(localStorage.getItem("arcova-notifs") || "{}"); } catch { return {}; }
  });
  const setNotif = (key, val) => {
    const next = { ...notifs, [key]: val };
    setNotifs(next);
    localStorage.setItem("arcova-notifs", JSON.stringify(next));
  };

  // Workspace prefs (localStorage)
  const [wsPref, setWsPref] = useState(() => {
    try { return JSON.parse(localStorage.getItem("arcova-ws-prefs") || "{}"); } catch { return {}; }
  });
  const setWs = (key, val) => {
    const next = { ...wsPref, [key]: val };
    setWsPref(next);
    localStorage.setItem("arcova-ws-prefs", JSON.stringify(next));
  };

  const loadMembers = async () => {
    const { data: all } = await supabase.from("team_members").select("*").order("created_at", { ascending: false });
    setMembers(all || []);
    setMembersLoading(false);
  };

  // Load profile + members
  useEffect(() => {
    (async () => {
      const { data: me } = await supabase.from("team_members").select("*").eq("email", user?.email).maybeSingle();
      setProfile(me);
      setProfileForm(me || {});
      setProfileLoading(false);
      loadMembers();
    })();
  }, [user]);

  // Reload members when User Management tab is opened (pick up new signups)
  useEffect(() => {
    if (tab === "User Management") loadMembers();
  }, [tab]);

  const isAdmin = profile?.role === "admin";

  const saveProfile = async () => {
    const updates = { first_name: profileForm.first_name, last_name: profileForm.last_name, avatar_url: profileForm.avatar_url || null, updated_at: new Date().toISOString() };
    await supabase.from("team_members").update(updates).eq("id", profile.id);
    setProfile((p) => ({ ...p, ...updates }));
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2000);
  };

  const addUser = async () => {
    if (!addForm.email?.trim()) { alert("Email is required"); return; }
    const member = { id: `member-${uid()}`, ...addForm, email: addForm.email.trim().toLowerCase(), status: "active", created_at: new Date().toISOString(), updated_at: new Date().toISOString() };

    // Step 1: Insert team_members row (profile metadata)
    const { error: memberErr } = await supabase.from("team_members").insert(member);
    if (memberErr) { alert("Failed to add: " + (memberErr.message.includes("unique") ? "Email already exists" : memberErr.message)); return; }

    // Step 2: Create the auth user with a random temp password (detached client to preserve admin session)
    try {
      const { createClient } = await import("@supabase/supabase-js");
      const tempClient = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY,
        { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
      );
      const tempPass = Math.random().toString(36).slice(2, 10) + "!A1aZ" + Math.random().toString(36).slice(2, 6);
      await tempClient.auth.signUp({
        email: member.email,
        password: tempPass,
        options: { data: { full_name: `${member.first_name} ${member.last_name}`.trim() } },
      });
      // Step 3: Send password reset email — user clicks link, lands on reset screen, sets their own password
      await supabase.auth.resetPasswordForEmail(member.email, { redirectTo: window.location.origin });
    } catch (e) {
      console.warn("Auth setup failed (profile still created):", e);
    }

    setMembers((p) => [...p, member]);
    setAddForm({ first_name: "", last_name: "", email: "", role: "super_user", avatar_url: "" });
    setShowAddUser(false);
    alert(`Invite sent to ${member.email}. They'll receive an email to set their password.`);
  };

  const updateMember = async (id, updates) => {
    await supabase.from("team_members").update({ ...updates, updated_at: new Date().toISOString() }).eq("id", id);
    setMembers((p) => p.map((m) => m.id === id ? { ...m, ...updates } : m));
    setEditingMember(null);
  };

  const toggleMemberStatus = async (member) => {
    if (member.role === "admin") return;
    const newStatus = member.status === "active" ? "inactive" : "active";
    await updateMember(member.id, { status: newStatus });
  };

  const approveMember = async (member) => {
    // Also ensure role is super_user (guest is the old default — approve = full teammate)
    const updates = { status: "active" };
    if (member.role === "guest") updates.role = "super_user";
    await updateMember(member.id, updates);
    // Send the now-approved user an email notification so they know they can sign in
    try {
      const signInUrl = window.location.origin;
      const firstName = member.first_name || "there";
      const text = `Hi ${firstName},\n\nYour Arcova PM account has been approved. You can now sign in at ${signInUrl} using the email and password you created during signup.\n\nIf you've forgotten your password, use the "Forgot password?" link on the sign-in screen.\n\n— Arcova PM`;
      const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 16px;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;padding:32px;max-width:520px;">
        <tr><td>
          <h1 style="margin:0 0 16px 0;font-size:20px;font-weight:700;color:#111;">Your Arcova PM account is approved</h1>
          <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#333;">Hi ${firstName},</p>
          <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#333;">You're all set. Sign in with the email and password you created during signup to get started.</p>
          <p style="margin:0 0 24px 0;">
            <a href="${signInUrl}" style="display:inline-block;background:#22c55e;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 22px;border-radius:8px;">Sign in to Arcova PM</a>
          </p>
          <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#666;">Or paste this link into your browser:<br><a href="${signInUrl}" style="color:#3b82f6;word-break:break-all;">${signInUrl}</a></p>
          <p style="margin:24px 0 0 0;font-size:12px;line-height:1.6;color:#888;">Forgot your password? Use the "Forgot password?" link on the sign-in screen.</p>
          <p style="margin:24px 0 0 0;font-size:12px;color:#888;border-top:1px solid #eee;padding-top:16px;">— Arcova PM</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({
          to: member.email,
          subject: "Your Arcova PM account has been approved",
          text,
          html,
        }),
      });
      if (!res.ok) console.warn("Approval email endpoint returned", res.status);
    } catch (e) {
      console.warn("Failed to send approval email (user still approved):", e);
    }
  };

  const deleteMember = async (member) => {
    if (member.role === "admin") { alert("Cannot delete an admin user."); return; }
    if (!window.confirm(`Permanently delete ${member.first_name} ${member.last_name} (${member.email})?\n\nTheir comments, tasks, and messages will be preserved, but they will lose access to the system and will no longer be able to sign in.`)) return;

    // Remove per-project access rows
    await supabase.from("project_access").delete().eq("email", member.email);
    // Delete the team_members row (their profile)
    const { error: memberErr } = await supabase.from("team_members").delete().eq("id", member.id);
    if (memberErr) { alert("Failed to delete: " + memberErr.message); return; }
    // Attempt to delete the auth.users row via RPC (requires admin RPC `delete_auth_user_by_email` to be set up)
    try {
      await supabase.rpc("delete_auth_user_by_email", { p_email: member.email });
    } catch (e) {
      console.warn("auth.users row not deleted (RPC may not exist). User profile deleted.", e);
    }

    setMembers((p) => p.filter((x) => x.id !== member.id));
  };

  // Styles
  const card = { background: c.bgCard, borderRadius: 10, border: `1px solid ${c.border}`, padding: 24 };
  const label = { fontSize: 11, fontWeight: 600, color: c.textSecondary, textTransform: "uppercase", letterSpacing: "0.04em", fontFamily: FONT, marginBottom: 6, display: "block" };
  const input = { width: "100%", padding: "8px 12px", border: `1px solid ${c.border}`, borderRadius: 8, fontSize: 13, fontFamily: FONT, background: c.bgInput, color: c.text, boxSizing: "border-box", outline: "none" };
  const settingRow = { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0", borderBottom: `1px solid ${c.borderSubtle}` };
  const thStyle = { padding: "8px 12px", fontSize: 10, fontWeight: 600, color: c.textMuted, textTransform: "uppercase", fontFamily: FONT };
  const tdStyle = { padding: "10px 12px", fontSize: 12, fontFamily: FONT };

  return (
    <div>
      <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 4 }}>Settings</h2>
      <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT, marginBottom: 20 }}>Manage your profile, preferences, and team</div>

      {/* Tab bar */}
      <div style={{ display: "flex", gap: 0, borderBottom: `1px solid ${c.border}`, marginBottom: 24 }}>
        {TABS.filter((t) => t !== "User Management" || isAdmin).map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: "10px 20px", border: "none", borderBottom: tab === t ? `2px solid ${c.accentBlue}` : "2px solid transparent",
            background: "none", color: tab === t ? c.text : c.textMuted, fontSize: 13, fontWeight: tab === t ? 700 : 500,
            cursor: "pointer", fontFamily: FONT, transition: "color 0.15s, border-color 0.15s",
          }}>{t}</button>
        ))}
      </div>

      {/* ═══ Profile ═══ */}
      {tab === "Profile" && (
        <div style={{ ...card, maxWidth: 520 }}>
          {profileLoading ? <div style={{ color: c.textMuted, fontFamily: FONT }}>Loading...</div> : !profile ? (
            <div style={{ color: c.textMuted, fontFamily: FONT }}>No profile found for {user?.email}. Contact your admin.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 8 }}>
                <AvatarPreview url={profileForm.avatar_url} name={profileForm.first_name} c={c} />
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: c.text, fontFamily: FONT }}>{profileForm.first_name} {profileForm.last_name}</div>
                  <div style={{ fontSize: 12, color: c.textMuted, fontFamily: FONT }}>{profile.email} &middot; {profile.role === "admin" ? "Admin" : "Super User"}</div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div><span style={label}>First Name</span><input value={profileForm.first_name || ""} onChange={(e) => setProfileForm((p) => ({ ...p, first_name: e.target.value }))} style={input} /></div>
                <div><span style={label}>Last Name</span><input value={profileForm.last_name || ""} onChange={(e) => setProfileForm((p) => ({ ...p, last_name: e.target.value }))} style={input} /></div>
              </div>
              <div><span style={label}>Email</span><input value={profile.email} disabled style={{ ...input, opacity: 0.5, cursor: "not-allowed" }} /></div>
              <div><span style={label}>Avatar URL</span><input value={profileForm.avatar_url || ""} onChange={(e) => setProfileForm((p) => ({ ...p, avatar_url: e.target.value }))} placeholder="https://..." style={input} /></div>
              <div><span style={label}>Role</span><input value={profile.role === "admin" ? "Admin" : "Super User"} disabled style={{ ...input, opacity: 0.5, cursor: "not-allowed" }} /></div>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <button onClick={saveProfile} style={{ padding: "9px 24px", borderRadius: 8, border: "none", background: c.accent, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Save Changes</button>
                {profileSaved && <span style={{ fontSize: 12, color: c.accent, fontFamily: FONT }}>Saved</span>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══ Appearance ═══ */}
      {tab === "Appearance" && (
        <div style={{ ...card, maxWidth: 520 }}>
          <div style={settingRow}>
            <div><div style={{ fontSize: 13, fontWeight: 600, color: c.text, fontFamily: FONT }}>Dark Mode</div><div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>Switch between light and dark themes</div></div>
            <Toggle on={dark} onChange={toggleTheme} c={c} />
          </div>
          <div style={{ ...settingRow, borderBottom: "none" }}>
            <div><div style={{ fontSize: 13, fontWeight: 600, color: c.text, fontFamily: FONT }}>Compact Mode</div><div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>Reduce spacing for denser layouts</div></div>
            <Toggle on={!!wsPref.compact} onChange={(v) => setWs("compact", v)} c={c} />
          </div>
        </div>
      )}

      {/* ═══ Notifications ═══ */}
      {tab === "Notifications" && (
        <div style={{ ...card, maxWidth: 520 }}>
          {[
            { key: "task_assigned", label: "Task Assignments", desc: "Get notified when a task is assigned to you" },
            { key: "comments", label: "Comments", desc: "Get notified when someone comments on your tasks" },
            { key: "due_reminders", label: "Due Date Reminders", desc: "Receive reminders before tasks are due" },
            { key: "meeting_notes", label: "Meeting Notes Processed", desc: "Get notified when a transcript is processed" },
          ].map((item, i, arr) => (
            <div key={item.key} style={{ ...settingRow, borderBottom: i < arr.length - 1 ? `1px solid ${c.borderSubtle}` : "none" }}>
              <div><div style={{ fontSize: 13, fontWeight: 600, color: c.text, fontFamily: FONT }}>{item.label}</div><div style={{ fontSize: 11, color: c.textMuted, fontFamily: FONT, marginTop: 2 }}>{item.desc}</div></div>
              <Toggle on={notifs[item.key] !== false} onChange={(v) => setNotif(item.key, v)} c={c} />
            </div>
          ))}
        </div>
      )}

      {/* ═══ Workspace ═══ */}
      {tab === "Workspace" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ ...card, maxWidth: 520 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 16 }}>Defaults</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <span style={label}>Default Status</span>
                <select value={wsPref.defaultStatus || "Backlog"} onChange={(e) => setWs("defaultStatus", e.target.value)} style={input}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <span style={label}>Default Phase</span>
                <select value={wsPref.defaultPhase || "Phase 0: Pre-Build"} onChange={(e) => setWs("defaultPhase", e.target.value)} style={input}>
                  {PHASES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
          </div>
          <div style={card}>
            <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 16 }}>Team Members</div>
            {membersLoading ? <div style={{ color: c.textMuted, fontFamily: FONT }}>Loading...</div> : (
              <div style={{ borderRadius: 8, border: `1px solid ${c.border}`, overflow: "hidden" }}>
                <div style={{ display: "grid", gridTemplateColumns: "40px 1fr 1fr 80px 70px", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                  <div style={thStyle}></div><div style={thStyle}>Name</div><div style={thStyle}>Email</div><div style={thStyle}>Role</div><div style={thStyle}>Status</div>
                </div>
                {members.map((m) => (
                  <div key={m.id} style={{ display: "grid", gridTemplateColumns: "40px 1fr 1fr 80px 70px", borderBottom: `1px solid ${c.borderSubtle}`, alignItems: "center" }}>
                    <div style={{ ...tdStyle, display: "flex", justifyContent: "center" }}><AvatarPreview url={m.avatar_url} name={m.first_name} size={28} c={c} /></div>
                    <div style={{ ...tdStyle, color: c.text, fontWeight: 500 }}>{m.first_name} {m.last_name}</div>
                    <div style={{ ...tdStyle, color: c.textSecondary }}>{m.email}</div>
                    <div style={{ ...tdStyle, fontSize: 10, fontWeight: 600, color: m.role === "admin" ? c.accent : c.accentBlue }}>{m.role === "admin" ? "Admin" : "Super User"}</div>
                    <div style={tdStyle}>
                      {(() => {
                        const palette = m.status === "active"
                          ? { color: "#22c55e", bg: "#22c55e15", label: "Active" }
                          : m.status === "pending"
                            ? { color: "#f59e0b", bg: "#f59e0b15", label: "Pending" }
                            : { color: "#94a3b8", bg: "#94a3b815", label: "Inactive" };
                        return (
                          <span style={{ fontSize: 10, fontWeight: 600, color: palette.color, background: palette.bg, padding: "2px 8px", borderRadius: 4, fontFamily: FONT }}>{palette.label}</span>
                        );
                      })()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══ User Management (Admin only) ═══ */}
      {tab === "User Management" && isAdmin && (
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: c.text, fontFamily: FONT }}>Team Members ({members.length})</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={loadMembers} title="Refresh" style={{ padding: "8px 12px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCardHover, color: c.textSecondary, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = c.accentBlue; e.currentTarget.style.color = c.accentBlue; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textSecondary; }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" /></svg>
              </button>
              <button onClick={() => { setShowAddUser(true); setEditingMember(null); }} style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: c.accent, color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Add User</button>
            </div>
          </div>

          {/* Add / Edit form */}
          {(showAddUser || editingMember) && (() => {
            const isEdit = !!editingMember;
            const form = isEdit ? editingMember : addForm;
            const setForm = isEdit ? (fn) => setEditingMember((p) => ({ ...p, ...fn(p) })) : (fn) => setAddForm((p) => ({ ...p, ...fn(p) }));
            return (
              <div style={{ background: c.bgCardHover, borderRadius: 8, border: `1px solid ${c.border}`, padding: 16, marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: c.text, fontFamily: FONT, marginBottom: 12 }}>{isEdit ? "Edit User" : "Add New User"}</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div><span style={label}>First Name</span><input value={form.first_name} onChange={(e) => setForm(() => ({ first_name: e.target.value }))} style={input} /></div>
                  <div><span style={label}>Last Name</span><input value={form.last_name} onChange={(e) => setForm(() => ({ last_name: e.target.value }))} style={input} /></div>
                  <div><span style={label}>Email</span><input value={form.email} onChange={(e) => setForm(() => ({ email: e.target.value }))} style={input} disabled={isEdit} /></div>
                  <div><span style={label}>Role</span>
                    <select value={form.role} onChange={(e) => setForm(() => ({ role: e.target.value }))} style={input} disabled={form.role === "admin"}>
                      <option value="super_user">Super User</option>
                      <option value="admin" disabled>Admin</option>
                    </select>
                  </div>
                  <div style={{ gridColumn: "1 / -1" }}><span style={label}>Avatar URL (optional)</span><input value={form.avatar_url || ""} onChange={(e) => setForm(() => ({ avatar_url: e.target.value }))} placeholder="https://..." style={input} /></div>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button onClick={() => { if (isEdit) { updateMember(editingMember.id, { first_name: editingMember.first_name, last_name: editingMember.last_name, role: editingMember.role, avatar_url: editingMember.avatar_url }); } else { addUser(); } }}
                    disabled={!form.first_name.trim() || !form.last_name.trim() || !form.email.trim()}
                    style={{ padding: "8px 20px", borderRadius: 8, border: "none", background: form.first_name.trim() && form.last_name.trim() && form.email.trim() ? c.accent : c.border, color: "#fff", fontSize: 12, fontWeight: 600, cursor: form.first_name.trim() ? "pointer" : "not-allowed", fontFamily: FONT }}>
                    {isEdit ? "Save" : "Add User"}
                  </button>
                  <button onClick={() => { setShowAddUser(false); setEditingMember(null); }} style={{ padding: "8px 16px", borderRadius: 8, border: `1px solid ${c.border}`, background: "none", color: c.textSecondary, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>Cancel</button>
                </div>
              </div>
            );
          })()}

          {/* Members table */}
          {membersLoading ? <div style={{ color: c.textMuted, fontFamily: FONT }}>Loading...</div> : (
            <div style={{ borderRadius: 8, border: `1px solid ${c.border}`, overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "40px 1fr 1.2fr 80px 80px 200px", background: c.bgCardHover, borderBottom: `1px solid ${c.border}` }}>
                <div style={thStyle}></div><div style={thStyle}>Name</div><div style={thStyle}>Email</div><div style={thStyle}>Role</div><div style={thStyle}>Status</div><div style={thStyle}>Actions</div>
              </div>
              {members.map((m, i) => (
                <div key={m.id} style={{ display: "grid", gridTemplateColumns: "40px 1fr 1.2fr 80px 80px 200px", borderBottom: i < members.length - 1 ? `1px solid ${c.borderSubtle}` : "none", alignItems: "center" }}>
                  <div style={{ ...tdStyle, display: "flex", justifyContent: "center" }}><AvatarPreview url={m.avatar_url} name={m.first_name} size={28} c={c} /></div>
                  <div style={{ ...tdStyle, color: c.text, fontWeight: 500 }}>{m.first_name} {m.last_name}</div>
                  <div style={{ ...tdStyle, color: c.textSecondary, fontSize: 11 }}>{m.email}</div>
                  <div style={{ ...tdStyle, fontSize: 10, fontWeight: 600, color: m.role === "admin" ? c.accent : c.accentBlue }}>{m.role === "admin" ? "Admin" : "Super User"}</div>
                  <div style={tdStyle}>
                    {(() => {
                      const palette = m.status === "active"
                        ? { color: "#22c55e", bg: "#22c55e15", label: "Active" }
                        : m.status === "pending"
                          ? { color: "#f59e0b", bg: "#f59e0b15", label: "Pending" }
                          : { color: "#94a3b8", bg: "#94a3b815", label: "Inactive" };
                      return (
                        <span style={{ fontSize: 10, fontWeight: 600, color: palette.color, background: palette.bg, padding: "2px 8px", borderRadius: 4, fontFamily: FONT }}>{palette.label}</span>
                      );
                    })()}
                  </div>
                  <div style={{ ...tdStyle, display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {m.status === "pending" && m.role !== "admin" && (
                      <button onClick={() => approveMember(m)} title="Approve user"
                        style={{ background: c.accent, border: "none", borderRadius: 5, padding: "3px 8px", cursor: "pointer", color: "#fff", fontSize: 11, fontWeight: 600 }}>
                        Approve
                      </button>
                    )}
                    <button onClick={() => { setEditingMember({ ...m }); setShowAddUser(false); }} title="Edit"
                      style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 5, padding: "3px 6px", cursor: "pointer", color: c.textSecondary, fontSize: 11 }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = c.accentBlue; e.currentTarget.style.color = c.accentBlue; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; e.currentTarget.style.color = c.textSecondary; }}>
                      Edit
                    </button>
                    {m.role !== "admin" && m.status !== "pending" && (
                      <button onClick={() => toggleMemberStatus(m)} title={m.status === "active" ? "Deactivate" : "Activate"}
                        style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 5, padding: "3px 6px", cursor: "pointer", color: m.status === "active" ? c.accentRed : c.accent, fontSize: 11 }}
                        onMouseEnter={(e) => (e.currentTarget.style.borderColor = m.status === "active" ? c.accentRed : c.accent)}
                        onMouseLeave={(e) => (e.currentTarget.style.borderColor = c.border)}>
                        {m.status === "active" ? "Deactivate" : "Activate"}
                      </button>
                    )}
                    {m.role !== "admin" && m.email !== user?.email && (
                      <button onClick={() => deleteMember(m)} title="Permanently delete user"
                        style={{ background: "none", border: `1px solid ${c.border}`, borderRadius: 5, padding: "3px 6px", cursor: "pointer", color: "#ef4444", fontSize: 11 }}
                        onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#ef4444"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.borderColor = c.border; }}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
