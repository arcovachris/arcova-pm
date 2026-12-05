import { useState, useEffect } from "react";
import { supabase, DEMO_MODE } from "./lib/supabase";
import { DEMO_USER } from "./lib/mockSupabase";
import AuthGate from "./components/AuthGate";
import Board from "./components/Board";
import ResetPassword from "./components/ResetPassword";
import SharedProjectView from "./components/SharedProjectView";
import { StandaloneIntakeForm } from "./components/intake/IntakeFormsView";

const DEV_BYPASS_AUTH = import.meta.env.DEV && import.meta.env.VITE_DEV_BYPASS_AUTH === "true";
const DEV_USER = { id: "dev-user", email: "dev@localhost", user_metadata: { full_name: "Dev User" } };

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

  // Direct link to an intake form (/forms/<id>): the form on its own page, outside the app shell.
  // Submissions are recorded against whoever is signed in here, so the Intake Forms overview shows them.
  const formMatch = typeof window !== "undefined" && window.location.pathname.match(/^\/forms\/([^/?#]+)/);
  if (formMatch) {
    const formUser = DEMO_MODE ? DEMO_USER : session?.user || (DEV_BYPASS_AUTH ? DEV_USER : null);
    return <StandaloneIntakeForm formId={formMatch[1]} user={formUser} />;
  }

  // Public demo: no login. Everyone lands in the app as the sample admin, on in-memory data.
  if (DEMO_MODE) return <Board user={DEMO_USER} onSignOut={() => {}} />;

  // Public shared project link — handled BEFORE any auth check so anonymous visitors can view
  const sharedMatch = typeof window !== "undefined" && window.location.pathname.match(/^\/shared\/([^/?#]+)/);
  if (sharedMatch) {
    return <SharedProjectView token={sharedMatch[1]} />;
  }

  if (loading) return null;

  // Local-development shortcut: skips the login screen when no real session exists.
  // import.meta.env.DEV is false in production builds, so this is stripped from deploys.
  // Add ?nobypass to the URL to see the real login screen while the flag is on.
  if (DEV_BYPASS_AUTH && !session && !pendingSignup && !window.location.search.includes("nobypass")) {
    return <Board user={DEV_USER} onSignOut={() => {}} />;
  }

  // Pending signup screen — shown until admin approves, even if signUp gave us a session
  if (pendingSignup) return <AuthGate pendingSignup={pendingSignup} onClearPending={handleClearPending} />;

  // Password recovery flow takes precedence — show reset screen even if session exists
  if (isRecovery && session) return <ResetPassword onComplete={handleRecoveryComplete} />;

  if (!session) return <AuthGate onSignupComplete={setPendingSignup} />;

  return <Board user={session.user} onSignOut={handleSignOut} />;
}
