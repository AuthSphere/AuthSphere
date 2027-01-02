import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Activity, ChevronLeft, Download, Search, X } from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { getGlobalLogs } from "@/api/AuditLogAPI";
import TechSeparator from "@/components/common/TechSeparator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ALL_CATEGORIES,
  CATEGORY_CHART_COLORS,
  downloadJSON,
  groupByDate,
} from "@/components/audit/auditConstants";
import {
  ChartTooltip,
  DateDivider,
  EmptyState,
  FilterDropdown,
  LoadingScreen,
  LogRow,
} from "@/components/audit/AuditLogParts";
import LogDetailDialog from "@/components/audit/LogDetailDialog";

const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLog, setSelectedLog] = useState(null);
  const [activeCategories, setActiveCategories] = useState(ALL_CATEGORIES);

  useEffect(() => {
    (async () => {
      try {
        const res = await getGlobalLogs();
        if (res.success) setLogs(res.data);
      } catch {
        toast.error("Failed to fetch activity logs");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return logs.filter((log) => {
      const matchesSearch =
        !q ||
        log.description.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.metadata?.ip?.includes(q);
      const matchesCategory = activeCategories.includes(log.category);
      return matchesSearch && matchesCategory;
    });
  }, [logs, searchQuery, activeCategories]);

  const groupedLogs = useMemo(() => groupByDate(filteredLogs), [filteredLogs]);

  const stats = useMemo(
    () => ({
      total: logs.length,
      security: logs.filter((l) => l.category === "security").length,
      uniqueIps: new Set(logs.map((l) => l.metadata?.ip).filter(Boolean)).size,
      byCategory: ALL_CATEGORIES.map((cat) => ({
        name: cat.charAt(0).toUpperCase() + cat.slice(1),
        value: logs.filter((l) => l.category === cat).length,
        color: CATEGORY_CHART_COLORS[cat],
      })).filter((c) => c.value > 0),
    }),
    [logs],
  );

  const topOrigins = useMemo(
    () =>
      Array.from(
        logs.reduce((acc, l) => {
          const ip = l.metadata?.ip ?? "Unknown";
          acc.set(ip, (acc.get(ip) ?? 0) + 1);
          return acc;
        }, new Map()),
      )
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
    [logs],
  );

  const clearFilters = useCallback(() => {
    setSearchQuery("");
    setActiveCategories(ALL_CATEGORIES);
  }, []);

  const hasActiveFilter =
    searchQuery.length > 0 || activeCategories.length < ALL_CATEGORIES.length;

  if (loading) return <LoadingScreen />;

  return (
    <div className="min-h-screen text-foreground antialiased relative isolate selection:bg-primary selection:text-primary-foreground">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Engineering Eyebrow */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-3 gap-2">
          <div className="flex items-center text-xs font-mono text-muted-foreground uppercase tracking-widest">
            <Link
              to="/dashboard"
              className="hover:text-foreground inline-flex items-center gap-1.5"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>DASHBOARD</span>
            </Link>
            <TechSeparator />
            <span>GLOBAL AUDIT &amp; COMPLIANCE LEDGER</span>
          </div>
          <div className="inline-flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>RFC-6962 IMMUTABLE TRAIL</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs font-mono border-border bg-card hover:bg-accent text-foreground gap-1.5"
              onClick={() => {
                downloadJSON(filteredLogs);
                toast.success("Audit ledger exported as JSON");
              }}
            >
              <Download className="h-3 w-3" />
              <span>EXPORT JSON</span>
            </Button>
          </div>
        </div>

        {/* Page Title */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Audit Logs
          </h1>
          <p className="text-xs text-muted-foreground mt-1 font-mono">
            Event ledger tracking security, administrative, and authentication
            activity across your projects.
          </p>
        </div>

        {/* 4 Precision Metric Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block mb-1">
              01 // TOTAL EVENTS
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-foreground tabular-nums">
                {stats.total}
              </span>
              <span className="text-[10px] font-mono text-muted-foreground/80 tabular-nums">
                ({filteredLogs.length} VISIBLE)
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block mb-1">
              02 // SECURITY ALERTS
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                {stats.security}
              </span>
              <span className="text-[10px] font-mono text-muted-foreground/80">
                FLAGGED
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block mb-1">
              03 // UNIQUE INGRESS IPS
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-foreground tabular-nums">
                {stats.uniqueIps}
              </span>
              <span className="text-[10px] font-mono text-muted-foreground/80">
                ORIGINS
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block mb-1">
              04 // RECORDED EVENTS
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-foreground tabular-nums">
                {logs.length}
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">
                LOADED
              </span>
            </div>
          </div>
        </div>

        {/* Main Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Category Distribution & Origin Analytics */}
          <div className="lg:col-span-4 space-y-6">
            <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
              <div className="px-5 py-3 border-b border-border bg-muted/50 flex items-center justify-between text-xs font-mono">
                <span className="font-bold text-foreground">
                  EVENT DISTRIBUTION
                </span>
                <span className="text-muted-foreground text-[10px]">
                  CATEGORY SHARE
                </span>
              </div>
              <div className="p-5">
                {stats.byCategory.length > 0 ? (
                  <div className="h-32">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={stats.byCategory}
                        layout="vertical"
                        margin={{ left: -24, right: 8, top: 4, bottom: 4 }}
                      >
                        <XAxis type="number" hide />
                        <YAxis
                          dataKey="name"
                          type="category"
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fontSize: 10,
                            fontFamily: "monospace",
                            fill: "currentColor",
                          }}
                          width={68}
                        />
                        <RechartsTooltip
                          cursor={{ fill: "rgba(0,0,0,0.05)" }}
                          content={<ChartTooltip />}
                        />
                        <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={12}>
                          {stats.byCategory.map((entry, i) => (
                            <Cell key={i} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-32 flex items-center justify-center font-mono text-xs text-muted-foreground">
                    NO CATEGORY DATA
                  </div>
                )}
              </div>
            </div>

            {stats.uniqueIps > 0 && (
              <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
                <div className="px-5 py-3 border-b border-border bg-muted/50 flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-foreground">
                    TOP ORIGIN IPS
                  </span>
                  <span className="text-muted-foreground text-[10px]">
                    GEO_IP
                  </span>
                </div>
                <div className="p-5 space-y-2.5 font-mono text-xs">
                  {topOrigins.map(([ip, count]) => (
                    <div
                      key={ip}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="text-foreground truncate">{ip}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="h-1 w-16 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full"
                            style={{
                              width: `${(count / logs.length) * 100}%`,
                            }}
                          />
                        </div>
                        <span className="text-muted-foreground text-[10px] w-4 text-right tabular-nums">
                          {count}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Activity Stream */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Filter events by description, action, or IP..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-xs font-mono bg-background border-input rounded-md focus:border-ring text-foreground"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <FilterDropdown
                activeCategories={activeCategories}
                onChange={setActiveCategories}
              />
            </div>

            <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
              <div className="px-5 py-3 border-b border-border bg-muted/50 flex items-center justify-between text-xs font-mono">
                <div className="flex items-center gap-2">
                  <Activity className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-bold text-foreground">
                    CHRONOLOGICAL ACTIVITY STREAM
                  </span>
                </div>
                <span className="text-muted-foreground text-[11px] tabular-nums">
                  {filteredLogs.length} RECORD
                  {filteredLogs.length !== 1 ? "S" : ""}
                </span>
              </div>

              <div className="divide-y divide-border max-h-160 overflow-y-auto">
                {filteredLogs.length === 0 ? (
                  <EmptyState
                    hasFilter={hasActiveFilter}
                    onClear={clearFilters}
                  />
                ) : (
                  groupedLogs.map(([label, group]) => (
                    <React.Fragment key={label}>
                      <DateDivider label={label} />
                      {group.map((log) => (
                        <LogRow
                          key={log._id}
                          log={log}
                          onClick={setSelectedLog}
                        />
                      ))}
                    </React.Fragment>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <LogDetailDialog log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
};

export default AuditLogs;
