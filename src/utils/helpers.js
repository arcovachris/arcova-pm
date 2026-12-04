export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function pD(d) {
  return d ? new Date(d + "T12:00:00") : null;
}

export function fD(d) {
  return d ? pD(d).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
}

export function dB(a, b) {
  return Math.round((b - a) / 864e5);
}

export function parseDeps(d) {
  return d ? d.split(",").filter(Boolean) : [];
}

export function calcDur(s, e) {
  return s && e ? Math.max(dB(pD(s), pD(e)), 0) : null;
}

export function addDays(d, n) {
  const r = new Date(d + "T12:00:00");
  r.setDate(r.getDate() + n);
  return r.toISOString().slice(0, 10);
}

// Build chronological task number map (sorted by start date, then due date, then created)
export function buildTaskNumMap(tasks) {
  const sorted = [...tasks].sort((a, b) => {
    const as = a.start || "9999";
    const bs = b.start || "9999";
    if (as !== bs) return as < bs ? -1 : 1;
    const ad = a.due || "9999";
    const bd = b.due || "9999";
    if (ad !== bd) return ad < bd ? -1 : 1;
    const ac = a.created || "9999";
    const bc = b.created || "9999";
    return ac < bc ? -1 : ac > bc ? 1 : 0;
  });
  const m = {};
  sorted.forEach((t, i) => (m[t.id] = i + 1));
  return m;
}
