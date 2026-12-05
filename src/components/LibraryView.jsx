// Content Library: the advisor content library prototype, shown as-is inside Project HQ.
// The page itself lives in public/library/index.html (built from content-library/), so the
// same build is also reachable with no login at /library for demos.
//
// The sidebar's Content Library sub-items drive the page with postMessage ({ type: "fcl:go", view }),
// and the page reports where it is ({ type: "fcl:view", view }) so the sidebar can highlight it.
import { useEffect, useRef } from "react";
import { useTheme } from "../lib/theme.jsx";

const SRC = "/library/index.html";

export default function LibraryView({ target, onPageChange }) {
  const { dark } = useTheme();
  const frame = useRef(null);

  const send = (page) => {
    const win = frame.current?.contentWindow;
    if (win && page) win.postMessage({ type: "fcl:go", view: page }, window.location.origin);
  };

  // Sidebar picked a page: tell the library to open it.
  useEffect(() => { send(target?.page); }, [target]);

  // Library changed page on its own (its own nav, links): keep the sidebar in step.
  useEffect(() => {
    const onMsg = (e) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === "fcl:view" && onPageChange) onPageChange(e.data.view);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [onPageChange]);

  return (
    <iframe
      ref={frame}
      key={dark ? "dark" : "light"}
      src={`${SRC}?theme=${dark ? "dark" : "light"}`}
      title="Content Library"
      onLoad={() => send(target?.page)}
      style={{ display: "block", width: "100%", height: "100%", border: "none" }}
    />
  );
}
