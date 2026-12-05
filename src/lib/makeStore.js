// Make Studio — prototype data layer.
// Everything lives in the browser (localStorage), like the proofing prototype, so the whole
// flow can be clicked through without a backend. Advisors and teams here are made up.
//
// ID scheme (agreed 2026-12-05):
//   Document:           CODE-YYYYMMDD-vN          e.g. CLIENTBRO-20261203-v3
//   Before approval:    CODE-vN · Round R         e.g. CLIENTBRO-v4 · Round 2
//   Personalized copy:  <document ID>-SLUG-vK     e.g. CLIENTBRO-20261203-v3-JMERCER-v2
// CODE is set once per document. The date is the day that version was approved and never changes.
// vN is a whole number, reserved when a revision is opened and never reused. Review rounds do
// not change it. vK is that advisor's (or team's) running count for the document, across versions.
import { useSyncExternalStore } from "react";
import { BROCHURE_SLIDES, EXTRA_SLIDES } from "./brochureContent";

const KEY = "projecthq-make-v1";
export const ADMIN = "You (library admin)";

// ── Reference data ────────────────────────────────────────────────────────────
// Credential marks come from one controlled list, never from typed text.
export const CRED_MARKS = { CFP: "CFP®", CFA: "CFA®", CPA: "CPA", ChFC: "ChFC®", CAIA: "CAIA®", CPWA: "CPWA®", CTS: "CTS" };

// What each registration model may do. In the real build this is Compliance configuration;
// anything not configured is blocked (fail closed).
export const EXPORT_POLICY = {
  ria_only: { label: "RIA-only", formats: ["PDF", "PowerPoint", "Google Slides"], canRevise: true, note: "" },
  dual: { label: "Dual-registered", formats: ["PDF"], canRevise: false, note: "Dual-registered advisors get locked, as-is pieces only in the first release." },
};
export const policyFor = (advisor) => EXPORT_POLICY[advisor?.registration] || null;

// ── Slugs ─────────────────────────────────────────────────────────────────────
// Rule, tested on the 342 names in the website vs HubSpot sheet: first initial + up to 8 letters
// of the last name, letters only, designations and suffixes dropped. That left 4 clashes
// (8 people), so a clash takes the next digit. The slug is stored on the person and never changes.
const SUFFIX = /\b(jr|sr|ii|iii|iv)\.?$/i;
export function baseSlug(first, last) {
  const letters = (s) => s.normalize("NFKD").replace(/[^A-Za-z]/g, "").toUpperCase();
  const l = last.replace(/,.*$/, "").trim().replace(SUFFIX, "");
  return letters(first).slice(0, 1) + letters(l).slice(0, 8);
}
export function assignSlugs(people) {
  const seen = {};
  return people.map((p) => {
    const base = baseSlug(p.first, p.last);
    seen[base] = (seen[base] || 0) + 1;
    return { ...p, slug: seen[base] === 1 ? base : base + seen[base] };
  });
}

// ── IDs ───────────────────────────────────────────────────────────────────────
// The date in an ID is the local calendar day of approval.
export const ymd = (iso) => { const t = new Date(iso); return `${t.getFullYear()}${String(t.getMonth() + 1).padStart(2, "0")}${String(t.getDate()).padStart(2, "0")}`; };
export const versionOf = (doc, n) => doc.versions.find((v) => v.n === n);
export function docId(doc, n) {
  const v = versionOf(doc, n);
  return v?.approvedOn ? `${doc.code}-${ymd(v.approvedOn)}-v${n}` : `${doc.code}-v${n}`;
}
export function docLabel(doc, n) {
  const v = versionOf(doc, n);
  return v?.status === "in_review" ? `${docId(doc, n)} · Round ${v.round}` : docId(doc, n);
}
export const copyId = (doc, copy) => `${docId(doc, copy.docVersion)}-${copy.slug}-v${copy.n}`;
export const currentVersion = (doc) => doc.versions.find((v) => v.status === "released") || null;
export const nextCopyNumber = (s, code, slug) => 1 + Math.max(0, ...s.copies.filter((x) => x.docCode === code && x.slug === slug).map((x) => x.n));

