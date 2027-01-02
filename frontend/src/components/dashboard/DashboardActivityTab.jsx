import { format, isValid } from "date-fns";
import { Activity, FileSpreadsheet } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChartTooltip } from "./ChartTooltip";

export const DashboardActivityTab = ({
  stats,
  totalVolume,
  peakDayVolume,
  activityRange,
  setActivityRange,
  navigate,
}) => (
  <Card className="bg-card border border-border rounded-lg p-5 sm:p-6 shadow-2xs space-y-6">
    <CardHeader className="p-0 pb-5 border-b border-border">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Activity className="h-4 w-4 text-foreground" />
            <CardTitle className="text-base font-bold text-foreground">
              Authentication Activity
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-muted-foreground">
            Sign-in activity and new user registrations over time
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-muted border border-border rounded-md p-0.5 flex">
            {["7d", "30d", "90d"].map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => setActivityRange(range)}
                className={`px-3 py-1 text-[11px] font-mono font-semibold rounded transition-colors cursor-pointer ${
                  activityRange === range
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {range.toUpperCase()}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/audit-logs")}
            className="h-8 px-3 text-xs font-mono border-border bg-card hover:bg-accent text-foreground cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 mr-1.5" />
            View Audit Logs
          </Button>
        </div>
      </div>
    </CardHeader>

    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-1">
      <div className="p-3 rounded border border-border bg-muted/40">
        <p className="text-[10px] font-mono uppercase text-muted-foreground">
          Period Total
        </p>
        <p className="text-lg font-bold font-mono text-foreground tabular-nums">
          {totalVolume}
        </p>
      </div>
      <div className="p-3 rounded border border-border bg-muted/40">
        <p className="text-[10px] font-mono uppercase text-muted-foreground">
          Peak Day
        </p>
        <p className="text-lg font-bold font-mono text-foreground tabular-nums">
          {peakDayVolume}
        </p>
      </div>
      <div className="p-3 rounded border border-border bg-muted/40">
        <p className="text-[10px] font-mono uppercase text-muted-foreground">
          Daily Average
        </p>
        <p className="text-lg font-bold font-mono text-foreground tabular-nums">
          {stats.signupTrend?.length
            ? (totalVolume / stats.signupTrend.length).toFixed(1)
            : "0.0"}
        </p>
      </div>
      <div className="p-3 rounded border border-border bg-muted/40">
        <p className="text-[10px] font-mono uppercase text-muted-foreground">
          30-Day Total
        </p>
        <p className="text-lg font-bold font-mono text-foreground tabular-nums">
          {totalVolume}
        </p>
      </div>
    </div>

    <CardContent className="p-0 pt-2 h-80 sm:h-96">
      {stats.signupTrend?.length > 0 ? (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={stats.signupTrend}
            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
          >
            <defs>
              <linearGradient id="colorSignups" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--chart-1)"
                  stopOpacity={0.22}
                />
                <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--border)"
            />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={{
                fontSize: 10,
                fontFamily: "monospace",
                fill: "var(--muted-foreground)",
              }}
              tickFormatter={(str) => {
                const d = new Date(str);
                return isValid(d) ? format(d, "MMM d") : "";
              }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{
                fontSize: 10,
                fontFamily: "monospace",
                fill: "var(--muted-foreground)",
              }}
            />
            <Tooltip content={<ChartTooltip />} />
            <Area
              type="monotone"
              dataKey="signups"
              stroke="var(--chart-1)"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorSignups)"
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-full flex flex-col items-center justify-center border border-dashed border-border rounded-lg">
          <Activity className="h-8 w-8 mb-2 text-muted-foreground/60" />
          <p className="text-xs font-semibold text-foreground">
            No sign-in activity recorded yet
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">
            Sign-in events will appear here once users authenticate.
          </p>
        </div>
      )}
    </CardContent>
  </Card>
);

export default DashboardActivityTab;
