/** Sparkline SVG leggera (server-safe): linea che si "disegna" + area sfumata. */
export function Sparkline({ values, color = "#1D39BB", width = 120, height = 36, className }: { values: (number | null)[]; color?: string; width?: number; height?: number; className?: string }) {
  const v = values.map((x) => x ?? 0);
  if (v.length < 2) return null;
  const max = Math.max(...v), min = Math.min(...v), span = max - min || 1, pad = 3;
  const pts = v.map((y, i) => [pad + (i * (width - pad * 2)) / (v.length - 1), height - pad - ((y - min) / span) * (height - pad * 2)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const len = Math.ceil(pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0), 0)) + 4;
  const id = `sg${color.replace("#", "")}${v.length}`;
  const last = pts.at(-1)!;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={className} role="img" aria-label="Andamento">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".22" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L${last[0]} ${height} L${pts[0]![0]} ${height} Z`} fill={`url(#${id})`} className="reveal in" style={{ animation: "fade 1s .6s both" }} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="draw" style={{ "--len": len } as React.CSSProperties} />
      <circle cx={last[0]} cy={last[1]} r="3" fill="#EEC12B" stroke={color} strokeWidth="1.5" style={{ animation: "pop .5s 1.3s var(--ease-spring) both" }} />
    </svg>
  );
}
