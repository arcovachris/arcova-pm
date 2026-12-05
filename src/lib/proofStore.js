// Proofing module — prototype data layer.
// Everything lives in the browser (localStorage for records, IndexedDB for uploaded files)
// so the whole flow can be demoed without a backend. Swap this file for Supabase later.
import { useSyncExternalStore } from "react";

const KEY = "projecthq-proofs-v3";
export const ME = "me";

export const TEAM = [
  { id: ME, name: "You", title: "Proof owner", email: "you@example.com" },
  { id: "u1", name: "Maya Patel", title: "Marketing", email: "maya@example.com" },
  { id: "u2", name: "Jordan Lee", title: "Design", email: "jordan@example.com" },
  { id: "u3", name: "Priya Shah", title: "Compliance", email: "priya@example.com" },
  { id: "u4", name: "Daniel Kim", title: "Legal", email: "daniel@example.com" },
  { id: "u5", name: "Elena Torres", title: "Leadership", email: "elena@example.com" },
  { id: "u6", name: "Marcus Reid", title: "Leadership", email: "marcus@example.com" },
  { id: "u7", name: "Sam Okafor", title: "Sales", email: "sam@example.com" },
];
export const person = (id) => TEAM.find((p) => p.id === id) || { id, name: "Unknown", title: "", email: "" };
export const initials = (name) => name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();

export const DECISIONS = {
  approved: { label: "Approved", short: "Approved", approving: true, tone: "green" },
  approved_changes: { label: "Approved with changes", short: "Approved w/ changes", approving: true, tone: "green" },
  changes_needed: { label: "Changes needed", short: "Changes needed", approving: false, tone: "amber" },
  rejected: { label: "Rejected", short: "Rejected", approving: false, tone: "red" },
};
export const DECISION_HELP = {
  approved: "Good to go as is.",
  approved_changes: "Approved once my comments are addressed. I don't need to see it again.",
  changes_needed: "Make my changes and send it back to me.",
  rejected: "Not approved. Needs significant rework.",
};

// Document version vs. review round.
// A proof belongs to one document version (docVersion: 1, 2, 3...). That number is fixed while
// the proof is in review and is never reused once approved. Each time a file is routed is a
// round. Internally `version` still counts every routed file; roundBase is the count at the
// point the current document version opened, so the round shown is version - roundBase.
export const docVersionOf = (x) => x.docVersion || 1;
export const roundOf = (x) => x.version - (x.roundBase || 0);

export const uid = () => Math.random().toString(36).slice(2, 10);

