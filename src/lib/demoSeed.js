// Fictional sample data for the public demo. Every name, project and ticket here is made up.
// Dates are relative to "today" so the demo always has overdue, due-soon and stalled work.
import { ADVISOR_ONBOARDING, ADVISOR_PERSONALIZED, BLOG_POST } from "./workflowInstance";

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
    { id: "proj-onb-1", name: "Onboard: Harper & Co Advisors", description: "Onboarding for a new advisor team joining the platform. Started from the Advisor Onboarding workflow.", purpose: "Get Harper & Co set up the same way as every advisor so they can serve clients from week one.", deliverable: "Complete onboarding package, finished with the onboarding call", status: "active", created_at: iso(-9), is_public: false, share_token: null, phases: phasesOnboard, hubspot_ticket_id: "48210937", workflow_id: "wf-advisor-onboarding" },
    { id: "proj-onb-2", name: "Onboard: Linden Wealth", description: "Second onboarding run, kicked off from a new HubSpot ticket.", purpose: "Onboard Linden Wealth using the standard process.", deliverable: "Complete onboarding package, finished with the onboarding call", status: "active", created_at: iso(-3), is_public: false, share_token: null, phases: phasesOnboard, hubspot_ticket_id: "48233615", workflow_id: "wf-advisor-onboarding" },
    { id: "proj-q1", name: "Q1 Partner Webinar Series", description: "Plan and run three partner-facing webinars: topics, speakers, promotion, and follow-up.", purpose: "Keep partners engaged and generate referrals through a regular educational series.", deliverable: "Three delivered webinars with recordings and a follow-up sequence", status: "active", created_at: iso(-30), is_public: false, share_token: null, phases: phasesGeneral, hubspot_ticket_id: null, workflow_id: null },
    { id: "proj-pers-1", name: "Personalized Materials: Harper & Co Advisors", description: "A personalized brochure for the Harper & Co advisory team, built from the standard template with their photo, bio and approved stats. Started from the Advisor Personalized Materials workflow.", purpose: "Harper & Co asked for materials with their own name and story ahead of their client launch. A compliant, on-brand piece helps them win trust quickly.", deliverable: "Personalized Harper & Co brochure (PDF), approved by design and compliance and sent to the advisor", status: "active", created_at: iso(-8), is_public: false, share_token: null, phases: ["Gather all personalized elements", "Send to designer for updates", "Review updates made", "Send updated piece to advisor", "Unphased"], hubspot_ticket_id: "48241102", workflow_id: "wf-advisor-personalized" },
    { id: "proj-blog", name: "Blog: How to Create a Blog", description: "A short how-to post for our partner blog that walks through creating a blog from idea to publication. Started from the Blog Post workflow.", purpose: "Show partners how simple it is to publish, and give the team a worked example of the content process from topic to publication.", deliverable: "Published blog post: How to Create a Blog", status: "active", created_at: iso(-12), is_public: false, share_token: null, phases: ["Plan", "Create", "Review", "Publish", "Unphased"], hubspot_ticket_id: "48252390", workflow_id: "wf-blog-post" },
  ];

  let n = 0;
  const T = (project_id, phase, title, owner, status, startOff, dueOff, extra = {}) => ({
    id: extra.id || `t-${++n}`,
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

    // Personalized materials: a workflow run whose Review step has a proof attached
    T("proj-pers-1", "Gather all personalized elements", "Gather all personalized elements", "Alex Rivera", "Complete", -8, -6, { id: "t-pers-1", ticket: "48241102", updatedOff: -6, notes: "Collect the advisor's name, headshot, bio, contact details and any approved stats.", links: [{ label: "Harper & Co assets folder", url: "https://drive.google.com/" }] }),
    T("proj-pers-1", "Send to designer for updates", "Send to designer for updates", "Alex Rivera", "Complete", -6, -3, { id: "t-pers-2", deps: "t-pers-1", ticket: "48241102", updatedOff: -3, notes: "Send the elements and the base template to the designer." }),
    T("proj-pers-1", "Review updates made", "Review updates made", "Demo Admin", "In Progress", -3, 1, { id: "t-pers-3", deps: "t-pers-2", ticket: "48241102", updatedOff: -1, priority: "High", notes: "Check the designer's version against the request, then route it as a proof for design and compliance approval.", links: [{ label: "Designer's v1 file", url: "https://drive.google.com/" }] }),
    T("proj-pers-1", "Send updated piece to advisor", "Send updated piece to advisor", "Alex Rivera", "Not Started", 1, 2, { id: "t-pers-4", deps: "t-pers-3", ticket: "48241102", notes: "Send the approved final piece to the advisor and confirm receipt." }),

    // Blog: a Blog Post workflow run, Review has a proof attached
    T("proj-blog", "Plan", "Define blog topic", "Taylor Brooks", "Complete", -12, -10, { id: "t-blog-1", ticket: "48252390", updatedOff: -10, notes: "Pick the question the post answers and the single takeaway for the reader." }),
    T("proj-blog", "Create", "Draft blog post", "Taylor Brooks", "Complete", -10, -6, { id: "t-blog-2", deps: "t-blog-1", ticket: "48252390", updatedOff: -6, notes: "First full draft of the post.", links: [{ label: "Draft in Google Docs", url: "https://docs.google.com/" }] }),
    T("proj-blog", "Create", "Gather blog images", "Jordan Lee", "Complete", -8, -3, { id: "t-blog-3", deps: "t-blog-1", ticket: "48252390", updatedOff: -3, notes: "Cover image plus one visual per section." }),
    T("proj-blog", "Review", "Review", "Demo Admin", "In Progress", -3, 2, { id: "t-blog-4", deps: "t-blog-2,t-blog-3", ticket: "48252390", updatedOff: -1, priority: "High", notes: "Route the draft as a proof for editorial review and approval before it is published." }),
    T("proj-blog", "Publish", "Publication", "Taylor Brooks", "Not Started", 2, 4, { id: "t-blog-5", deps: "t-blog-4", ticket: "48252390", notes: "Publish the approved post and share it with the partner list." }),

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

  // Two-week sprints (Monday to Sunday). Each goal points at a bigger project; projects recur across sprints.
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const sprintDate = (off) => { const d = new Date(monday); d.setDate(d.getDate() + off); return d.toISOString().slice(0, 10); };
  const goal = (id, text, project_id) => ({ id, text, project_id });
  const sprint = (n, off, goals) => ({ id: `sp-${n}`, name: `Sprint ${n}`, start_date: sprintDate(off), end_date: sprintDate(off + 13), goals, created_at: iso(off - 5) });
  const sprints = [
    sprint(22, -14, [
      goal("g-1", "Kick off Harper & Co onboarding and get the folder and materials moving", "proj-onb-1"),
      goal("g-2", "Pick the three webinar topics and confirm speakers", "proj-q1"),
      goal("g-3", "Define the blog topic and finish the first draft", "proj-blog"),
    ]),
    sprint(23, 0, [
      goal("g-4", "Get the Harper & Co personalized brochure approved and sent", "proj-pers-1"),
      goal("g-5", "Publish the How to Create a Blog post", "proj-blog"),
      goal("g-6", "Lock webinar dates and open registration", "proj-q1"),
      goal("g-7", "Finish the Linden Wealth folder and onboarding materials", "proj-onb-2"),
    ]),
    sprint(24, 14, [
      goal("g-8", "Take Linden Wealth through the onboarding call", "proj-onb-2"),
      goal("g-9", "Run the speaker dry-run and send webinar invitations", "proj-q1"),
    ]),
    sprint(25, 28, [
      goal("g-10", "Deliver the first partner webinar and send follow-up", "proj-q1"),
    ]),
  ];

  const workflow_templates = [
    { id: "wf-advisor-onboarding", ...ADVISOR_ONBOARDING, created_at: iso(-45) },
    { id: "wf-advisor-personalized", ...ADVISOR_PERSONALIZED, created_at: iso(-10) },
    { id: "wf-blog-post", ...BLOG_POST, created_at: iso(-14) },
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

  return { team_members, projects, tasks, sprints, comments, notifications, project_access, project_members, workflow_templates, meeting_logs: [] };
}
