import { useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { AdminErrorState } from "@/components/admin/AdminStates";
import {
  fetchDashboardTrends,
  type DashboardRange,
  type DashboardSlice,
  type DashboardTrends,
} from "@/services/adminService";

// Checked for colour-blind separation and contrast on both card surfaces.
const GOLD = { light: "#b07a00", dark: "#c98500" };
const BLUE = { light: "#2a78d6", dark: "#3987e5" };
const STATUS = {
  CONFIRMED: { label: "Confirmed", theme: { light: "#008300", dark: "#199e70" } },
  DRAFT: { label: "Draft", theme: GOLD },
  CANCELLED: { label: "Cancelled", theme: { light: "#d03b3b", dark: "#e66767" } },
} satisfies ChartConfig;

const SUBSCRIBERS = {
  paid: { label: "Paid", theme: BLUE },
  trial: { label: "On trial", theme: GOLD },
  ended: { label: "Ended", theme: { light: "#8b919e", dark: "#6f7580" } },
} satisfies ChartConfig;

const RANGES: { value: DashboardRange; label: string; previous: string }[] = [
  { value: "7d", label: "7 days", previous: "previous 7 days" },
  { value: "30d", label: "30 days", previous: "previous 30 days" },
  { value: "3m", label: "3 months", previous: "previous 3 months" },
  { value: "1y", label: "1 year", previous: "previous year" },
];

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });

const tickLabel = (unit: DashboardTrends["unit"]) => (date: string) =>
  format(date, unit === "month" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" });

const fullLabel = (unit: DashboardTrends["unit"], date: string) =>
  unit === "month"
    ? format(date, { month: "long", year: "numeric" })
    : `${unit === "week" ? "Week from " : ""}${format(date, { day: "numeric", month: "short", year: "numeric" })}`;

const Panel = ({ title, aside, className = "", children }: {
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <div className={`rounded-xl border border-border/60 bg-card p-5 shadow-sm ${className}`}>
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {aside && <div className="text-sm text-muted-foreground">{aside}</div>}
    </div>
    {children}
  </div>
);

const Empty = ({ text }: { text: string }) => (
  <div className="flex h-56 items-center justify-center text-center text-sm text-muted-foreground">{text}</div>
);

/** Period total with the change against the period before it. */
const Headline = ({ label, value, previous, against }: {
  label: string;
  value: number;
  previous: number;
  against: string;
}) => {
  const change = previous ? Math.round(((value - previous) / previous) * 100) : null;
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value.toLocaleString("en-IN")}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {change === null ? (
          `Nothing in the ${against}`
        ) : (
          <>
            <span className={change > 0 ? "text-emerald-600 dark:text-emerald-400" : change < 0 ? "text-destructive" : ""}>
              {change > 0 ? "▲" : change < 0 ? "▼" : "■"} {Math.abs(change)}%
            </span>{" "}
            vs {against}
          </>
        )}
      </p>
    </div>
  );
};

/** Horizontal bars with the value at the end of each; one hue because only length carries meaning. */
const Ranked = ({ rows, label, empty }: { rows: DashboardSlice[]; label: string; empty: string }) =>
  rows.length === 0 ? (
    <Empty text={empty} />
  ) : (
    <ChartContainer config={{ count: { label, theme: GOLD } }} className="h-56 w-full aspect-auto">
      <BarChart data={rows} layout="vertical" margin={{ right: 32 }}>
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="label"
          width={110}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v: string) => (v.length > 15 ? `${v.slice(0, 14)}…` : v)}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar isAnimationActive={false} dataKey="count" fill="var(--color-count)" radius={[0, 4, 4, 0]} maxBarSize={22}>
          <LabelList dataKey="count" position="right" className="fill-foreground" />
        </Bar>
      </BarChart>
    </ChartContainer>
  );