// ── Uploaded files (IndexedDB) ────────────────────────────────────────────────
function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("projecthq-proof-files", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function putFile(key, blob) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("files", "readwrite");
    tx.objectStore("files").put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
export async function getFile(key) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const req = db.transaction("files").objectStore("files").get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export function fileTypeOf(file) {
  const n = file.name.toLowerCase();
  if (file.type === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (file.type.startsWith("image/")) return "image";
  return "office"; // Word / PowerPoint / anything else: needs server-side conversion
}

// ── Seed data ─────────────────────────────────────────────────────────────────
const r = (userId, role) => ({ userId, role, sentAt: null, openedAt: null, commentedAt: null, decision: null, decidedAt: null });
const stage = (name, recipients) => ({ id: uid(), name, status: "pending", recipients });

function seed() {
  const now = Date.now();
  const h = (n) => new Date(now - n * 3600e3).toISOString();
  const done = (userId, role, hrs, decision) => ({ userId, role, sentAt: h(hrs + 6), openedAt: h(hrs + 3), commentedAt: decision === "approved" ? null : h(hrs + 1), decision: role === "approver" ? decision : null, decidedAt: role === "approver" ? h(hrs) : null });

  const templates = [
    { id: "t-standard", name: "Standard: Internal, Compliance, Leadership", stages: [
      { name: "Internal", recipients: [{ userId: "u1", role: "approver" }, { userId: "u2", role: "approver" }, { userId: "u7", role: "reviewer" }] },
      { name: "Compliance", recipients: [{ userId: "u3", role: "approver" }, { userId: "u4", role: "approver" }] },
      { name: "Leadership", recipients: [{ userId: "u5", role: "approver" }, { userId: "u6", role: "approver" }] },
    ] },
    { id: "t-quick", name: "Quick review: one stage", stages: [
      { name: "Review", recipients: [{ userId: "u1", role: "approver" }, { userId: "u2", role: "reviewer" }] },
    ] },
    { id: "t-compliance", name: "Compliance only", stages: [
      { name: "Compliance", recipients: [{ userId: "u3", role: "approver" }, { userId: "u4", role: "approver" }] },
    ] },
  ];

  const proofs = [
    {
      id: "p-brochure", title: "Q1 Product Brochure", fileName: "Q1-product-brochure.pdf", fileType: "sample", sampleId: "brochure", fileKey: null,
      ownerId: ME, createdAt: h(52), version: 1, status: "in_review", currentStage: 1,
      stages: [
        { id: uid(), name: "Internal", status: "complete", recipients: [done("u1", "approver", 30, "approved"), done("u2", "approver", 28, "approved_changes"), done("u7", "reviewer", 33, null)] },
        { id: uid(), name: "Compliance", status: "active", recipients: [
          { ...r("u3", "approver"), sentAt: h(27), openedAt: h(20), commentedAt: h(19) },
          { ...r("u4", "approver"), sentAt: h(27) },
        ] },
        stage("Leadership", [r("u5", "approver"), r("u6", "approver")]),
      ],
      comments: [
        { id: uid(), authorId: "u2", page: 1, version: 1, createdAt: h(29), resolved: true, text: "Headline feels long. Can we tighten it to one line?", replies: [{ id: uid(), authorId: ME, createdAt: h(28), text: "Agreed, shortening in the next round." }],
          markup: { type: "rect", color: "#2f6b73", x: 66, y: 150, w: 700, h: 205 } },
        { id: uid(), authorId: "u3", page: 1, version: 1, createdAt: h(19), resolved: false, text: "\"Guaranteed results\" needs a disclaimer or should be reworded. We can't use guarantee language without the footnote.", replies: [],
          markup: { type: "arrow", color: "#c8473f", x1: 540, y1: 545, x2: 285, y2: 618 } },
        { id: uid(), authorId: "u7", page: 2, version: 1, createdAt: h(34), resolved: false, text: "Love the pricing table. Could we add the annual discount?", replies: [], markup: { type: "pin", color: "#c99a2e", x: 520, y: 420 } },
      ],
      activity: [
        { ts: h(52), text: "You routed Round 1." },
        { ts: h(52), text: "Stage 1 (Internal): review email sent to Maya Patel, Jordan Lee, Sam Okafor." },
        { ts: h(28), text: "Stage 1 (Internal) approved by everyone." },
        { ts: h(27), text: "Stage 2 (Compliance): review email sent to Priya Shah, Daniel Kim." },
      ],
    },
    {
      id: "p-investor", title: "Investor Update, November", fileName: "investor-update-nov.pptx", fileType: "sample", sampleId: "update", fileKey: null,
      ownerId: ME, createdAt: h(76), version: 1, status: "held", currentStage: 0,
      stages: [
        { id: uid(), name: "Leadership", status: "held", recipients: [done("u5", "approver", 40, "approved"), done("u6", "approver", 22, "changes_needed"), done("u1", "approver", 44, "approved_changes")] },
      ],
      comments: [
        { id: uid(), authorId: "u6", page: 1, version: 1, createdAt: h(23), resolved: false, text: "Revenue figure is out of date. Please use the closed October number and send it back to me.", replies: [], markup: { type: "ellipse", color: "#c8473f", x: 62, y: 290, w: 340, h: 140 } },
      ],
      activity: [
        { ts: h(76), text: "You routed Round 1." },
        { ts: h(76), text: "Stage 1 (Leadership): review email sent to Elena Torres, Marcus Reid, Maya Patel." },
        { ts: h(22), text: "Stage 1 (Leadership) is on hold: Marcus Reid selected Changes needed." },
      ],
    },
    {
      id: "p-onepager", title: "Partner Program One-Pager", fileName: "partner-one-pager.docx", fileType: "sample", sampleId: "onepager", fileKey: null,
      ownerId: "u1", createdAt: h(9), version: 1, status: "in_review", currentStage: 0,
      stages: [
        { id: uid(), name: "Internal", status: "active", recipients: [{ ...r(ME, "approver"), sentAt: h(9) }, { ...r("u2", "reviewer"), sentAt: h(9), openedAt: h(4) }] },
        stage("Compliance", [r("u3", "approver")]),
      ],
      comments: [],
      activity: [
        { ts: h(9), text: "Maya Patel routed Round 1." },
        { ts: h(9), text: "Stage 1 (Internal): review email sent to You, Jordan Lee." },
      ],
    },
    {
      id: "p-banner", title: "Homepage Hero Banner", fileName: "hero-banner-v3.png", fileType: "sample", sampleId: "banner", fileKey: null,
      ownerId: ME, createdAt: h(170), version: 2, status: "approved", currentStage: 0,
      stages: [
        { id: uid(), name: "Review", status: "complete", recipients: [done("u2", "approver", 120, "approved"), done("u5", "approver", 110, "approved")] },
      ],
      routedAt: h(130), versionNote: "New headline and a lighter background, per Jordan's notes.",
      history: [
        { version: 1, fileName: "hero-banner-v1.png", fileType: "sample", sampleId: "banner", fileKey: null, routedAt: h(170), closedAt: h(130), status: "held", currentStage: 0, note: "",
          stages: [{ id: uid(), name: "Review", status: "held", recipients: [done("u2", "approver", 150, "changes_needed"), done("u5", "approver", 145, "approved")] }] },
      ],
      comments: [
        { id: uid(), authorId: "u2", page: 1, version: 1, createdAt: h(151), resolved: true, text: "Headline is hard to read on this background. Can we lighten it and shorten the line?", replies: [], markup: { type: "rect", color: "#c8473f", x: 55, y: 90, w: 620, h: 90 } },
      ],
      activity: [
        { ts: h(170), text: "You routed Round 1." },
        { ts: h(146), text: "Stage 1 (Review) is on hold: Jordan Lee selected Changes needed." },
        { ts: h(130), text: "You routed Round 2, starting again at Stage 1 (Review)." },
        { ts: h(110), text: "All stages approved. This asset is approved for external use." },
      ],
    },
    // Proofs that come from a task. projectId/taskId match the sample projects in demoSeed.js.
    {
      id: "p-personalized", title: "Harper & Co personalized brochure", fileName: "harper-co-personalized-brochure-v1.pdf", fileType: "sample", sampleId: "personalized", fileKey: null,
      ownerId: ME, createdAt: h(30), version: 1, status: "in_review", currentStage: 1,
      projectId: "proj-pers-1", taskId: "t-pers-3",
      stages: [
        { id: uid(), name: "Design check", status: "complete", recipients: [done("u2", "approver", 20, "approved_changes")] },
        { id: uid(), name: "Compliance", status: "active", recipients: [{ ...r("u3", "approver"), sentAt: h(19), openedAt: h(6), commentedAt: h(5) }] },
      ],
      comments: [
        { id: uid(), authorId: "u2", page: 1, version: 1, createdAt: h(21), resolved: true, text: "Headshot is the low-resolution version. Swap in the original from the advisor's folder.", replies: [{ id: uid(), authorId: ME, createdAt: h(20), text: "Done, updated in the next round." }],
          markup: { type: "rect", color: "#2f6b73", x: 64, y: 190, w: 190, h: 220 } },
        { id: uid(), authorId: "u3", page: 1, version: 1, createdAt: h(5), resolved: false, text: "The performance figure needs its required disclosure in the footer before this can go to the advisor.", replies: [],
          markup: { type: "arrow", color: "#c8473f", x1: 650, y1: 860, x2: 570, y2: 792 } },
      ],
      activity: [
        { ts: h(30), text: "You routed Round 1." },
        { ts: h(30), text: "Stage 1 (Design check): review email sent to Jordan Lee." },
        { ts: h(20), text: "Stage 1 (Design check) approved by everyone." },
        { ts: h(19), text: "Stage 2 (Compliance): review email sent to Priya Shah." },
      ],
    },
    {
      id: "p-blog", title: "Blog draft: How to create a blog", fileName: "how-to-create-a-blog-draft.pdf", fileType: "sample", sampleId: "blog", fileKey: null,
      ownerId: ME, createdAt: h(14), version: 1, status: "in_review", currentStage: 0,
      projectId: "proj-blog", taskId: "t-blog-4",
      stages: [
        { id: uid(), name: "Editorial review", status: "active", recipients: [{ ...r("u1", "approver"), sentAt: h(14), openedAt: h(8) }, { ...r("u7", "reviewer"), sentAt: h(14), openedAt: h(10), commentedAt: h(9) }] },
        stage("Compliance", [r("u3", "approver")]),
      ],
      comments: [
        { id: uid(), authorId: "u7", page: 1, version: 1, createdAt: h(9), resolved: false, text: "Step 3 reads a little thin. Could we add one concrete example?", replies: [], markup: { type: "pin", color: "#c99a2e", x: 640, y: 640 } },
      ],
      activity: [
        { ts: h(14), text: "You routed Round 1." },
        { ts: h(14), text: "Stage 1 (Editorial review): review email sent to Maya Patel, Sam Okafor." },
      ],
    },
  ];
  return { persona: ME, templates, proofs };
}

// ── Store plumbing ────────────────────────────────────────────────────────────
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fall through to seed */ }
  return seed();
}
let state = load();
const listeners = new Set();
function commit(next) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or unavailable */ }
  listeners.forEach((l) => l());
}
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export function useProofStore() { return useSyncExternalStore(subscribe, () => state); }