export const VERSION_STATUS = {
  in_review: { label: "In review", tone: "blue" },
  released: { label: "Released", tone: "green" },
  superseded: { label: "Superseded", tone: "muted" },
  retired: { label: "Retired", tone: "muted" },
  withdrawn: { label: "Withdrawn before approval", tone: "muted" },
};
export const COPY_STATUS = {
  issued: { label: "Issued, no review needed", tone: "green" },
  in_review: { label: "In review", tone: "blue" },
  approved: { label: "Approved", tone: "green" },
  returned: { label: "Returned for changes", tone: "amber" },
};
// A copy is out of date as soon as the version it was built on is no longer the released one.
export function isOutOfDate(s, copy) {
  const doc = s.docs.find((d) => d.code === copy.docCode);
  return versionOf(doc, copy.docVersion)?.status !== "released";
}

// ── Personalization ───────────────────────────────────────────────────────────
export const fullName = (a) => `${a.first} ${a.last}`;
export const nameWithMarks = (a) => [fullName(a), ...(a.credentials || []).map((k) => CRED_MARKS[k] || k)].join(", ");
export const teamOf = (s, a) => (a?.teamId ? s.teams.find((t) => t.id === a.teamId) : null);

// The subject of a copy is an advisor or a team. A team copy shows the team lead on slide 10.
export function resolveSubject(s, subject) {
  if (subject.kind === "team") {
    const team = s.teams.find((t) => t.id === subject.id);
    const members = team.memberIds.map((id) => s.advisors.find((a) => a.id === id));
    return { kind: "team", advisor: members[0], team, members, slug: team.slug, label: `${team.name} (team)` };
  }
  const advisor = s.advisors.find((a) => a.id === subject.id);
  const team = teamOf(s, advisor);
  const members = team ? team.memberIds.map((id) => s.advisors.find((a) => a.id === id)) : [];
  return { kind: "advisor", advisor, team, members, slug: advisor.slug, label: fullName(advisor) };
}

// One row per slot on slides 10 and 11: what fills it, or what happens when it is missing.
export function slotReport(r) {
  const a = r.advisor;
  const rows = [
    { slot: "Name and credentials", value: nameWithMarks(a), state: "filled" },
    { slot: "Title", value: a.title, state: a.title ? "filled" : "omitted", rule: "Line is left out" },
    { slot: "Headshot", value: a.headshot ? "On file" : "", state: a.headshot ? "filled" : "fallback", rule: "Initials on a circle" },
    { slot: "Short bio", value: a.bio ? `${a.bio.split(/\s+/).length} words` : "", state: !a.bio ? "omitted" : a.bioStatus === "pending" ? "held" : "filled", rule: a.bio ? "Waiting for review in Advisor Identity" : "About section is left out" },
    { slot: "Qualifications", value: (a.qualifications || []).join("; "), state: a.qualifications?.length ? "filled" : "omitted", rule: "Section is left out" },
    { slot: "Email", value: a.email, state: a.email ? "filled" : "omitted", rule: "Line is left out" },
    { slot: "Phone", value: a.phone, state: a.phone ? "filled" : "omitted", rule: "Line is left out" },
    { slot: "Location", value: a.location, state: a.location ? "filled" : "omitted", rule: "Line is left out" },
    { slot: "Meeting link", value: a.meetingLink, state: a.meetingLink ? "filled" : "omitted", rule: "Button is hidden" },
    { slot: "Team slide", value: r.members.length > 1 ? `${r.team.name}, ${r.members.length} people` : "", state: r.members.length > 1 ? "filled" : "na", rule: "Solo advisor, so slide 11 is dropped" },
  ];
  return rows;
}
export const isHeld = (r) => slotReport(r).some((x) => x.state === "held");

// ── Revise path: the piece as a list of slides, and the edit summary against the master ──
export function baseSlideOrder(r) {
  return BROCHURE_SLIDES.filter((sl) => sl.kind !== "team" || r.members.length > 1).map((sl) => sl.id);
}
export const slideById = (id) => BROCHURE_SLIDES.find((s) => s.id === id) || EXTRA_SLIDES.find((s) => s.id === id);
export const slideName = (id) => { const s = slideById(id); return s.source ? s.title : `Slide ${s.n}: ${s.label}`; };

