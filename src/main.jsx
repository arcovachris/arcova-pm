import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { ThemeProvider } from "./lib/theme.jsx";

// VITE_PUBLIC_DEMO=true builds the login-free Proofs demo instead of the full app.
// The full app (and its Supabase client) is never loaded in that build, so a demo
// link exposes no Project HQ data and needs no Supabase keys.
const PUBLIC_DEMO = import.meta.env.VITE_PUBLIC_DEMO === "true";
const Root = PUBLIC_DEMO ? lazy(() => import("./components/proofing/ProofsDemo.jsx")) : lazy(() => import("./App.jsx"));

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ThemeProvider>
      <Suspense fallback={null}>
        <Root />
      </Suspense>
    </ThemeProvider>
  </StrictMode>
);