function mutate(fn) {
  const next = structuredClone(state);
  fn(next);
  commit(next);
}
function withProof(id, fn) {
  mutate((s) => { const p = s.proofs.find((x) => x.id === id); if (p) fn(p, s); });
}
const nowIso = () => new Date().toISOString();
const log = (p, text) => p.activity.push({ ts: nowIso(), text });
const stageLabel = (p, i) => `Stage ${i + 1} (${p.stages[i].name})`;

function activateStage(p, i) {
  const st = p.stages[i];
  st.status = "active";
  const ts = nowIso();
  st.recipients.forEach((x) => { x.sentAt = ts; });
  p.currentStage = i;
  p.status = "in_review";
  log(p, `${stageLabel(p, i)}: review email sent to ${st.recipients.map((x) => person(x.userId).name).join(", ")}.`);
}
function completeStage(p, how) {
  const i = p.currentStage;
  p.stages[i].status = "complete";
  log(p, `${stageLabel(p, i)} ${how}.`);
  if (i + 1 < p.stages.length) activateStage(p, i + 1);
  else { p.status = "approved"; log(p, "All stages approved. This asset is approved for external use."); }
}
// A stage moves on only once every approver has decided, and every decision is an approving one.
function evaluate(p) {
  const st = p.stages[p.currentStage];
  const approvers = st.recipients.filter((x) => x.role === "approver");
  if (!approvers.length || approvers.some((x) => !x.decision)) {
    if (st.status === "held") { st.status = "active"; p.status = "in_review"; }
    return;
  }
  const blockers = approvers.filter((x) => !DECISIONS[x.decision].approving);
  if (!blockers.length) return completeStage(p, "approved by everyone");
  const was = st.status;
  st.status = "held";
  p.status = "held";
  if (was !== "held") log(p, `${stageLabel(p, p.currentStage)} is on hold: ${blockers.map((x) => `${person(x.userId).name} selected ${DECISIONS[x.decision].label}`).join("; ")}.`);
}

