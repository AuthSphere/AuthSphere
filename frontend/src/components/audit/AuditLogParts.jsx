import { format, formatDistanceToNow, isValid } from "date-fns";
import {
  Activity,
  ChevronRight,
  Clock,
  Globe,
  Monitor,
  Search,
  User,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CATEGORY_LABELS,
  CATEGORY_STYLES,
  EVENT_META,
  formatActionLabel,
  normalizeIp,
} from "./auditConstants";

export const AuditLogsSkeleton = () => (
  <div className="min-h-screen text-foreground antialiased">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="h-4 w-44 rounded bg-muted animate-pulse" />
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-2">
          <div className="h-8 w-44 rounded bg-muted animate-pulse" />
          <div className="h-4 w-80 max-w-full rounded bg-muted animate-pulse" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-md bg-muted animate-pulse" />
          <div className="h-9 w-28 rounded-md bg-muted animate-pulse" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <div className="h-96 rounded-xl border border-border bg-card animate-pulse" />
        </div>
        <div className="lg:col-span-4 space-y-4">
          <div className="h-52 rounded-xl border border-border bg-card animate-pulse" />
          <div className="h-48 rounded-xl border border-border bg-card animate-pulse" />
        </div>
      </div>
    </div>
  </div>
);

export const EventIcon = ({ action, size = "md" }) => {
  const meta = EVENT_META[action] || EVENT_META.DEFAULT;
  const Icon = meta.icon;
  const s = size === "sm" ? "h-7 w-7" : "h-9 w-9";
  const ic = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  return (
    <div
      className={`${s} rounded-lg border flex items-center justify-center shrink-0`}
      style={{
        backgroundColor: `${meta.color}14`,
        borderColor: `${meta.color}2e`,
      }}
    >
      <Icon className={ic} style={{ color: meta.color }} />
    </div>
  );
};

export const CategoryBadge = ({ category, className = "" }) => {
  const label = CATEGORY_LABELS[category] || category || "Event";
  return (
    <Badge
      variant="outline"
      className={`text-[11px] font-medium px-2 py-0 h-5 ${CATEGORY_STYLES[category] ?? "bg-muted text-muted-foreground border-border"} ${className}`}
    >
      {label}
    </Badge>
  );
};

export const DateDivider = ({ label, count }) => (
  <div className="flex items-center justify-between px-5 py-2 bg-muted/45 border-y border-border first:border-t-0 sticky top-0 z-10 text-xs">
    <span className="font-medium text-muted-foreground">{label}</span>
    {typeof count === "number" && (
      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
        {count} event{count !== 1 ? "s" : ""}
      </span>
    )}
  </div>
);

export const LogRow = ({ log, onClick }) => {
  const created = log.createdAt ? new Date(log.createdAt) : null;
  const validDate = created && isValid(created);
  const ip = normalizeIp(log.metadata?.ip);
  const actorLabel = log.actor?.name || log.actor?.type || null;

  return (
    <li>
      <button
        type="button"
        onClick={() => onClick(log)}
        className="w-full text-left flex items-start gap-3.5 px-5 py-4 hover:bg-muted/35 transition-colors duration-150 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <div className="mt-0.5">
          <EventIcon action={log.action} />
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-sm font-semibold text-foreground truncate">
                {formatActionLabel(log.action)}
              </span>
              <CategoryBadge category={log.category} />
              <span className="hidden sm:inline font-mono text-[11px] text-muted-foreground/85 truncate">
                {log.action}
              </span>
            </div>

            {validDate && (
              <span
                className="text-xs font-mono text-muted-foreground tabular-nums shrink-0"
                title={format(created, "PPpp")}
              >
                {formatDistanceToNow(created, { addSuffix: true })}
              </span>
            )}
          </div>

          <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed line-clamp-2">
            {log.description}
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {actorLabel && (
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3 w-3 shrink-0" />
                <span className={log.actor?.name ? "" : "capitalize"}>
                  {actorLabel}
                </span>
              </span>
            )}

            {ip && (
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Globe className="h-3 w-3 shrink-0" />
                <span>{ip}</span>
              </span>
            )}

            {validDate && (
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Clock className="h-3 w-3 shrink-0" />
                <span>{format(created, "HH:mm:ss")}</span>
              </span>
            )}

            {log.metadata?.details?.deviceInfo?.browser && (
              <span className="hidden md:inline-flex items-center gap-1.5">
                <Monitor className="h-3 w-3 shrink-0" />
                <span>
                  {log.metadata.details.deviceInfo.browser}
                  {log.metadata.details.deviceInfo.os
                    ? ` · ${log.metadata.details.deviceInfo.os}`
                    : ""}
                </span>
              </span>
            )}
          </div>
        </div>

        <ChevronRight className="h-4 w-4 text-muted-foreground/60 group-hover:text-foreground group-hover:translate-x-0.5 transition-[color,transform] duration-150 shrink-0 mt-1" />
      </button>
    </li>
  );
};

export const EmptyState = ({ hasFilter, onClear }) => (
  <div className="py-16 px-6 text-center space-y-3">
    <div className="h-11 w-11 rounded-xl bg-muted/60 border border-border flex items-center justify-center mx-auto text-muted-foreground">
      {hasFilter ? (
        <Search className="h-5 w-5" />
      ) : (
        <Activity className="h-5 w-5" />
      )}
    </div>
    <div className="space-y-1 max-w-sm mx-auto">
      <h3 className="text-sm font-semibold text-foreground">
        {hasFilter
          ? "No matching audit events"
          : "No audit events recorded yet"}
      </h3>
      <p className="text-xs text-muted-foreground leading-relaxed">
        {hasFilter
          ? "Try clearing the search query, IP filter, or category selection."
          : "Security and project activity such as API key rotations, project updates, and session revocations will appear here."}
      </p>
    </div>
    {hasFilter && (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 text-xs font-medium cursor-pointer"
        onClick={onClear}
      >
        <X className="h-3.5 w-3.5 mr-1.5" />
        Clear filters
      </Button>
    )}
  </div>
);
