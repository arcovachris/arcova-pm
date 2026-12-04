import { createContext, useContext } from "react";

// Lets the Proofs module see the projects/tasks it hangs off, and jump back to them, without
// threading props through every component. Board provides the real values.
export const ProofLinkContext = createContext({
  projects: [],
  tasks: [],
  openTask: () => {},
  openProject: () => {},
  openProof: () => {},
  newProofFor: () => {},
});

export const useProofLinks = () => useContext(ProofLinkContext);

// The project and task a proof was created from (either may be missing).
export function useProofSource(proof) {
  const ctx = useProofLinks();
  const project = ctx.projects.find((p) => p.id === proof?.projectId) || null;
  const task = ctx.tasks.find((t) => t.id === proof?.taskId) || null;
  return { ctx, project, task };
}
