// Fictional sample data for the public demo. Every name, project and ticket here is made up.
// Dates are relative to "today" so the demo always has overdue, due-soon and stalled work.
import { ADVISOR_ONBOARDING } from "./workflowInstance";

const DAY = 864e5;
const iso = (offsetDays) => new Date(Date.now() + offsetDays * DAY).toISOString();
const ymd = (offsetDays) => iso(offsetDays).slice(0, 10);

const ME = "Demo Admin";
const EMAIL = (first, last) => `${first}.${last}@example.com`.toLowerCase();

export function buildSeed() {
  const people = [
    { first: "Demo", last: "Admin", role: "admin", email: "demo@projecthq.app" },
    { first: "Alex", last: "Rivera", role: "member" },
    { first: "Jordan", last: "Lee", role: "member" },
    { first: "Sam", last: "Patel", role: "member" },
    { first: "Taylor", last: "Brooks", role: "member" },
  ];
  const team_members = people.map((p, i) => ({
    id: `tm-${i + 1}`,
    email: p.email || EMAIL(p.first, p.last),
    first_name: p.first,
    last_name: p.last,
    role: p.role,
    status: "active",
    created_at: iso(-90 + i),
  }));

  const phasesOnboard = ["Create Google folder", "Create onboarding materials", "Review onboarding materials", "Onboarding call with new advisor", "Unphased"];
  const phasesGeneral = ["Planning", "Build", "Launch", "Unphased"];

  const projects = [
    { id: "proj-onb-1", name: "Onboard: Harper & Co Advisors", description: "Onboarding for a new advisor team joining the platform. Started from the Advisor Onboarding workflow.", status: "active", created_at: iso(-9), is_public: false, share_token: null, phases: phasesOnboard, hubspot_ticket_id: "48210937", workflow_id: "wf-advisor-onboarding" },
    { id: "proj-onb-2", name: "Onboard: Linden Wealth", description: "Second onboarding run, kicked off from a new HubSpot ticket.", status: "active", created_at: iso(-3), is_public: false, share_token: null, phases: phasesOnboard, hubspot_ticket_id: "48233615", workflow_id: "wf-advisor-onboarding" },
    { id: "proj-q1", name: "Q1 Partner Webinar Series", description: "Plan and run three partner-facing webinars: topics, speakers, promotion, and follow-up.", status: "active", created_at: iso(-30), is_public: false, share_token: null, phases: phasesGeneral, hubspot_ticket_id: null, workflow_id: null },
  ];

  let n = 0;
  const T = (project_id, phase, title, owner, status, startOff, dueOff, extra = {}) => ({
    id: `t-${++n}`,
    title,
    owner,
    status,
    priority: extra.priority || "Normal",
    phase,
    start_date: ymd(startOff),
    due_date: ymd(dueOff),
    notes: extra.notes || "",
    deps: extra.deps || "",
    created_at: ymd(startOff - 1),
    updated_at: iso(extra.updatedOff ?? Math.min(startOff + 1, 0)),
    project_id,
    is_personal: false,
    links: extra.links || [],
    hubspot_ticket_id: extra.ticket || "",
  });

  const tasks = [
    // Harper & Co: mid-workflow, one step stalled
    T("proj-onb-1", "Create Google folder", "Create Google folder", "Alex Rivera", "Complete", -9, -8, { notes: "Set up the advisor's shared Drive folder and permissions.", ticket: "48210937", updatedOff: -8, links: [{ label: "Harper & Co folder", url: "https://drive.google.com/" }] }),
    T("proj-onb-1", "Create onboarding materials", "Create onboarding materials", "Jordan Lee", "In Progress", -8, -5, { notes: "Build the day-one deliverables and onboarding materials.", deps: "t-1", ticket: "48210937", updatedOff: -7, priority: "High" }),
    T("proj-onb-1", "Review onboarding materials", "Review onboarding materials", "Demo Admin", "Not Started", -5, -3, { notes: "Check accuracy and completeness before it goes to the advisor.", deps: "t-2", ticket: "48210937" }),
    T("proj-onb-1", "Onboarding call with new advisor", "Onboarding call with new advisor", "Sam Patel", "Not Started", -3, 2, { notes: "Walk the advisor through the materials.", deps: "t-3", ticket: "48210937" }),

    // Linden Wealth: just started
    T("proj-onb-2", "Create Google folder", "Create Google folder", "Alex Rivera", "In Progress", -3, 0, { notes: "Set up the advisor's shared Drive folder and permissions.", ticket: "48233615", updatedOff: -1 }),
    T("proj-onb-2", "Create onboarding materials", "Create onboarding materials", "Jordan Lee", "Not Started", 0, 3, { deps: "t-5", ticket: "48233615" }),
    T("proj-onb-2", "Review onboarding materials", "Review onboarding materials", "Demo Admin", "Not Started", 3, 5, { deps: "t-6", ticket: "48233615" }),
    T("proj-onb-2", "Onboarding call with new advisor", "Onboarding call with new advisor", "Sam Patel", "Not Started", 5, 6, { deps: "t-7", ticket: "48233615" }),

    // Webinar series: broader mix
    T("proj-q1", "Planning", "Pick three webinar topics", "Demo Admin", "Complete", -30, -24, { updatedOff: -24, notes: "Short-listed from partner survey results." }),
    T("proj-q1", "Planning", "Confirm speakers", "Taylor Brooks", "Complete", -24, -17, { updatedOff: -17 }),
    T("proj-q1", "Planning", "Lock webinar dates", "Taylor Brooks", "Blocked", -17, -6, { updatedOff: -9, priority: "High", notes: "Waiting on the partner team to confirm their calendar." }),
    T("proj-q1", "Build", "Draft registration page copy", "Alex Rivera", "In Progress", -10, -2, { updatedOff: -6, notes: "First draft done, needs a second pass." }),
    T("proj-q1", "Build", "Design slide template", "Jordan Lee", "In Progress", -6, 4, { updatedOff: -1, links: [{ label: "Template draft", url: "https://docs.google.com/" }] }),
    T("proj-q1", "Build", "Set up registration form and CRM tracking", "Sam Patel", "Not Started", -2, 6, { deps: "t-12" }),
    T("proj-q1", "Launch", "Send invitation email to partner list", "Demo Admin", "Not Started", 6, 9, { deps: "t-14", priority: "High" }),
    T("proj-q1", "Launch", "Run dry-run with speakers", "Taylor Brooks", "Not Started", 9, 12),
    T("proj-q1", "Launch", "Post-event follow-up sequence", "Alex Rivera", "Not Started", 12, 16),
    T("proj-q1", "Build", "Add live captioning vendor", "Sam Patel", "Canceled", -12, -5, { updatedOff: -5, notes: "Dropped: the platform's built-in captions are good enough." }),

    // Personal tasks for the demo user (My Stuff)
    { ...T("", "Unphased", "Review team's weekly status notes", ME, "In Progress", -1, 0, { updatedOff: 0 }), is_personal: true },
    { ...T("", "Unphased", "Draft Q2 priorities for the team", ME, "Not Started", 0, 5), is_personal: true },
  ];

  const comments = [
    { id: "c-1", task_id: "t-2", project_id: "proj-onb-1", author: "Jordan Lee", body: "Pulling the standard deck plus the fee schedule. Should have a draft tomorrow.", reply_to: null, created_at: iso(-7) },
    { id: "c-2", task_id: "t-2", project_id: "proj-onb-1", author: "Demo Admin", body: "Thanks. Please link the draft here once it's in Drive so I can review it.", reply_to: "c-1", created_at: iso(-6) },
    { id: "c-3", task_id: "t-11", project_id: "proj-q1", author: "Taylor Brooks", body: "Still waiting on the partner team for their calendar. I'll chase again Monday.", reply_to: null, created_at: iso(-9) },
    { id: "c-4", task_id: "t-12", project_id: "proj-q1", author: "Alex Rivera", body: "First draft is in. Can someone sanity-check the headline?", reply_to: null, created_at: iso(-6) },
  ];

  const notifications = [
    { id: "n-1", user_email: "demo@projecthq.app", project_id: "proj-onb-1", task_id: "t-3", type: "assignment", body: "Review onboarding materials", actor: "Jordan Lee", read: false, created_at: iso(-1) },
    { id: "n-2", user_email: "demo@projecthq.app", project_id: "proj-q1", task_id: "t-11", type: "comment", body: "Still waiting on the partner team for their calendar.", actor: "Taylor Brooks", read: false, created_at: iso(-2) },
    { id: "n-3", user_email: "demo@projecthq.app", project_id: "proj-q1", task_id: "t-12", type: "mention", body: "@Demo Admin can you sanity-check the headline?", actor: "Alex Rivera", read: true, created_at: iso(-5) },
  ];

  const project_access = [];
  for (const p of projects) for (const tm of team_members) project_access.push({ id: `pa-${p.id}-${tm.id}`, user_email: tm.email, project_id: p.id });

  const project_members = [];

  const workflow_templates = [
    { id: "wf-advisor-onboarding", ...ADVISOR_ONBOARDING, created_at: iso(-45) },
    {
      id: "wf-partner-webinar",
      name: "Partner Webinar",
      description: "Repeatable plan for a single partner-facing webinar, from topic to follow-up.",
      ticket_type: "Webinar Request",
      steps: [
        { title: "Confirm topic and speaker", description: "Agree the topic and lock the speaker.", days: 2 },
        { title: "Build registration page", description: "Draft copy and set up the registration form.", days: 3 },
        { title: "Send invitations", description: "Email the partner list and post to the community.", days: 2 },
        { title: "Run the webinar", description: "Host the session and record it.", days: 1 },
        { title: "Send follow-up", description: "Thank attendees and share the recording and next steps.", days: 2 },
      ],
      created_at: iso(-20),
    },
  ];

  return { team_members, projects, tasks, comments, notifications, project_access, project_members, workflow_templates, meeting_logs: [] };
}
