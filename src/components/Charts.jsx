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
export function ColumnChart({ points = [], colors = [], empty = 'Nothing to chart yet.', label = 'Chart' }) {
  if (!points.length) return <p className="muted bar-empty">{empty}</p>;
  const W = 600, H = 190, L = 34, B = 24, T = 18, R = 10;
  const rawMax = Math.max(1, ...points.map((p) => p.value));
  // Integer ticks only: four equal steps from a "nice" step size (1, 2, 5 x 10^k), so every label sits exactly on its gridline.
  const rough = Math.max(1, Math.ceil(rawMax / 4));
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const tick = [1, 2, 5, 10].map((m) => m * mag).find((v) => v >= rough);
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
            <text x={cx} y={y(p.value) - 4} textAnchor="middle" fontSize="10" fill="#27272B">{p.value}</text>
            <text x={cx} y={H - 8} textAnchor="middle" fontSize="9.5" fill="#8A8F98">{p.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
