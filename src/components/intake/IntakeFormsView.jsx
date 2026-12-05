import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FONT, PRIORITY_COLORS } from "../../utils/constants";
import { useColors, useTheme } from "../../lib/theme.jsx";
import { INTAKE_FORMS, getForm, visibleSteps, visibleFields, isQuestion, questionCount, answerText, validateField, OTHER } from "../../lib/intakeForms";
import { listSubmissions, submissionsFor, saveSubmission, ensureExample, resetSubmissions, submitterFrom, loadDraft, saveDraft, clearDraft } from "../../lib/intakeStore";

const fmtSaved = (iso) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// --- Small text markup: [label](url), **bold**, "- " bullets, blank line = paragraph ---------

function inline(text, c) {
  return text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noreferrer" style={{ color: c.accent, fontWeight: 500 }}>{link[1]}</a>;
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i} style={{ fontWeight: 600 }}>{inline(part.slice(2, -2), c)}</strong>;
    return part;
  });
}

function RichText({ text, style }) {
  const c = useColors();
  if (!text) return null;
  const blocks = [];
  for (const line of text.split("\n")) {
    const last = blocks[blocks.length - 1];
    if (line.startsWith("- ")) {
      if (last?.type === "list") last.items.push(line.slice(2));
      else blocks.push({ type: "list", items: [line.slice(2)] });
    } else if (line.trim()) {
      blocks.push({ type: "p", text: line });
    }
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, lineHeight: 1.55, ...style }}>
      {blocks.map((b, i) => b.type === "list"
        ? <ul key={i} style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 3 }}>{b.items.map((it, j) => <li key={j}>{inline(it, c)}</li>)}</ul>
        : <p key={i} style={{ margin: 0 }}>{inline(b.text, c)}</p>)}
    </div>
  );
}

function Chip({ children, tone }) {
  const c = useColors();
  const tones = {
    neutral: { bg: c.badgeBg, text: c.badgeText },
    active: { bg: c.badgeActiveBg, text: c.badgeActiveText },
    warn: { bg: "rgba(201,154,46,0.14)", text: c.accentAmber },
  };
  const t = tones[tone] || tones.neutral;
  return <span style={{ background: t.bg, color: t.text, fontSize: 11, fontWeight: 500, padding: "3px 8px", borderRadius: 999, whiteSpace: "nowrap" }}>{children}</span>;
}

function Button({ children, onClick, primary, disabled }) {
  const c = useColors();
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ fontFamily: FONT, fontSize: 13, fontWeight: 500, padding: "9px 16px", borderRadius: 8, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.5 : 1,
        border: `1px solid ${primary ? c.accent : c.border}`, background: primary ? c.accent : c.bgCard, color: primary ? "#fff" : c.text }}>
      {children}
    </button>
  );
}

const BackLink = ({ onClick, c }) => (
  <button onClick={onClick} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: FONT, fontSize: 12.5, color: c.textSecondary, display: "inline-flex", alignItems: "center", gap: 6 }}>
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
    All intake forms
  </button>
);

// --- Field ---------------------------------------------------------------------------------

// Layout: fields sit on a 6-column grid so short ones can share a row.
const GRID_CSS = `
.intake-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 22px 16px; align-items: start; }
.intake-full { grid-column: span 6; }
.intake-half { grid-column: span 3; }
.intake-third { grid-column: span 2; }
@media (max-width: 900px) { .intake-half, .intake-third { grid-column: span 6; } }
.intake-option:hover { background: var(--card-hover); }
`;

