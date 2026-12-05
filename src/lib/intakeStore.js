// Intake form submissions. Prototype storage is this browser's localStorage; the real build
// swaps `saveSubmission` for a server call that (1) appends the row to the form's existing
// Google Sheet and (2) creates the HubSpot ticket described by `buildTicket`.
import { getForm, visibleSteps, visibleFields, isQuestion, answerText } from "./intakeForms";

const KEY = "projecthq-intake-submissions";

const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
};
const write = (rows) => {
  try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch { /* storage full or blocked */ }
};

export const listSubmissions = () => read().sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
export const submissionsFor = (formId, email) => listSubmissions().filter((s) => s.formId === formId && s.submitter.email === email);
// Demo data: until something is stored, one form shows as already submitted so the
// "Form Submitted" state is visible on the overview. "Reset demo submissions" returns to this.
const EXAMPLE_FORM_ID = "client-newsletter";
export function ensureExample(user) {
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch { return; }
  const form = getForm(EXAMPLE_FORM_ID);
  if (stored !== null || !form) return;
  const submitter = submitterFrom(user);
  const name = { first_name: submitter.firstName, last_name: submitter.lastName };
  const example = (id, f, daysAgo, answers) => ({
    id, formId: f.id, submittedAt: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    submitter, answers: { ...name, ...answers }, ticket: buildTicket(f, submitter),
  });
  const rows = [example("sub-example", form, 3, { opt_in_clients: "Yes" })];
  // A repeatable form with two earlier submissions, so its running list has something to show.
  const prospects = getForm("add-prospects");
  if (prospects) {
    const shared = { prospects_in_hubspot: "Yes", followed_steps: "Yes", prospect_consent: "Yes" };
    rows.push(
      example("sub-example-p1", prospects, 12, { ...shared, prospect_email: "jordan.avery@example.com", prospect_relationship: "Referral from a client" }),
      example("sub-example-p2", prospects, 5, { ...shared, prospect_email: "morgan.ellis@example.com", prospect_relationship: "Met at a conference" }),
    );
  }
  write(rows);
}
export function resetSubmissions(user) {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  ensureExample(user);
}

// The submitter is the signed-in advisor. Name fields on a form win when present.
export function submitterFrom(user, answers = {}) {
  const full = (user?.user_metadata?.full_name || "").trim();
  const [metaFirst = "", ...rest] = full.split(/\s+/);
  const firstName = (answers.first_name || metaFirst).trim();
  const lastName = (answers.last_name || rest.join(" ")).trim();
  return { firstName, lastName, name: `${firstName} ${lastName}`.trim(), email: user?.email || "" };
}

// The HubSpot ticket a submission creates: "[First name] [Last name] | <suffix>", with the
// AM category, sub-type and priority passed through and the submitter set as the contact.
export function buildTicket(form, submitter) {
  return {
    title: `${submitter.name || "Unknown"} | ${form.ticket.titleSuffix}`,
    category: form.ticket.category,
    subType: form.ticket.subType,
    priority: form.ticket.priority,
    contactName: submitter.name,
    contactEmail: submitter.email,
  };
}

// One row per submission, one column per question, like a Google Forms response sheet. Every
// question keeps its column whether or not it was shown, so columns never shift between rows;
// `hidden` marks the ones the submitter's answers skipped.
export function buildRow(form, answers, submittedAt) {
  const row = [{ label: "Timestamp", value: new Date(submittedAt).toLocaleString("en-US") }];
  const shown = new Set(visibleSteps(form, answers).flatMap((s) => visibleFields(s, answers)).map((f) => f.id));
  for (const step of form.steps) {
    for (const field of step.fields) {
      if (!isQuestion(field)) continue;
      const hidden = !shown.has(field.id);
      row.push({ label: field.label, value: hidden ? "" : answerText(field, answers), hidden });
    }
  }
  return row;
}

// Saved progress on a form that has not been submitted yet: the answers so far and the step the
// person was on, kept per form and per person so they can close the page and come back.
const draftKey = (formId, user) => `projecthq-intake-draft:${formId}:${user?.email || "anonymous"}`;
export function loadDraft(formId, user) {
  try { return JSON.parse(localStorage.getItem(draftKey(formId, user))); } catch { return null; }
}
export function saveDraft(formId, user, answers, stepIndex) {
  const draft = { answers, stepIndex, savedAt: new Date().toISOString() };
  try { localStorage.setItem(draftKey(formId, user), JSON.stringify(draft)); } catch { return null; }
  return draft;
}
export function clearDraft(formId, user) {
  try { localStorage.removeItem(draftKey(formId, user)); } catch { /* ignore */ }
}

export function saveSubmission(form, answers, user) {
  clearDraft(form.id, user);
  const submittedAt = new Date().toISOString();
  const submitter = submitterFrom(user, answers);
  const submission = {
    id: `sub-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    formId: form.id,
    submittedAt,
    submitter,
    answers,
    ticket: buildTicket(form, submitter),
  };
  write([...read(), submission]);
  return submission;
}
