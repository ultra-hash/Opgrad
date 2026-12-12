"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface BurndownPoint {
  /** Short day label for the x axis, e.g. "Mar 4" */
  day: string;
  /** Ideal remaining issues if the sprint burns down linearly */
  ideal: number;
  /** Actual remaining (not done/closed) issues at the end of the day */
  remaining: number;
}

// Theme hex values mirroring globals.css tokens (SVG attributes cannot use
// CSS variables reliably, so the chart pins the palette directly).
const COLORS = {
  grid: "#282C33", // --border
  tick: "#98A0AC", // --muted-foreground
  ideal: "#98A0AC", // --muted-foreground
  remaining: "#8F7BF7", // --primary
  tooltipBg: "#121419", // --card
  tooltipBorder: "#282C33", // --border
  tooltipText: "#F4F5F7", // --foreground
};

/**
 * Sprint burndown line chart: ideal (dashed) vs actual remaining issues per
 * day. A thin client island around Recharts — all data is computed on the
 * server and passed in as plain serializable props.
 */
export function SprintBurndownChart({ data }: { data: BurndownPoint[] }) {
  return (
    <div data-testid="burndown-chart" className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} vertical={false} />
          <XAxis
            dataKey="day"
            tick={{ fill: COLORS.tick, fontSize: 11 }}
            stroke={COLORS.grid}
            tickLine={false}
            minTickGap={16}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: COLORS.tick, fontSize: 11 }}
            stroke={COLORS.grid}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: COLORS.tooltipBg,
              border: `1px solid ${COLORS.tooltipBorder}`,
              borderRadius: 8,
              fontSize: 12,
              color: COLORS.tooltipText,
            }}
            labelStyle={{ color: COLORS.tick }}
          />
          <Line
            type="monotone"
            dataKey="ideal"
            name="Ideal"
            stroke={COLORS.ideal}
            strokeDasharray="5 4"
            strokeWidth={1.5}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="remaining"
            name="Remaining"
            stroke={COLORS.remaining}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}