// Map DB row to app task shape
export function fromDb(row) {
  return {
    id: row.id,
    title: row.title,
    owner: row.owner,
    status: row.status,
    priority: row.priority,
    phase: row.phase,
    start: row.start_date || "",
    due: row.due_date || "",
    notes: row.notes || "",
    created: row.created_at || "",
    deps: row.deps || "",
    project_id: row.project_id || "",
    is_personal: row.is_personal || false,
    updated: row.updated_at || "",
    links: Array.isArray(row.links) ? row.links : [],
    hubspot_ticket_id: row.hubspot_ticket_id || "",
  };
}

// Map app task shape to DB row
export function toDb(task, projectId) {
  return {
    id: task.id,
    title: task.title,
    owner: task.owner,
    status: task.status,
    priority: task.priority,
    phase: task.phase,
    start_date: task.start || null,
    due_date: task.due || null,
    notes: task.notes || "",
    deps: task.deps || "",
    created_at: task.created || new Date().toISOString().slice(0, 10),
    updated_at: new Date().toISOString(),
    project_id: task.project_id || projectId || "",
    is_personal: task.is_personal || false,
    links: (task.links || []).filter((l) => l && l.url),
    hubspot_ticket_id: task.hubspot_ticket_id || "",
  };
}