// edits = { removed: [slideId], added: [slideId], text: { "slideId.blockId": "new text" } }
export const emptyEdits = () => ({ removed: [], added: [], text: {} });
export function editSummary(edits) {
  const out = [];
  edits.removed.forEach((id) => out.push({ type: "removed", slide: slideName(id) }));
  edits.added.forEach((id) => { const s = slideById(id); out.push({ type: "added", slide: s.title, source: s.source }); });
  Object.entries(edits.text).forEach(([key, after]) => {
    const [sid, bid] = key.split(".");
    const before = slideById(sid).blocks.find((b) => b.id === bid).text;
    if (after.trim() !== before.trim()) out.push({ type: "text", slide: slideName(sid), before, after: after.trim() });
  });
  return out;
}
export function finalSlides(r, edits) {
  const ids = baseSlideOrder(r).filter((id) => !edits.removed.includes(id));
  const at = ids.indexOf("s12");
  ids.splice(at === -1 ? ids.length : at, 0, ...edits.added); // added slides sit before the disclosure
  return ids;
}

// ── Seed data (all people and teams are fictional) ────────────────────────────
const BIO = (n, extra) => `${n} has worked with families, founders and executives for more than fifteen years, helping them organize their finances around the goals that matter most to them. ${extra}`;
function seedPeople() {
  const P = (id, first, last, o = {}) => ({
    id, first, last, title: "Senior Vice President, Wealth Advisor", registration: "ria_only", headshot: true, bioStatus: "approved",
    email: `${first.toLowerCase()}.${last.toLowerCase().replace(/[^a-z]/g, "")}@example.com`, phone: "+1 555 010 0100", location: "Austin, TX",
    meetingLink: `https://meetings.example.com/${first.toLowerCase()}-${last.toLowerCase().replace(/[^a-z]/g, "")}`,
    credentials: ["CFP"], qualifications: ["BA in Economics", "CFP® professional"], bio: BIO(first, "Before joining Farther, they led a planning team at a national wealth firm."), teamId: null, ...o,
  });
  return assignSlugs([
    P("a1", "John", "Mercer", { location: "Denver, CO", credentials: ["CFP", "CFA"], qualifications: ["MBA, finance", "CFA® charterholder", "CFP® professional"] }),
    P("a2", "Joan", "Mercer", { location: "Portland, OR", teamId: "t1" }),
    P("a3", "Priya", "Raman", { teamId: "t1", credentials: ["CPA"], qualifications: ["CPA, 12 years in tax planning"] }),
    P("a4", "Marcus", "Oyelaran", { teamId: "t1", title: "Vice President, Wealth Advisor", headshot: false }),
    P("a5", "Elena", "Brightwater-Castellanos", { teamId: "t1", title: "Client Service Associate", credentials: [], qualifications: [] }),
    P("a6", "Dana", "Whitfield", { headshot: false, phone: "", meetingLink: "", credentials: [], qualifications: [], location: "Tampa, FL" }),
    P("a7", "Samuel", "Okafor", { bioStatus: "pending", location: "Chicago, IL" }),
    P("a8", "Rosa", "Delgado", { bio: "", location: "Phoenix, AZ" }),
    P("a9", "Theo", "Lindqvist", { registration: "dual", location: "Boston, MA", teamId: "t2" }),
    P("a10", "Grace", "Nakamura", { teamId: "t2", title: "Vice President, Wealth Advisor" }),
    P("a11", "Henry", "Vale, Jr.", { registration: "", location: "Nashville, TN" }),
  ]);
}
const TEAMS = [
  { id: "t1", name: "Cedar Point Wealth", slug: "CEDARPOINT", memberIds: ["a2", "a3", "a4", "a5"] },
  { id: "t2", name: "Lindqvist Nakamura Group", slug: "LINDNAKA", memberIds: ["a9", "a10"] },
];

