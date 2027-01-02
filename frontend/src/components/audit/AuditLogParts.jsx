import { format, formatDistanceToNow } from "date-fns";
import {
  Activity,
  Calendar,
  ChevronDown,
  Clock,
  Eye,
  MapPin,
  Monitor,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ALL_CATEGORIES,
  CATEGORY_CHART_COLORS,
  CATEGORY_STYLES,
  EVENT_META,
} from "./auditConstants";

export const LoadingScreen = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 font-mono text-xs">
    <div className="w-6 h-6 border-2 border-foreground border-t-transparent animate-spin rounded-full" />
    <span className="text-muted-foreground">Loading audit logs…</span>
  </div>
);

export const ChartTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover text-popover-foreground border border-border rounded-lg px-3 py-2 shadow-sm text-xs font-mono">
      <p className="font-semibold text-foreground">{payload[0].payload.name}</p>
      <p className="text-muted-foreground mt-0.5 tabular-nums">
        {payload[0].value} event{payload[0].value !== 1 ? "s" : ""}
      </p>
    </div>
  );
};

export const EventIcon = ({ action, size = "md" }) => {
  const meta = EVENT_META[action];
  const Icon = meta?.icon ?? Activity;
  const s = size === "sm" ? "h-6 w-6" : "h-8 w-8";
  const ic = size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5";
  return (
    <div
      className={`${s} rounded-lg border flex items-center justify-center shrink-0`}
      style={{
        backgroundColor: meta ? `${meta.color}14` : undefined,
        borderColor: meta ? `${meta.color}28` : undefined,
      }}
    >
      <Icon className={ic} style={{ color: meta?.color ?? "currentColor" }} />
    </div>
  );
};

export const CategoryBadge = ({ category, className = "" }) => (
  <Badge
    variant="outline"
    className={`text-[9px] px-1.5 py-0 uppercase font-semibold tracking-wider ${CATEGORY_STYLES[category] ?? ""} ${className}`}
  >
    {category}
  </Badge>
);

export const DateDivider = ({ label }) => (
  <div className="flex items-center gap-3 px-5 py-2 bg-muted/60 border-y border-border sticky top-0 z-10 font-mono">
    <Calendar className="h-3 w-3 text-muted-foreground shrink-0" />
    <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
      {label}
    </span>
  </div>
);

export const LogRow = ({ log, onClick }) => (
  <div
    onClick={() => onClick(log)}
    className="flex items-start gap-3.5 px-5 py-3 cursor-pointer hover:bg-muted/50 transition-colors group border-b border-border/60 last:border-0"
  >
    <EventIcon action={log.action} />

    <div className="flex-1 min-w-0 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-mono font-semibold text-foreground truncate">
            {log.action.replace(/_/g, " ")}
          </span>
          <CategoryBadge category={log.category} />
        </div>
        <div className="flex items-center gap-1 shrink-0 text-[10px] font-mono text-muted-foreground tabular-nums">
          <Clock className="h-2.5 w-2.5" />
          <span>
            {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
          </span>
        </div>
      </div>

      <p className="text-xs text-muted-foreground truncate leading-snug">
        {log.description}
      </p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[10px] text-muted-foreground font-mono">
        <span className="flex items-center gap-1">
          <MapPin className="h-2.5 w-2.5" />
          {log.metadata?.ip ?? "Unknown"}
        </span>
        <span className="flex items-center gap-1 tabular-nums">
          <Clock className="h-2.5 w-2.5" />
          {format(new Date(log.createdAt), "HH:mm:ss")}
        </span>
        {log.metadata?.details?.deviceInfo && (
          <span className="hidden md:flex items-center gap-1">
            <Monitor className="h-2.5 w-2.5" />
            {log.metadata.details.deviceInfo.os} /{" "}
            {log.metadata.details.deviceInfo.browser}
          </span>
        )}
        <span className="ml-auto text-muted-foreground group-hover:text-foreground transition-colors flex items-center gap-1">
          <Eye className="h-2.5 w-2.5" />
          <span className="hidden sm:inline">INSPECT →</span>
        </span>
      </div>
    </div>
  </div>
);

export const EmptyState = ({ hasFilter, onClear }) => (
  <div className="flex flex-col items-center justify-center py-16 px-4 text-center font-mono">
    <div className="h-10 w-10 rounded-lg bg-muted border border-border flex items-center justify-center mb-3">
      {hasFilter ? (
        <Search className="h-4 w-4 text-muted-foreground" />
      ) : (
        <Activity className="h-4 w-4 text-muted-foreground" />
      )}
    </div>
    <p className="text-xs font-semibold text-foreground mb-1">
      {hasFilter ? "No matching audit records" : "No audit events recorded"}
    </p>
    <p className="text-[11px] text-muted-foreground mb-4 max-w-xs leading-relaxed">
      {hasFilter
        ? "Try adjusting query parameters or category selection filters."
        : "Audit events will appear here as activity occurs in your projects."}
    </p>
    {hasFilter && (
      <Button
        variant="outline"
        size="sm"
        className="h-8 text-xs font-mono rounded"
        onClick={onClear}
      >
        <X className="h-3 w-3 mr-1.5" />
        Reset Filters
      </Button>
    )}
  </div>
);

export const FilterDropdown = ({ activeCategories, onChange }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button
        variant="outline"
        size="sm"
        className="h-9 gap-1.5 text-xs font-mono border-border bg-card hover:bg-accent text-foreground"
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        <span>FILTER</span>
        {activeCategories.length < ALL_CATEGORIES.length && (
          <span className="ml-1 h-4 px-1 rounded bg-primary text-primary-foreground text-[9px] font-bold">
            {activeCategories.length}
          </span>
        )}
        <ChevronDown className="h-3 w-3 text-muted-foreground ml-0.5" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="end"
      className="w-44 font-mono text-xs border-border bg-popover text-popover-foreground"
    >
      <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
        CATEGORIES
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      {ALL_CATEGORIES.map((cat) => (
        <DropdownMenuCheckboxItem
          key={cat}
          checked={activeCategories.includes(cat)}
          onCheckedChange={(checked) =>
            onChange(
              checked
                ? [...activeCategories, cat]
                : activeCategories.filter((c) => c !== cat),
            )
          }
          className="text-xs capitalize font-mono"
        >
          <span
            className="mr-2 h-2 w-2 rounded-full inline-block"
            style={{ backgroundColor: CATEGORY_CHART_COLORS[cat] }}
          />
          {cat}
        </DropdownMenuCheckboxItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem
        checked={activeCategories.length === ALL_CATEGORIES.length}
        onCheckedChange={(checked) => onChange(checked ? ALL_CATEGORIES : [])}
        className="text-xs font-mono"
      >
        ALL CATEGORIES
      </DropdownMenuCheckboxItem>
    </DropdownMenuContent>
  </DropdownMenu>
);
