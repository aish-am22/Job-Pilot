"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  DashboardChartState,
  DashboardDailyPoint,
  DashboardMatchBucket,
} from "@/lib/dashboard-analytics";

type DailyChartProps = {
  state: DashboardChartState<DashboardDailyPoint>;
};

type ScoreChartProps = {
  state: DashboardChartState<DashboardMatchBucket>;
};

function ChartStateMessage({ children }: { children: string }) {
  return <p className="dashboard-chart-state" role="status">{children}</p>;
}

export function CompanyResearchChart({ state }: DailyChartProps) {
  if (state.status === "unavailable") return <ChartStateMessage>Research activity is unavailable right now.</ChartStateMessage>;
  if (state.status === "empty") return <ChartStateMessage>No company research in the last 7 days.</ChartStateMessage>;

  return (
    <div className="dashboard-recharts-wrap" role="img" aria-label="Company research activity by day for the last 7 days">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={state.data} margin={{ top: 8, right: 8, bottom: 2, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="4 5" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} width={34} tickLine={false} axisLine={false} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} />
          <Tooltip cursor={{ fill: "var(--color-surface-secondary)" }} contentStyle={{ borderColor: "var(--color-border)", borderRadius: "var(--radius-md)", background: "var(--color-surface)", color: "var(--color-text-primary)" }} />
          <Bar dataKey="value" name="Research sessions" fill="var(--color-info-medium)" radius={[5, 5, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function JobsFoundChart({ state }: DailyChartProps) {
  if (state.status === "unavailable") return <ChartStateMessage>Job activity is unavailable right now.</ChartStateMessage>;
  if (state.status === "empty") return <ChartStateMessage>No jobs found in the last 30 days.</ChartStateMessage>;

  return (
    <div className="dashboard-recharts-wrap" role="img" aria-label="Jobs found each day for the last 30 days">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={state.data} margin={{ top: 8, right: 10, bottom: 2, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="4 5" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} interval="preserveStartEnd" minTickGap={16} />
          <YAxis allowDecimals={false} width={34} tickLine={false} axisLine={false} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} />
          <Tooltip contentStyle={{ borderColor: "var(--color-border)", borderRadius: "var(--radius-md)", background: "var(--color-surface)", color: "var(--color-text-primary)" }} />
          <Line type="monotone" dataKey="value" name="Jobs found" stroke="var(--color-accent)" strokeWidth={3} dot={false} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MatchScoreDistributionChart({ state }: ScoreChartProps) {
  if (state.status === "unavailable") return <ChartStateMessage>Match score data is unavailable right now.</ChartStateMessage>;
  if (state.status === "empty") return <ChartStateMessage>No scored jobs from 50% to 100% in the last 30 days.</ChartStateMessage>;

  return (
    <div className="dashboard-recharts-wrap" role="img" aria-label="Job match score distribution for the last 30 days">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={state.data} margin={{ top: 8, right: 8, bottom: 2, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="4 5" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--color-text-muted)", fontSize: 10 }} interval={0} />
          <YAxis allowDecimals={false} width={34} tickLine={false} axisLine={false} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} />
          <Tooltip cursor={{ fill: "var(--color-surface-secondary)" }} contentStyle={{ borderColor: "var(--color-border)", borderRadius: "var(--radius-md)", background: "var(--color-surface)", color: "var(--color-text-primary)" }} />
          <Bar dataKey="value" name="Jobs" fill="var(--color-success)" radius={[5, 5, 0, 0]} maxBarSize={48} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
