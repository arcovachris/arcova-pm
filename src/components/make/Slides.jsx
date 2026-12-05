// Renders the Client Brochure from structured content (src/lib/brochureContent.js).
// Slides always use the brochure's own colours, in light or dark mode. Sizes are in cqw
// (container width units) so one slide scales from a thumbnail to full width.
import { slideById, nameWithMarks, fullName } from "../../lib/makeStore";

const NAVY = "#37516b", CREAM = "#f7f4ef", INK = "#33312e", BLUE = "#5b83ad", RULE = "#6b5f5a", STEEL = "#4a5d70";
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'DM Sans', Arial, sans-serif";

const initialsOf = (a) => (a.first[0] + a.last[0]).toUpperCase();

function Headshot({ advisor, round }) {
  // No photos in the prototype: "on file" shows a neutral portrait, missing shows initials.
  if (!advisor.headshot) {
    return (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: round ? "transparent" : "rgba(255,255,255,0.08)", borderRadius: round ? "0.8cqw" : 0 }}>
        <div style={{ width: "62%", aspectRatio: "1", borderRadius: "50%", background: STEEL, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SANS, fontWeight: 600, fontSize: "2.6cqw", border: "0.15cqw solid rgba(255,255,255,0.5)" }}>{initialsOf(advisor)}</div>
      </div>
    );
  }
  return (
    <div style={{ width: "100%", height: "100%", background: "#efe6df", borderRadius: round ? "0.8cqw" : 0, display: "flex", alignItems: "flex-end", justifyContent: "center", overflow: "hidden" }}>
      <svg viewBox="0 0 100 100" style={{ width: "86%", display: "block" }} aria-hidden="true"><circle cx="50" cy="36" r="19" fill="#c9b8a8" /><path d="M12 100c0-24 17-38 38-38s38 14 38 38z" fill="#c9b8a8" /></svg>
    </div>
  );
}

function Chrome({ page, logo = true }) {
  return (
    <>
      {logo && <div style={{ position: "absolute", left: "5.7%", top: "5.6%", fontFamily: SANS, color: "#44596b", lineHeight: 1 }}><div style={{ fontSize: "2.5cqw", fontWeight: 700, letterSpacing: "-0.02em" }}>Farther</div><div style={{ fontSize: "0.92cqw", fontWeight: 600, marginTop: "0.25cqw" }}>Intelligent Wealth</div></div>}
      <div style={{ position: "absolute", right: "5.8%", top: "5.9%", fontFamily: SANS, fontSize: "1.12cqw", letterSpacing: "0.04em", color: NAVY }}>YOUR FUTURE PROSPERITY STARTS TODAY</div>
      <div style={{ position: "absolute", right: "5.2%", bottom: "3.6%", fontFamily: SANS, fontSize: "0.9cqw", color: INK }}><strong>Farther</strong>&nbsp;&nbsp;&nbsp;{page}</div>
    </>
  );
}

function AdvisorSlide({ r, page }) {
  const a = r.advisor;
  const bioOk = a.bio && a.bioStatus !== "pending";
  return (
    <>
      <div style={{ position: "absolute", inset: "0 68% 0 0", background: NAVY, color: "#fff", padding: "0 4.4%", fontFamily: SANS }}>
        <div style={{ position: "absolute", left: "13.5%", top: "13.5%", width: "56%", height: "36.3%" }}><Headshot advisor={a} /></div>
        <div style={{ position: "absolute", left: "13.5%", right: "6%", top: "52%" }}>
          <div style={{ fontFamily: SERIF, fontSize: "2.35cqw", lineHeight: 1.15 }}>{nameWithMarks(a)}</div>
          {a.title && <div style={{ fontSize: "1.12cqw", fontWeight: 700, marginTop: "1cqw" }}>{a.title}</div>}
          <div style={{ fontSize: "1.18cqw", marginTop: "1.5cqw", lineHeight: 1.5 }}>
            {a.email && <div>{a.email}</div>}
            {a.phone && <div>{a.phone}</div>}
            {a.location && <div style={{ marginTop: "1.2cqw" }}>{a.location}</div>}
          </div>
        </div>
        {a.meetingLink && <div style={{ position: "absolute", left: "12.5%", bottom: "9.7%", padding: "0.95cqw 2cqw", borderRadius: "0.4cqw", background: "#b5cdea", color: NAVY, fontSize: "1.12cqw" }}>Schedule a conversation</div>}
      </div>
      <div style={{ position: "absolute", left: "37.6%", right: "6.8%", top: "16.2%", fontFamily: "Arial, sans-serif", color: INK }}>
        {a.qualifications?.length > 0 && (
          <div style={{ paddingBottom: "1.8cqw", marginBottom: "2cqw", borderBottom: `0.1cqw solid ${RULE}` }}>
            <div style={{ fontFamily: SANS, fontWeight: 700, color: BLUE, fontSize: "1.45cqw", marginBottom: "0.5cqw" }}>Qualifications &amp; Experience</div>
            {a.qualifications.map((q) => <div key={q} style={{ fontSize: "1.3cqw", lineHeight: 1.5 }}>•&nbsp;&nbsp;{q}</div>)}
          </div>
        )}
        {bioOk && (
          <div>
            <div style={{ fontFamily: SANS, fontWeight: 700, color: BLUE, fontSize: "1.45cqw", marginBottom: "0.3cqw" }}>About</div>
            <div style={{ fontSize: "1.3cqw", lineHeight: 1.35 }}>{a.bio}</div>
          </div>
        )}
      </div>
      <Chrome page={page} logo={false} />
    </>
  );
}

