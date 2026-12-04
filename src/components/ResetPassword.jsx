import { useState } from "react";
import { supabase } from "../lib/supabase";
import { FONT } from "../utils/constants";

export default function ResetPassword({ onComplete }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError("");
    if (password.length < 6) { setError("Password must be at least 6 characters"); return; }
    if (password !== confirm) { setError("Passwords don't match"); return; }
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (err) setError(err.message || "Failed to update password");
    else setSuccess(true);
  };

  const inputStyle = {
    width: "100%",
    padding: "11px 14px",
    borderRadius: 8,
    border: "1px solid #1e1e1e",
    background: "#141414",
    color: "#e5e5e5",
    fontSize: 14,
    fontFamily: FONT,
    outline: "none",
    boxSizing: "border-box",
    marginBottom: 10,
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, padding: 20 }}>
      <div style={{ background: "#141414", border: "1px solid #1e1e1e", borderRadius: 16, padding: "44px 40px", textAlign: "center", maxWidth: 400, width: "100%", boxShadow: "0 25px 50px rgba(0,0,0,0.5)" }}>
        <div style={{ fontSize: 28, fontWeight: 700, color: "#e5e5e5", marginBottom: 6 }}>Arcova PM</div>
        <div style={{ fontSize: 13, color: "#888888", marginBottom: 28 }}>
          {success ? "Password updated" : "Set a new password"}
        </div>

        {success ? (
          <div>
            <div style={{ fontSize: 36, marginBottom: 10 }}>&#10003;</div>
            <div style={{ fontSize: 14, color: "#e5e5e5", fontFamily: FONT, marginBottom: 8 }}>All set</div>
            <div style={{ fontSize: 12, color: "#888888", fontFamily: FONT, marginBottom: 24 }}>
              You can now use your new password to sign in.
            </div>
            <button
              onClick={onComplete}
              style={{ background: "#22c55e", border: "none", color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: FONT, padding: "10px 24px", borderRadius: 8 }}
            >
              Go to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <input
              type="password"
              placeholder="New password (min 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
              minLength={6}
              style={inputStyle}
              onFocus={(e) => (e.currentTarget.style.borderColor = "#3b82f6")}
              onBlur={(e) => (e.currentTarget.style.borderColor = "#1e1e1e")}
            />
            <input
              type="password"
              placeholder="Confirm new password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={6}
              style={inputStyle}
              onFocus={(e) => (e.currentTarget.style.borderColor = "#3b82f6")}
              onBlur={(e) => (e.currentTarget.style.borderColor = "#1e1e1e")}
            />
            {error && (
              <div style={{ color: "#ef4444", fontSize: 12, fontFamily: FONT, marginBottom: 10, textAlign: "left" }}>
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading || !password || !confirm}
              style={{
                width: "100%",
                padding: "12px 20px",
                borderRadius: 8,
                border: "none",
                background: loading || !password || !confirm ? "#1e1e1e" : "#22c55e",
                color: "#fff",
                fontSize: 14,
                fontWeight: 600,
                cursor: loading || !password || !confirm ? "not-allowed" : "pointer",
                fontFamily: FONT,
                marginBottom: 10,
              }}
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