// ── Queries ───────────────────────────────────────────────────────────────────
export function recipientOf(p, userId) {
  for (let i = 0; i < p.stages.length; i++) {
    const rec = p.stages[i].recipients.find((x) => x.userId === userId);
    if (rec) return { rec, stageIndex: i, stage: p.stages[i] };
  }
  return null;
}
// Recipients only see a proof once their stage has been sent.
export function canSee(p, userId) {
  if (p.ownerId === userId) return true;
  const hit = recipientOf(p, userId);
  return !!(hit && hit.rec.sentAt);
}
export function needsAction(p, userId) {
  const hit = recipientOf(p, userId);
  if (!hit || !hit.rec.sentAt || p.status === "approved") return false;
  if (hit.stageIndex !== p.currentStage) return false;
  return hit.rec.role === "approver" ? !hit.rec.decision : !hit.rec.openedAt;
}

// ── Actions ───────────────────────────────────────────────────────────────────
export const setPersona = (id) => mutate((s) => { s.persona = id; });
export const resetDemo = () => commit(seed());

export function createProof({ title, fileName, fileType, fileKey, stages, ownerId, projectId, taskId, docVersion = 1 }) {
  const id = "p-" + uid();
  mutate((s) => {
    const p = {
      id, title, fileName, fileType, fileKey, ownerId, createdAt: nowIso(), version: 1, docVersion, roundBase: 0, status: "in_review", currentStage: 0,
      stages: stages.map((st) => stage(st.name, st.recipients.map((x) => r(x.userId, x.role)))),
      comments: [], activity: [], history: [], routedAt: nowIso(), versionNote: "", projectId: projectId || null, taskId: taskId || null,
    };
    log(p, `${person(ownerId).name} routed document version ${docVersion}, Round 1.`);
    activateStage(p, 0);
    s.proofs.unshift(p);
  });
  return id;
}
export const deleteProof = (id) => mutate((s) => { s.proofs = s.proofs.filter((p) => p.id !== id); });

