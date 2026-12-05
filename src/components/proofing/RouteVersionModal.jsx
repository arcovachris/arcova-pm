import { useState, useRef } from "react";
import { FONT } from "../../utils/constants";
import { useColors } from "../../lib/theme.jsx";
import { uid, putFile, fileTypeOf, routeVersion, person, roundOf, docVersionOf } from "../../lib/proofStore";
import { Btn, VersionBadge } from "./ui";

// Owner uploads a revised file. In review it is the next round of the same document version;
// after approval it opens the next document version at Round 1.
export default function RouteVersionModal({ proof, onClose }) {
  const c = useColors();
  const fileRef = useRef(null);
  const reopening = proof.status === "approved";
  const next = reopening ? 1 : roundOf(proof) + 1;
  const heading = reopening ? `Open document version ${docVersionOf(proof) + 1}` : `Route Round ${next}`;
  const [file, setFile] = useState(null);
  const [note, setNote] = useState("");
  const [startStage, setStartStage] = useState(0);
  const [busy, setBusy] = useState(false);

  // Stages that already approved the outgoing version can be skipped; later ones can't.
  const lastStart = proof.status === "approved" ? 0 : proof.currentStage;
  const emailed = proof.stages[startStage].recipients.map((x) => person(x.userId).name);

  const submit = async () => {
    if (!file || busy) return;
    setBusy(true);
    const fileKey = "f-" + uid();
    await putFile(fileKey, file);
    routeVersion(proof.id, { fileName: file.name, fileType: fileTypeOf(file), fileKey, startStage, note: note.trim() });
    onClose();
  };

  const label = { fontSize: 11, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: c.textSecondary, marginBottom: 6, display: "block" };
  const input = { width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgInput, color: c.text, fontFamily: FONT, fontSize: 13 };

  return (
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ position: "fixed", inset: 0, background: "rgba(20,20,20,0.45)", zIndex: 300, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "8vh 20px", overflowY: "auto", fontFamily: FONT }}>
      <div style={{ width: "100%", maxWidth: 560, background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, boxShadow: "0 20px 60px rgba(0,0,0,0.25)", color: c.text }}>
        <div style={{ padding: "20px 24px 14px", borderBottom: `1px solid ${c.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <VersionBadge n={roundOf(proof)} muted />
            <span style={{ color: c.textMuted }}>→</span>
            <VersionBadge n={next} />
            <h2 style={{ fontSize: 22, margin: 0 }}>{heading}</h2>
          </div>
          <div style={{ fontSize: 13, color: c.textSecondary, marginTop: 6 }}>{proof.title}. {reopening ? `Document version ${docVersionOf(proof)} is approved and its number is never reused.` : `This is still document version ${docVersionOf(proof)}.`} Round {roundOf(proof)} is closed and kept on record with its comments and decisions.</div>
        </div>

        <div style={{ padding: "18px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <span style={label}>Revised document</span>
            <div onClick={() => fileRef.current.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0] || null); }}
              style={{ border: `1.5px dashed ${c.border}`, borderRadius: 10, padding: "18px 16px", textAlign: "center", cursor: "pointer", background: c.bg, fontSize: 13 }}>
              {file ? <><strong>{file.name}</strong> <span style={{ color: c.textMuted }}>· click to replace</span></> : <span style={{ color: c.textSecondary }}>Drop the revised file here or <span style={{ color: c.accentBlue, fontWeight: 600 }}>browse</span></span>}
              <input ref={fileRef} type="file" accept=".pdf,image/*,.doc,.docx,.ppt,.pptx" style={{ display: "none" }} onChange={(e) => setFile(e.target.files[0] || null)} />
            </div>
          </div>

          <div>
            <label style={label} htmlFor="version-note">What changed (optional)</label>
            <textarea id="version-note" rows={2} style={{ ...input, resize: "vertical" }} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Updated the revenue figure and reworded the guarantee line" />
          </div>

          {lastStart > 0 && (
            <div>
              <span style={label}>Where should Round {next} start?</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {proof.stages.slice(0, lastStart + 1).map((st, i) => {
                  const on = startStage === i;
                  return (
                    <label key={st.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "9px 12px", borderRadius: 8, border: `1.5px solid ${on ? c.accentBlue : c.border}`, background: on ? c.badgeActiveBg : c.bg, cursor: "pointer", fontSize: 13 }}>
                      <input type="radio" name="start-stage" checked={on} onChange={() => setStartStage(i)} style={{ marginTop: 2 }} />
                      <span>
                        <strong>Stage {i + 1} · {st.name}</strong>
                        <span style={{ display: "block", fontSize: 12, color: c.textSecondary }}>{i === 0 ? "Everyone reviews the revised file from the beginning." : `Skip ${i === 1 ? "Stage 1" : `Stages 1 to ${i}`}: their approval in Round ${roundOf(proof)} carries over.`}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div style={{ padding: "14px 24px", borderTop: `1px solid ${c.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ fontSize: 12.5, color: c.textSecondary }}>{file ? `Emails ${emailed.join(", ")} (simulated).` : "Choose the revised file to continue."}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <Btn onClick={onClose}>Cancel</Btn>
            <Btn primary disabled={!file || busy} onClick={submit}>{heading}</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
