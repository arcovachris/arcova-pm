import { useState, useEffect } from "react";
import { supabase } from "./lib/supabase";
import AuthGate from "./components/AuthGate";
import Board from "./components/Board";
import ResetPassword from "./components/ResetPassword";
import SharedProjectView from "./components/SharedProjectView";

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRecovery, setIsRecovery] = useState(false);
  const [pendingSignup, setPendingSignup] = useState(null); // { email, firstName } — shown after signup until admin approves

  useEffect(() => {
    // Detect Supabase password recovery token in URL before establishing session
    const hash = window.location.hash || "";
    const hasRecoveryHash = hash.includes("type=recovery");
    if (hasRecoveryHash) setIsRecovery(true);

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (event === "PASSWORD_RECOVERY") setIsRecovery(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setIsRecovery(false);
  };

  const handleRecoveryComplete = async () => {
    setIsRecovery(false);
    // Clear the hash so refreshes don't re-trigger recovery
    window.history.replaceState(null, "", window.location.pathname);
    // Sign out so user lands on the login screen and signs in with their new password
    await supabase.auth.signOut();
    setSession(null);
  };

  const handleClearPending = async () => {
    // User just signed up — sign out any session created by signUp and return to login
    if (session) await supabase.auth.signOut();
    setSession(null);
    setPendingSignup(null);
  };

  // Public shared project link — handled BEFORE any auth check so anonymous visitors can view
  const sharedMatch = typeof window !== "undefined" && window.location.pathname.match(/^\/shared\/([^/?#]+)/);
  if (sharedMatch) {
    return <SharedProjectView token={sharedMatch[1]} />;
  }

  if (loading) return null;

  // Pending signup screen — shown until admin approves, even if signUp gave us a session
  if (pendingSignup) return <AuthGate pendingSignup={pendingSignup} onClearPending={handleClearPending} />;

  // Password recovery flow takes precedence — show reset screen even if session exists
  if (isRecovery && session) return <ResetPassword onComplete={handleRecoveryComplete} />;

  if (!session) return <AuthGate onSignupComplete={setPendingSignup} />;

  return <Board user={session.user} onSignOut={handleSignOut} />;
}