const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Searchable dropdown that holds several choices, shown as removable chips.
function MultiSelect({ field, value, otherText, onChange, onOtherChange, inputStyle }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const boxRef = useRef(null);
  const picked = Array.isArray(value) ? value : [];

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const all = field.allowOther ? [...field.options, OTHER] : field.options;
  const shown = all.filter((o) => o === OTHER || plain(o).includes(plain(query)));
  const toggle = (opt) => {
    let next;
    if (picked.includes(opt)) next = picked.filter((x) => x !== opt);
    else if (opt === field.exclusive) next = [opt];
    else next = [...picked.filter((x) => x !== field.exclusive), opt];
    onChange(next);
    setQuery("");
  };
  const name = (opt) => (opt === OTHER ? "Other" : opt);

  return (
    <div ref={boxRef} style={{ position: "relative" }}>
      <div onClick={() => setOpen(true)} style={{ ...inputStyle, padding: "6px 8px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, cursor: "text", minHeight: 40 }}>
        {picked.map((opt) => (
          <span key={opt} style={{ display: "inline-flex", alignItems: "center", gap: 5, background: c.badgeActiveBg, color: c.badgeActiveText, fontSize: 12.5, fontWeight: 500, padding: "3px 6px 3px 9px", borderRadius: 999 }}>
            {name(opt)}
            <button type="button" aria-label={`Remove ${name(opt)}`} onClick={(e) => { e.stopPropagation(); toggle(opt); }}
              style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", padding: 0, fontSize: 14, lineHeight: 1, width: 16, height: 16 }}>×</button>
          </span>
        ))}
        <input type="text" value={query} role="combobox" aria-expanded={open} aria-label={field.label}
          placeholder={picked.length ? "" : field.placeholder || "Select"}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            if (e.key === "Enter" && shown[0]) { e.preventDefault(); toggle(shown[0]); }
            if (e.key === "Backspace" && !query && picked.length) toggle(picked[picked.length - 1]);
          }}
          style={{ flex: 1, minWidth: 140, border: "none", outline: "none", background: "transparent", fontFamily: FONT, fontSize: 13.5, color: c.text, padding: "4px 2px" }} />
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={c.textMuted} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginRight: 2 }}><path d="M6 9l6 6 6-6" /></svg>
      </div>
      {open && (
        <div role="listbox" style={{ position: "absolute", left: 0, right: 0, top: "100%", marginTop: 4, zIndex: 30, background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 8, boxShadow: "0 8px 24px rgba(40,30,10,0.14)", maxHeight: 236, overflowY: "auto", padding: 4 }}>
          {shown.length === 0 && <div style={{ padding: "8px 10px", fontSize: 13, color: c.textMuted }}>No match.</div>}
          {shown.map((opt) => {
            const on = picked.includes(opt);
            return (
              <div key={opt} role="option" aria-selected={on} className="intake-option" onClick={() => toggle(opt)}
                style={{ display: "flex", alignItems: "center", gap: 9, padding: "7px 10px", borderRadius: 6, fontSize: 13.5, color: c.text, cursor: "pointer" }}>
                <span style={{ width: 15, height: 15, borderRadius: 4, border: `1.5px solid ${on ? c.accent : c.border}`, background: on ? c.accent : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {on && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>}
                </span>
                {opt === OTHER ? "Other (not listed)" : opt}
              </div>
            );
          })}
        </div>
      )}
      {picked.includes(OTHER) && (
        <input type="text" value={otherText || ""} placeholder="Type your credential" aria-label={`${field.label}: other`}
          onChange={(e) => onOtherChange(e.target.value)} style={{ ...inputStyle, marginTop: 8 }} />
      )}
    </div>
  );
}

