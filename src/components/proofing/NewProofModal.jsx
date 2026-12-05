import { useState, useRef } from "react";
import { FONT } from "../../utils/constants";
import { useColors } from "../../lib/theme.jsx";
import { TEAM, uid, putFile, fileTypeOf, createProof, saveTemplate } from "../../lib/proofStore";
import { useProofLinks } from "../../lib/proofLinks.jsx";
import { Btn } from "./ui";

const cloneStages = (stages) => stages.map((s) => ({ key: uid(), name: s.name, recipients: s.recipients.map((x) => ({ ...x })) }));

export default function NewProofModal({ templates, ownerId, projects = [], preset = {}, onClose, onCreated }) {
  const c = useColors();
  const { tasks: allTasks } = useProofLinks();
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState("");
  const [docVersion, setDocVersion] = useState(1);
  const [templateId, setTemplateId] = useState(templates[0]?.id || "custom");
  const [stages, setStages] = useState(() => cloneStages(templates[0]?.stages || [{ name: "Review", recipients: [] }]));
  const [saveAs, setSaveAs] = useState("");
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [projectId, setProjectId] = useState(preset.projectId || "");
  const [taskId, setTaskId] = useState(preset.taskId || "");
  const projectTasks = allTasks.filter((t) => projectId && t.project_id === projectId && !t.is_personal);

  const pickFile = (f) => {
    if (!f) return;
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
  };
  const pickTemplate = (id) => {
    setTemplateId(id);
    const t = templates.find((x) => x.id === id);
    setStages(t ? cloneStages(t.stages) : [{ key: uid(), name: "Review", recipients: [] }]);
  };
  const edit = (fn) => setStages((prev) => { const next = prev.map((s) => ({ ...s, recipients: s.recipients.map((x) => ({ ...x })) })); fn(next); return next; });
  const candidates = TEAM.filter((p) => p.id !== ownerId);
  const taken = new Set(stages.flatMap((s) => s.recipients.map((x) => x.userId)));
  const nextFree = () => candidates.find((p) => !taken.has(p.id))?.id;

  const recipientCount = stages.reduce((n, s) => n + s.recipients.length, 0);
  const problem = !file ? "Choose a document to upload." : !title.trim() ? "Give the proof a title." : stages.some((s) => !s.name.trim()) ? "Every stage needs a name." : stages.some((s) => !s.recipients.length) ? "Every stage needs at least one person." : null;

  const submit = async () => {
    if (problem || busy) return;
    setBusy(true);
    const fileKey = "f-" + uid();
    await putFile(fileKey, file);
    if (saveAs.trim()) saveTemplate(saveAs.trim(), stages);
    const id = createProof({ title: title.trim(), fileName: file.name, fileType: fileTypeOf(file), fileKey, stages, ownerId, projectId: projectId || null, taskId: taskId || null, docVersion: Math.max(1, Number(docVersion) || 1) });
    onCreated(id, stages[0].recipients.length);
  };

  const label = { fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: c.textSecondary, marginBottom: 6, display: "block" };
  const input = { width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgInput, color: c.text, fontFamily: FONT, fontSize: 13 };

  return (
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ position: "fixed", inset: 0, background: "rgba(20,20,20,0.45)", zIndex: 300, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "5vh 20px", overflowY: "auto", fontFamily: FONT }}>
      <div style={{ width: "100%", maxWidth: 720, background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, boxShadow: "0 20px 60px rgba(0,0,0,0.25)", color: c.text }}>
        <div style={{ padding: "20px 24px 14px", borderBottom: `1px solid ${c.border}` }}>
          <h2 style={{ fontSize: 24, margin: 0 }}>New proof</h2>
          <div style={{ fontSize: 13, color: c.textSecondary, marginTop: 4 }}>Upload a document, choose who reviews it, and send it for approval.</div>
        </div>

        <div style={{ padding: "18px 24px", display: "flex", flexDirection: "column", gap: 18 }}>
          <div>
            <span style={label}>1 · Document</span>
            <div
              onClick={() => fileRef.current.click()}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pickFile(e.dataTransfer.files[0]); }}
              style={{ border: `1.5px dashed ${drag ? c.accentBlue : c.border}`, borderRadius: 10, padding: "20px 16px", textAlign: "center", cursor: "pointer", background: drag ? c.badgeActiveBg : c.bg }}
            >
              {file ? (
                <div style={{ fontSize: 13 }}><strong>{file.name}</strong> <span style={{ color: c.textMuted }}>· {file.size < 1048576 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1048576).toFixed(1)} MB`} · click to replace</span></div>
              ) : (
                <div style={{ fontSize: 13, color: c.textSecondary }}>Drop a file here or <span style={{ color: c.accentBlue, fontWeight: 600 }}>browse</span><div style={{ fontSize: 11.5, color: c.textMuted, marginTop: 4 }}>PDF, PNG, JPG, Word, PowerPoint</div></div>
              )}
              <input ref={fileRef} type="file" accept=".pdf,image/*,.doc,.docx,.ppt,.pptx" style={{ display: "none" }} onChange={(e) => pickFile(e.target.files[0])} />
            </div>
            {file && fileTypeOf(file) === "office" && (
              <div style={{ fontSize: 12, color: c.accentAmber, marginTop: 6 }}>Word and PowerPoint files show a placeholder page in this prototype. Save as PDF to see the real pages.</div>
            )}
          </div>

          <div>
            <label style={label} htmlFor="proof-title">2 · Title</label>
            <input id="proof-title" style={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Spring campaign brochure" />
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 12.5, color: c.textSecondary }}>
              <label htmlFor="proof-doc-version">Document version</label>
              <input id="proof-doc-version" type="number" min="1" value={docVersion} onChange={(e) => setDocVersion(e.target.value)} style={{ ...input, width: 70 }} />
            </div>
            <div style={{ fontSize: 12, color: c.textMuted, marginTop: 5 }}>This is routed as Round 1. If changes are requested, the revised file is routed as Round 2, 3, and so on. The document version number stays the same until it is approved.</div>
          </div>

          <div>
            <label style={label} htmlFor="proof-project">Project (optional)</label>
            <select id="proof-project" style={input} value={projectId} onChange={(e) => { setProjectId(e.target.value); setTaskId(""); }}>
              <option value="">Not attached to a project</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {projectId && (
              <>
                <label style={{ ...label, marginTop: 12 }} htmlFor="proof-task">Task this proof is for (optional)</label>
                <select id="proof-task" style={input} value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                  <option value="">Not attached to a task</option>
                  {projectTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </>
            )}
          </div>

          <div>
            <label style={label} htmlFor="proof-template">3 · Proofing workflow</label>
            <select id="proof-template" style={input} value={templateId} onChange={(e) => pickTemplate(e.target.value)}>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              <option value="custom">Start from scratch</option>
            </select>

            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
              {stages.map((s, si) => (
                <div key={s.key} style={{ border: `1px solid ${c.border}`, borderRadius: 10, padding: 12, background: c.bg }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: c.textSecondary, whiteSpace: "nowrap" }}>Stage {si + 1}</span>
                    <input aria-label={`Stage ${si + 1} name`} style={{ ...input, flex: 1 }} value={s.name} onChange={(e) => edit((n) => { n[si].name = e.target.value; })} placeholder="Stage name" />
                    {stages.length > 1 && <Btn small onClick={() => edit((n) => { n.splice(si, 1); })}>Remove stage</Btn>}
                  </div>
                  {s.recipients.map((x, ri) => (
                    <div key={ri} style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                      <select aria-label="Person" style={{ ...input, flex: 1.3 }} value={x.userId} onChange={(e) => edit((n) => { n[si].recipients[ri].userId = e.target.value; })}>
                        {candidates.filter((p) => p.id === x.userId || !taken.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name} · {p.title}</option>)}
                      </select>
                      <select aria-label="Access" style={{ ...input, flex: 1 }} value={x.role} onChange={(e) => edit((n) => { n[si].recipients[ri].role = e.target.value; })}>
                        <option value="approver">Reviewer &amp; approver</option>
                        <option value="reviewer">Reviewer only</option>
                      </select>
                      <Btn small aria-label="Remove person" onClick={() => edit((n) => { n[si].recipients.splice(ri, 1); })}>✕</Btn>
                    </div>
                  ))}
                  <button disabled={!nextFree()} onClick={() => edit((n) => { n[si].recipients.push({ userId: nextFree(), role: "approver" }); })} style={{ background: "none", border: "none", color: nextFree() ? c.accentBlue : c.textMuted, fontFamily: FONT, fontSize: 12.5, fontWeight: 600, cursor: nextFree() ? "pointer" : "default", padding: "4px 0" }}>+ Add person</button>
                </div>
              ))}
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <Btn small onClick={() => edit((n) => { n.push({ key: uid(), name: "", recipients: [] }); })}>+ Add stage</Btn>
                <input aria-label="Save workflow as template" style={{ ...input, flex: 1, minWidth: 220 }} value={saveAs} onChange={(e) => setSaveAs(e.target.value)} placeholder="Optional: name this workflow to reuse it" />
              </div>
              <div style={{ fontSize: 12, color: c.textMuted }}>Stages run in order. A stage moves on automatically once every approver in it has approved.</div>
            </div>
          </div>
        </div>

        <div style={{ padding: "14px 24px", borderTop: `1px solid ${c.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ fontSize: 12.5, color: problem ? c.textMuted : c.textSecondary }}>{problem || `${recipientCount} ${recipientCount === 1 ? "person" : "people"} across ${stages.length} ${stages.length === 1 ? "stage" : "stages"}. Stage 1 is emailed right away.`}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <Btn onClick={onClose}>Cancel</Btn>
            <Btn primary disabled={!!problem || busy} onClick={submit}>Route Round 1</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