const d = (s) => new Date(s.length === 10 ? `${s}T12:00` : s).toISOString(); // date-only seeds mean midday, local time
function seed() {
  const docs = [
    { code: "CLIENTBRO", title: "Client Brochure", type: "Brochure", personalizable: true, versions: [
      { n: 1, status: "superseded", round: 2, openedOn: d("2026-06-08"), approvedOn: d("2026-06-15"), note: "First release." },
      { n: 2, status: "superseded", round: 1, openedOn: d("2026-09-18"), approvedOn: d("2026-09-22"), note: "New services slide and updated custodians." },
      { n: 3, status: "released", round: 3, openedOn: d("2026-11-20"), approvedOn: d("2026-12-03"), note: "Re-approved after the SEC audit. Updated disclosure." },
    ] },
    { code: "MKTBRIEF", title: "Market Briefing Handout", type: "Handout", personalizable: false, versions: [
      { n: 1, status: "released", round: 1, openedOn: d("2026-11-02"), approvedOn: d("2026-11-05"), note: "First release." },
      { n: 2, status: "in_review", round: 2, openedOn: d("2026-12-01"), approvedOn: null, note: "Year-end update." },
    ] },
    { code: "RETCHECK", title: "Retirement Readiness Checklist", type: "Handout", personalizable: false, versions: [
      { n: 1, status: "retired", round: 1, openedOn: d("2026-03-03"), approvedOn: d("2026-03-10"), retiredOn: d("2026-11-14"), note: "First release." },
    ] },
  ];
  const copy = (o) => ({ id: "c-" + Math.random().toString(36).slice(2, 9), docCode: "CLIENTBRO", mode: "as_is", status: "issued", round: 1, format: "PDF", edits: emptyEdits(), ...o });
  const copies = [
    copy({ docVersion: 2, subject: { kind: "advisor", id: "a1" }, slug: "JMERCER", n: 1, createdAt: d("2026-10-02T15:10") }),
    copy({ docVersion: 3, subject: { kind: "advisor", id: "a1" }, slug: "JMERCER", n: 2, createdAt: d("2026-12-04T09:20") }),
    copy({ docVersion: 2, subject: { kind: "advisor", id: "a6" }, slug: "DWHITFIEL", n: 1, createdAt: d("2026-10-11T11:45") }),
    copy({ docVersion: 3, subject: { kind: "team", id: "t1" }, slug: "CEDARPOINT", n: 1, createdAt: d("2026-12-04T14:05"), format: "PowerPoint" }),
    copy({ docVersion: 3, subject: { kind: "advisor", id: "a3" }, slug: "PRAMAN", n: 1, createdAt: d("2026-12-05T10:30"), mode: "revised", status: "in_review", format: "Google Slides",
      edits: { removed: ["s8"], added: ["x1"], text: { "s3.body": "Your advisor is your first call when you have a question about your plan, your taxes or a decision you are weighing." } } }),
  ];
  const E = (ts, action, target, detail, actor = ADMIN, reason = "") => ({ id: "e-" + Math.random().toString(36).slice(2, 9), ts: d(ts), actor, action, target, detail, reason });
  const log = [
    E("2026-03-03T10:00", "Document added", "RETCHECK-v1", "Retirement Readiness Checklist added to the library. Version 1 opened."),
    E("2026-03-10T16:20", "Approved and released", "RETCHECK-20260310-v1", "Approved in Round 1 and released for advisor use.", "Priya Shah (Compliance)"),
    E("2026-06-08T09:15", "Document added", "CLIENTBRO-v1", "Client Brochure added to the library. Version 1 opened."),
    E("2026-06-11T13:40", "Routed for review", "CLIENTBRO-v1", "Round 2 routed after changes were requested in Round 1."),
    E("2026-06-15T15:05", "Approved and released", "CLIENTBRO-20260615-v1", "Approved in Round 2 and released for advisor use.", "Priya Shah (Compliance)"),
    E("2026-09-18T09:00", "Version opened", "CLIENTBRO-v2", "Version 2 opened: new services slide and updated custodians."),
    E("2026-09-22T11:30", "Approved and released", "CLIENTBRO-20260922-v2", "Approved in Round 1 and released. CLIENTBRO-20260615-v1 superseded.", "Priya Shah (Compliance)"),
    E("2026-10-02T15:10", "Copy issued", "CLIENTBRO-20260922-v2-JMERCER-v1", "Personalized as is for John Mercer. PDF.", "Alex Rivera (associate)"),
    E("2026-10-11T11:45", "Copy issued", "CLIENTBRO-20260922-v2-DWHITFIEL-v1", "Personalized as is for Dana Whitfield. PDF.", "Alex Rivera (associate)"),
    E("2026-11-02T10:00", "Document added", "MKTBRIEF-v1", "Market Briefing Handout added to the library. Version 1 opened."),
    E("2026-11-05T14:00", "Approved and released", "MKTBRIEF-20261105-v1", "Approved in Round 1 and released for advisor use.", "Priya Shah (Compliance)"),
    E("2026-11-14T09:30", "Retired", "RETCHECK-20260310-v1", "Removed from the advisor shelf. Record and history kept.", ADMIN, "Contribution limits are out of date for 2027."),
    E("2026-11-20T10:10", "Version opened", "CLIENTBRO-v3", "Version 3 opened after the SEC audit."),
    E("2026-11-25T16:00", "Routed for review", "CLIENTBRO-v3", "Round 2 routed after changes were requested in Round 1."),
    E("2026-12-01T09:00", "Version opened", "MKTBRIEF-v2", "Version 2 opened: year-end update."),
    E("2026-12-01T12:15", "Routed for review", "CLIENTBRO-v3", "Round 3 routed after changes were requested in Round 2."),
    E("2026-12-03T15:45", "Approved and released", "CLIENTBRO-20261203-v3", "Approved in Round 3 and released. CLIENTBRO-20260922-v2 superseded. 2 personalized copies flagged out of date.", "Priya Shah (Compliance)"),
    E("2026-12-03T17:00", "Routed for review", "MKTBRIEF-v2", "Round 2 routed after changes were requested in Round 1."),
    E("2026-12-04T09:20", "Copy issued", "CLIENTBRO-20261203-v3-JMERCER-v2", "Personalized as is for John Mercer. PDF. Replaces his copy of version 2.", "Alex Rivera (associate)"),
    E("2026-12-04T14:05", "Copy issued", "CLIENTBRO-20261203-v3-CEDARPOINT-v1", "Personalized as is for Cedar Point Wealth (team). PowerPoint.", "Alex Rivera (associate)"),
    E("2026-12-05T10:30", "Revised copy submitted", "CLIENTBRO-20261203-v3-PRAMAN-v1", "Priya Raman submitted a revised copy: 1 slide removed, 1 slide added, 1 text change. Round 1.", "Priya Raman (advisor)"),
  ];
  return { advisors: seedPeople(), teams: TEAMS, docs, copies, log };
}