export function saveTemplate(name, stages) {
  mutate((s) => { s.templates.push({ id: "t-" + uid(), name, stages: stages.map((st) => ({ name: st.name, recipients: st.recipients.map(({ userId, role }) => ({ userId, role })) })) }); });
}

export function markOpened(id, userId) {
  const p = state.proofs.find((x) => x.id === id);
  const hit = p && recipientOf(p, userId);
  if (!hit || !hit.rec.sentAt || hit.rec.openedAt) return;
  withProof(id, (pp) => { recipientOf(pp, userId).rec.openedAt = nowIso(); });
}

export function addComment(id, { authorId, page, text, markup }) {
  withProof(id, (p) => {
    p.comments.push({ id: uid(), authorId, page, version: p.version, createdAt: nowIso(), resolved: false, text, markup: markup || null, replies: [] });
    const hit = recipientOf(p, authorId);
    if (hit && hit.rec.sentAt && !hit.rec.commentedAt) hit.rec.commentedAt = nowIso();
  });
}
export function addReply(id, commentId, { authorId, text }) {
  withProof(id, (p) => {
    const cm = p.comments.find((x) => x.id === commentId);
    if (!cm) return;
    cm.replies.push({ id: uid(), authorId, createdAt: nowIso(), text });
    const hit = recipientOf(p, authorId);
    if (hit && hit.rec.sentAt && !hit.rec.commentedAt) hit.rec.commentedAt = nowIso();
  });
}
export const toggleResolved = (id, commentId) => withProof(id, (p) => { const cm = p.comments.find((x) => x.id === commentId); if (cm) cm.resolved = !cm.resolved; });
export const deleteComment = (id, commentId) => withProof(id, (p) => { p.comments = p.comments.filter((x) => x.id !== commentId); });

