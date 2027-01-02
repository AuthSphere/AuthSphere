import React, { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Download,
  Globe,
  RefreshCw,
  Search,
  Shield,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useGlobalAuditLogs } from "@/hooks/queries/useAuditLogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ALL_CATEGORIES,
  CATEGORY_CHART_COLORS,
  CATEGORY_LABELS,
  downloadCSV,
  downloadJSON,
  groupByDate,
  normalizeIp,
} from "@/components/audit/auditConstants";
import {
  AuditLogsSkeleton,
  DateDivider,
  EmptyState,
  LogRow,
} from "@/components/audit/AuditLogParts";
import LogDetailDialog from "@/components/audit/LogDetailDialog";

const AuditLogs = () => {
  const {
    data: rawLogs,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGlobalAuditLogs();

  const logs = useMemo(
    () => (Array.isArray(rawLogs) ? rawLogs : []),
    [rawLogs],
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedIp, setSelectedIp] = useState("");
  const [selectedLog, setSelectedLog] = useState(null);

  const stats = useMemo(() => {
    const categoryCounts = new Map();
    const ipCounts = new Map();

    for (const log of logs) {
      const cat = log.category || "project";
      categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);

      const ip = normalizeIp(log.metadata?.ip);
      if (ip) {
        ipCounts.set(ip, (ipCounts.get(ip) || 0) + 1);
      }
    }

    const categories = ALL_CATEGORIES.map((cat) => ({
      id: cat,
      label: CATEGORY_LABELS[cat] || cat,
      count: categoryCounts.get(cat) || 0,
      color: CATEGORY_CHART_COLORS[cat],
    })).filter((c) => c.count > 0);

    const topIps = Array.from(ipCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      total: logs.length,
      securityCount: categoryCounts.get("security") || 0,
      uniqueIps: ipCounts.size,
      categoryCounts,
      categories,
      topIps,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (selectedCategory !== "all" && log.category !== selectedCategory) {
        return false;
      }
      const logIp = normalizeIp(log.metadata?.ip);
      if (selectedIp && logIp !== selectedIp) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        log.action,
        log.description,
        log.category,
        log.actor?.name,
        log.actor?.type,
        logIp,
        log.projectId,
        log._id,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [logs, searchQuery, selectedCategory, selectedIp]);

  const groupedLogs = useMemo(() => groupByDate(filteredLogs), [filteredLogs]);

  const clearFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedCategory("all");
    setSelectedIp("");
  }, []);

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    selectedCategory !== "all" ||
    selectedIp.length > 0;

  if (isLoading) {
    return <AuditLogsSkeleton />;
  }

  return (
    <div className="min-h-screen text-foreground antialiased relative isolate selection:bg-primary selection:text-primary-foreground">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Top Breadcrumb Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs text-muted-foreground"
          >
            <Link
              to="/dashboard"
              className="hover:text-foreground inline-flex items-center gap-1.5 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </Link>
            <span className="text-border" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-foreground">Audit Logs</span>
          </nav>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 mr-1.5 ${isFetching ? "animate-spin" : ""}`}
            />
            <span>{isFetching ? "Refreshing…" : "Refresh"}</span>
          </Button>
        </div>

        {/* Page Header & Exports */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Audit Logs
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
              Review security actions, project changes, API key events, and
              session activity across your developer workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={filteredLogs.length === 0}
              onClick={() => {
                downloadCSV(filteredLogs);
                toast.success(
                  `Exported ${filteredLogs.length} audit log${filteredLogs.length === 1 ? "" : "s"} as CSV`,
                );
              }}
              className="h-9 px-3.5 text-xs font-medium border-border bg-card hover:bg-accent cursor-pointer gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={filteredLogs.length === 0}
              onClick={() => {
                downloadJSON(filteredLogs);
                toast.success(
                  `Exported ${filteredLogs.length} audit log${filteredLogs.length === 1 ? "" : "s"} as JSON`,
                );
              }}
              className="h-9 px-3.5 text-xs font-medium border-border bg-card hover:bg-accent cursor-pointer gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </Button>
          </div>
        </header>

        {/* Error Recovery */}
        {isError ? (
          <div className="rounded-xl border border-destructive/30 bg-card p-8 text-center space-y-3 shadow-xs">
            <div className="h-10 w-10 rounded-lg bg-destructive/10 text-destructive dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                Unable to load audit logs
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                There was an error fetching your recent workspace events.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="h-8 text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Try again
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Primary Column: Searchable Audit Stream */}
            <section
              aria-label="Audit activity stream"
              className="lg:col-span-8 rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden"
            >
              {/* Stream Header & Controls */}
              <div className="p-4 sm:p-5 border-b border-border bg-muted/40 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Activity className="h-4 w-4 text-muted-foreground" />
                    <h2 className="text-sm font-semibold text-foreground">
                      Event Stream
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-background border border-border text-muted-foreground tabular-nums">
                      {filteredLogs.length}
                      {hasActiveFilter ? ` of ${logs.length}` : ""}
                    </span>
                  </div>

                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors self-start sm:self-auto cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Clear all filters</span>
                    </button>
                  )}
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search events by action, description, actor, IP, or project ID…"
                    aria-label="Search audit events"
                    className="pl-9 pr-8 h-9 text-xs bg-background border-input text-foreground"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Quick Category Tabs + Active IP Filter Chip */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      selectedCategory === "all"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background border border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    All ({logs.length})
                  </button>

                  {ALL_CATEGORIES.map((cat) => {
                    const count = stats.categoryCounts.get(cat) || 0;
                    if (count === 0 && selectedCategory !== cat) return null;
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          setSelectedCategory((prev) =>
                            prev === cat ? "all" : cat,
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-primary text-primary-foreground"
                            : "bg-background border border-border text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: active
                              ? "currentColor"
                              : CATEGORY_CHART_COLORS[cat],
                          }}
                        />
                        <span>{CATEGORY_LABELS[cat]}</span>
                        <span className="font-mono text-[11px] opacity-80 tabular-nums">
                          {count}
                        </span>
                      </button>
                    );
                  })}

                  {selectedIp && (
                    <button
                      type="button"
                      onClick={() => setSelectedIp("")}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono bg-muted border border-border text-foreground hover:bg-accent cursor-pointer ml-auto"
                    >
                      <Globe className="h-3 w-3 text-muted-foreground" />
                      <span>IP: {selectedIp}</span>
                      <X className="h-3 w-3 text-muted-foreground" />
                    </button>
                  )}
                </div>
              </div>

              {/* Feed Rows */}
              {filteredLogs.length === 0 ? (
                <EmptyState
                  hasFilter={hasActiveFilter}
                  onClear={clearFilters}
                />
              ) : (
                <div className="divide-y divide-border">
                  {groupedLogs.map(([label, group]) => (
                    <div key={label}>
                      <DateDivider label={label} count={group.length} />
                      <ul className="divide-y divide-border">
                        {group.map((log) => (
                          <LogRow
                            key={log._id}
                            log={log}
                            onClick={setSelectedLog}
                          />
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Right Sidebar: Workspace Summary & Quick Filters */}
            <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
              {/* Summary & Category Breakdown Card */}
              <div className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden">
                <div className="grid grid-cols-3 divide-x divide-border border-b border-border bg-muted/35 text-center">
                  <div className="p-3.5">
                    <div className="text-lg font-bold font-mono text-foreground tabular-nums">
                      {stats.total}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      Events
                    </div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-lg font-bold font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                      {stats.securityCount}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      Security
                    </div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-lg font-bold font-mono text-foreground tabular-nums">
                      {stats.uniqueIps}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      Unique IPs
                    </div>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">
                      Category Breakdown
                    </span>
                    <span className="text-muted-foreground">
                      Click to filter
                    </span>
                  </div>

                  {stats.categories.length > 0 ? (
                    <>
                      {/* Proportional stacked bar */}
                      <div
                        className="h-2 w-full rounded-full overflow-hidden flex bg-muted"
                        aria-hidden="true"
                      >
                        {stats.categories.map((cat) => (
                          <div
                            key={cat.id}
                            style={{
                              width: `${(cat.count / stats.total) * 100}%`,
                              backgroundColor: cat.color,
                            }}
                          />
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        {stats.categories.map((cat) => {
                          const pct = Math.round(
                            (cat.count / stats.total) * 100,
                          );
                          const active = selectedCategory === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() =>
                                setSelectedCategory((prev) =>
                                  prev === cat.id ? "all" : cat.id,
                                )
                              }
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                                active
                                  ? "bg-muted text-foreground font-semibold"
                                  : "hover:bg-muted/50 text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <span
                                  className="h-2 w-2 rounded-full shrink-0"
                                  style={{ backgroundColor: cat.color }}
                                />
                                <span className="text-foreground font-medium">
                                  {cat.label}
                                </span>
                              </span>
                              <span className="font-mono tabular-nums text-muted-foreground">
                                {cat.count} ({pct}%)
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No category breakdown available yet.
                    </p>
                  )}
                </div>
              </div>

              {/* Top Source IP Addresses (Click to Filter) */}
              {stats.topIps.length > 0 && (
                <div className="rounded-xl border border-border bg-card text-card-foreground p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground flex items-center gap-2">
                      <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Top IP Addresses</span>
                    </span>
                    <span className="text-muted-foreground">
                      Click to filter
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {stats.topIps.map(([ip, count]) => {
                      const active = selectedIp === ip;
                      return (
                        <button
                          key={ip}
                          type="button"
                          onClick={() =>
                            setSelectedIp((prev) => (prev === ip ? "" : ip))
                          }
                          className={`w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                            active
                              ? "bg-muted text-foreground font-semibold"
                              : "hover:bg-muted/50"
                          }`}
                        >
                          <span className="font-mono text-foreground truncate tabular-nums">
                            {ip}
                          </span>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="h-1.5 w-14 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-foreground/75 rounded-full"
                                style={{
                                  width: `${(count / stats.total) * 100}%`,
                                }}
                              />
                            </div>
                            <span className="font-mono text-[11px] text-muted-foreground w-5 text-right tabular-nums">
                              {count}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Cross-link to Sessions */}
              <div className="rounded-xl border border-border bg-card text-card-foreground p-5 shadow-xs space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Shield className="h-4 w-4 text-emerald-500" />
                  <span>Unfamiliar activity?</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Review your signed-in browsers and revoke unrecognized refresh
                  tokens immediately.
                </p>
                <Link
                  to="/settings/sessions"
                  className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:underline underline-offset-4"
                >
                  <span>Manage active sessions</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>

      <LogDetailDialog log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
};

export default AuditLogs;