function Field({ field, answers, setAnswer, error }) {
  const c = useColors();
  const value = answers[field.id];
  const otherKey = `${field.id}__other`;
  const cls = `intake-${field.width || "full"}`;
  const input = { fontFamily: FONT, fontSize: 13.5, color: c.text, background: c.bgInput, border: `1px solid ${error ? c.accentRed : c.border}`, borderRadius: 8, padding: "9px 11px", width: "100%", boxSizing: "border-box", outline: "none" };

  if (field.type === "heading") {
    return (
      <div className="intake-full" style={{ borderTop: `1px solid ${c.borderSubtle}`, paddingTop: 18 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: c.text }}>{field.label}</div>
        <RichText text={field.help} style={{ fontSize: 12.5, color: c.textSecondary, marginTop: 4 }} />
      </div>
    );
  }

  const options = field.allowOther ? [...field.options, OTHER] : field.options || [];
  const choice = (opt, checked, onChange, kind, disabled) => (
    <label key={opt} style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 13.5, color: disabled ? c.textMuted : c.text, cursor: disabled ? "default" : "pointer", minHeight: 24 }}>
      <input type={kind} name={field.id} checked={checked} disabled={disabled} onChange={onChange} style={{ accentColor: c.accent, width: 15, height: 15, margin: 0, flexShrink: 0 }} />
      {opt === OTHER ? (
        <>
          Other:
          <input type="text" value={answers[otherKey] || ""} aria-label={`${field.label}: other`}
            onChange={(e) => setAnswer(otherKey, e.target.value)}
            onFocus={() => { if (!checked && !disabled) onChange(); }}
            style={{ ...input, border: "none", borderBottom: `1px solid ${c.border}`, borderRadius: 0, padding: "3px 2px", background: "transparent", maxWidth: 280 }} />
        </>
      ) : opt}
    </label>
  );

  let control = null;
  if (field.type === "textarea") {
    control = <textarea rows={field.rows || 4} value={value || ""} onChange={(e) => setAnswer(field.id, e.target.value)} style={{ ...input, resize: "vertical", lineHeight: 1.5 }} />;
  } else if (field.type === "multiselect") {
    control = <MultiSelect field={field} value={value} otherText={answers[otherKey]} inputStyle={input}
      onChange={(v) => setAnswer(field.id, v)} onOtherChange={(v) => setAnswer(otherKey, v)} />;
  } else if (field.type === "radio" && !field.allowOther && options.length <= 3 && options.every((o) => o.length <= 12)) {
    // Short choices (Yes / No) read faster as a row of buttons than as a stacked list.
    control = (
      <div role="radiogroup" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {options.map((o) => {
          const on = value === o;
          return (
            <label key={o} style={{ position: "relative", minWidth: 76, textAlign: "center", padding: "8px 16px", borderRadius: 8, cursor: "pointer", fontSize: 13.5, fontWeight: on ? 600 : 400,
              border: `1px solid ${on ? c.accent : error ? c.accentRed : c.border}`, background: on ? c.badgeActiveBg : c.bgInput, color: on ? c.badgeActiveText : c.text }}>
              <input type="radio" name={field.id} checked={on} onChange={() => setAnswer(field.id, o)} style={{ position: "absolute", opacity: 0, inset: 0, margin: 0, cursor: "pointer" }} />
              {o}
            </label>
          );
        })}
      </div>
    );
  } else if (field.type === "radio") {
    control = <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>{options.map((o) => choice(o, value === o, () => setAnswer(field.id, o), "radio"))}</div>;
  } else if (field.type === "checkbox") {
    const picked = Array.isArray(value) ? value : [];
    const full = field.maxSelect && picked.length >= field.maxSelect;
    control = (
      <div style={{ display: "grid", gridTemplateColumns: options.length > 6 ? "repeat(auto-fill, minmax(250px, 1fr))" : "1fr", gap: 7 }}>
        {options.map((o) => choice(o, picked.includes(o), () => setAnswer(field.id, picked.includes(o) ? picked.filter((x) => x !== o) : [...picked, o]), "checkbox", full && !picked.includes(o)))}
      </div>
    );
  } else if (field.type === "select") {
    control = (
      <select value={value || ""} onChange={(e) => setAnswer(field.id, e.target.value)} style={{ ...input, maxWidth: field.width ? undefined : 280 }}>
        <option value="">Choose</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  } else if (field.type === "file") {
    control = (
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <label style={{ fontFamily: FONT, fontSize: 13, fontWeight: 500, padding: "8px 14px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.accent, cursor: "pointer" }}>
          {value ? "Replace file" : "Add file"}
          <input type="file" accept={field.accept} style={{ display: "none" }}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) setAnswer(field.id, { name: f.name, size: f.size }); e.target.value = ""; }} />
        </label>
        {value && (
          <span style={{ fontSize: 12.5, color: c.textSecondary, display: "inline-flex", alignItems: "center", gap: 8 }}>
            {value.name} ({Math.max(1, Math.round(value.size / 1024))} KB)
            <button onClick={() => setAnswer(field.id, null)} style={{ background: "none", border: "none", color: c.textMuted, cursor: "pointer", fontFamily: FONT, fontSize: 12, padding: 0, textDecoration: "underline" }}>Remove</button>
          </span>
        )}
      </div>
    );
  } else {
    const type = field.type === "datetime" ? "datetime-local" : field.type === "email" ? "email" : "text";
    control = <input type={type} value={value || ""} onChange={(e) => setAnswer(field.id, e.target.value)} style={{ ...input, maxWidth: field.type === "datetime" ? 280 : undefined, colorScheme: "inherit" }} />;
  }

  const length = typeof value === "string" ? value.length : 0;
  return (
    <div data-field={field.id} className={cls} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 500, color: c.text }}>
          {field.label}{field.required && <span style={{ color: c.accentRed, marginLeft: 4 }} title="Required">*</span>}
        </div>
        <RichText text={field.help} style={{ fontSize: 12.5, color: c.textSecondary, marginTop: 5 }} />
      </div>
      {control}
      {(error || field.maxLength) && (
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 12 }}>
          <span style={{ color: c.accentRed }}>{error}</span>
          {field.maxLength && <span style={{ color: length > field.maxLength ? c.accentRed : c.textMuted, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{length} / {field.maxLength}</span>}
        </div>
      )}
    </div>
  );
}

// A form with `shareLink` is sent to people as a direct link and opens on its own page.
const formLink =(formId) => `/forms/${formId}`;

// --- Landing page --------------------------------------------------------------------------

const linkBtn = (c) => ({ background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontSize: 12.5, color: c.accent, fontWeight: 500, padding: 0, textDecoration: "underline", textUnderlineOffset: 2 });

