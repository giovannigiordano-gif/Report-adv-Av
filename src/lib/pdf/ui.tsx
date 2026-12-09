import React from "react";
import { Image, Line, LinearGradient, Path, Circle, Polygon, Rect, Stop, Defs, Svg, Text, View, G } from "@react-pdf/renderer";
import { colors } from "@/design/tokens";
import { formatCompact, formatDeltaPct } from "@/lib/format";
import type { Delta, Sentiment } from "@/lib/kpi/types";

export const C = colors;
export const sentimentColor = (s: Sentiment) => (s === "good" ? C.positive : s === "bad" ? C.negative : C.mist);
export const sentimentBg = (s: Sentiment) => (s === "good" ? C.positiveSoft : s === "bad" ? C.negativeSoft : C.neutralSoft);

export const Eyebrow = ({ children, color = C.mist, style }: { children: React.ReactNode; color?: string; style?: object }) => (
  <Text style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 7, letterSpacing: 1.4, textTransform: "uppercase", color, ...style }}>{children}</Text>
);

export const SectionTitle = ({ children, sub }: { children: React.ReactNode; sub?: string }) => (
  <View style={{ marginTop: 18, marginBottom: 9 }} minPresenceAhead={60}>
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <View style={{ width: 14, height: 3, backgroundColor: C.gold, borderRadius: 2, marginRight: 7 }} />
      <Text style={{ fontFamily: "Nudge", fontSize: 14, letterSpacing: 0.5, color: C.navy }}>{children}</Text>
    </View>
    {sub ? <Text style={{ fontFamily: "Inter", fontSize: 8, color: C.mist, marginTop: 3 }}>{sub}</Text> : null}
  </View>
);

/** Freccia direzionale + variazione %, colorata in base al SIGNIFICATO (non al segno). */
export function DeltaTag({ delta, label = "vs periodo prec.", size = 7.5 }: { delta: Delta | null; label?: string; size?: number }) {
  if (!delta) return <Text style={{ fontFamily: "Inter", fontSize: size, color: C.mist }}>Confronto non disponibile</Text>;
  const col = sentimentColor(delta.sentiment);
  const arrow = delta.direction === "up" ? "↑" : delta.direction === "down" ? "↓" : "–";
  const txt = delta.pct == null ? "nuovo" : delta.direction === "flat" ? "stabile" : formatDeltaPct(delta.pct);
  return (
    <Text style={{ fontFamily: "Inter", fontSize: size - 0.5, color: C.mist }}>
      <Text style={{ fontFamily: "Inter", fontWeight: 700, fontSize: size, color: col }}>{arrow} {txt}</Text>
      {"  "}{label}
    </Text>
  );
}

export function KpiCard({ label, value, delta, hint, accent, wide }: { label: string; value: string; delta?: Delta | null; hint?: string; accent?: boolean; wide?: boolean }) {
  return (
    <View wrap={false} style={{
      flexGrow: 1, flexBasis: 0, minWidth: wide ? 150 : 100, padding: 10, borderRadius: 10,
      backgroundColor: accent ? C.navy : C.creamSoft, borderWidth: 1, borderColor: accent ? C.navy : C.lineSoft,
    }}>
      <Eyebrow color={accent ? C.sky : C.mist}>{label}</Eyebrow>
      <Text style={{ fontFamily: "Nudge", fontSize: 21, letterSpacing: 0.4, color: accent ? C.white : C.navy, marginTop: 5, marginBottom: 4 }}>{value}</Text>
      {delta !== undefined ? <DeltaTag delta={delta} /> : null}
      {hint ? <Text style={{ fontFamily: "Inter", fontSize: 6.8, color: accent ? C.sky : C.mist, marginTop: 2 }}>{hint}</Text> : null}
    </View>
  );
}

