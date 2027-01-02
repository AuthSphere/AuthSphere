import { format, isToday, isValid, isYesterday } from "date-fns";
import {
  Activity,
  AlertTriangle,
  Key,
  Lock,
  PlusCircle,
  RefreshCw,
  Settings2,
  Shield,
  Trash2,
  UserCheck,
  Users,
  Webhook,
} from "lucide-react";

export const EVENT_META = {
  PROJECT_CREATED: {
    icon: PlusCircle,
    color: "#10b981",
  },
  PROJECT_UPDATED: {
    icon: Settings2,
    color: "#10b981",
  },
  PROJECT_DELETED: {
    icon: Trash2,
    color: "#f43f5e",
  },
  API_KEY_ROTATED: {
    icon: Key,
    color: "#f59e0b",
  },
  WEBHOOK_ADDED: {
    icon: Webhook,
    color: "#3b82f6",
  },
  WEBHOOK_DELETED: {
    icon: Webhook,
    color: "#f43f5e",
  },
  USER_REGISTERED: {
    icon: Users,
    color: "#3b82f6",
  },
  DEVELOPER_LOGIN: {
    icon: UserCheck,
    color: "#10b981",
  },
  LOGIN_FAILED: {
    icon: Lock,
    color: "#f43f5e",
  },
  SESSION_REVOKED: {
    icon: Shield,
    color: "#f43f5e",
  },
  OTHER_SESSIONS_REVOKED: {
    icon: RefreshCw,
    color: "#f43f5e",
  },
  ALL_SESSIONS_REVOKED: {
    icon: AlertTriangle,
    color: "#ef4444",
  },
  DEFAULT: {
    icon: Activity,
    color: "#6b7280",
  },
};

export const CATEGORY_LABELS = {
  project: "Project",
  security: "Security",
  user: "Users",
  api: "API & Keys",
  system: "System",
};

export const CATEGORY_STYLES = {
  project:
    "bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 dark:text-emerald-400",
  security:
    "bg-rose-500/10 text-rose-700 border border-rose-500/20 dark:text-rose-400",
  user: "bg-blue-500/10 text-blue-700 border border-blue-500/20 dark:text-blue-400",
  api: "bg-amber-500/10 text-amber-700 border border-amber-500/20 dark:text-amber-400",
  system: "bg-muted text-muted-foreground border border-border",
};

export const CATEGORY_CHART_COLORS = {
  security: "var(--destructive)",
  project: "var(--chart-5)",
  api: "var(--warning)",
  user: "var(--chart-4)",
  system: "var(--chart-2)",
};

export const ALL_CATEGORIES = ["security", "project", "user", "api", "system"];

export const normalizeIp = (ip) => {
  if (!ip || typeof ip !== "string") return "";
  return ip.startsWith("::ffff:") ? ip.slice(7) : ip;
};

export const formatActionLabel = (action = "") =>
  action
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) =>
      ["api", "ip", "otp", "jwt", "oauth", "sdk", "pkce", "mfa"].includes(word)
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");

export const groupLabel = (dateStr) => {
  const d = dateStr ? new Date(dateStr) : null;
  if (!d || !isValid(d)) return "Unknown date";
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

const triggerDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const downloadJSON = (logs) => {
  const blob = new Blob([JSON.stringify(logs, null, 2)], {
    type: "application/json",
  });
  triggerDownload(blob, `audit-logs-${format(new Date(), "yyyy-MM-dd")}.json`);
};

const escapeCsv = (value) => {
  const str = value == null ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const downloadCSV = (logs) => {
  const headers = [
    "Timestamp",
    "Category",
    "Action",
    "Description",
    "Actor",
    "Actor Type",
    "IP Address",
    "Project ID",
  ];
  const rows = logs.map((l) => [
    l.createdAt ? new Date(l.createdAt).toISOString() : "",
    l.category || "",
    l.action || "",
    l.description || "",
    l.actor?.name || l.actor?.id || "",
    l.actor?.type || "",
    normalizeIp(l.metadata?.ip) || "",
    l.projectId || "",
  ]);
  const csv = [headers, ...rows]
    .map((line) => line.map(escapeCsv).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, `audit-logs-${format(new Date(), "yyyy-MM-dd")}.csv`);
};
