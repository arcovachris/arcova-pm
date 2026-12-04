import { useState } from "react";
import { supabase } from "../lib/supabase";
import { FONT } from "../utils/constants";

export default function AuthGate({ pendingSignup, onClearPending, onSignupComplete }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState(pendingSignup ? "signup" : "signin"); // signin | signup | forgot
  const [resetSent, setResetSent] = useState(false);
  const signupComplete = !!pendingSignup;

  const handleSignIn = async (e) => {
    e?.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setError("");
    const cleanEmail = email.trim().toLowerCase();
    // Check pending status first — block login if not yet approved
    const { data: member } = await supabase.from("team_members").select("status").eq("email", cleanEmail).maybeSingle();
    if (member && member.status === "pending") {
      setLoading(false);
      setError("Your account is awaiting admin approval. You'll be able to sign in once approved.");
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    setLoading(false);
    if (error) setError(error.message || "Invalid email or password");
  };

  const handleSignUp = async (e) => {
    e?.preventDefault();
    if (!email.trim() || !password || !firstName.trim()) return;
    setLoading(true);
    setError("");
    const cleanEmail = email.trim().toLowerCase();
    const { data, error: authErr } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { full_name: `${firstName.trim()} ${lastName.trim()}`.trim() } },
    });
    if (authErr) { setError(authErr.message); setLoading(false); return; }
    // Check if a team_members row already exists (admin may have pre-invited)
    const { data: existing } = await supabase.from("team_members").select("id").eq("email", cleanEmail).maybeSingle();
    if (!existing) {
      const { error: memberErr } = await supabase.from("team_members").insert({
        id: `tm-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        email: cleanEmail,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        role: "super_user",
        status: "pending",
      });
      if (memberErr) console.warn("Failed to create team_members row:", memberErr);
    }
    // Lift pending state to App so it survives the re-render triggered by signOut
    onSignupComplete?.({ email: cleanEmail, firstName: firstName.trim() });
    // Sign the user out immediately — they can't access the app until admin approves
    if (data.session) await supabase.auth.signOut();
    setLoading(false);
  };

  const handleForgot = async (e) => {
    e?.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    const cleanEmail = email.trim().toLowerCase();
    // Verify email exists in team_members before sending reset
    const { data: member } = await supabase.from("team_members").select("id").eq("email", cleanEmail).maybeSingle();
    if (!member) {
      setLoading(false);
      setError("No account found with that email");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo: window.location.origin });
    setLoading(false);
    if (error) setError(error.message || "Failed to send reset email");
    else setResetSent(true);
  };

  const inputStyle = {
    width: "100%",
    padding: "11px 14px",
    borderRadius: 8,
    border: "1px solid #e6e0d6",
    background: "#ffffff",
    color: "#1d2733",
    fontSize: 14,
    fontFamily: FONT,
    outline: "none",
    boxSizing: "border-box",
    marginBottom: 10,
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f8f5f0",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT,
        padding: 20,
      }}
    >
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e6e0d6",
          borderRadius: 16,
          padding: "44px 40px",
          textAlign: "center",
          maxWidth: 400,
          width: "100%",
          boxShadow: "0 20px 50px rgba(60,45,20,0.10)",
        }}
      >
        <div style={{ fontSize: 32, fontWeight: 500, color: "#2c5565", marginBottom: 6, fontFamily: "'Newsreader', Georgia, serif", letterSpacing: "0.01em" }}>
          PROJECT HQ
        </div>
        <div style={{ fontSize: 13, color: "#5c6670", marginBottom: 28 }}>
          {mode === "signin" && "Sign in to your account"}
          {mode === "signup" && "Create your account"}
          {mode === "forgot" && "Reset your password"}
        </div>

        {signupComplete ? (
          <div>
            <div style={{ fontSize: 36, marginBottom: 10 }}>&#9203;</div>
            <div style={{ fontSize: 14, color: "#1d2733", fontFamily: FONT, marginBottom: 8 }}>Account awaiting approval</div>
            <div style={{ fontSize: 12, color: "#5c6670", fontFamily: FONT, marginBottom: 24, lineHeight: 1.5 }}>
              Thanks for signing up, <strong>{pendingSignup?.firstName || firstName}</strong>. An admin needs to approve your account before you can sign in. You'll receive an email at <strong>{pendingSignup?.email || email}</strong> once you've been approved, then you can log in with the password you just created.
            </div>
            <button
              type="button"
              onClick={() => { onClearPending?.(); setMode("signin"); setPassword(""); }}
              style={{ background: "none", border: "1px solid #e6e0d6", color: "#1d2733", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT, padding: "10px 20px", borderRadius: 8 }}
            >
              Back to Sign In
            </button>
          </div>
        ) : mode === "signup" ? (
          <form onSubmit={handleSignUp}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 0 }}>
              <input type="text" placeholder="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoFocus required style={inputStyle}
                onFocus={(e) => (e.currentTarget.style.borderColor = "#3f7186")} onBlur={(e) => (e.currentTarget.style.borderColor = "#e6e0d6")} />
              <input type="text" placeholder="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} style={inputStyle}
                onFocus={(e) => (e.currentTarget.style.borderColor = "#3f7186")} onBlur={(e) => (e.currentTarget.style.borderColor = "#e6e0d6")} />
            </div>
            <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required style={inputStyle}
              onFocus={(e) => (e.currentTarget.style.borderColor = "#3f7186")} onBlur={(e) => (e.currentTarget.style.borderColor = "#e6e0d6")} />
            <input type="password" placeholder="Password (min 6 characters)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} style={inputStyle}
              onFocus={(e) => (e.currentTarget.style.borderColor = "#3f7186")} onBlur={(e) => (e.currentTarget.style.borderColor = "#e6e0d6")} />
            {error && <div style={{ color: "#ef4444", fontSize: 12, fontFamily: FONT, marginBottom: 10, textAlign: "left" }}>{error}</div>}
            <button type="submit" disabled={loading || !email.trim() || !password || !firstName.trim()}
              style={{ width: "100%", padding: "12px 20px", borderRadius: 8, border: "none",
                background: loading || !email.trim() || !password || !firstName.trim() ? "#c9c2b6" : "#2f6b73",
                color: "#fff", fontSize: 14, fontWeight: 600,
                cursor: loading || !email.trim() || !password || !firstName.trim() ? "not-allowed" : "pointer",
                fontFamily: FONT, marginBottom: 14 }}>
              {loading ? "Creating account..." : "Create Account"}
            </button>
            <button type="button" onClick={() => { setMode("signin"); setError(""); }}
              style={{ background: "none", border: "none", color: "#5c6670", fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: FONT }}>
              Already have an account? Sign in
            </button>
          </form>
        ) : mode === "signin" ? (
          <form onSubmit={handleSignIn}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
              required
              style={inputStyle}
              onFocus={(e) => (e.currentTarget.style.borderColor = "#3f7186")}
              onBlur={(e) => (e.currentTarget.style.borderColor = "#e6e0d6")}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={inputStyle}
              onFocus={(e) => (e.currentTarget.style.borderColor = "#3f7186")}
              onBlur={(e) => (e.currentTarget.style.borderColor = "#e6e0d6")}
            />
            {error && (
              <div style={{ color: "#ef4444", fontSize: 12, fontFamily: FONT, marginBottom: 10, textAlign: "left" }}>
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading || !email.trim() || !password}
              style={{
                width: "100%",
                padding: "12px 20px",
                borderRadius: 8,
                border: "none",
                background: loading || !email.trim() || !password ? "#c9c2b6" : "#2f6b73",
                color: "#fff",
                fontSize: 14,
                fontWeight: 600,
                cursor: loading || !email.trim() || !password ? "not-allowed" : "pointer",
                fontFamily: FONT,
                marginBottom: 14,
              }}
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <button
                type="button"
                onClick={() => { setMode("forgot"); setError(""); setResetSent(false); }}
                style={{ background: "none", border: "none", color: "#5c6670", fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: FONT }}
              >
                Forgot password?
              </button>
              <button
                type="button"
                onClick={() => { setMode("signup"); setError(""); setPassword(""); }}
                style={{ background: "none", border: "none", color: "#2f6b73", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}
              >
                Create account
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleForgot}>
            {resetSent ? (
              <div>
                <div style={{ fontSize: 36, marginBottom: 10 }}>&#128231;</div>
                <div style={{ fontSize: 14, color: "#1d2733", fontFamily: FONT, marginBottom: 8 }}>
                  Check your email
                </div>
                <div style={{ fontSize: 12, color: "#5c6670", fontFamily: FONT, marginBottom: 24 }}>
                  We sent a reset link to <strong>{email}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => { setMode("signin"); setResetSent(false); setError(""); }}
                  style={{
                    background: "none",
                    border: "1px solid #e6e0d6",
                    color: "#1d2733",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: FONT,
                    padding: "10px 20px",
                    borderRadius: 8,
                  }}
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              <>
                <input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                  required
                  style={inputStyle}
                  onFocus={(e) => (e.currentTarget.style.borderColor = "#3f7186")}
                  onBlur={(e) => (e.currentTarget.style.borderColor = "#e6e0d6")}
                />
                {error && (
                  <div style={{ color: "#ef4444", fontSize: 12, fontFamily: FONT, marginBottom: 10, textAlign: "left" }}>
                    {error}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={loading || !email.trim()}
                  style={{
                    width: "100%",
                    padding: "12px 20px",
                    borderRadius: 8,
                    border: "none",
                    background: loading || !email.trim() ? "#c9c2b6" : "#2f6b73",
                    color: "#fff",
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: loading || !email.trim() ? "not-allowed" : "pointer",
                    fontFamily: FONT,
                    marginBottom: 14,
                  }}
                >
                  {loading ? "Sending..." : "Send Reset Link"}
                </button>
                <button
                  type="button"
                  onClick={() => { setMode("signin"); setError(""); }}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#5c6670",
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: "pointer",
                    fontFamily: FONT,
                  }}
                >
                  &larr; Back to Sign In
                </button>
              </>
            )}
          </form>
        )}

        <div style={{ fontSize: 11, color: "#9b9b95", marginTop: 24, paddingTop: 20, borderTop: "1px solid #e6e0d6" }}>
          Internal tool — team only
        </div>
      </div>
    </div>
  );
}