function Landing({ user, onOpen, onView, onHistory, refresh }) {
  const c = useColors();
  ensureExample(user);
  // A form opened through its direct link is filled out in another tab; pick up the result on return.
  useEffect(() => {
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  const all = listSubmissions();
  const mine = all.filter((s) => s.submitter.email === user?.email);
  const th = { textAlign: "left", fontSize: 11, fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase", color: c.textMuted, padding: "10px 14px", borderBottom: `1px solid ${c.border}` };
  const td = { padding: "11px 14px", fontSize: 13, color: c.text, borderBottom: `1px solid ${c.borderSubtle}`, verticalAlign: "top" };

  return (
    <div style={{ maxWidth: 1080, margin: "0 auto", fontFamily: FONT }}>
      <h1 style={{ fontSize: 22, fontWeight: 600, margin: "4px 0 6px", color: c.text }}>Intake Forms</h1>
      <p style={{ fontSize: 13.5, color: c.textSecondary, margin: "0 0 22px", maxWidth: 680, lineHeight: 1.55 }}>
        Requests for Advisor Marketing start here. Pick a form, answer the questions, and your submission
        goes to the team as a ticket. Some forms are filled out once; others can be sent as often as you need.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: 14 }}>
        {INTAKE_FORMS.map((form) => {
          const done = mine.filter((s) => s.formId === form.id);
          const submitted = done.length > 0;
          return (
            <div key={form.id} style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <Chip tone={form.oneTime ? "neutral" : "active"}>{form.oneTime ? "One-time" : "Repeatable"}</Chip>
                <Chip>{questionCount(form)} questions</Chip>
                <Chip>About {form.minutes} min</Chip>
                {form.badge && <Chip tone="warn">{form.badge}</Chip>}
              </div>
              <div style={{ fontSize: 15.5, fontWeight: 600, color: c.text }}>{form.name}</div>
              <div style={{ fontSize: 13, color: c.textSecondary, lineHeight: 1.5, flex: 1 }}>{form.summary}</div>
              {!form.oneTime ? (
                // Repeatable: never "done". The action stays, with a link to what was sent so far.
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 4 }}>
                  {submitted
                    ? <button onClick={() => onHistory(form.id)} style={{ ...linkBtn(c), textAlign: "left" }}>{form.repeat?.historyLink?.(done.length) || `View your ${done.length} submission${done.length === 1 ? "" : "s"}`}</button>
                    : <span style={{ fontSize: 12, color: c.textMuted }}>Nothing sent yet</span>}
                  <Button primary onClick={() => onOpen(form.id)}>{(submitted ? form.repeat?.again : form.repeat?.action) || "Start form"}</Button>
                </div>
              ) : submitted ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 4, padding: "10px 12px", borderRadius: 8, background: c.badgeActiveBg }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 9 }}>
                    <span style={{ width: 18, height: 18, borderRadius: 9, background: c.accent, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
                    </span>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: c.text }}>Form Submitted</div>
                      <div style={{ fontSize: 12, color: c.textSecondary, margin: "1px 0 4px" }}>
                        {fmtDate(done[0].submittedAt)}{done.length > 1 ? ` (${done.length} submissions)` : ""}
                      </div>
                      <button onClick={() => onView(done[0].id)} style={linkBtn(c)}>View submission summary</button>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 4 }}>
                  <span style={{ fontSize: 12, color: c.textMuted }}>Not submitted yet</span>
                  <Button primary onClick={() => (form.shareLink ? window.open(formLink(form.id), "_blank", "noopener") : onOpen(form.id))}>Start form</Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "34px 0 10px" }}>
        <h2 style={{ fontSize: 15, fontWeight: 600, margin: 0, color: c.text }}>Submissions</h2>
        <button onClick={() => { resetSubmissions(user); refresh(); }} style={{ background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontSize: 12, color: c.textMuted, textDecoration: "underline", padding: 0 }}>
          Reset demo submissions
        </button>
      </div>
      <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, overflowX: "auto" }}>
        {all.length === 0 ? (
          <div style={{ padding: "26px 18px", fontSize: 13, color: c.textMuted }}>No submissions yet. Each one will appear here with the ticket it created.</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720 }}>
            <thead><tr><th style={th}>Submitted</th><th style={th}>Ticket title</th><th style={th}>AM category</th><th style={th}>AM sub-type</th><th style={th}>Priority</th><th style={th} /></tr></thead>
            <tbody>
              {all.map((s) => (
                <tr key={s.id}>
                  <td style={{ ...td, whiteSpace: "nowrap", color: c.textSecondary }}>{fmtDate(s.submittedAt)}</td>
                  <td style={{ ...td, fontWeight: 500 }}>{s.ticket.title}</td>
                  <td style={td}>{s.ticket.category}</td>
                  <td style={{ ...td, color: s.ticket.subType ? c.text : c.textMuted }}>{s.ticket.subType || "None"}</td>
                  <td style={td}><Priority value={s.ticket.priority} /></td>
                  <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>
                    <button onClick={() => onView(s.id)} style={linkBtn(c)}>View summary</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Priority({ value }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: 7, height: 7, borderRadius: 4, background: PRIORITY_COLORS[value] || PRIORITY_COLORS.Normal }} />
      {value}
    </span>
  );
}

// --- Ticket + answers ----------------------------------------------------------------------

