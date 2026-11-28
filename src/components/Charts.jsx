import { useEffect, useState } from 'react';
// Gauge for a completion percentage (0-100). Other charts are not drawn: the API has no chart data.

export function Gauge({ value = 0, className = '', hideText = false, needle = value / 100, fill = value / 100 }) {
  /* Source gauge: thick dark semicircle arc on a light track, a needle from the
     center hub, and a white hub cap. Percentage is printed below, not inside. */
  const cx = 100, cy = 104, r = 78;
  const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const frac = Math.max(0, Math.min(1, fill));
  const ang = Math.PI * (1 - Math.max(0, Math.min(1, needle)));
  const nx = cx + (r - 22) * Math.cos(ang);
  const ny = cy - (r - 22) * Math.sin(ang);
  const arcLen = Math.PI * r;
  return (
    <svg viewBox="0 0 200 118" className={`chart ${className}`}>
      <path d={arc} fill="none" stroke="#E9EBEF" strokeWidth="13" strokeLinecap="round" />
      <path d={arc} fill="none" stroke="#27272B" strokeWidth="13" strokeLinecap="round"
        strokeDasharray={`${arcLen * frac} ${arcLen}`} />
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#27272B" strokeWidth="6" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="8" fill="#fff" stroke="#27272B" strokeWidth="3.5" />
      {!hideText && null}
    </svg>
  );
}

// Horizontal bar chart from real numbers. rows: [{ label, value, max?, text?, color? }].
// Bars are scaled to `max` (default: the largest value, or 100 for percentages).
export function BarChart({ rows = [], max, unit = '', empty = 'Nothing to chart yet.' }) {
  if (!rows.length) return <p className="muted bar-empty">{empty}</p>;
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="barchart" role="list">
      {rows.map((r) => (
        <div className="bar-row" role="listitem" key={r.label}>
          <span className="bar-label" title={r.label}>{r.label}</span>
          <span className="bar-track"><i style={{ width: `${Math.max(0, Math.min(100, (r.value / top) * 100))}%`, background: r.color || 'var(--blue)' }} /></span>
          <span className="bar-val">{r.text ?? `${Math.round(r.value)}${unit}`}</span>
        </div>
      ))}
    </div>
  );
}

// Vertical column chart with grid and y ticks, for labelled COUNTS (categories, not a time series:
// the API sends no history, so no trend line is drawn).
export function ColumnChart({ points = [], colors = [], empty = 'Nothing to chart yet.', label = 'Chart', fixedTop = null, showValues = true }) {
  if (!points.length) return <p className="muted bar-empty">{empty}</p>;
  const W = 600, H = 190, L = 34, B = 24, T = 18, R = 10;
  const rawMax = Math.max(1, ...points.map((p) => p.value));
  // Integer ticks only: four equal steps from a "nice" step size (1, 2, 5 x 10^k), so every label sits exactly on its gridline.
  const rough = Math.max(1, Math.ceil(rawMax / 4));
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const tick = fixedTop ? fixedTop / 4 : [1, 2, 5, 10].map((m) => m * mag).find((v) => v >= rough);
  const top = tick * 4;
  const n = points.length;
  const slot = (W - L - R) / n;
  const bw = Math.min(56, slot * 0.5);
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const ticks = [0, 1, 2, 3, 4].map((k) => k * tick);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="areachart" role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#EEF0F3" /><text x={L - 6} y={y(t) + 3} textAnchor="end" fontSize="9.5" fill="#8A8F98">{t}</text></g>
      ))}
      {points.map((p, i) => {
        const cx = L + slot * i + slot / 2;
        return (
          <g key={p.label}>
            <rect x={cx - bw / 2} y={y(p.value)} width={bw} height={Math.max(0, H - B - y(p.value))} rx="5" fill={colors[i % (colors.length || 1)] || '#005AFB'} />
            {showValues && <text x={cx} y={y(p.value) - 4} textAnchor="middle" fontSize="10" fill="#27272B">{p.value}</text>}
            <text x={cx} y={H - 8} textAnchor="middle" fontSize="9.5" fill="#8A8F98">{p.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

// Smooth area chart for a time series: points [{ label, value }]. Integer y ticks (four equal steps), light blue fill under a blue line.
// true on phone widths, so the plain chart is drawn on a narrower canvas and its labels stay readable
function useNarrow() {
  const q = '(max-width: 900px)';
  const [v, setV] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const f = () => setV(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return v;
}

export function AreaChart({ points = [], empty = 'Nothing to chart yet.', label = 'Chart', unit = '', color = '#005AFB', fill = true, strokeWidth = 2, fixedTop = null, plain = false, fillTop = 0.14 }) {
  const narrow = useNarrow();
  if (!points.length) return <p className="muted bar-empty">{empty}</p>;
  // plain: the Figma "Project overview" look (no gridlines, no point markers, light fill, wide frame)
  const W = plain ? (narrow ? 360 : 700) : 600, H = plain ? (narrow ? 200 : 190) : 220, L = plain ? 40 : 38, B = 26, T = 14, R = 14;
  const fmt = (v) => (plain && v >= 1000 ? `${v / 1000}k` : v);
  const rawMax = Math.max(1, ...points.map((p) => p.value));
  const rough = Math.max(1, Math.ceil(rawMax / 4));
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const tick = fixedTop ? fixedTop / 4 : [1, 2, 5, 10].map((m) => m * mag).find((v) => v >= rough);
  const top = tick * 4;
  const n = points.length;
  const x = (i) => L + (n === 1 ? (W - L - R) / 2 : ((W - L - R) * i) / (n - 1));
  const y = (v) => T + (H - T - B) * (1 - v / top);
  const pts = points.map((p, i) => [x(i), y(p.value)]);
  // Catmull-Rom to cubic bezier, clamped so the curve never dips below the baseline.
  const base = H - B;
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1y = Math.min(base, p1[1] + (p2[1] - p0[1]) / 6), c2y = Math.min(base, p2[1] - (p3[1] - p1[1]) / 6);
    d += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${c1y}, ${p2[0] - (p3[0] - p1[0]) / 6} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  const gid = `ag${label.replace(/\W/g, '')}`;
  const step = n > 8 ? 2 : 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`areachart area-ts${plain ? ' area-plain' : ''}`} role="img" aria-label={label}>
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity={plain ? fillTop : 0.28} /><stop offset="1" stopColor={color} stopOpacity={plain ? 0 : 0.02} /></linearGradient></defs>
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k}>{!plain && <line x1={L} x2={W - R} y1={y(k * tick)} y2={y(k * tick)} stroke="#F1F3F6" />}<text x={L - 8} y={y(k * tick) + 3} textAnchor="end" fontSize="10" fill="#8A8F98">{fmt(k * tick)}</text></g>
      ))}
      {fill && <path d={`${d} L ${pts[n - 1][0]} ${base} L ${pts[0][0]} ${base} Z`} fill={`url(#${gid})`} />}
      <path d={d} fill="none" stroke={color} strokeWidth={plain ? strokeWidth : fill ? strokeWidth : Math.max(strokeWidth, 3)} strokeLinecap="round" />
      {n <= 12 && !plain && pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.5" fill="#fff" stroke={color} strokeWidth="1.5"><title>{`${points[i].label}: ${points[i].value}${unit}`}</title></circle>)}
      {points.map((p, i) => (i % step === 0 ? <text key={p.label + i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#8A8F98">{p.label}</text> : null))}
    </svg>
  );
}
