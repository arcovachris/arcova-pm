// Make Studio prototype: personalize an approved library piece, revise it with an automatic
// edit summary, and track every document version, personalized copy and library change.
// Data is in src/lib/makeStore.js (browser only). People and teams are made up.
import { useState, useMemo } from "react";
import { FONT } from "../../utils/constants";
import { useColors } from "../../lib/theme.jsx";
import { Btn, GREEN } from "../proofing/ui";
import { Slide } from "./Slides";
import { EXTRA_SLIDES } from "../../lib/brochureContent";
import {
  useMakeStore, resetMakeDemo, policyFor, resolveSubject, slotReport, isHeld, fullName, docId, docLabel, copyId, currentVersion, nextCopyNumber,
  VERSION_STATUS, COPY_STATUS, isOutOfDate, baseSlideOrder, finalSlides, editSummary, emptyEdits, slideById,
  addDocument, openVersion, routeRound, approveVersion, withdrawVersion, retireVersion, restoreVersion, issueCopy, submitRevised, decideCopy, resubmitCopy, logExport,
} from "../../lib/makeStore";

const MONO = "ui-monospace, SFMono-Regular, Consolas, monospace";
const day = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "");
const stamp = (iso) => new Date(iso).toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function useTone() {
  const c = useColors();
  return (tone) => (tone === "green" ? GREEN : tone === "amber" ? c.accentAmber : tone === "red" ? c.accentRed : tone === "blue" ? c.accentBlue : c.textSecondary);
}
function Pill({ tone, children }) {
  const col = useTone()(tone);
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 9px", borderRadius: 999, fontSize: 11.5, fontWeight: 600, color: col, border: `1px solid ${col}55`, background: `${col}14`, whiteSpace: "nowrap" }}>{children}</span>;
}
function Id({ children, size = 12.5 }) {
  const c = useColors();
  return <span style={{ fontFamily: MONO, fontSize: size, fontWeight: 600, color: c.text, wordBreak: "break-all" }}>{children}</span>;
}
function Card({ children, style }) {
  const c = useColors();
  return <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 10, padding: "14px 16px", ...style }}>{children}</div>;
}
const useStyles = () => {
  const c = useColors();
  return {
    c,
    label: { fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: c.textMuted, marginBottom: 6 },
    input: { padding: "7px 9px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgInput, color: c.text, fontFamily: FONT, fontSize: 13, boxSizing: "border-box" },
    th: { textAlign: "left", fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: c.textMuted, padding: "8px 10px", borderBottom: `1px solid ${c.border}`, whiteSpace: "nowrap" },
    td: { fontSize: 12.5, color: c.textSecondary, padding: "9px 10px", borderBottom: `1px solid ${c.borderSubtle}`, verticalAlign: "top" },
  };
};

// ── Edit summary: what the reviewer sees ──────────────────────────────────────
function EditSummary({ edits }) {
  const { c } = useStyles();
  const items = editSummary(edits);
  if (!items.length) return <div style={{ fontSize: 12.5, color: c.textMuted }}>No changes yet. The piece matches the approved master.</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {items.map((it, i) => (
        <div key={i} style={{ border: `1px solid ${c.border}`, borderRadius: 8, padding: "9px 11px", background: c.bg, fontSize: 12.5, color: c.textSecondary, lineHeight: 1.5 }}>
          {it.type === "removed" && <><Pill tone="red">Slide removed</Pill> <strong style={{ color: c.text, marginLeft: 6 }}>{it.slide}</strong></>}
          {it.type === "added" && <><Pill tone="blue">Slide added</Pill> <strong style={{ color: c.text, marginLeft: 6 }}>{it.slide}</strong><div style={{ marginTop: 4 }}>From approved piece <Id size={11.5}>{it.source}</Id></div></>}
          {it.type === "text" && (
            <>
              <Pill tone="amber">Text changed</Pill> <strong style={{ color: c.text, marginLeft: 6 }}>{it.slide}</strong>
              <div style={{ marginTop: 6 }}><span style={{ color: c.textMuted }}>Before: </span><span style={{ textDecoration: "line-through", textDecorationColor: c.accentRed }}>{it.before}</span></div>
              <div style={{ marginTop: 2 }}><span style={{ color: c.textMuted }}>After: </span><span style={{ color: c.text }}>{it.after}</span></div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

function SlideStrip({ ids, r, edits, stampText, showChanges }) {
  const { c } = useStyles();
  const [at, setAt] = useState(0);
  const i = Math.min(at, ids.length - 1);
  return (
    <div>
      <Slide id={ids[i]} r={r} edits={edits} page={i + 1} stamp={stampText} showChanges={showChanges} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 8px", fontSize: 12.5, color: c.textSecondary }}>
        <span>Slide {i + 1} of {ids.length} · {slideById(ids[i]).label || slideById(ids[i]).title}</span>
        <span style={{ display: "flex", gap: 6 }}><Btn small disabled={i === 0} onClick={() => setAt(i - 1)}>Previous</Btn><Btn small disabled={i === ids.length - 1} onClick={() => setAt(i + 1)}>Next</Btn></span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8 }}>
        {ids.map((id, k) => (
          <button key={id} onClick={() => setAt(k)} aria-label={`Slide ${k + 1}`} style={{ padding: 0, border: `2px solid ${k === i ? c.accentBlue : "transparent"}`, borderRadius: 6, background: "none", cursor: "pointer" }}>
            <Slide id={id} r={r} edits={edits} page={k + 1} stamp={stampText} showChanges={showChanges} />
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Personalize ───────────────────────────────────────────────────────────────
function PersonalizeTab({ s, notify }) {
  const { c, label, input } = useStyles();
  const tone = useTone();
  const doc = s.docs.find((x) => x.code === "CLIENTBRO");
  const cur = currentVersion(doc);
  const [pick, setPick] = useState("advisor:a1");
  const [format, setFormat] = useState("PDF");
  const [revising, setRevising] = useState(false);
  const [edits, setEdits] = useState(emptyEdits());
  const [kind, id] = pick.split(":");
  const subject = { kind, id };
  const r = resolveSubject(s, subject);
  const policy = policyFor(r.advisor);
  const held = isHeld(r);
  const choose = (v) => { setPick(v); setRevising(false); setEdits(emptyEdits()); setFormat("PDF"); };

  if (!cur) return <Card>The Client Brochure has no released version, so there is nothing to personalize. Release a version on the Documents tab.</Card>;

  const nextId = `${docId(doc, cur.n)}-${r.slug}-v${nextCopyNumber(s, doc.code, r.slug)}`;
  const earlier = s.copies.filter((x) => x.docCode === doc.code && x.slug === r.slug).sort((a, b) => b.n - a.n);
  const stale = earlier.find((x) => x.docVersion !== cur.n);
  const formats = policy ? policy.formats : [];
  const fmt = formats.includes(format) ? format : formats[0];
  const blocked = !policy ? "No registration model is on file for this advisor, so export is blocked until Compliance sets one." : held ? "The short bio is waiting for review in Advisor Identity. Export is held until it is approved." : "";
  const ids = revising ? finalSlides(r, edits) : baseSlideOrder(r);
  const changes = editSummary(edits);

  const issue = () => { const made = issueCopy({ code: doc.code, subject, format: fmt, replaces: stale ? copyId(doc, stale) : "" }); notify(`Issued ${made}. ${fmt} download is simulated.`); };
  const submit = () => { const made = submitRevised({ code: doc.code, subject, format: fmt, edits }); setRevising(false); setEdits(emptyEdits()); notify(`${made} sent to the review queue. It cannot be used until it is approved.`); };
  const setText = (sid, bid, v) => setEdits((e) => ({ ...e, text: { ...e.text, [`${sid}.${bid}`]: v } }));
  const toggle = (list, sid) => setEdits((e) => ({ ...e, [list]: e[list].includes(sid) ? e[list].filter((x) => x !== sid) : [...e[list], sid] }));

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "flex-start" }}>
      <div style={{ flex: "1 1 320px", maxWidth: 400, minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
        <Card>
          <div style={label}>Document</div>
          <div style={{ fontSize: 15, fontWeight: 600, color: c.text }}>{doc.title}</div>
          <div style={{ marginTop: 4 }}><Id>{docId(doc, cur.n)}</Id></div>
          <div style={{ fontSize: 12, color: c.textMuted, marginTop: 4 }}>Version {cur.n}, approved {day(cur.approvedOn)}</div>
          <div style={{ ...label, marginTop: 14 }}>Personalize for</div>
          <select value={pick} onChange={(e) => choose(e.target.value)} style={{ ...input, width: "100%" }} aria-label="Advisor or team">
            <optgroup label="Advisors">{s.advisors.map((a) => <option key={a.id} value={`advisor:${a.id}`}>{fullName(a)} · {a.slug}</option>)}</optgroup>
            <optgroup label="Teams">{s.teams.map((t) => <option key={t.id} value={`team:${t.id}`}>{t.name} · {t.slug}</option>)}</optgroup>
          </select>
          <div style={{ fontSize: 12, color: c.textSecondary, marginTop: 8, lineHeight: 1.5 }}>
            Registration: <strong style={{ color: policy ? c.text : c.accentRed }}>{policy ? policy.label : "Not on file"}</strong>
            {r.team && <> · Team: <strong style={{ color: c.text }}>{r.team.name}</strong></>}
          </div>
          <div style={{ ...label, marginTop: 14 }}>This copy will be</div>
          <Id>{nextId}</Id>
          {earlier.length > 0 && <div style={{ fontSize: 12, color: c.textMuted, marginTop: 6, lineHeight: 1.5 }}>Earlier copies: {earlier.map((x) => `v${x.n} (built on document v${x.docVersion})`).join(", ")}.{stale && <span style={{ color: c.accentAmber }}> One is out of date.</span>}</div>}
        </Card>

        <Card>
          <div style={label}>What fills slides 10 and 11</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {slotReport(r).map((x) => {
              const t = x.state === "filled" ? "green" : x.state === "held" ? "red" : "amber";
              return (
                <div key={x.slot} style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 8, fontSize: 12.5, lineHeight: 1.4 }}>
                  <span style={{ color: c.textSecondary }}>{x.slot}</span>
                  <span style={{ color: x.state === "filled" ? c.text : x.state === "na" ? c.textMuted : tone(t), overflowWrap: "anywhere" }}>{x.state === "filled" ? x.value : x.state === "na" ? x.rule : `${x.state === "held" ? "Held" : "Missing"}: ${x.rule}`}</span>
                </div>
              );
            })}
          </div>
          <div style={{ fontSize: 11.5, color: c.textMuted, marginTop: 10, lineHeight: 1.5 }}>These come from Advisor Identity. To change one, change it there; it is reviewed once and reused on every piece.</div>
        </Card>

        <Card>
          {blocked ? (
            <div role="alert" style={{ fontSize: 13, color: c.accentRed, lineHeight: 1.5 }}>{blocked}</div>
          ) : revising ? (
            <>
              <div style={label}>Changes against the approved master ({changes.length})</div>
              <EditSummary edits={edits} />
              <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                <Btn primary disabled={!changes.length} onClick={submit}>Submit for review</Btn>
                <Btn onClick={() => { setRevising(false); setEdits(emptyEdits()); }}>Discard changes</Btn>
              </div>
              <div style={{ fontSize: 11.5, color: c.textMuted, marginTop: 8, lineHeight: 1.5 }}>The supervisor receives this summary with the full piece. The copy keeps one ID through every review round.</div>
            </>
          ) : (
            <>
              <div style={label}>Format</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                {formats.map((f) => <Btn key={f} small primary={f === fmt} onClick={() => setFormat(f)}>{f}</Btn>)}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Btn primary onClick={issue}>Use as is</Btn>
                {policy.canRevise && <Btn onClick={() => setRevising(true)}>Revise this piece</Btn>}
              </div>
              <div style={{ fontSize: 11.5, color: c.textMuted, marginTop: 8, lineHeight: 1.5 }}>Use as is needs no review: the master is approved and only identity slots change. {policy.note}</div>
            </>
          )}
        </Card>
      </div>

      <div style={{ flex: "3 1 460px", minWidth: 0 }}>
        <SlideStrip key={pick + revising} ids={ids} r={r} edits={revising ? edits : null} stampText={nextId} showChanges={revising} />
        {revising && (
          <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={label}>Edit slides</div>
            {baseSlideOrder(r).map((sid) => {
              const sl = slideById(sid);
              const removed = edits.removed.includes(sid);
              const editable = sl.blocks.filter((x) => !x.locked && ["title", "body", "h", "t", "li", "grid"].includes(x.role));
              return (
                <Card key={sid} style={{ opacity: removed ? 0.55 : 1 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: c.text }}>Slide {sl.n}: {sl.label}</div>
                    {sl.locked ? <Pill tone="muted">Locked</Pill> : <Btn small danger={!removed} onClick={() => toggle("removed", sid)}>{removed ? "Put back" : "Remove slide"}</Btn>}
                  </div>
                  {sl.locked && <div style={{ fontSize: 12, color: c.textMuted, marginTop: 6 }}>{sl.kind === "advisor" || sl.kind === "team" ? "Filled from Advisor Identity. Change it there." : sl.kind === "disclosure" ? "The disclosure cannot be removed or edited." : "This slide cannot be removed or edited."}</div>}
                  {!sl.locked && !removed && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
                      {editable.map((blk) => (
                        <textarea key={blk.id} aria-label={`Slide ${sl.n} ${blk.role}`} rows={blk.text.length > 90 ? 3 : 1} value={edits.text[`${sid}.${blk.id}`] ?? blk.text} onChange={(e) => setText(sid, blk.id, e.target.value)} style={{ ...input, width: "100%", resize: "vertical", lineHeight: 1.45 }} />
                      ))}
                      {sl.blocks.filter((x) => x.locked).map((blk) => (
                        <div key={blk.id} style={{ fontSize: 12, color: c.textMuted, lineHeight: 1.5, padding: "7px 9px", borderRadius: 8, border: `1px dashed ${c.border}` }}><strong style={{ color: c.textSecondary }}>Locked: </strong>{blk.text}</div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
            <div style={label}>Add an approved slide</div>
            {EXTRA_SLIDES.map((x) => {
              const on = edits.added.includes(x.id);
              return (
                <Card key={x.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <div><div style={{ fontSize: 13.5, fontWeight: 600, color: c.text }}>{x.title}</div><div style={{ fontSize: 12, color: c.textMuted, marginTop: 2 }}>From <Id size={11.5}>{x.source}</Id></div></div>
                  <Btn small primary={!on} onClick={() => toggle("added", x.id)}>{on ? "Take out" : "Add slide"}</Btn>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Documents (library admin) ─────────────────────────────────────────────────
function DocumentsTab({ s, notify }) {
  const { c, label, input, th, td } = useStyles();
  const [form, setForm] = useState({ code: "", title: "", type: "Handout" });
  const code = form.code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
  const clash = s.docs.some((x) => x.code === code);
  const ask = (q) => { const v = window.prompt(q); return v && v.trim() ? v.trim() : null; };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {s.docs.map((doc) => {
        const open = doc.versions.find((v) => v.status === "in_review");
        const cur = currentVersion(doc);
        return (
          <Card key={doc.code}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontSize: 17, fontWeight: 600, color: c.text }}>{doc.title}</div>
                <div style={{ fontSize: 12, color: c.textMuted, marginTop: 2 }}>Code <Id size={12}>{doc.code}</Id> · {doc.type}{doc.personalizable ? " · can be personalized" : ""}</div>
              </div>
              <Btn small disabled={!!open} title={open ? "A version is already in review" : ""} onClick={() => { const note = ask(`What is changing in the next version of ${doc.title}?`); if (note) { openVersion(doc.code, note); notify("Version opened and routed, Round 1."); } }}>Open version {Math.max(...doc.versions.map((v) => v.n)) + 1}</Btn>
            </div>
            <div style={{ overflowX: "auto", marginTop: 10 }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr>{["ID", "Status", "Approved", "Review rounds", "Copies made", "What changed", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {doc.versions.slice().reverse().map((v) => {
                    const st = VERSION_STATUS[v.status];
                    const copies = s.copies.filter((x) => x.docCode === doc.code && x.docVersion === v.n).length;
                    return (
                      <tr key={v.n}>
                        <td style={td}><Id>{docLabel(doc, v.n)}</Id></td>
                        <td style={td}><Pill tone={st.tone}>{st.label}</Pill></td>
                        <td style={td}>{v.approvedOn ? day(v.approvedOn) : "Not yet"}</td>
                        <td style={td}>{v.round}</td>
                        <td style={td}>{copies || "None"}</td>
                        <td style={{ ...td, maxWidth: 260 }}>{v.note}</td>
                        <td style={{ ...td, whiteSpace: "nowrap", textAlign: "right" }}>
                          <span style={{ display: "inline-flex", gap: 6 }}>
                            {v.status === "in_review" && <>
                              <Btn small onClick={() => routeRound(doc.code, v.n)}>Route Round {v.round + 1}</Btn>
                              <Btn small primary onClick={() => { approveVersion(doc.code, v.n); notify("Approved and released. The approval date is now part of the ID."); }}>Approve and release</Btn>
                              <Btn small danger onClick={() => { const why = ask("Why is this version being withdrawn? (required)"); if (why) withdrawVersion(doc.code, v.n, why); }}>Withdraw</Btn>
                            </>}
                            {v.status === "released" && <Btn small danger onClick={() => { const why = ask("Why is this version being retired? (required)"); if (why) retireVersion(doc.code, v.n, why); }}>Retire</Btn>}
                            {v.status === "retired" && !cur && <Btn small onClick={() => { const why = ask("Why is this version being restored? (required)"); if (why) restoreVersion(doc.code, v.n, why); }}>Restore</Btn>}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        );
      })}
      <Card>
        <div style={label}>Add a document to the library</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input aria-label="Document title" placeholder="Title, e.g. Estate Planning Guide" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={{ ...input, flex: "1 1 240px" }} />
          <input aria-label="Document code" placeholder="Code, e.g. ESTATEGD" value={code} onChange={(e) => setForm({ ...form, code: e.target.value })} style={{ ...input, width: 160, fontFamily: MONO }} />
          <select aria-label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} style={input}>{["Handout", "Brochure", "Presentation", "Email", "One-pager"].map((t) => <option key={t}>{t}</option>)}</select>
          <Btn primary disabled={!form.title.trim() || code.length < 3 || clash} onClick={() => { addDocument({ code, title: form.title.trim(), type: form.type }); setForm({ code: "", title: "", type: "Handout" }); notify(`${code}-v1 added and routed, Round 1.`); }}>Add document</Btn>
        </div>
        <div style={{ fontSize: 11.5, color: clash ? c.accentRed : c.textMuted, marginTop: 8 }}>{clash ? "That code is already in use. Codes are never reused." : "The code is a short readable name, up to 10 letters or digits. It is set once and never changes."}</div>
      </Card>
    </div>
  );
}

// ── Register of personalized copies ───────────────────────────────────────────
function RegisterTab({ s, notify }) {
  const { c, input, th, td } = useStyles();
  const [filter, setFilter] = useState("all");
  const rows = s.copies.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter((x) => filter === "all" || (filter === "stale" ? isOutOfDate(s, x) : `${x.docCode}:${x.docVersion}` === filter));
  const versions = s.docs.flatMap((d) => d.versions.filter((v) => s.copies.some((x) => x.docCode === d.code && x.docVersion === v.n)).map((v) => ({ key: `${d.code}:${v.n}`, label: docId(d, v.n) })));
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
        <select aria-label="Filter copies" value={filter} onChange={(e) => setFilter(e.target.value)} style={input}>
          <option value="all">All copies ({s.copies.length})</option>
          <option value="stale">Out of date ({s.copies.filter((x) => isOutOfDate(s, x)).length})</option>
          {versions.map((v) => <option key={v.key} value={v.key}>Built on {v.label}</option>)}
        </select>
        <span style={{ fontSize: 12.5, color: c.textMuted }}>Every personalized copy ever made, with the document version it was built on.</span>
      </div>
      <Card style={{ padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Copy ID", "For", "How it was made", "Status", "Created", ""].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td style={td} colSpan={6}>No copies match this filter.</td></tr>}
            {rows.map((x) => {
              const doc = s.docs.find((d) => d.code === x.docCode);
              const r = resolveSubject(s, x.subject);
              const stale = isOutOfDate(s, x);
              const cur = currentVersion(doc);
              const usable = !stale && (x.status === "issued" || x.status === "approved");
              return (
                <tr key={x.id}>
                  <td style={td}><Id>{copyId(doc, x)}</Id></td>
                  <td style={td}>{r.label}</td>
                  <td style={td}>{x.mode === "as_is" ? "Used as is" : "Revised and reviewed"} · {x.format}</td>
                  <td style={td}>
                    <Pill tone={COPY_STATUS[x.status].tone}>{COPY_STATUS[x.status].label}</Pill>
                    {stale && <div style={{ marginTop: 5 }}><Pill tone="amber">Out of date: built on version {x.docVersion}</Pill></div>}
                  </td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>{day(x.createdAt)}</td>
                  <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>
                    {usable && <Btn small onClick={() => { logExport(x.id, x.format); notify(`Export of ${copyId(doc, x)} logged. Download is simulated.`); }}>Download</Btn>}
                    {stale && cur && x.mode === "as_is" && <Btn small primary onClick={() => { const made = issueCopy({ code: x.docCode, subject: x.subject, format: x.format, replaces: copyId(doc, x) }); notify(`Issued ${made}.`); }}>Regenerate on version {cur.n}</Btn>}
                    {stale && x.mode === "revised" && <span style={{ fontSize: 12, color: c.textMuted }}>Advisor redoes edits on the new version</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

// ── Review queue for revised copies ───────────────────────────────────────────
function ReviewTab({ s, notify }) {
  const { c, label } = useStyles();
  const [full, setFull] = useState({});
  const rows = s.copies.filter((x) => x.mode === "revised").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!rows.length) return <Card>No revised copies yet. Use "Revise this piece" on the Personalize tab to send one here.</Card>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {rows.map((x) => {
        const doc = s.docs.find((d) => d.code === x.docCode);
        const r = resolveSubject(s, x.subject);
        const id = copyId(doc, x);
        return (
          <Card key={x.id}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
              <div>
                <Id size={14}>{id}</Id>
                <div style={{ fontSize: 12.5, color: c.textSecondary, marginTop: 4 }}>{r.label} · built on <Id size={12}>{docId(doc, x.docVersion)}</Id> · Round {x.round} · submitted {day(x.createdAt)}</div>
              </div>
              <Pill tone={COPY_STATUS[x.status].tone}>{COPY_STATUS[x.status].label}</Pill>
            </div>
            <div style={{ ...label, marginTop: 14 }}>What changed against the approved master</div>
            <EditSummary edits={x.edits} />
            {x.reviewNote && <div style={{ fontSize: 12.5, color: c.textSecondary, marginTop: 10 }}><strong style={{ color: c.text }}>Reviewer note:</strong> {x.reviewNote}</div>}
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <Btn small onClick={() => setFull((f) => ({ ...f, [x.id]: !f[x.id] }))}>{full[x.id] ? "Hide full piece" : "Show full piece"}</Btn>
              {x.status === "in_review" && <>
                <Btn small primary onClick={() => { decideCopy(x.id, "approve"); notify(`${id} approved.`); }}>Approve</Btn>
                <Btn small danger onClick={() => { const note = window.prompt("What needs to change? (required)"); if (note && note.trim()) decideCopy(x.id, "return", note.trim()); }}>Return for changes</Btn>
              </>}
              {x.status === "returned" && <Btn small onClick={() => { resubmitCopy(x.id); notify(`${id} resubmitted, Round ${x.round + 1}. The ID does not change.`); }}>Resubmit as Round {x.round + 1}</Btn>}
            </div>
            {full[x.id] && <div style={{ marginTop: 14, maxWidth: 860 }}><SlideStrip ids={finalSlides(r, x.edits)} r={r} edits={x.edits} stampText={id} showChanges /></div>}
          </Card>
        );
      })}
    </div>
  );
}

// ── Audit log ─────────────────────────────────────────────────────────────────
function AuditTab({ s }) {
  const { c, input, th, td } = useStyles();
  const [q, setQ] = useState("");
  const [action, setAction] = useState("all");
  const actions = useMemo(() => [...new Set(s.log.map((e) => e.action))].sort(), [s.log]);
  const rows = s.log.slice().reverse().filter((e) => (action === "all" || e.action === action) && (!q.trim() || `${e.target} ${e.detail} ${e.actor} ${e.reason}`.toLowerCase().includes(q.trim().toLowerCase())));
  const csv = () => {
    const esc = (v) => `"${String(v || "").replace(/"/g, '""')}"`;
    const body = [["When", "Who", "Action", "ID", "Detail", "Reason"], ...rows.map((e) => [e.ts, e.actor, e.action, e.target, e.detail, e.reason])].map((r) => r.map(esc).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type: "text/csv" }));
    a.download = "library-audit-log.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div>
      <div style={{ display: "flex", gap: 10, marginBottom: 12, flexWrap: "wrap", alignItems: "center" }}>
        <input aria-label="Search the log" placeholder="Search by ID, person or text" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...input, flex: "1 1 260px", maxWidth: 380 }} />
        <select aria-label="Filter by action" value={action} onChange={(e) => setAction(e.target.value)} style={input}><option value="all">All actions</option>{actions.map((a) => <option key={a}>{a}</option>)}</select>
        <Btn small onClick={csv}>Export CSV</Btn>
        <span style={{ fontSize: 12.5, color: c.textMuted }}>{rows.length} of {s.log.length} entries. Entries cannot be edited or deleted.</span>
      </div>
      <Card style={{ padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["When", "Who", "Action", "ID", "Detail"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td style={td} colSpan={5}>No entries match.</td></tr>}
            {rows.map((e) => (
              <tr key={e.id}>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{stamp(e.ts)}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{e.actor}</td>
                <td style={{ ...td, whiteSpace: "nowrap", color: c.text, fontWeight: 600 }}>{e.action}</td>
                <td style={td}><Id size={12}>{e.target}</Id></td>
                <td style={td}>{e.detail}{e.reason && <div style={{ marginTop: 3 }}><strong style={{ color: c.text }}>Reason:</strong> {e.reason}</div>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

// ── Shell ─────────────────────────────────────────────────────────────────────
export default function MakeStudioView() {
  const c = useColors();
  const s = useMakeStore();
  const [tab, setTab] = useState("personalize");
  const [toast, setToast] = useState(null);
  const notify = (t) => { setToast(t); setTimeout(() => setToast(null), 5000); };
  const inReview = s.copies.filter((x) => x.mode === "revised" && x.status === "in_review").length;
  const stale = s.copies.filter((x) => isOutOfDate(s, x)).length;
  const tabs = [
    { id: "personalize", label: "Personalize" },
    { id: "review", label: "Review queue", n: inReview, hot: inReview > 0 },
    { id: "documents", label: "Documents", n: s.docs.length },
    { id: "register", label: "Copy register", n: s.copies.length, hot: stale > 0 },
    { id: "audit", label: "Audit log", n: s.log.length },
  ];
  return (
    <div style={{ fontFamily: FONT, maxWidth: 1380 }}>
      <h1 style={{ fontSize: 30, margin: 0, color: c.text }}>Make Studio</h1>
      <div style={{ fontSize: 13.5, color: c.textSecondary, marginTop: 4 }}>Personalize approved library pieces, and keep a numbered record of every version and copy.</div>
      <div style={{ display: "flex", gap: 4, margin: "16px 0 16px", borderBottom: `1px solid ${c.border}`, overflowX: "auto" }}>
        {tabs.map((t) => {
          const on = tab === t.id;
          return (
            <button key={t.id} onClick={() => setTab(t.id)} style={{ padding: "8px 14px", background: "none", border: "none", borderBottom: `2px solid ${on ? c.accentBlue : "transparent"}`, color: on ? c.text : c.textSecondary, fontFamily: FONT, fontSize: 13, fontWeight: on ? 600 : 500, cursor: "pointer", marginBottom: -1, whiteSpace: "nowrap" }}>
              {t.label}{t.n !== undefined && <span style={{ marginLeft: 6, padding: "1px 7px", borderRadius: 999, fontSize: 11, background: t.hot ? c.accentAmber : c.badgeBg, color: t.hot ? "#fff" : c.badgeText }}>{t.n}</span>}
            </button>
          );
        })}
      </div>
      {tab === "personalize" && <PersonalizeTab s={s} notify={notify} />}
      {tab === "review" && <ReviewTab s={s} notify={notify} />}
      {tab === "documents" && <DocumentsTab s={s} notify={notify} />}
      {tab === "register" && <RegisterTab s={s} notify={notify} />}
      {tab === "audit" && <AuditTab s={s} />}
      <div style={{ marginTop: 22, fontSize: 12, color: c.textMuted }}>
        Prototype: advisors and teams are made up, data is saved in this browser only, and downloads are simulated.{" "}
        <button onClick={() => { if (window.confirm("Reset Make Studio back to the sample data?")) resetMakeDemo(); }} style={{ background: "none", border: "none", color: c.accentBlue, cursor: "pointer", fontFamily: FONT, fontSize: 12, padding: 0, textDecoration: "underline" }}>Reset demo data</button>
      </div>
      {toast && <div role="status" style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", background: c.text, color: c.bgCard, padding: "10px 18px", borderRadius: 10, fontSize: 13, zIndex: 400, boxShadow: "0 8px 24px rgba(0,0,0,0.2)", maxWidth: "80vw" }}>{toast}</div>}
    </div>
  );
}