const StatusDonut = ({ rows }: { rows: DashboardSlice[] }) => {
  const total = rows.reduce((n, r) => n + r.count, 0);
  if (!total) return <Empty text="No bookings in this period." />;
  return (
    <div className="flex min-h-56 flex-col items-center gap-3">
      <div className="relative h-44 w-44 shrink-0">
        <ChartContainer config={STATUS} className="h-44 w-44 aspect-auto">
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent nameKey="label" hideLabel />} />
            <Pie isAnimationActive={false} data={rows} dataKey="count" nameKey="label" innerRadius={56} outerRadius={84} paddingAngle={2} strokeWidth={0}>
              {rows.map((r) => (
                <Cell key={r.label} fill={`var(--color-${r.label})`} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums">{total}</span>
          <span className="text-xs text-muted-foreground">bookings</span>
        </div>
      </div>
      <ul className="w-full space-y-1.5 text-sm">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-sm ${r.label === "CONFIRMED" ? "bg-[#008300] dark:bg-[#199e70]" : r.label === "CANCELLED" ? "bg-[#d03b3b] dark:bg-[#e66767]" : "bg-[#b07a00] dark:bg-[#c98500]"}`}
              />
              {STATUS[r.label as keyof typeof STATUS]?.label ?? r.label}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {r.count} · {Math.round((r.count / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Charts = ({ data }: { data: DashboardTrends }) => {
  const { series, unit, totals, previous } = data;
  const per = unit === "day" ? "per day" : unit === "week" ? "per week" : "per month";
  const against = RANGES.find((r) => r.value === data.range)!.previous;
  const tracked = series.some((p) => p.active_users !== null);

  // Called as a function: recharts only picks up axes that are direct children of the chart.
  const axes = () => (
    <>
      <CartesianGrid vertical={false} />
      <XAxis dataKey="date" tickFormatter={tickLabel(unit)} tickLine={false} axisLine={false} minTickGap={24} />
      <YAxis allowDecimals={false} width={32} tickLine={false} axisLine={false} />
      <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => fullLabel(unit, p?.[0]?.payload?.date)} />} />
    </>
  );

  const area = (key: "total_users" | "active_users", label: string, color: typeof GOLD) => (
    <ChartContainer config={{ [key]: { label, theme: color } }} className="h-56 w-full aspect-auto">
      <AreaChart data={series} margin={{ top: 8, right: 8 }}>
        <defs>
          <linearGradient id={`fill-${key}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={`var(--color-${key})`} stopOpacity={0.35} />
            <stop offset="100%" stopColor={`var(--color-${key})`} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        {axes()}
        <Area isAnimationActive={false} dataKey={key} type="monotone" stroke={`var(--color-${key})`} strokeWidth={2} fill={`url(#fill-${key})`} />
      </AreaChart>
    </ChartContainer>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Headline label="Orders" value={totals.orders} previous={previous.orders} against={against} />
        <Headline label="Quotations" value={totals.quotations} previous={previous.quotations} against={against} />
        <Headline label="New sign-ups" value={totals.new_users} previous={previous.new_users} against={against} />
      </div>

      <Panel title={`Orders and quotations ${per}`}>
        <ChartContainer
          config={{ orders: { label: "Orders", theme: GOLD }, quotations: { label: "Quotations", theme: BLUE } }}
          className="h-72 w-full aspect-auto"
        >
          <BarChart data={series} barGap={2} margin={{ top: 8 }}>
            {axes()}
            <ChartLegend content={<ChartLegendContent />} />
            <Bar isAnimationActive={false} dataKey="orders" fill="var(--color-orders)" radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar isAnimationActive={false} dataKey="quotations" fill="var(--color-quotations)" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ChartContainer>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="User growth" aside={`${series[series.length - 1].total_users} users now`}>
          {area("total_users", "Total users", GOLD)}
        </Panel>
        <Panel title={unit === "day" ? "Users active per day" : `Average daily active users, ${per}`}>
          {tracked ? (
            area("active_users", "Active users", BLUE)
          ) : (
            <Empty text="No visits recorded yet. This fills in from the day tracking goes live." />
          )}
        </Panel>
      </div>

      <Panel
        title="Subscribers"
        aside={`Now: ${data.subscriptions.paid} paid · ${data.subscriptions.trial} on trial · ${data.subscriptions.ended} ended`}
      >
        <ChartContainer config={SUBSCRIBERS} className="h-72 w-full aspect-auto">
          <BarChart data={series} margin={{ top: 8 }}>
            {axes()}
            <ChartLegend content={<ChartLegendContent />} />
            {(["paid", "trial", "ended"] as const).map((key) => (
              <Bar isAnimationActive={false} key={key} dataKey={key} stackId="subscribers" fill={`var(--color-${key})`} stroke="hsl(var(--card))" strokeWidth={1} maxBarSize={36} />
            ))}
          </BarChart>
        </ChartContainer>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Top caterers by orders">
          <Ranked rows={data.top_businesses} label="Orders" empty="No orders in this period." />
        </Panel>
        <Panel title="Bookings by status">
          <StatusDonut rows={data.booking_status} />
        </Panel>
      </div>

      <details className="rounded-xl border border-border/60 bg-card p-5 text-sm">
        <summary className="cursor-pointer">Show these numbers as a table</summary>
        <div className="mt-3 max-h-72 overflow-auto">
          <table className="w-full text-right tabular-nums">
            <thead className="text-muted-foreground">
              <tr>
                <th className="text-left font-medium">Period</th>
                <th className="font-medium">Orders</th>
                <th className="font-medium">Quotations</th>
                <th className="font-medium">Sign-ups</th>
                <th className="font-medium">Active per day</th>
              </tr>
            </thead>
            <tbody>
              {[...series].reverse().map((p) => (
                <tr key={p.date} className="border-t border-border/40">
                  <td className="py-1 text-left">{fullLabel(unit, p.date)}</td>
                  <td>{p.orders}</td>
                  <td>{p.quotations}</td>
                  <td>{p.new_users}</td>
                  <td>{p.active_users ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
};

const DashboardCharts = () => {
  const [range, setRange] = useState<DashboardRange>("30d");
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ["admin", "dashboard", "trends", range],
    queryFn: () => fetchDashboardTrends(range),
    placeholderData: keepPreviousData,
  });

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Trends</h2>
        <div className="flex gap-1 rounded-lg border border-border/60 p-1" role="group" aria-label="Time range">
          {RANGES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={range === value}
              onClick={() => setRange(value)}
              className={`rounded-md px-3 py-1 text-sm ${range === value ? "bg-gold/20 font-medium" : "text-muted-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {isPending ? (
        <Empty text="Loading charts…" />
      ) : isError ? (
        <AdminErrorState message={(error as Error)?.message || "Could not load the charts."} onRetry={() => void refetch()} />
      ) : (
        <div className={isPlaceholderData ? "opacity-60" : undefined}>
          <Charts data={data} />
        </div>
      )}
    </section>
  );
};

export default DashboardCharts;