// ── Store plumbing ────────────────────────────────────────────────────────────
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch { /* fall through to seed */ }
  return seed();
}
let state = load();
const listeners = new Set();
function commit(next) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export function useMakeStore() { return useSyncExternalStore(subscribe, () => state); }
function mutate(fn) { const next = structuredClone(state); const out = fn(next); commit(next); return out; }
export const resetMakeDemo = () => commit(seed());

// The audit log is append-only: nothing in this file edits or removes an entry.
function audit(s, action, target, detail, { actor = ADMIN, reason = "" } = {}) {
  s.log.push({ id: "e-" + Math.random().toString(36).slice(2, 9), ts: new Date().toISOString(), actor, action, target, detail, reason });
}

// ── Library admin actions ─────────────────────────────────────────────────────
export function addDocument({ code, title, type }) {
  mutate((s) => {
    s.docs.push({ code, title, type, personalizable: false, versions: [{ n: 1, status: "in_review", round: 1, openedOn: new Date().toISOString(), approvedOn: null, note: "First release." }] });
    audit(s, "Document added", `${code}-v1`, `${title} added to the library. Version 1 opened and routed, Round 1.`);
  });
}
export function openVersion(code, note) {
  mutate((s) => {
    const doc = s.docs.find((x) => x.code === code);
    const n = Math.max(...doc.versions.map((v) => v.n)) + 1; // numbers are never reused, even after a withdrawal
    doc.versions.push({ n, status: "in_review", round: 1, openedOn: new Date().toISOString(), approvedOn: null, note });
    audit(s, "Version opened", `${code}-v${n}`, `Version ${n} opened and routed, Round 1${note ? `: ${note}` : "."}`);
  });
}
export function routeRound(code, n) {
  mutate((s) => {
    const v = versionOf(s.docs.find((x) => x.code === code), n);
    v.round += 1;
    audit(s, "Routed for review", `${code}-v${n}`, `Round ${v.round} routed after changes were requested in Round ${v.round - 1}.`);
  });
}
export function approveVersion(code, n) {
  mutate((s) => {
    const doc = s.docs.find((x) => x.code === code);
    const v = versionOf(doc, n);
    const prev = currentVersion(doc);
    const prevId = prev ? docId(doc, prev.n) : null;
    v.status = "released";
    v.approvedOn = new Date().toISOString();
    let flagged = 0;
    if (prev) { prev.status = "superseded"; flagged = s.copies.filter((x) => x.docCode === code && x.docVersion === prev.n).length; }
    audit(s, "Approved and released", docId(doc, n), `Approved in Round ${v.round} and released.${prevId ? ` ${prevId} superseded.` : ""}${flagged ? ` ${flagged} personalized ${flagged === 1 ? "copy" : "copies"} flagged out of date.` : ""}`);
  });
}
export function withdrawVersion(code, n, reason) {
  mutate((s) => {
    const doc = s.docs.find((x) => x.code === code);
    versionOf(doc, n).status = "withdrawn";
    audit(s, "Withdrawn", `${code}-v${n}`, `Version ${n} withdrawn before approval. The number is not reused.`, { reason });
  });
}
export function retireVersion(code, n, reason) {
  mutate((s) => {
    const doc = s.docs.find((x) => x.code === code);
    const v = versionOf(doc, n);
    v.status = "retired"; v.retiredOn = new Date().toISOString();
    const flagged = s.copies.filter((x) => x.docCode === code && x.docVersion === n).length;
    audit(s, "Retired", docId(doc, n), `Removed from the advisor shelf. Record and history kept.${flagged ? ` ${flagged} personalized ${flagged === 1 ? "copy" : "copies"} flagged out of date.` : ""}`, { reason });
  });
}
export function restoreVersion(code, n, reason) {
  mutate((s) => {
    const doc = s.docs.find((x) => x.code === code);
    if (currentVersion(doc)) return; // only one released version at a time
    versionOf(doc, n).status = "released";
    audit(s, "Restored", docId(doc, n), "Returned to the advisor shelf.", { reason });
  });
}