/** "Dato non disponibile" + motivo: mai uno 0 finto. */
export function Unavailable({ label, reason, compact }: { label?: string; reason: string; compact?: boolean }) {
  return (
    <View wrap={false} style={{ flexGrow: 1, flexBasis: 0, padding: compact ? 8 : 12, borderRadius: 10, backgroundColor: C.warningSoft, borderWidth: 1, borderColor: "#F0DDA6" }}>
      {label ? <Eyebrow color={C.warning}>{label}</Eyebrow> : null}
      <Text style={{ fontFamily: "Inter", fontWeight: 700, fontSize: compact ? 9 : 11, color: C.warning, marginTop: label ? 4 : 0 }}>Dato non disponibile</Text>
      <Text style={{ fontFamily: "Inter", fontSize: 7.5, lineHeight: 1.4, color: C.slate, marginTop: 3 }}>{reason}</Text>
    </View>
  );
}

export const Pill = ({ children, bg = C.navy, color = C.white }: { children: React.ReactNode; bg?: string; color?: string }) => (
  <View style={{ backgroundColor: bg, borderRadius: 20, paddingVertical: 3, paddingHorizontal: 8 }}>
    <Text style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 7.5, color }}>{children}</Text>
  </View>
);

export const Metric = ({ label, value, width }: { label: string; value: string; width?: number | string }) => (
  <View style={{ width, flexGrow: width ? 0 : 1, flexBasis: width ? undefined : 0 }}>
    <Eyebrow style={{ fontSize: 6.3 }}>{label}</Eyebrow>
    <Text style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 10, color: C.ink, marginTop: 2 }}>{value}</Text>
  </View>
);

export function Thumb({ src, size, fallback }: { src?: Buffer | null; size: number; fallback?: string }) {
  if (!src) {
    return (
      <View style={{ width: size, height: size, borderRadius: 8, backgroundColor: C.neutralSoft, alignItems: "center", justifyContent: "center", padding: 6 }}>
        <Text style={{ fontFamily: "Inter", fontSize: 6.5, color: C.mist, textAlign: "center" }}>{fallback ?? "Anteprima non disponibile"}</Text>
      </View>
    );
  }
  return <Image src={{ data: src, format: "jpg" }} style={{ width: size, height: size, borderRadius: 8, objectFit: "cover" }} />;
}

/** Grafico a linea/area in SVG con asse Y e valori sui punti. */
export function LineChart({ points, width, height, color = C.royal, format = formatCompact, valueLabels = true }: {
  points: { label: string; value: number }[]; width: number; height: number; color?: string; format?: (n: number) => string; valueLabels?: boolean;
}) {
  const padL = 38, padR = 14, padT = 18, padB = 20;
  const w = width - padL - padR, h = height - padT - padB;
  const vals = points.map((p) => p.value);
  const max = Math.max(...vals, 1), min = 0;
  const nice = (m: number) => { const p = Math.pow(10, Math.floor(Math.log10(m))); const f = m / p; return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => f <= x + 1e-9) ?? 10) * p; };
  const top = nice(max * 1.08);
  const x = (i: number) => padL + (points.length === 1 ? w / 2 : (i * w) / (points.length - 1));
  const y = (v: number) => padT + h - ((v - min) / (top - min)) * h;
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)} ${padT + h} L${x(0).toFixed(1)} ${padT + h} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * top);
  return (
    <Svg width={width} height={height}>
      <Defs><LinearGradient id="area" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0.22} /><Stop offset="1" stopColor={color} stopOpacity={0.02} /></LinearGradient></Defs>
      {ticks.map((t, i) => (
        <G key={i}>
          <Line x1={padL} x2={padL + w} y1={y(t)} y2={y(t)} stroke={C.lineSoft} strokeWidth={0.6} />
          <Text x={padL - 6} y={y(t) + 2.5} style={{ fontFamily: "Inter", fontSize: 6.5 }} fill={C.mist} textAnchor="end">{format(t)}</Text>
        </G>
      ))}
      <Path d={area} fill="url(#area)" />
      <Path d={line} stroke={color} strokeWidth={1.8} fill="none" />
      {points.map((p, i) => (
        <G key={i}>
          <Circle cx={x(i)} cy={y(p.value)} r={i === points.length - 1 ? 3.4 : 2.2} fill={i === points.length - 1 ? C.gold : C.white} stroke={color} strokeWidth={1.4} />
          {valueLabels ? <Text x={x(i)} y={y(p.value) - 6} style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 6.6 }} fill={C.navy} textAnchor="middle">{format(p.value)}</Text> : null}
          <Text x={x(i)} y={height - 5} style={{ fontFamily: "Inter", fontSize: 6.6 }} fill={C.mist} textAnchor="middle">{p.label}</Text>
        </G>
      ))}
    </Svg>
  );
}

