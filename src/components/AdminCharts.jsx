import { useState } from "react";
import { FONT } from "../utils/constants";
import { useColors, useTheme } from "../lib/theme.jsx";
import { STATUS_KEYS, STATUS_LABELS, WEEKS, SUBMITTED, DAYS_BY_WEEK, TYPES, DAYS_BY_TYPE, avg, sum } from "../lib/adminStats";

// Categorical slots 1-5 in fixed order (validated palette), light and dark steps.
const SERIES_LIGHT = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"];
const SERIES_DARK = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b"];

const r1 = (n) => Math.round(n * 10) / 10;

// Shared hover tooltip: charts call tip.bind(lines) on a mark.
function useTip() {
  const [tip, setTip] = useState(null);
  const bind = (lines) => ({
    onMouseEnter: (e) => setTip({ lines, ...pos(e) }),
    onMouseMove: (e) => setTip({ lines, ...pos(e) }),
    onMouseLeave: () => setTip(null),
  });
  const pos = (e) => {
    const box = e.currentTarget.closest("[data-chart]").getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  return { tip, bind };
}

function Frame({ title, subtitle, children, tip, legend }) {
  const c = useColors();
  return (
    <div data-chart style={{ position: "relative", background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, padding: "16px 18px 14px", fontFamily: FONT }}>
      <div style={{ fontSize: 14.5, fontWeight: 600, color: c.text }}>{title}</div>
      <div style={{ fontSize: 12, color: c.textSecondary, margin: "2px 0 10px" }}>{subtitle}</div>
      {legend}
      {children}
      {tip && (
        <div style={{ position: "absolute", left: Math.min(tip.x + 12, 240), top: tip.y + 12, pointerEvents: "none", background: c.text, color: c.bgCard, borderRadius: 8, padding: "6px 10px", fontSize: 12, lineHeight: 1.45, zIndex: 5, whiteSpace: "nowrap", boxShadow: "0 6px 18px rgba(0,0,0,0.2)" }}>
          {tip.lines.map((l, i) => <div key={i} style={{ fontWeight: i === 0 ? 600 : 400 }}>{l}</div>)}
        </div>
      )}
    </div>
  );
}

function Legend({ colors }) {
  const c = useColors();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", marginBottom: 6 }}>
      {STATUS_KEYS.map((k, i) => (
        <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: c.textSecondary }}>
          <span style={{ width: 10, height: 10, borderRadius: 2, background: colors[i] }} />{STATUS_LABELS[k]}
        </span>
      ))}
    </div>
  );
}

// Round the data end of a bar (top for columns) with a straight base.
const colPath = (x, y, w, h, r = 4) => {
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
};
const barPath = (x, y, w, h, r = 4) => {
  const rr = Math.min(r, h / 2, w);
  return `M${x},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h - rr} Q${x + w},${y + h} ${x + w - rr},${y + h} L${x},${y + h} Z`;
};

