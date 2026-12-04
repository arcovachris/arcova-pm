// Public demo shell: the Proofs module on its own, with no login and no connection to
// Project HQ data. Shown instead of the full app when the build sets VITE_PUBLIC_DEMO=true.
import { useState } from "react";
import { FONT } from "../../utils/constants";
import { useTheme, useColors } from "../../lib/theme.jsx";
import ProofsView from "./ProofsView";

export default function ProofsDemo() {
  const c = useColors();
  const { dark, toggle } = useTheme();
  const [logoOk, setLogoOk] = useState(true);
  return (
    <div style={{ fontFamily: FONT, background: c.bg, minHeight: "100vh", color: c.text, display: "flex", flexDirection: "column" }}>
      <header style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 12, padding: "14px 28px", background: c.bgSidebar, borderBottom: `1px solid ${c.sidebarBorder}` }}>
        {logoOk && (
          <>
            <img src={dark ? "/brand/logo-light.svg" : "/brand/logo.svg"} alt="Logo" onError={() => setLogoOk(false)} style={{ height: 23, width: "auto", display: "block" }} />
            <span style={{ width: 1, height: 18, background: c.sidebarBorder }} />
          </>
        )}
        <span style={{ fontSize: 11, fontWeight: 500, color: c.sidebarMuted, letterSpacing: "0.14em" }}>PROJECT HQ · PROOFS</span>
        <span style={{ padding: "2px 9px", borderRadius: 999, fontSize: 11, fontWeight: 600, color: c.accentAmber, border: `1px solid ${c.accentAmber}66` }}>Prototype</span>
        <div style={{ flex: 1 }} />
        <button onClick={toggle} style={{ background: "none", border: `1px solid ${c.sidebarBorder}`, borderRadius: 8, padding: "6px 12px", color: c.sidebarMuted, fontFamily: FONT, fontSize: 12.5, cursor: "pointer" }}>{dark ? "Light mode" : "Dark mode"}</button>
      </header>
      <main style={{ flex: 1, padding: "24px 28px 40px" }}>
        <ProofsView />
      </main>
    </div>
  );
}
