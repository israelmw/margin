"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney } from "@/lib/utils";

export function RevenueChart({
  data,
}: {
  data: { day: string; revenueMinor: number; grossProfitMinor: number }[];
}) {
  const formatted = data.map((point) => ({
    day: point.day.slice(5),
    revenue: point.revenueMinor / 100,
    gross: point.grossProfitMinor / 100,
  }));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--text)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--text)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis
            dataKey="day"
            tick={{ fill: "var(--faint)", fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            minTickGap={28}
          />
          <YAxis
            tick={{ fill: "var(--faint)", fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={56}
            tickFormatter={(value: number) => `$${Math.round(value)}`}
          />
          <Tooltip
            contentStyle={{
              background: "var(--ink-2)",
              border: "1px solid var(--line-strong)",
              borderRadius: 8,
              fontSize: 12,
            }}
            labelStyle={{ color: "var(--muted)" }}
            formatter={(value, name) => [formatMoney(Math.round(Number(value) * 100)), name === "revenue" ? "Revenue" : "Gross profit"]}
          />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="revenue"
            stroke="var(--text)"
            strokeWidth={1.5}
            fill="url(#revenueFill)"
          />
          <Area isAnimationActive={false} type="monotone" dataKey="gross" stroke="var(--muted)" strokeWidth={1.5} fill="transparent" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}