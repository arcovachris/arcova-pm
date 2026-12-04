// Pure helpers for turning a workflow template into a project + tasks. No browser or Supabase
// dependencies, so the same code can run in the app or in a server-side HubSpot webhook later.
import { uid, addDays } from "../utils/helpers";

// Starter template used to seed the shared bank.
export const ADVISOR_ONBOARDING = {
  name: "Advisor Onboarding",
  description: "Standard workflow for onboarding a new advisor, from folder setup through the kickoff call.",
  ticket_type: "Advisor Onboarding",
  steps: [
    { title: "Create Google folder", description: "Set up the advisor's shared Google Drive folder and permissions.", days: 1 },
    { title: "Create onboarding materials", description: "Build the day-one deliverables and onboarding materials for this advisor.", days: 3 },
    { title: "Review onboarding materials", description: "Review the materials for accuracy and completeness before they go to the advisor.", days: 2 },
    { title: "Onboarding call with new advisor", description: "Hold the onboarding call and walk the advisor through the materials.", days: 1 },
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