function TicketCard({ ticket }) {
  const c = useColors();
  const cell = (label, value) => (
    <div>
      <div style={{ fontSize: 10.5, letterSpacing: "0.1em", textTransform: "uppercase", color: c.textMuted, marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 13, color: c.text }}>{value}</div>
    </div>
  );
  return (
    <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, padding: 18, textAlign: "left" }}>
      <div style={{ fontSize: 10.5, letterSpacing: "0.1em", textTransform: "uppercase", color: c.textMuted, marginBottom: 5 }}>HubSpot ticket</div>
      <div style={{ fontSize: 15, fontWeight: 600, color: c.text, marginBottom: 14 }}>{ticket.title}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 14 }}>
        {cell("AM category", ticket.category)}
        {cell("AM sub-type", ticket.subType || "None")}
        {cell("Priority", <Priority value={ticket.priority} />)}
        {cell("Contact", ticket.contactName || "Unknown")}
      </div>
    </div>
  );
}

// The answers, grouped by the form's sections. Used for the review before submitting (with an
// Edit link per section) and for the submission summary afterwards.
function AnswerSummary({ form, answers, onEdit }) {
  const c = useColors();
  const steps = visibleSteps(form, answers);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {steps.map((step, i) => {
        const fields = visibleFields(step, answers).filter(isQuestion);
        if (fields.length === 0) return null;
        return (
          <div key={step.id} style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, padding: "14px 18px 6px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, marginBottom: 4 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: c.text }}>{step.title}</div>
              {onEdit && <button onClick={() => onEdit(i)} style={linkBtn(c)}>Edit</button>}
            </div>
            {fields.map((f, j) => {
              const text = answerText(f, answers);
              return (
                <div key={f.id} style={{ display: "grid", gridTemplateColumns: "minmax(140px, 250px) 1fr", gap: 16, padding: "10px 0", borderTop: j ? `1px solid ${c.borderSubtle}` : "none" }}>
                  <div style={{ fontSize: 12.5, color: c.textSecondary }}>{f.label.split("\n")[0]}</div>
                  <div style={{ fontSize: 13, color: text ? c.text : c.textMuted, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text || "No answer"}</div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// Everything one person has sent through a repeatable form, newest first.
function History({ form, user, onBack, onView, onAgain }) {
  const c = useColors();
  const rows = submissionsFor(form.id, user?.email);
  const columns = form.repeat?.columns || [];
  const fieldById = Object.fromEntries(form.steps.flatMap((s) => s.fields).map((f) => [f.id, f]));
  const th = { textAlign: "left", fontSize: 11, fontWeight: 500, letterSpacing: "0.08em", textTransform: "uppercase", color: c.textMuted, padding: "10px 14px", borderBottom: `1px solid ${c.border}` };
  const td = { padding: "11px 14px", fontSize: 13, color: c.text, borderBottom: `1px solid ${c.borderSubtle}`, verticalAlign: "top" };
  return (
    <div style={{ maxWidth: 860, margin: "0 auto", fontFamily: FONT, display: "flex", flexDirection: "column", gap: 16 }}>
      <div><BackLink onClick={onBack} c={c} /></div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 4px", color: c.text }}>{form.repeat?.historyTitle || `${form.name}: your submissions`}</h1>
          <div style={{ fontSize: 13, color: c.textSecondary }}>{rows.length} sent through {form.name}.</div>
        </div>
        <Button primary onClick={onAgain}>{form.repeat?.again || "Submit another"}</Button>
      </div>
      <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}>
          <thead><tr><th style={th}>Submitted</th>{columns.map((col) => <th key={col.field} style={th}>{col.label}</th>)}<th style={th} /></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td style={{ ...td, whiteSpace: "nowrap", color: c.textSecondary }}>{fmtDate(s.submittedAt)}</td>
                {columns.map((col) => {
                  const text = fieldById[col.field] ? answerText(fieldById[col.field], s.answers) : "";
                  return <td key={col.field} style={{ ...td, color: text ? c.text : c.textMuted, overflowWrap: "anywhere" }}>{text || "No answer"}</td>;
                })}
                <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}><button onClick={() => onView(s.id)} style={linkBtn(c)}>View summary</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Response({ submission, onBack, justSubmitted, onAgain, onHistory }) {
  const c = useColors();
  const form = getForm(submission.formId);
  return (
    <div style={{ maxWidth: 760, margin: "0 auto", fontFamily: FONT, display: "flex", flexDirection: "column", gap: 16 }}>
      <div><BackLink onClick={onBack} c={c} /></div>
      {justSubmitted ? (
        <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, padding: "22px 20px", display: "flex", gap: 14, alignItems: "flex-start" }}>
          <span style={{ width: 34, height: 34, borderRadius: 17, background: c.badgeActiveBg, color: c.accent, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
          </span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 17, fontWeight: 600, color: c.text }}>Form Submitted</div>
            <div style={{ fontSize: 13, color: c.textSecondary, marginTop: 4, lineHeight: 1.5 }}>
              {form?.name} was sent to Advisor Marketing.{" "}
              {form?.oneTime ? "This form is filled out once, so it is now marked complete." : "You can send this form again whenever you need to."}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
              {form && !form.oneTime && <Button primary onClick={onAgain}>{form.repeat?.again || "Submit another"}</Button>}
              {form && !form.oneTime && <Button onClick={onHistory}>{form.repeat?.historyTitle || "Your submissions"}</Button>}
              <Button primary={!!form?.oneTime} onClick={onBack}>Back to all forms</Button>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 4px", color: c.text }}>Submission summary: {form?.name || "Form"}</h1>
          <div style={{ fontSize: 13, color: c.textSecondary }}>Submitted {fmtDate(submission.submittedAt)} by {submission.submitter.name || submission.submitter.email}</div>
        </div>
      )}
      <TicketCard ticket={submission.ticket} />
      {form && <AnswerSummary form={form} answers={submission.answers} />}
    </div>
  );
}

// --- Form runner ---------------------------------------------------------------------------

// Demo setting: required questions keep their red asterisk, but Next and Submit do not enforce
// them, so a form can be clicked through quickly. Set to true to turn validation back on.
const ENFORCE_VALIDATION = false;

// `renderHeader(stepIndex)` swaps the in-app title block for a caller's own (the standalone page);
// `prefillName` is off when the person filling it in is not the signed-in user.
function FormRunner({ form, user, onBack, onSubmitted, renderHeader, prefillName = true }) {
  const c = useColors();
  const blank = () => {
    if (!prefillName) return {};
    const prefill = submitterFrom(user);
    return { first_name: prefill.firstName, last_name: prefill.lastName };
  };
  // Saved progress, if any, is picked up when the form opens.
  const [draft, setDraft] = useState(() => loadDraft(form.id, user));
  const [answers, setAnswers] = useState(() => draft?.answers || blank());
  const [stepIndex, setStepIndex] = useState(draft?.stepIndex || 0);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState({});
  const topRef = useRef(null);

  const steps = useMemo(() => visibleSteps(form, answers), [form, answers]);
  const total = steps.length + 1; // the form's sections, then the review
  const index = Math.min(stepIndex, steps.length);
  const reviewing = index === steps.length;
  const step = steps[index];
  const fields = reviewing ? [] : visibleFields(step, answers);

  const setAnswer = (id, value) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
    setDirty(true);
    setErrors((prev) => (prev[id.replace("__other", "")] ? { ...prev, [id.replace("__other", "")]: "" } : prev));
  };
  const goTo = (i) => { setErrors({}); setStepIndex(i); topRef.current?.scrollIntoView({ block: "start" }); };

  const next = () => {
    if (ENFORCE_VALIDATION) {
      const found = {};
      for (const f of fields) { const msg = validateField(f, answers); if (msg) found[f.id] = msg; }
      setErrors(found);
      const firstBad = Object.keys(found)[0];
      if (firstBad) {
        document.querySelector(`[data-field="${firstBad}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
    }
    goTo(index + 1);
  };

  const submit = () => {
    // Save only what the submitter could see, so hidden branches never reach the sheet.
    const kept = {};
    for (const s of steps) for (const f of visibleFields(s, answers)) {
      const v = answers[f.id];
      if (!isQuestion(f) || v == null || v === "" || (Array.isArray(v) && v.length === 0)) continue;
      kept[f.id] = v;
      if (answers[`${f.id}__other`]) kept[`${f.id}__other`] = answers[`${f.id}__other`];
    }
    onSubmitted(saveSubmission(form, kept, user));
  };

  return (
    <div ref={topRef} style={{ maxWidth: 760, margin: "0 auto", fontFamily: FONT, display: "flex", flexDirection: "column", gap: 16 }}>
      <style>{GRID_CSS}</style>
      {renderHeader ? renderHeader(index) : (
        <>
          <div><BackLink onClick={onBack} c={c} /></div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h1 style={{ fontSize: 22, fontWeight: 600, margin: 0, color: c.text }}>{form.name}</h1>
              {form.badge && <Chip tone="warn">{form.badge}</Chip>}
            </div>
            {index === 0 && <RichText text={form.intro} style={{ fontSize: 13.5, color: c.textSecondary, marginTop: 10 }} />}
          </div>
        </>
      )}

      <div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: c.textSecondary, marginBottom: 6 }}>
          <span>Step {index + 1} of {total}</span>
          <span>{reviewing ? "Review and submit" : step.title}</span>
        </div>
        <div style={{ height: 4, borderRadius: 2, background: c.border, overflow: "hidden" }}>
          <div style={{ width: `${((index + 1) / total) * 100}%`, height: "100%", background: c.accent, transition: "width 0.2s ease" }} />
        </div>
      </div>

      {reviewing ? (
        <>
          <div>
            <h2 style={{ fontSize: 16.5, fontWeight: 600, margin: 0, color: c.text }}>Review your answers</h2>
            <div style={{ fontSize: 13, color: c.textSecondary, marginTop: 6 }}>Check everything below before you submit. Use Edit to change a section.</div>
          </div>
          <AnswerSummary form={form} answers={answers} onEdit={goTo} />
        </>
      ) : (
        <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, padding: "22px 22px 24px" }}>
          <h2 style={{ fontSize: 16.5, fontWeight: 600, margin: 0, color: c.text }}>{step.title}</h2>
          <RichText text={step.description} style={{ fontSize: 13, color: c.textSecondary, marginTop: 8 }} />
          <div className="intake-grid" style={{ marginTop: 22 }}>
            {fields.map((f) => <Field key={f.id} field={f} answers={answers} setAnswer={setAnswer} error={errors[f.id]} />)}
          </div>
        </div>
      )}

      {draft && (
        <div role="status" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "10px 14px", borderRadius: 8, background: c.badgeActiveBg, fontSize: 13, color: c.text }}>
          <span>
            <strong style={{ fontWeight: 600 }}>{dirty ? "You have unsaved changes." : "Progress saved."}</strong>{" "}
            Last saved {fmtSaved(draft.savedAt)}. You can close this page and come back to the same link to continue.
          </span>
          <button onClick={() => { clearDraft(form.id, user); setDraft(null); setAnswers(blank()); setDirty(false); goTo(0); }} style={linkBtn(c)}>Start over</button>
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 12, color: c.textMuted }}>
          {!reviewing && <><span style={{ color: c.accentRed }}>*</span> Required{!ENFORCE_VALIDATION && " (not enforced in this demo)"}</>}
        </span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <Button onClick={() => { setDraft(saveDraft(form.id, user, answers, index)); setDirty(false); }}>Save progress</Button>
          {index > 0 && <Button onClick={() => goTo(index - 1)}>Back</Button>}
          {reviewing ? <Button primary onClick={submit}>Submit</Button> : <Button primary onClick={next}>{index === steps.length - 1 ? "Review answers" : "Next"}</Button>}
        </div>
      </div>
    </div>
  );
}

// --- View ----------------------------------------------------------------------------------

export default function IntakeFormsView({ user }) {
  const [screen, setScreen] = useState({ name: "list" });
  const [, setTick] = useState(0);
  const refresh = useCallback(() => setTick((n) => n + 1), []);
  const home = () => setScreen({ name: "list" });

  if (screen.name === "form") {
    const form = getForm(screen.formId);
    const blocked = form?.oneTime && submissionsFor(form.id, user?.email)[0];
    if (blocked) return <Response submission={blocked} onBack={home} />;
    if (form) return <FormRunner key={screen.run} form={form} user={user} onBack={home} onSubmitted={(s) => setScreen({ name: "done", id: s.id })} />;
  }
  const open = (formId) => setScreen({ name: "form", formId, run: Date.now() });
  const view = (id) => setScreen({ name: "response", id });
  const history = (formId) => setScreen({ name: "history", formId });
  if (screen.name === "history") {
    const form = getForm(screen.formId);
    if (form) return <History form={form} user={user} onBack={home} onView={view} onAgain={() => open(form.id)} />;
  }
  if (screen.name === "done" || screen.name === "response") {
    const submission = listSubmissions().find((s) => s.id === screen.id);
    if (submission) {
      return <Response submission={submission} onBack={home} justSubmitted={screen.name === "done"}
        onAgain={() => open(submission.formId)} onHistory={() => history(submission.formId)} />;
    }
  }
  return <Landing user={user} refresh={refresh} onHistory={history}
    onOpen={(formId) => setScreen({ name: "form", formId, run: Date.now() })}
    onView={(id) => setScreen({ name: "response", id })} />;
}

// --- Standalone page (direct link) ---------------------------------------------------------

// The form as an advisor sees it from a shared link: no app navigation, a branded banner, an
// overview of what the form is and what happens next, then the same form, review and summary.
export function StandaloneIntakeForm({ formId, user }) {
  const c = useColors();
  const form = getForm(formId);
  const [submission, setSubmission] = useState(() => (form?.oneTime ? submissionsFor(form.id, user?.email || "")[0] || null : null));
  const [logoOk, setLogoOk] = useState(true);
  const { dark } = useTheme();
  const vars = { "--card-bg": c.bgCard, "--card-hover": c.bgCardHover, "--border": c.border, "--border-subtle": c.borderSubtle, "--text": c.text, "--text-secondary": c.textSecondary, "--text-muted": c.textMuted, "--bg": c.bg, "--bg-input": c.bgInput };
  const card = { background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12 };
  const overview = form?.overview || {};
  const title = overview.title || form?.name;

  // Deep teal band with the logo on the left and soft rings on the right.
  const banner = (
    <div style={{ position: "relative", overflow: "hidden", borderRadius: 14, padding: "30px 32px", background: "linear-gradient(135deg, #10242b 0%, #1c444c 55%, #2f6b73 100%)", display: "flex", alignItems: "center", gap: 20, minHeight: 190, boxSizing: "border-box" }}>
      <svg aria-hidden="true" width="520" height="320" viewBox="0 0 420 260" fill="none" style={{ position: "absolute", right: -90, top: -65, pointerEvents: "none" }}>
        {[60, 105, 150, 195, 240].map((r) => <circle key={r} cx="300" cy="130" r={r} stroke="#ffffff" strokeOpacity={0.1} strokeWidth="1.2" />)}
        <circle cx="300" cy="130" r="26" fill="#ffffff" fillOpacity="0.07" />
      </svg>
      {logoOk
        ? <img src="/brand/logo-light.svg" alt="Farther" onError={() => setLogoOk(false)} style={{ height: 38, width: "auto", position: "relative" }} />
        : <span style={{ color: "#fff", fontSize: 28, fontWeight: 600, letterSpacing: "-0.01em", position: "relative" }}>Farther</span>}
      <span style={{ width: 1, height: 40, background: "rgba(255,255,255,0.3)", position: "relative" }} />
      <div style={{ position: "relative", color: "#fff" }}>
        <div style={{ fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase", opacity: 0.75 }}>Advisor Marketing</div>
        <div style={{ fontSize: 19, fontWeight: 500, marginTop: 3 }}>{title || "Intake form"}</div>
      </div>
    </div>
  );
  const shell = (children) => (
    <div style={{ minHeight: "100vh", background: c.bg, color: c.text, fontFamily: FONT, padding: "20px 16px 56px", boxSizing: "border-box", ...vars }}>
      <div style={{ maxWidth: 760, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        {banner}
        {children}
        {overview.contact && (
          <div style={{ textAlign: "center", fontSize: 12.5, color: c.textMuted, marginTop: 8 }}>
            Questions about this form? <a href={`mailto:${overview.contact}`} style={{ color: c.accent }}>{overview.contact}</a>
          </div>
        )}
      </div>
    </div>
  );
  const nextSteps = overview.next?.length > 0 && (
    <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 4, fontSize: 13.5, color: c.textSecondary, lineHeight: 1.5 }}>
      {overview.next.map((line) => <li key={line}>{line}</li>)}
    </ol>
  );

  if (!form) {
    return shell(
      <div style={{ ...card, padding: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 600, margin: "0 0 6px" }}>This form is not available</h1>
        <div style={{ fontSize: 13.5, color: c.textSecondary }}>The link may be out of date. Please check with Advisor Marketing for the current one.</div>
      </div>,
    );
  }

  if (submission) {
    const first = submission.submitter.firstName;
    return shell(
      <>
        <div style={{ ...card, padding: "22px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <span style={{ width: 34, height: 34, borderRadius: 17, background: c.badgeActiveBg, color: c.accent, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
            </span>
            <h1 style={{ fontSize: 24, fontWeight: 600, margin: 0 }}>{first ? `Thank you, ${first}.` : "Thank you."} Your form is submitted.</h1>
          </div>
          <div style={{ fontSize: 13.5, color: c.textSecondary }}>{title} was received on {fmtDate(submission.submittedAt)}. There is nothing else you need to do right now.</div>
          {nextSteps && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>What happens next</div>
              {nextSteps}
            </div>
          )}
        </div>
        <div style={{ fontSize: 14, fontWeight: 600, marginTop: 6 }}>Your answers</div>
        <AnswerSummary form={form} answers={submission.answers} />
      </>,
    );
  }

  const fact = (value, label) => (
    <div style={{ flex: "1 1 150px", padding: "10px 14px", borderRadius: 8, background: c.bgCard }}>
      <div style={{ fontSize: 15, fontWeight: 600 }}>{value}</div>
      <div style={{ fontSize: 12, color: c.textSecondary, marginTop: 1 }}>{label}</div>
    </div>
  );
  const header = (index) => (index === 0 ? (
    <div style={{ borderRadius: 12, background: dark ? "#111d20" : "#eef3f4", padding: "22px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: c.accent, marginBottom: 8 }}>Instructions</div>
        <div style={{ fontSize: 14, color: c.textSecondary, lineHeight: 1.55 }}>{overview.purpose || form.summary}</div>
        {overview.contact && (
          <div style={{ fontSize: 14, color: c.textSecondary, lineHeight: 1.55, marginTop: 6 }}>
            Questions about this form? Email <a href={`mailto:${overview.contact}`} style={{ color: c.accent, fontWeight: 500 }}>{overview.contact}</a>.
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {fact(`About ${form.minutes} minutes`, "to complete")}
        {fact(`Up to ${questionCount(form)} questions`, "fewer if some do not apply")}
        {fact("Save and come back", "use Save progress at any step")}
      </div>
      {nextSteps && (
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>After you submit</div>
          {nextSteps}
        </div>
      )}
    </div>
  ) : null);

  return shell(<FormRunner form={form} user={user} prefillName={false} renderHeader={header} onSubmitted={setSubmission} />);
}