function TeamSlide({ r, page }) {
  const m = r.members;
  const perRow = m.length <= 4 ? m.length : Math.ceil(m.length / 2);
  const tile = m.length <= 4 ? 14.4 : 11; // % of slide width
  return (
    <>
      <Chrome page={page} />
      <div style={{ position: "absolute", left: "5.7%", top: "19.6%", fontFamily: SANS, fontSize: "1.12cqw", color: BLUE }}>YOUR TEAM</div>
      <div style={{ position: "absolute", left: "5.7%", top: "23.4%", fontFamily: SERIF, fontSize: "3cqw", color: INK }}>Meet your team</div>
      {r.team && <div style={{ position: "absolute", left: "5.7%", top: "31.5%", fontFamily: SANS, fontSize: "1.3cqw", color: INK }}>{r.team.name} at Farther</div>}
      <div style={{ position: "absolute", left: "8%", right: "8%", top: m.length <= 4 ? "39.4%" : "37%", display: "grid", gridTemplateColumns: `repeat(${perRow}, 1fr)`, rowGap: "1.6cqw", justifyItems: "center" }}>
        {m.map((a) => (
          <div key={a.id} style={{ textAlign: "center", width: `${tile * 1.19}cqw` }}>
            <div style={{ width: `${tile}cqw`, height: `${tile}cqw`, margin: "0 auto", padding: "1cqw", background: "#fdfcfa", borderRadius: "1.2cqw", boxSizing: "border-box" }}><Headshot advisor={a} round /></div>
            <div style={{ fontFamily: SERIF, fontSize: m.length <= 4 ? "1.6cqw" : "1.3cqw", color: INK, marginTop: "0.9cqw", lineHeight: 1.15 }}>{fullName(a)}</div>
            {a.title && <div style={{ fontFamily: SANS, fontSize: m.length <= 4 ? "1.1cqw" : "0.95cqw", color: INK, marginTop: "0.2cqw" }}>{a.title}</div>}
          </div>
        ))}
      </div>
    </>
  );
}

