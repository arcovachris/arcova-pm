// Pure helpers for turning a workflow template into a project + tasks. No browser or Supabase
// dependencies, so the same code can run in the app or in a server-side HubSpot webhook later.
import { uid, addDays } from "../utils/helpers";

// Starter template used to seed the shared bank.
export const ADVISOR_ONBOARDING = {
  name: "Advisor Onboarding",
  description: "Standard workflow for onboarding a new advisor, from folder setup through the kickoff call.",
  ticket_type: "Advisor Onboarding",
  purpose: "Get every new advisor set up the same way so they can start serving clients quickly.",
  deliverable: "A complete onboarding package, delivered through the onboarding call",
  steps: [
    { title: "Create Google folder", description: "Set up the advisor's shared Google Drive folder and permissions.", days: 1 },
    { title: "Create onboarding materials", description: "Build the day-one deliverables and onboarding materials for this advisor.", days: 3 },
    { title: "Review onboarding materials", description: "Review the materials for accuracy and completeness before they go to the advisor.", days: 2 },
    { title: "Onboarding call with new advisor", description: "Hold the onboarding call and walk the advisor through the materials.", days: 1 },
  ],
};

export const ADVISOR_PERSONALIZED = {
  name: "Advisor Personalized Materials",
  description: "Produce a personalized marketing piece for an advisor: collect their details, have design update the template, review it, and send it back.",
  ticket_type: "Personalized Materials Request",
  purpose: "Advisors want materials with their own name, photo and story. A standard process keeps them accurate, compliant and quick to turn around.",
  deliverable: "Personalized advisor piece (PDF) approved and delivered to the advisor",
  steps: [
    { title: "Gather all personalized elements", description: "Collect the advisor's name, headshot, bio, contact details and any approved stats.", days: 2 },
    { title: "Send to designer for updates", description: "Send the elements and the base template to the designer to build the personalized version.", days: 3 },
    { title: "Review updates made", description: "Check the designer's version against the request and route it as a proof for approval.", days: 2 },
    { title: "Send updated piece to advisor", description: "Send the approved final piece to the advisor and confirm receipt.", days: 1 },
  ],
};

export const BLOG_POST = {
  name: "Blog Post",
  description: "Standard path for a blog post, from choosing the topic through publication.",
  ticket_type: "Blog Request",
  purpose: "Keep the blog consistent and on schedule, with every post reviewed before it goes live.",
  deliverable: "A published blog post",
  steps: [
    { title: "Define blog topic", description: "Pick the question the post answers and the single takeaway for the reader.", days: 2 },
    { title: "Draft blog post", description: "Write the first full draft of the post.", days: 4 },
    { title: "Gather blog images", description: "Cover image plus one visual per major section.", days: 3 },
    { title: "Review", description: "Route the draft as a proof for editorial review and approval before it is published.", days: 2 },
    { title: "Publication", description: "Publish the approved post and share it with the partner list.", days: 1 },
  ],
};

// Build a project and its ordered tasks (each depends on the step before it).
export function buildWorkflowRun(template, { name, ticketId = "", startDate, owner = "Unassigned" }) {
  const today = new Date().toISOString().slice(0, 10);
  let cursor = startDate || today;
  const steps = Array.isArray(template.steps) ? template.steps : [];
  const phases = steps.map((s) => s.title);
  const projectId = `proj-${uid()}`;

  const project = {
    id: projectId,
    name,
    description: template.description || "",
    purpose: template.purpose || "",
    deliverable: template.deliverable || "",
    status: "active",
    created_at: new Date().toISOString(),
    is_public: false,
    share_token: null,
    phases: [...phases, "Unphased"],
    hubspot_ticket_id: ticketId || null,
    workflow_id: template.id || null,
  };

  let prevId = "";
  const tasks = steps.map((s) => {
    const id = uid();
    const start = cursor;
    const due = addDays(start, Math.max(Number(s.days) || 1, 1));
    cursor = due;
    const task = {
      id,
      title: s.title,
      owner,
      status: "Not Started",
      priority: "Normal",
      phase: s.title,
      start,
      due,
      notes: s.description || "",
      created: today,
      deps: prevId,
      project_id: projectId,
      is_personal: false,
      links: [],
      hubspot_ticket_id: ticketId || "",
    };
    prevId = id;
    return task;
  });

  return { project, tasks };
}