// 1. Column chart: tickets submitted per week
function SubmittedChart({ color }) {
  const c = useColors();
  const { tip, bind } = useTip();
  const W = 640, H = 230, L = 34, B = 26, T = 14, R = 8;
  const max = 16, iw = W - L - R, ih = H - T - B, bw = (iw / SUBMITTED.length) * 0.62;
  const peak = SUBMITTED.indexOf(Math.max(...SUBMITTED));
  return (
    <Frame title="Tickets submitted per week" subtitle={`${sum(SUBMITTED)} tickets over 12 weeks, by submission date`} tip={tip}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Column chart of tickets submitted per week">
        {[0, 4, 8, 12, 16].map((v) => {
          const y = T + ih - (v / max) * ih;
          return <g key={v}><line x1={L} x2={W - R} y1={y} y2={y} stroke={v === 0 ? c.border : c.borderSubtle} /><text x={L - 6} y={y + 4} textAnchor="end" fontSize="10.5" fill={c.textMuted}>{v}</text></g>;
        })}
        {SUBMITTED.map((v, i) => {
          const x = L + (iw / SUBMITTED.length) * i + ((iw / SUBMITTED.length) - bw) / 2;
          const h = (v / max) * ih, y = T + ih - h;
          return (
            <g key={i} {...bind([`Week of ${WEEKS[i]}`, `${v} tickets submitted`])}>
              <rect x={x - 4} y={T} width={bw + 8} height={ih} fill="transparent" />
              <path d={colPath(x, y, bw, h)} fill={color} />
              {(i === peak || i === SUBMITTED.length - 1) && <text x={x + bw / 2} y={y - 5} textAnchor="middle" fontSize="11" fontWeight="600" fill={c.text}>{v}</text>}
              {i % 2 === 0 && <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="10.5" fill={c.textMuted}>{WEEKS[i]}</text>}
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}

// 2. Horizontal bars: average days from submission to start, by ticket type
function WaitChart({ color }) {
  const c = useColors();
  const { tip, bind } = useTip();
  const W = 640, rowH = 36, T = 8, L = 160, R = 44;
  const data = TYPES.map((t, i) => ({ t, v: DAYS_BY_TYPE.notStarted[i] }));
  const max = 5, iw = W - L - R, H = T + rowH * data.length + 22;
  return (
    <Frame title="Days from submission to start" subtitle={`Average wait before work begins, by ticket type. Overall: ${r1(avg(DAYS_BY_WEEK.notStarted))} days`} tip={tip}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Bar chart of average days from ticket submission to start, by ticket type">
        {[0, 1, 2, 3, 4, 5].map((v) => {
          const x = L + (v / max) * iw;
          return <g key={v}><line x1={x} x2={x} y1={T} y2={H - 22} stroke={v === 0 ? c.border : c.borderSubtle} /><text x={x} y={H - 6} textAnchor="middle" fontSize="10.5" fill={c.textMuted}>{v}d</text></g>;
        })}
        {data.map((d, i) => {
          const y = T + i * rowH + 7, w = (d.v / max) * iw;
          return (
            <g key={d.t} {...bind([d.t, `${d.v} days to start`])}>
              <rect x={0} y={T + i * rowH} width={W} height={rowH} fill="transparent" />
              <text x={L - 10} y={y + 14} textAnchor="end" fontSize="12" fill={c.textSecondary}>{d.t}</text>
              <path d={barPath(L, y, w, 20)} fill={color} />
              <text x={L + w + 6} y={y + 14.5} fontSize="11.5" fontWeight="600" fill={c.text}>{d.v}</text>
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}

// 3. Donut: where a ticket's time goes
function ShareChart({ colors }) {
  const c = useColors();
  const { tip, bind } = useTip();
  const totals = STATUS_KEYS.map((k) => avg(DAYS_BY_WEEK[k]));
  const total = sum(totals);
  const R = 76, SW = 26, cx = 110, cy = 100, circ = 2 * Math.PI * R;
  let acc = 0;
  return (
    <Frame title="Where a ticket's time goes" subtitle="Share of average days spent in each status" tip={tip} legend={null}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
        <svg viewBox="0 0 220 200" width="220" role="img" aria-label="Donut chart of share of days spent in each status">
          <g transform={`rotate(-90 ${cx} ${cy})`}>
            {totals.map((v, i) => {
              const len = (v / total) * circ, gap = 2;
              const seg = (
                <circle key={i} cx={cx} cy={cy} r={R} fill="none" stroke={colors[i]} strokeWidth={SW}
                  strokeDasharray={`${Math.max(len - gap, 0)} ${circ - Math.max(len - gap, 0)}`} strokeDashoffset={-acc}
                  {...bind([STATUS_LABELS[STATUS_KEYS[i]], `${r1(v)} days (${Math.round((v / total) * 100)}%)`])} />
              );
              acc += len;
              return seg;
            })}
          </g>
          <text x={cx} y={cy - 2} textAnchor="middle" fontSize="26" fontWeight="600" fill={c.text}>{r1(total)}</text>
          <text x={cx} y={cy + 16} textAnchor="middle" fontSize="11" fill={c.textSecondary}>days per ticket</text>
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1, minWidth: 160 }}>
          {STATUS_KEYS.map((k, i) => (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: c.textSecondary }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: colors[i], flexShrink: 0 }} />
              <span style={{ flex: 1 }}>{STATUS_LABELS[k]}</span>
              <span style={{ color: c.text, fontWeight: 600 }}>{Math.round((totals[i] / total) * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

// 4. Stacked bars: days in each status, by ticket type
function StackedTypeChart({ colors }) {
  const c = useColors();
  const { tip, bind } = useTip();
  const W = 640, rowH = 38, T = 8, L = 160, R = 40;
  const totals = TYPES.map((_, i) => sum(STATUS_KEYS.map((k) => DAYS_BY_TYPE[k][i])));
  const max = 16, iw = W - L - R, H = T + rowH * TYPES.length + 22;
  return (
    <Frame title="Days in each status, by ticket type" subtitle="Average days per ticket, stacked in workflow order" tip={tip} legend={<Legend colors={colors} />}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Stacked bar chart of days in each status by ticket type">
        {[0, 4, 8, 12, 16].map((v) => {
          const x = L + (v / max) * iw;
          return <g key={v}><line x1={x} x2={x} y1={T} y2={H - 22} stroke={v === 0 ? c.border : c.borderSubtle} /><text x={x} y={H - 6} textAnchor="middle" fontSize="10.5" fill={c.textMuted}>{v}d</text></g>;
        })}
        {TYPES.map((t, i) => {
          const y = T + i * rowH + 7;
          let x = L;
          return (
            <g key={t}>
              <text x={L - 10} y={y + 14} textAnchor="end" fontSize="12" fill={c.textSecondary}>{t}</text>
              {STATUS_KEYS.map((k, si) => {
                const v = DAYS_BY_TYPE[k][i], w = (v / max) * iw;
                const node = <rect key={k} x={x} y={y} width={Math.max(w - 2, 0)} height={22} fill={colors[si]} {...bind([t, `${STATUS_LABELS[k]}: ${v} days`, `Total: ${r1(totals[i])} days`])} />;
                x += w;
                return node;
              })}
              <text x={x + 4} y={y + 15} fontSize="11.5" fontWeight="600" fill={c.text}>{r1(totals[i])}</text>
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}

// 5. Stacked line: days in each status, by the week a ticket was submitted
function StackedLineChart({ colors }) {
  const c = useColors();
  const { tip, bind } = useTip();
  const W = 640, H = 250, L = 34, B = 26, T = 14, R = 12;
  const iw = W - L - R, ih = H - T - B, n = WEEKS.length;
  const max = 16;
  const X = (i) => L + (iw / (n - 1)) * i;
  const Y = (v) => T + ih - (v / max) * ih;
  // cumulative tops, bottom-up in workflow order
  const cum = STATUS_KEYS.map((_, si) => WEEKS.map((__, i) => sum(STATUS_KEYS.slice(0, si + 1).map((k) => DAYS_BY_WEEK[k][i]))));
  const line = (arr) => arr.map((v, i) => `${i ? "L" : "M"}${X(i)},${Y(v)}`).join(" ");
  const area = (top, bottom) => `${line(top)} ${bottom.map((v, i) => `L${X(n - 1 - i)},${Y(bottom[n - 1 - i])}`).join(" ")} Z`;
  const zero = WEEKS.map(() => 0);
  return (
    <Frame title="Days in each status, by submission week" subtitle="Average days per ticket for each week's cohort, stacked. Taller means slower." tip={tip} legend={<Legend colors={colors} />}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Stacked line chart of days in each status by submission week">
        {[0, 4, 8, 12, 16].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? c.border : c.borderSubtle} /><text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize="10.5" fill={c.textMuted}>{v}d</text></g>
        ))}
        {STATUS_KEYS.map((k, si) => (
          <g key={k}>
            <path d={area(cum[si], si ? cum[si - 1] : zero)} fill={colors[si]} fillOpacity="0.22" />
            <path d={line(cum[si])} fill="none" stroke={colors[si]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          </g>
        ))}
        {WEEKS.map((w, i) => (
          <g key={w} {...bind([`Week of ${w}`, ...STATUS_KEYS.map((k) => `${STATUS_LABELS[k]}: ${DAYS_BY_WEEK[k][i]} days`), `Total: ${r1(cum[4][i])} days`])}>
            <rect x={X(i) - iw / (n - 1) / 2} y={T} width={iw / (n - 1)} height={ih} fill="transparent" />
            <circle cx={X(i)} cy={Y(cum[4][i])} r="3.5" fill={c.bgCard} stroke={c.text} strokeWidth="1.5" opacity={i === n - 1 ? 1 : 0} />
            {i % 2 === 0 && <text x={X(i)} y={H - 8} textAnchor="middle" fontSize="10.5" fill={c.textMuted}>{w}</text>}
          </g>
        ))}
      </svg>
    </Frame>
  );
}

export default function AdminCharts() {
  const c = useColors();
  const { dark } = useTheme();
  const colors = dark ? SERIES_DARK : SERIES_LIGHT;
  const [showTable, setShowTable] = useState(false);

  const cycle = STATUS_KEYS.reduce((a, k) => a + avg(DAYS_BY_WEEK[k]), 0);
  const blockedShare = Math.round((avg(DAYS_BY_WEEK.blocked) / cycle) * 100);
  const tile = (label, value, sub) => (
    <div style={{ background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, padding: "14px 18px", flex: 1, minWidth: 150 }}>
      <div style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", color: c.textMuted, fontFamily: FONT }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 600, color: c.text, fontFamily: FONT, marginTop: 6 }}>{value}</div>
      <div style={{ fontSize: 11.5, color: c.textSecondary, fontFamily: FONT, marginTop: 2 }}>{sub}</div>
    </div>
  );
  const th = { textAlign: "right", fontSize: 10.5, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: c.textMuted, padding: "8px 12px", borderBottom: `1px solid ${c.border}`, fontFamily: FONT, whiteSpace: "nowrap" };
  const td = { textAlign: "right", padding: "8px 12px", fontSize: 12.5, color: c.text, borderBottom: `1px solid ${c.borderSubtle}`, fontFamily: FONT };

  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 600, color: c.text, fontFamily: FONT }}>Performance and monitoring</div>
          <div style={{ fontSize: 12.5, color: c.textSecondary, fontFamily: FONT, marginTop: 2 }}>Ticket volume and how long work takes in each status. Sample data for now.</div>
        </div>
        <button onClick={() => setShowTable((v) => !v)} style={{ padding: "6px 12px", borderRadius: 8, border: `1px solid ${c.border}`, background: c.bgCard, color: c.text, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>{showTable ? "Hide data table" : "View data table"}</button>
      </div>

      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 14 }}>
        {tile("Tickets, 12 weeks", sum(SUBMITTED), `${r1(avg(SUBMITTED))} per week`)}
        {tile("Submission to start", `${r1(avg(DAYS_BY_WEEK.notStarted))}d`, "average wait")}
        {tile("Total cycle time", `${r1(cycle)}d`, "submission to complete")}
        {tile("Time blocked", `${blockedShare}%`, "of a ticket's life")}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))", gap: 14 }}>
        <SubmittedChart color={colors[0]} />
        <WaitChart color={colors[0]} />
        <ShareChart colors={colors} />
        <StackedTypeChart colors={colors} />
        <div style={{ gridColumn: "1 / -1" }}><StackedLineChart colors={colors} /></div>
      </div>

      {showTable && (
        <div style={{ marginTop: 14, background: c.bgCard, border: `1px solid ${c.border}`, borderRadius: 12, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ ...th, textAlign: "left" }}>Week of</th>
                <th style={th}>Submitted</th>
                {STATUS_KEYS.map((k) => <th key={k} style={th}>{STATUS_LABELS[k]} (d)</th>)}
              </tr>
            </thead>
            <tbody>
              {WEEKS.map((w, i) => (
                <tr key={w}>
                  <td style={{ ...td, textAlign: "left", fontWeight: 600 }}>{w}</td>
                  <td style={td}>{SUBMITTED[i]}</td>
                  {STATUS_KEYS.map((k) => <td key={k} style={td}>{DAYS_BY_WEEK[k][i]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