function ContentSlide({ slide, text, changed, page }) {
  const by = (role) => slide.blocks.filter((x) => x.role === role);
  const mark = (blk) => <span style={{ background: changed(blk.id) ? "#fff1b8" : "transparent" }}>{text(blk)}</span>;
  const one = (role) => by(role)[0];
  const heads = by("h"), texts = by("t"), list = by("li"), grid = by("grid");
  return (
    <>
      <Chrome page={page} />
      <div style={{ position: "absolute", left: "5.7%", right: "5.7%", top: "19.6%", bottom: "8%", fontFamily: SANS, color: INK, display: "flex", flexDirection: "column" }}>
        {one("eyebrow") && <div style={{ fontSize: "1.12cqw", color: BLUE, marginBottom: "1cqw" }}>{text(one("eyebrow"))}</div>}
        {one("title") && <div style={{ fontFamily: SERIF, fontSize: "3cqw", lineHeight: 1.12, maxWidth: "62%" }}>{mark(one("title"))}</div>}
        {one("body") && <div style={{ fontSize: "1.42cqw", lineHeight: 1.35, maxWidth: "52%", marginTop: "1.6cqw" }}>{mark(one("body"))}</div>}
        <div style={{ flex: 1 }} />
        {heads.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${heads.length}, 1fr)`, gap: "3cqw", marginBottom: "2cqw" }}>
            {heads.map((h, i) => (
              <div key={h.id} style={{ borderTop: `0.1cqw solid ${RULE}`, paddingTop: "1cqw" }}>
                <div style={{ fontSize: "1.35cqw", fontWeight: 700, marginBottom: "0.5cqw" }}>{mark(h)}</div>
                {texts[i] && <div style={{ fontSize: "1.08cqw", lineHeight: 1.4 }}>{mark(texts[i])}</div>}
              </div>
            ))}
          </div>
        )}
        {list.length > 0 && (
          <div style={{ marginBottom: "2cqw", maxWidth: "70%" }}>
            {one("listTitle") && <div style={{ fontSize: "1.35cqw", fontWeight: 700, marginBottom: "0.6cqw" }}>{mark(one("listTitle"))}</div>}
            {list.map((l) => <div key={l.id} style={{ fontSize: "1.3cqw", padding: "0.75cqw 0", borderBottom: `0.1cqw solid ${RULE}` }}>{mark(l)}</div>)}
          </div>
        )}
        {grid.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: "5cqw", width: "94%", marginBottom: one("footnote") ? "1.2cqw" : "2cqw" }}>
            {grid.map((g) => <div key={g.id} style={{ fontSize: "1.3cqw", fontWeight: 600, padding: "0.9cqw 0", borderBottom: `0.1cqw solid ${RULE}` }}>{mark(g)}</div>)}
          </div>
        )}
        {one("footnote") && <div style={{ fontSize: "0.82cqw", lineHeight: 1.4, maxWidth: "80%" }}>{text(one("footnote"))}</div>}
      </div>
    </>
  );
}

function LogoSlide({ slide, page }) {
  const rows = slide.blocks.filter((x) => x.role === "logoRow").map((x) => x.text.split("|"));
  return (
    <>
      <Chrome page={page} />
      <div style={{ position: "absolute", left: "5.7%", right: "5.7%", top: "19.6%", fontFamily: SANS, color: INK }}>
        <div style={{ fontSize: "1.12cqw", color: BLUE, marginBottom: "2cqw" }}>{slide.blocks[0].text}</div>
        {rows.map(([label, n]) => (
          <div key={label} style={{ marginBottom: "2.4cqw" }}>
            <div style={{ fontFamily: SERIF, fontSize: "1.9cqw", marginBottom: "1cqw" }}>{label}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "1cqw" }}>
              {Array.from({ length: Number(n) }, (_, i) => <div key={i} style={{ height: "4.2cqw", borderRadius: "0.5cqw", background: "#fdfcfa", border: "0.1cqw dashed #cfc8bd", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.85cqw", color: "#9b948a" }}>Logo</div>)}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// One slide. `r` is the resolved advisor or team, `edits` the revise-path changes (optional),
// `stamp` the ID shown on the disclosure slide, `showChanges` highlights edited text.
export function Slide({ id, r, edits, page, stamp, showChanges }) {
  const slide = slideById(id);
  const key = (bid) => `${id}.${bid}`;
  const text = (blk) => edits?.text?.[key(blk.id)] ?? blk.text;
  const changed = (bid) => !!showChanges && edits?.text?.[key(bid)] !== undefined && edits.text[key(bid)].trim() !== slide.blocks.find((x) => x.id === bid).text.trim();
  let body;
  if (slide.kind === "cover") {
    body = (
      <div style={{ position: "absolute", inset: 0, background: NAVY, color: "#fff" }}>
        <div style={{ position: "absolute", left: "5.7%", top: "8%", fontFamily: SANS, fontSize: "2.5cqw", fontWeight: 700 }}>Farther</div>
        <div style={{ position: "absolute", left: "5.7%", bottom: "20%", width: "56%", fontFamily: SERIF, fontSize: "5.2cqw", lineHeight: 1.08 }}>{slide.blocks[0].text}</div>
        <div style={{ position: "absolute", left: "5.7%", bottom: "8%", fontFamily: SANS, fontSize: "1.3cqw" }}>{slide.blocks[1].text}</div>
      </div>
    );
  } else if (slide.kind === "advisor") body = <AdvisorSlide r={r} page={page} />;
  else if (slide.kind === "team") body = <TeamSlide r={r} page={page} />;
  else if (slide.kind === "logos") body = <LogoSlide slide={slide} page={page} />;
  else if (slide.kind === "disclosure") {
    body = (
      <>
        <div style={{ position: "absolute", left: "5.7%", top: "9%", fontFamily: SANS, fontSize: "2.5cqw", fontWeight: 700, color: "#44596b" }}>Farther</div>
        <div style={{ position: "absolute", left: "5.7%", right: "5.7%", top: "38%", fontFamily: SANS, fontSize: "1.05cqw", lineHeight: 1.55, color: INK }}>{slide.blocks[0].text}</div>
        {stamp && <div style={{ position: "absolute", left: "5.7%", bottom: "5%", fontFamily: "ui-monospace, Consolas, monospace", fontSize: "0.95cqw", letterSpacing: "0.02em", color: "#6b6660" }}>{stamp}</div>}
      </>
    );
  } else body = <ContentSlide slide={slide} text={text} changed={changed} page={page} />;
  return (
    <div style={{ containerType: "inline-size", width: "100%" }}>
      <div style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", background: CREAM, overflow: "hidden", borderRadius: "0.6cqw", boxShadow: "0 1px 3px rgba(40,30,10,0.14)" }}>{body}</div>
    </div>
  );
}
