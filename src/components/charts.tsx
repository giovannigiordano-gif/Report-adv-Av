"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompact, formatEuro, formatInt } from "@/lib/format";

const axis = { fontSize: 11, fill: "#8793A8" };
type Pt = { label: string; value: number | null };

const fmtMap = { int: formatInt, euro: (n: number) => formatEuro(n), euro0: (n: number) => formatEuro(n, 0), pct: (n: number) => `${n.toFixed(2).replace(".", ",")}%`, compact: formatCompact } as const;
export type ChartFmt = keyof typeof fmtMap;

/** Andamento con asse Y e valori sui punti (mai grafici "muti"). */
export function TrendArea({ data, fmt = "int", height = 240 }: { data: Pt[]; fmt?: ChartFmt; height?: number }) {
  const f = fmtMap[fmt];
  return (
    <div style={{ height }} role="img" aria-label="Grafico andamento">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 22, right: 18, left: 0, bottom: 0 }}>
          <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1D39BB" stopOpacity={0.25} /><stop offset="100%" stopColor="#1D39BB" stopOpacity={0.02} /></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="#E9E5DD" />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={46} tickFormatter={(v) => formatCompact(v as number)} />
          <Tooltip formatter={(v) => [f(Number(v)), ""]} separator="" contentStyle={{ borderRadius: 12, border: "1px solid #DDD8CF", fontSize: 12 }} />
          <Area type="monotone" dataKey="value" stroke="#1D39BB" strokeWidth={2.5} fill="url(#g)" dot={{ r: 3.5, fill: "#fff", stroke: "#1D39BB", strokeWidth: 2 }} activeDot={{ r: 5, fill: "#EEC12B" }}>
            <LabelList dataKey="value" position="top" formatter={(v) => f(Number(v))} style={{ fontSize: 10.5, fontWeight: 700, fill: "#013570" }} />
          </Area>
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MiniBars({ data, fmt, highlight, height = 150 }: { data: Pt[]; fmt: ChartFmt; highlight: string; height?: number }) {
  const f = fmtMap[fmt];
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 4, left: 4, bottom: 0 }}>
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]}>
            {data.map((_, i) => <Cell key={i} fill={i === data.length - 1 ? highlight : "#E8EAEE"} />)}
            <LabelList dataKey="value" position="top" formatter={(v) => (v == null ? "—" : f(Number(v)))} style={{ fontSize: 10.5, fontWeight: 600, fill: "#4A5871" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DailyBars({ data, fmt, color = "#1D39BB", height = 200 }: { data: Pt[]; fmt: ChartFmt; color?: string; height?: number }) {
  const f = fmtMap[fmt];
  const labels = data.length <= 14;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 18, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#E9E5DD" />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={14} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={46} tickFormatter={(v) => (fmt.startsWith("euro") ? formatEuro(v as number, 0) : formatCompact(v as number))} />
          <Tooltip formatter={(v) => [f(Number(v)), ""]} separator="" cursor={{ fill: "rgba(29,57,187,0.06)" }} contentStyle={{ borderRadius: 12, border: "1px solid #DDD8CF", fontSize: 12 }} />
          <Bar dataKey="value" radius={[5, 5, 0, 0]} fill={color}>
            {labels ? <LabelList dataKey="value" position="top" formatter={(v) => f(Number(v))} style={{ fontSize: 10, fontWeight: 600, fill: "#013570" }} /> : null}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