// ── Personalized copies ───────────────────────────────────────────────────────
export function issueCopy({ code, subject, format, replaces }) {
  return mutate((s) => {
    const doc = s.docs.find((x) => x.code === code);
    const r = resolveSubject(s, subject);
    const c = { id: "c-" + Math.random().toString(36).slice(2, 9), docCode: code, docVersion: currentVersion(doc).n, subject, slug: r.slug, n: nextCopyNumber(s, code, r.slug), mode: "as_is", status: "issued", round: 1, format, edits: emptyEdits(), createdAt: new Date().toISOString() };
    s.copies.push(c);
    audit(s, "Copy issued", copyId(doc, c), `Personalized as is for ${r.label}. ${format}.${replaces ? ` Replaces ${replaces}.` : ""}`);
    return copyId(doc, c);
  });
}
export function submitRevised({ code, subject, format, edits }) {
  return mutate((s) => {
    const doc = s.docs.find((x) => x.code === code);
    const r = resolveSubject(s, subject);
    const c = { id: "c-" + Math.random().toString(36).slice(2, 9), docCode: code, docVersion: currentVersion(doc).n, subject, slug: r.slug, n: nextCopyNumber(s, code, r.slug), mode: "revised", status: "in_review", round: 1, format, edits, createdAt: new Date().toISOString() };
    s.copies.push(c);
    const sum = editSummary(edits);
    const count = (t, one, many) => { const k = sum.filter((x) => x.type === t).length; return k ? `${k} ${k === 1 ? one : many}` : null; };
    const parts = [count("removed", "slide removed", "slides removed"), count("added", "slide added", "slides added"), count("text", "text change", "text changes")].filter(Boolean);
    audit(s, "Revised copy submitted", copyId(doc, c), `${r.label} submitted a revised copy: ${parts.join(", ")}. Round 1.`, { actor: `${fullName(r.advisor)} (advisor)` });
    return copyId(doc, c);
  });
}
export function decideCopy(id, decision, note) {
  mutate((s) => {
    const c = s.copies.find((x) => x.id === id);
    const doc = s.docs.find((x) => x.code === c.docCode);
    c.status = decision === "approve" ? "approved" : "returned";
    c.reviewNote = note || "";
    audit(s, decision === "approve" ? "Revised copy approved" : "Revised copy returned", copyId(doc, c), decision === "approve" ? `Approved in Round ${c.round}. Cleared for use.` : `Returned for changes in Round ${c.round}.`, { actor: "Sasha (supervisor)", reason: note });
  });
}
// A returned copy goes back for another round under the same ID.
export function resubmitCopy(id) {
  mutate((s) => {
    const c = s.copies.find((x) => x.id === id);
    const doc = s.docs.find((x) => x.code === c.docCode);
    c.round += 1; c.status = "in_review";
    audit(s, "Revised copy resubmitted", copyId(doc, c), `Round ${c.round} routed after changes were requested in Round ${c.round - 1}.`, { actor: "Advisor" });
  });
}
export function logExport(id, format) {
  mutate((s) => {
    const c = s.copies.find((x) => x.id === id);
    audit(s, "Copy exported", copyId(s.docs.find((x) => x.code === c.docCode), c), `Downloaded as ${format}.`);
  });
}
