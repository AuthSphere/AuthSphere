import { format } from "date-fns";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Info,
  KeyRound,
  RefreshCw,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";

export const MAX_BUFFER = 100;
export const MAX_TRANSIENT_RETRIES = 5;

export const buildWsUrl = (backendUrl, projectId) => {
  try {
    const url = new URL("/ws", backendUrl);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("projectId", projectId);
    return url.toString();
  } catch {
    return `ws://localhost:8000/ws?projectId=${encodeURIComponent(projectId)}`;
  }
};

export const formatEventTime = (isoString) => {
  try {
    return format(new Date(isoString), "HH:mm:ss.SSS");
  } catch {
    return "--:--:--.---";
  }
};

export const LEVEL_STYLES = {
  OK: {
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    eventText: "text-emerald-300",
    Icon: CheckCircle2,
  },
  INFO: {
    badge: "border-sky-500/30 bg-sky-500/10 text-sky-300",
    eventText: "text-sky-300",
    Icon: Info,
  },
  WARN: {
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    eventText: "text-amber-300",
    Icon: AlertTriangle,
  },
  ERR: {
    badge: "border-rose-500/30 bg-rose-500/10 text-rose-300",
    eventText: "text-rose-300",
    Icon: XCircle,
  },
};

export const CATEGORY_BADGES = {
  AUTH: "border-sky-500/25 bg-sky-500/10 text-sky-300",
  TOKEN: "border-violet-500/25 bg-violet-500/10 text-violet-300",
  SYS: "border-zinc-700 bg-zinc-800/80 text-zinc-300",
  EVENT: "border-zinc-700 bg-zinc-800/80 text-zinc-300",
};

export const PIPELINE_METRICS = [
  {
    eventName: "AUTH_REQUEST",
    label: "Authorize Starts",
    source: "GET /sdk/authorize",
    category: "AUTH",
    iconBg: "bg-sky-500/10 border-sky-500/20 text-sky-400",
    activeRing: "border-sky-500/50 bg-sky-500/5",
    Icon: ArrowUpRight,
  },
  {
    eventName: "AUTH_CODE_ISSUED",
    label: "Codes Issued",
    source: "Identity verified",
    category: "AUTH",
    iconBg: "bg-emerald-500/10 border-emerald-500/20 text-emerald-400",
    activeRing: "border-emerald-500/50 bg-emerald-500/5",
    Icon: CheckCircle2,
  },
  {
    eventName: "TOKEN_EXCHANGED",
    label: "Token Exchanges",
    source: "POST /sdk/token",
    category: "TOKEN",
    iconBg: "bg-violet-500/10 border-violet-500/20 text-violet-400",
    activeRing: "border-violet-500/50 bg-violet-500/5",
    Icon: KeyRound,
  },
  {
    eventName: "TOKEN_REFRESHED",
    label: "Token Refreshes",
    source: "POST /sdk/refresh",
    category: "TOKEN",
    iconBg: "bg-amber-500/10 border-amber-500/20 text-amber-400",
    activeRing: "border-amber-500/50 bg-amber-500/5",
    Icon: RefreshCw,
  },
];

export const CONNECTION_STATUS_MAP = {
  connected: {
    label: "Connected",
    pillClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    dotClass: "bg-emerald-400 motion-safe:animate-pulse",
    Icon: Wifi,
  },
  connecting: {
    label: "Connecting",
    pillClass: "border-sky-500/30 bg-sky-500/10 text-sky-400",
    dotClass: "bg-sky-400 motion-safe:animate-pulse",
    Icon: RefreshCw,
  },
  reconnecting: {
    label: "Retrying",
    pillClass: "border-amber-500/30 bg-amber-500/10 text-amber-400",
    dotClass: "bg-amber-400 motion-safe:animate-pulse",
    Icon: RefreshCw,
  },
  auth_error: {
    label: "Session Expired",
    pillClass: "border-rose-500/30 bg-rose-500/10 text-rose-400",
    dotClass: "bg-rose-400",
    Icon: WifiOff,
  },
  disconnected: {
    label: "Disconnected",
    pillClass: "border-rose-500/30 bg-rose-500/10 text-rose-400",
    dotClass: "bg-rose-400",
    Icon: WifiOff,
  },
};

export const buildMetaPairs = (pairs) =>
  pairs.filter((entry) => entry.value !== undefined && entry.value !== "");

export const normalizeSocketEvent = (rawPayload) => {
  const { event, data = {} } = rawPayload || {};
  const timestamp = data.timestamp || new Date().toISOString();

  switch (event) {
    case "AUTH_REQUEST":
      return {
        type: "AUTH",
        eventName: "AUTH_REQUEST",
        level: "INFO",
        summary: "Authorization flow initiated",
        meta: buildMetaPairs([
          { key: "provider", value: data.provider },
          { key: "ip", value: data.ip },
          { key: "agent", value: data.userAgent },
          {
            key: "req",
            value: data.requestId ? String(data.requestId).slice(0, 12) : "",
          },
        ]),
        payload: rawPayload,
        timestamp,
      };
    case "AUTH_CODE_ISSUED":
      return {
        type: "AUTH",
        eventName: "AUTH_CODE_ISSUED",
        level: "OK",
        summary: "Identity verified and PKCE code issued",
        meta: buildMetaPairs([
          { key: "user", value: data.email },
          { key: "provider", value: data.provider },
        ]),
        payload: rawPayload,
        timestamp,
      };
    case "TOKEN_EXCHANGED":
      return {
        type: "TOKEN",
        eventName: "TOKEN_EXCHANGED",
        level: "OK",
        summary: "Authorization code exchanged for session tokens",
        meta: buildMetaPairs([
          { key: "user", value: data.email },
          { key: "ip", value: data.ip },
          {
            key: "uid",
            value: data.userId ? String(data.userId).slice(0, 10) : "",
          },
        ]),
        payload: rawPayload,
        timestamp,
      };
    case "TOKEN_REFRESHED":
      return {
        type: "TOKEN",
        eventName: "TOKEN_REFRESHED",
        level: "INFO",
        summary: "Session access token rotated via refresh token",
        meta: buildMetaPairs([
          { key: "user", value: data.email },
          {
            key: "uid",
            value: data.userId ? String(data.userId).slice(0, 10) : "",
          },
        ]),
        payload: rawPayload,
        timestamp,
      };
    default:
      return {
        type: "EVENT",
        eventName: event || "UNKNOWN_EVENT",
        level: "INFO",
        summary: data.message || `Received ${event || "socket"} event`,
        meta: buildMetaPairs([
          { key: "user", value: data.email },
          { key: "provider", value: data.provider },
          { key: "ip", value: data.ip },
        ]),
        payload: rawPayload,
        timestamp,
      };
  }
};