export function setDecision(id, userId, decision) {
  withProof(id, (p) => {
    const hit = recipientOf(p, userId);
    if (!hit || hit.rec.role !== "approver" || hit.stageIndex !== p.currentStage || p.status === "approved") return;
    hit.rec.decision = decision;
    hit.rec.decidedAt = nowIso();
    log(p, `${person(userId).name} selected ${DECISIONS[decision].label}.`);
    evaluate(p);
  });
}

// Owner: send a held stage back to the people who asked to see it again.
export function resendToBlockers(id) {
  withProof(id, (p) => {
    const st = p.stages[p.currentStage];
    const ts = nowIso();
    const names = [];
    st.recipients.forEach((x) => {
      if (x.role === "approver" && x.decision && !DECISIONS[x.decision].approving) {
        Object.assign(x, { sentAt: ts, openedAt: null, commentedAt: null, decision: null, decidedAt: null });
        names.push(person(x.userId).name);
      }
    });
    if (!names.length) return;
    st.status = "active";
    p.status = "in_review";
    log(p, `${stageLabel(p, p.currentStage)} sent back for another look: ${names.join(", ")}.`);
  });
}
// Owner: move on without waiting (also the only way past a reviewer-only stage).
export function advanceStage(id) {
  withProof(id, (p) => { if (p.status !== "approved") completeStage(p, `moved forward by ${person(p.ownerId).name}`); });
}
// Owner: route a revised file. The outgoing round is frozen into history with its own file,
// routing, decisions and comments, so Round 1, Round 2, ... each stay on the record.
// While the proof is in review this is the next round of the same document version. Once the
// proof is approved that version is closed, so a new file opens the next document version at Round 1.
// startStage lets the owner skip stages that already approved the previous version.
export function routeVersion(id, { fileName, fileType, fileKey, startStage = 0, note = "" }) {
  withProof(id, (p) => {
    const ts = nowIso();
    p.history = p.history || [];
    p.history.push({
      version: p.version, docVersion: docVersionOf(p), roundBase: p.roundBase || 0, fileName: p.fileName, fileType: p.fileType, fileKey: p.fileKey, sampleId: p.sampleId || null,
      routedAt: p.routedAt || p.createdAt, closedAt: ts, status: p.status, currentStage: p.currentStage, note: p.versionNote || "",
      stages: structuredClone(p.stages),
    });
    const from = p.version;
    const reopened = p.status === "approved";
    if (reopened) { p.docVersion = docVersionOf(p) + 1; p.roundBase = p.version; }
    p.version += 1;
    Object.assign(p, { fileName, fileType, fileKey, sampleId: null, routedAt: ts, versionNote: note });
    p.stages.forEach((st, i) => {
      if (i < startStage) { st.status = "complete"; st.carriedFrom = st.carriedFrom || from; return; }
      st.status = "pending";
      delete st.carriedFrom;
      st.recipients.forEach((x) => Object.assign(x, { sentAt: null, openedAt: null, commentedAt: null, decision: null, decidedAt: null }));
    });
    log(p, reopened
      ? `${person(p.ownerId).name} opened document version ${p.docVersion} and routed Round 1.`
      : `${person(p.ownerId).name} routed Round ${roundOf(p)}, starting ${startStage === 0 ? "again " : ""}at ${stageLabel(p, startStage)}.`);
    activateStage(p, startStage);
  });
}
export const versionsOf = (p) => [...(p.history || []).map((h) => h.version), p.version];
