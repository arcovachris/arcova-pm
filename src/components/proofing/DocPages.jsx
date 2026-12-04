// Renders a proof's document as static, read-only pages. Nothing here is editable:
// PDFs are painted to a canvas, images are plain <img>, and the built-in samples are fixed HTML.
import { useEffect, useRef, useState } from "react";
import { getFile } from "../../lib/proofStore";

const LETTER = 11 / 8.5;
const BASE = 800; // sample pages are laid out at 800px wide and scaled to fit

let pdfjsPromise;
function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]).then(([lib, worker]) => {
      lib.GlobalWorkerOptions.workerSrc = worker.default;
      return lib;
    });
  }
  return pdfjsPromise;
}

function PdfPage({ pdf, num, width }) {
  const canvasRef = useRef(null);
  const textRef = useRef(null);
  useEffect(() => {
    let cancelled = false;
    let task;
    let textLayer;
    (async () => {
      const lib = await loadPdfjs();
      const page = await pdf.getPage(num);
      if (cancelled) return;
      const scale = width / page.getViewport({ scale: 1 }).width;
      const viewport = page.getViewport({ scale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = canvasRef.current;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      task = page.render({ canvas, canvasContext: canvas.getContext("2d"), viewport, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
      task.promise.catch(() => {});
      const holder = textRef.current;
      holder.replaceChildren();
      holder.style.setProperty("--total-scale-factor", scale);
      textLayer = new lib.TextLayer({ textContentSource: page.streamTextContent(), container: holder, viewport });
      textLayer.render().catch(() => {});
    })();
    return () => { cancelled = true; task?.cancel(); textLayer?.cancel(); };
  }, [pdf, num, width]);
  return (
    <>
      <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
      <div ref={textRef} className="textLayer" />
    </>
  );
}

// ── Built-in sample documents (so the demo works before anyone uploads a file) ──
const ink = "#1d2733";
const teal = "#2f6b73";
const P = ({ children, style }) => <p style={{ fontSize: 15, lineHeight: 1.6, color: "#3c4753", margin: "0 0 12px", ...style }}>{children}</p>;
const abs = (left, top, width) => ({ position: "absolute", left, top, width });
const serif = "'Newsreader', Georgia, serif";

const SAMPLES = {
  brochure: { aspect: LETTER, pages: [
    () => (
      <>
        <div style={{ ...abs(64, 56, 672), fontSize: 12, letterSpacing: "0.18em", color: teal, fontWeight: 600 }}>NORTHWIND · Q1 PRODUCT BROCHURE</div>
        <div style={{ ...abs(64, 130, 560), fontFamily: serif, fontSize: 44, lineHeight: 1.1, color: ink }}>Everything your team needs to launch faster, all in one place</div>
        <div style={{ ...abs(64, 300, 672), height: 96, borderRadius: 10, background: "linear-gradient(120deg,#2f6b73,#3f7186 55%,#c99a2e)" }} />
        <div style={abs(64, 426, 400)}>
          <P>Northwind brings planning, review and delivery together so nothing slips between tools.</P>
          <P><strong style={{ color: ink }}>Guaranteed results</strong> in your first 90 days, with onboarding included for every plan.</P>
          <P>Teams using Northwind report shorter review cycles and fewer missed deadlines.</P>
        </div>
        <div style={{ ...abs(500, 426, 236), background: "#f3eee7", borderRadius: 10, padding: 18 }}>
          <div style={{ fontFamily: serif, fontSize: 34, color: teal }}>42%</div>
          <P style={{ fontSize: 13, margin: 0 }}>faster time to approval across pilot customers</P>
        </div>
        <div style={abs(64, 700, 672)}>
          <div style={{ fontFamily: serif, fontSize: 24, color: ink, marginBottom: 10 }}>Why teams switch</div>
          <P>One place for every asset. Clear owners. A record of every decision. No more hunting through email threads to find out who signed off, and when.</P>
          <P>Built for marketing, compliance and leadership to work from the same page.</P>
        </div>
        <div style={{ ...abs(64, 968, 672), fontSize: 11, color: "#9b9b95" }}>northwind.example · Page 1 of 2</div>
      </>
    ),
    () => (
      <>
        <div style={{ ...abs(64, 56, 672), fontFamily: serif, fontSize: 32, color: ink }}>Plans and pricing</div>
        <div style={abs(64, 120, 672)}><P>Simple pricing that scales with your team. Every plan includes unlimited reviewers.</P></div>
        <div style={{ ...abs(64, 200, 672), border: "1px solid #e6e0d6", borderRadius: 10, overflow: "hidden" }}>
          {[["Plan", "Seats", "Monthly"], ["Starter", "Up to 10", "$49"], ["Team", "Up to 50", "$199"], ["Business", "Up to 250", "$749"], ["Enterprise", "Unlimited", "Contact us"]].map((row, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "2fr 1.4fr 1fr", padding: "14px 18px", fontSize: 15, background: i === 0 ? "#f3eee7" : "#fff", fontWeight: i === 0 ? 600 : 400, color: ink, borderTop: i ? "1px solid #efeae1" : "none" }}>
              {row.map((cell) => <span key={cell}>{cell}</span>)}
            </div>
          ))}
        </div>
        <div style={abs(64, 520, 672)}>
          <div style={{ fontFamily: serif, fontSize: 24, color: ink, marginBottom: 10 }}>What's included</div>
          <P>Onboarding and migration support · Single sign-on · Audit history on every approval · Priority support on Business and above.</P>
          <P style={{ fontSize: 12, color: "#9b9b95" }}>Prices shown in USD and billed monthly. Terms apply.</P>
        </div>
        <div style={{ ...abs(64, 968, 672), fontSize: 11, color: "#9b9b95" }}>northwind.example · Page 2 of 2</div>
      </>
    ),
  ] },
  update: { aspect: 9 / 16, pages: [
    () => (
      <>
        <div style={{ position: "absolute", inset: 0, background: "#fbf9f6" }} />
        <div style={{ ...abs(56, 40, 688), fontSize: 12, letterSpacing: "0.18em", color: teal, fontWeight: 600 }}>INVESTOR UPDATE · NOVEMBER</div>
        <div style={{ ...abs(56, 76, 688), fontFamily: serif, fontSize: 38, color: ink }}>A strong close to the quarter</div>
        <div style={abs(72, 250, 260)}>
          <div style={{ fontFamily: serif, fontSize: 50, color: teal, lineHeight: 1 }}>$4.2M</div>
          <P style={{ fontSize: 14, margin: "6px 0 0" }}>Revenue, year to date</P>
        </div>
        <div style={abs(400, 190, 340)}>
          <P>· Net retention held above 110% for the third straight month.</P>
          <P>· Two enterprise pilots converted to annual contracts.</P>
          <P>· Hiring plan on track: four of six roles filled.</P>
          <P>· Runway extended to 22 months.</P>
        </div>
        <div style={{ ...abs(56, 410, 688), fontSize: 11, color: "#9b9b95" }}>Confidential · Slide 1</div>
      </>
    ),
  ] },
  onepager: { aspect: LETTER, pages: [
    () => (
      <>
        <div style={{ position: "absolute", left: 0, top: 0, width: 800, height: 150, background: teal }} />
        <div style={{ ...abs(64, 52, 672), fontFamily: serif, fontSize: 38, color: "#fff" }}>Partner Program</div>
        <div style={{ ...abs(64, 104, 672), fontSize: 14, color: "#d8e6e8" }}>Grow together: refer, resell, or build with us</div>
        <div style={abs(64, 200, 672)}>
          <P>Our partner program gives agencies and consultants the tools, training and margin to bring Northwind to their clients.</P>
          <div style={{ fontFamily: serif, fontSize: 22, color: ink, margin: "18px 0 8px" }}>Three ways to partner</div>
          <P><strong style={{ color: ink }}>Refer.</strong> Earn 15% of first-year revenue on every introduction that closes.</P>
          <P><strong style={{ color: ink }}>Resell.</strong> Bundle Northwind into your own services with wholesale pricing.</P>
          <P><strong style={{ color: ink }}>Build.</strong> Integrate your product through our open API and co-market the result.</P>
          <div style={{ fontFamily: serif, fontSize: 22, color: ink, margin: "18px 0 8px" }}>What you get</div>
          <P>A dedicated partner manager, quarterly enablement sessions, co-branded materials, and early access to the roadmap.</P>
          <P>Partners are onboarded in under two weeks, with no minimum commitment in the first year.</P>
        </div>
        <div style={{ ...abs(64, 968, 672), fontSize: 11, color: "#9b9b95" }}>partners@northwind.example</div>
      </>
    ),
  ] },
  personalized: { aspect: LETTER, pages: [
    () => (
      <>
        <div style={{ position: "absolute", left: 0, top: 0, width: 800, height: 120, background: teal }} />
        <div style={{ ...abs(64, 40, 672), fontSize: 12, letterSpacing: "0.18em", color: "#d8e6e8", fontWeight: 600 }}>HARPER &amp; CO ADVISORS · PERSONALIZED MATERIALS</div>
        <div style={{ ...abs(64, 64, 672), fontFamily: serif, fontSize: 30, color: "#fff" }}>Planning that fits your life</div>
        <div style={{ ...abs(64, 190, 190), height: 220, borderRadius: 10, background: "linear-gradient(160deg,#c9d6d8,#8fa9ae)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 12 }}>advisor photo</div>
        <div style={abs(284, 190, 452)}>
          <div style={{ fontFamily: serif, fontSize: 28, color: ink, marginBottom: 4 }}>Morgan Harper, CFP®</div>
          <P style={{ color: teal, fontWeight: 600, fontSize: 13 }}>Founding partner · Harper &amp; Co Advisors</P>
          <P>For over fifteen years I have helped families and business owners turn long-term goals into a plan they can actually follow.</P>
          <P>Every client gets a dedicated planning team, a written plan, and a review twice a year.</P>
        </div>
        <div style={abs(64, 450, 672)}>
          <div style={{ fontFamily: serif, fontSize: 22, color: ink, marginBottom: 10 }}>How we work together</div>
          <P><strong style={{ color: ink }}>1. Discover.</strong> We start with a conversation about what matters to you.</P>
          <P><strong style={{ color: ink }}>2. Plan.</strong> You get a clear written plan with next steps and owners.</P>
          <P><strong style={{ color: ink }}>3. Review.</strong> We check in twice a year and adjust as life changes.</P>
        </div>
        <div style={{ ...abs(64, 700, 672), background: "#f3eee7", borderRadius: 10, padding: 18 }}>
          <div style={{ fontFamily: serif, fontSize: 30, color: teal }}>9.4% average annual return</div>
          <P style={{ fontSize: 13, margin: 0 }}>across client portfolios over the last five years</P>
        </div>
        <div style={{ ...abs(64, 968, 672), fontSize: 11, color: "#9b9b95" }}>harperco.example · 555-0142</div>
      </>
    ),
  ] },
  blog: { aspect: LETTER, pages: [
    () => (
      <>
        <div style={{ ...abs(64, 56, 672), fontSize: 12, letterSpacing: "0.18em", color: teal, fontWeight: 600 }}>BLOG · DRAFT FOR REVIEW</div>
        <div style={{ ...abs(64, 92, 640), fontFamily: serif, fontSize: 42, lineHeight: 1.1, color: ink }}>How to create a blog</div>
        <div style={{ ...abs(64, 210, 672), height: 150, borderRadius: 10, background: "linear-gradient(120deg,#2f6b73,#3f7186 55%,#c99a2e)" }} />
        <div style={abs(64, 392, 672)}>
          <P>A good blog starts with a reader and a reason. This short guide walks through the five steps from idea to published post.</P>
          <div style={{ fontFamily: serif, fontSize: 22, color: ink, margin: "16px 0 8px" }}>1. Define the topic</div>
          <P>Pick one question your reader is already asking, and write down the single takeaway you want them to leave with.</P>
          <div style={{ fontFamily: serif, fontSize: 22, color: ink, margin: "16px 0 8px" }}>2. Draft the post</div>
          <P>Write the whole first draft without editing. Aim for clear, short paragraphs and one idea per section.</P>
          <div style={{ fontFamily: serif, fontSize: 22, color: ink, margin: "16px 0 8px" }}>3. Gather images</div>
          <P>Add a cover image and one visual per major section.</P>
          <div style={{ fontFamily: serif, fontSize: 22, color: ink, margin: "16px 0 8px" }}>4. Review and publish</div>
          <P>Have a second reader check facts and tone, then schedule the post.</P>
        </div>
        <div style={{ ...abs(64, 968, 672), fontSize: 11, color: "#9b9b95" }}>Draft v1 · not for distribution</div>
      </>
    ),
  ] },
  banner: { aspect: 0.42, pages: [
    () => (
      <>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(110deg,#1d2733,#2f6b73 60%,#c99a2e)" }} />
        <div style={{ ...abs(56, 84, 520), fontFamily: serif, fontSize: 46, lineHeight: 1.08, color: "#fff" }}>Review less. Ship more.</div>
        <div style={{ ...abs(56, 204, 420), fontSize: 16, color: "#e6eef0" }}>One place for every approval your team needs.</div>
        <div style={{ ...abs(56, 256, 150), padding: "10px 0", textAlign: "center", borderRadius: 8, background: "#fff", color: ink, fontWeight: 600, fontSize: 14 }}>Start free trial</div>
      </>
    ),
  ] },
};

function Placeholder({ fileName }) {
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 60, color: "#5c6670" }}>
      <svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="#3f7186" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></svg>
      <div style={{ fontFamily: serif, fontSize: 24, color: ink, margin: "16px 0 8px" }}>{fileName}</div>
      <div style={{ fontSize: 14, lineHeight: 1.6, maxWidth: 420 }}>Word and PowerPoint files are converted to static pages on upload in the full build. In this prototype they show this placeholder. You can still mark it up and comment, or upload a PDF to see real pages.</div>
    </div>
  );
}

// Calls renderOverlay(pageNumber, aspect) inside each page so the viewer can draw markup on top.
export default function DocPages({ proof, width, selectable, renderOverlay }) {
  const [doc, setDoc] = useState({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    let url;
    let loadingTask;
    setDoc({ status: "loading" });
    (async () => {
      try {
        if (proof.fileType === "sample") return setDoc({ status: "ready", kind: "sample", sample: SAMPLES[proof.sampleId], aspects: SAMPLES[proof.sampleId].pages.map(() => SAMPLES[proof.sampleId].aspect) });
        if (proof.fileType === "office") return setDoc({ status: "ready", kind: "office", aspects: [LETTER] });
        const blob = await getFile(proof.fileKey);
        if (!blob) throw new Error("This file is stored in another browser, so it can't be shown here.");
        if (proof.fileType === "image") {
          url = URL.createObjectURL(blob);
          const img = new Image();
          img.src = url;
          await img.decode();
          if (!cancelled) setDoc({ status: "ready", kind: "image", url, aspects: [img.naturalHeight / img.naturalWidth] });
          return;
        }
        const lib = await loadPdfjs();
        loadingTask = lib.getDocument({ data: await blob.arrayBuffer() });
        const pdf = await loadingTask.promise;
        const aspects = [];
        for (let i = 1; i <= Math.min(pdf.numPages, 60); i++) {
          const vp = (await pdf.getPage(i)).getViewport({ scale: 1 });
          aspects.push(vp.height / vp.width);
        }
        if (!cancelled) setDoc({ status: "ready", kind: "pdf", pdf, aspects });
      } catch (e) {
        if (!cancelled) setDoc({ status: "error", message: e.message || "Could not open this file." });
      }
    })();
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); loadingTask?.destroy(); };
  }, [proof.id, proof.fileKey, proof.fileType, proof.sampleId]);

  if (doc.status === "loading") return <div style={{ padding: 60, color: "#9b9b95", fontSize: 13 }}>Preparing preview…</div>;
  if (doc.status === "error") return <div style={{ padding: 60, color: "#c8473f", fontSize: 13, maxWidth: 420, textAlign: "center" }}>{doc.message}</div>;

  return doc.aspects.map((aspect, i) => {
    const num = i + 1;
    return (
      <div key={num} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <div data-page={num} style={{ position: "relative", width, height: width * aspect, background: "#fff", boxShadow: "0 2px 14px rgba(30,25,15,0.14)", overflow: "hidden", userSelect: selectable ? "text" : "none", WebkitUserSelect: selectable ? "text" : "none" }}>
          {doc.kind === "pdf" && <PdfPage pdf={doc.pdf} num={num} width={width} />}
          {doc.kind === "image" && <img src={doc.url} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />}
          {doc.kind === "office" && <div style={{ position: "absolute", left: 0, top: 0, width: BASE, height: BASE * aspect, transform: `scale(${width / BASE})`, transformOrigin: "0 0" }}><Placeholder fileName={proof.fileName} /></div>}
          {doc.kind === "sample" && <div style={{ position: "absolute", left: 0, top: 0, width: BASE, height: BASE * aspect, transform: `scale(${width / BASE})`, transformOrigin: "0 0", fontFamily: "'Inter', system-ui, sans-serif", cursor: selectable ? "text" : "default" }}>{doc.sample.pages[i]()}</div>}
          {renderOverlay(num, aspect)}
        </div>
        <div style={{ fontSize: 11, color: "#9b9b95" }}>Page {num} of {doc.aspects.length}</div>
      </div>
    );
  });
}
