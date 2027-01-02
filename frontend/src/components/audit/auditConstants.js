import { format, isToday, isYesterday } from "date-fns";
import {
  AlertTriangle,
  Key,
  PlusCircle,
  RefreshCw,
  Shield,
  Trash2,
  Users,
} from "lucide-react";

export const EVENT_META = {
  PROJECT_CREATED: {
    icon: PlusCircle,
    color: "#10b981",
    bg: "bg-emerald-500/10",
    text: "text-emerald-600 dark:text-emerald-400",
  },
  PROJECT_DELETED: {
    icon: Trash2,
    color: "#f43f5e",
    bg: "bg-rose-500/10",
    text: "text-rose-600 dark:text-rose-400",
  },
  API_KEY_ROTATED: {
    icon: Key,
    color: "#f59e0b",
    bg: "bg-amber-500/10",
    text: "text-amber-600 dark:text-amber-400",
  },
  USER_REGISTERED: {
    icon: Users,
    color: "#3b82f6",
    bg: "bg-blue-500/10",
    text: "text-blue-600 dark:text-blue-400",
  },
  SESSION_REVOKED: {
    icon: Shield,
    color: "#f43f5e",
    bg: "bg-rose-500/10",
    text: "text-rose-600 dark:text-rose-400",
  },
  OTHER_SESSIONS_REVOKED: {
    icon: RefreshCw,
    color: "#f43f5e",
    bg: "bg-rose-500/10",
    text: "text-rose-600 dark:text-rose-400",
  },
  ALL_SESSIONS_REVOKED: {
    icon: AlertTriangle,
    color: "#ef4444",
    bg: "bg-red-500/10",
    text: "text-red-600 dark:text-red-400",
  },
};

export const CATEGORY_STYLES = {
  project:
    "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 dark:text-emerald-400 font-mono",
  security:
    "bg-rose-500/10 text-rose-600 border border-rose-500/20 dark:text-rose-400 font-mono",
  user: "bg-blue-500/10 text-blue-600 border border-blue-500/20 dark:text-blue-400 font-mono",
  api: "bg-amber-500/10 text-amber-600 border border-amber-500/20 dark:text-amber-400 font-mono",
};

export const CATEGORY_CHART_COLORS = {
  project: "var(--chart-5)",
  security: "var(--destructive)",
  user: "var(--chart-4)",
  api: "var(--warning)",
};

export const ALL_CATEGORIES = ["project", "security", "user", "api"];

export const groupLabel = (dateStr) => {
  const d = new Date(dateStr);
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "MMMM d, yyyy");
};

export const groupByDate = (logs) => {
  const map = new Map();
  logs.forEach((log) => {
    const label = groupLabel(log.createdAt);
    if (!map.has(label)) map.set(label, []);
    map.get(label).push(log);
  });
  return Array.from(map.entries());
};

export const downloadJSON = (logs) => {
  const blob = new Blob([JSON.stringify(logs, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `audit-logs-${format(new Date(), "yyyy-MM-dd")}.json`;
  a.click();
  URL.revokeObjectURL(url);
};