/** Mini barre (4 settimane) con valore sopra ogni barra; ultima barra evidenziata. */
export function MiniBars({ points, width, height, format, highlight }: { points: { label: string; value: number | null }[]; width: number; height: number; format: (n: number) => string; highlight: string }) {
  const vals = points.map((p) => p.value ?? 0);
  const max = Math.max(...vals, 0.0001);
  const bw = (width - 10 * (points.length - 1)) / points.length;
  const chartH = height - 26;
  return (
    <Svg width={width} height={height}>
      {points.map((p, i) => {
        const v = p.value ?? 0;
        const bh = Math.max(3, (v / max) * (chartH - 10));
        const bx = i * (bw + 10);
        const last = i === points.length - 1;
        return (
          <G key={i}>
            <Rect x={bx} y={chartH - bh + 10} width={bw} height={bh} rx={3} fill={last ? highlight : C.neutralSoft} />
            <Text x={bx + bw / 2} y={chartH - bh + 6} style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 6.6 }} fill={last ? C.navy : C.slate} textAnchor="middle">{p.value == null ? "—" : format(p.value)}</Text>
            <Text x={bx + bw / 2} y={height - 4} style={{ fontFamily: "Inter", fontSize: 6.4 }} fill={C.mist} textAnchor="middle">{p.label}</Text>
          </G>
        );
      })}
    </Svg>
  );
}

export const Triangle = ({ color }: { color: string }) => (
  <Svg width={8} height={8}><Polygon points="4,0 8,8 0,8" fill={color} /></Svg>
);

/** Grafico a barre con asse Y e (opzionale) valori sopra le barre. */
export function BarChart({ points, width, height, format = formatCompact, showValues = true, color = C.royal }: {
  points: { label: string; value: number }[]; width: number; height: number; format?: (n: number) => string; showValues?: boolean; color?: string;
}) {
  const padL = 40, padR = 8, padT = 14, padB = 18;
  const w = width - padL - padR, h = height - padT - padB;
  const max = Math.max(...points.map((p) => p.value), 1) * 1.1;
  const slot = w / points.length, bw = Math.min(26, slot * 0.62);
  const ticks = [0, 0.5, 1].map((t) => t * max);
  const every = Math.ceil(points.length / 10);
  return (
    <Svg width={width} height={height}>
      {ticks.map((t, i) => (
        <G key={i}>
          <Line x1={padL} x2={padL + w} y1={padT + h - (t / max) * h} y2={padT + h - (t / max) * h} stroke={C.lineSoft} strokeWidth={0.6} />
          <Text x={padL - 6} y={padT + h - (t / max) * h + 2.5} style={{ fontFamily: "Inter", fontSize: 6.5 }} fill={C.mist} textAnchor="end">{format(t)}</Text>
        </G>
      ))}
      {points.map((p, i) => {
        const bh = (p.value / max) * h; const cx = padL + slot * i + slot / 2;
        return (
          <G key={i}>
            <Rect x={cx - bw / 2} y={padT + h - bh} width={bw} height={Math.max(bh, 0.5)} rx={2.5} fill={i === points.length - 1 ? C.gold : color} />
            {showValues ? <Text x={cx} y={padT + h - bh - 3} style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 6.4 }} fill={C.navy} textAnchor="middle">{format(p.value)}</Text> : null}
            {i % every === 0 ? <Text x={cx} y={height - 4} style={{ fontFamily: "Inter", fontSize: 6.3 }} fill={C.mist} textAnchor="middle">{p.label}</Text> : null}
          </G>
        );
      })}
    </Svg>
  );
}
