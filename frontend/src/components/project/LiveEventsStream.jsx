import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  Check,
  Copy,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { refreshDeveloperSession } from "@/api/axios";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CONNECTION_STATUS_MAP,
  MAX_BUFFER,
  MAX_TRANSIENT_RETRIES,
  PIPELINE_METRICS,
  buildMetaPairs,
  buildWsUrl,
  normalizeSocketEvent,
} from "./events/eventStreamUtils";
import { EventStreamRow } from "./events/EventStreamRow";
import { EventPayloadDialog } from "./events/EventPayloadDialog";

const LiveEventsStream = ({ projectId }) => {
  const [events, setEvents] = useState([]);
  const [queuedEvents, setQueuedEvents] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [paused, setPaused] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [eventTypeFilter, setEventTypeFilter] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const [announcement, setAnnouncement] = useState("");

  const viewportRef = useRef(null);
  const socketRef = useRef(null);
  const pausedRef = useRef(false);

  const backendUrl =
    import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
  const wsUrl = useMemo(
    () => (projectId ? buildWsUrl(backendUrl, projectId) : ""),
    [backendUrl, projectId],
  );

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (!projectId) return;

    let disposed = false;
    let openedOnce = false;
    let refreshAttempted = false;
    let refreshing = false;
    let retryCount = 0;
    let retryTimer = null;

    const pushEvent = (incoming, { bypassPause = false } = {}) => {
      const normalized = {
        ...incoming,
        timestamp: incoming.timestamp || new Date().toISOString(),
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      };

      if (pausedRef.current && !bypassPause) {
        setQueuedEvents((prev) => [
          ...prev.slice(-(MAX_BUFFER - 1)),
          normalized,
        ]);
        return;
      }

      setEvents((prev) => [...prev.slice(-(MAX_BUFFER - 1)), normalized]);
    };

    const connect = () => {
      if (disposed) return;

      const ws = new WebSocket(buildWsUrl(backendUrl, projectId));
      socketRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        if (retryTimer) {
          clearTimeout(retryTimer);
          retryTimer = null;
        }
        openedOnce = true;
        refreshAttempted = false;
        retryCount = 0;
        setConnectionStatus("connected");
        pushEvent(
          {
            type: "SYS",
            eventName: "WS_CONNECTED",
            level: "INFO",
            summary: "Subscribed to project WebSocket channel",
            meta: buildMetaPairs([
              { key: "project", value: String(projectId).slice(0, 12) },
            ]),
            payload: {
              event: "WS_CONNECTED",
              data: { projectId, endpoint: buildWsUrl(backendUrl, projectId) },
            },
          },
          { bypassPause: true },
        );
      };

      ws.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data);
          pushEvent(normalizeSocketEvent(parsed));
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onclose = async () => {
        if (disposed) return;

        if (!openedOnce && !refreshAttempted && !refreshing) {
          refreshAttempted = true;
          refreshing = true;
          setConnectionStatus("reconnecting");
          try {
            await refreshDeveloperSession();
            if (!disposed) {
              retryCount = 0;
              pushEvent(
                {
                  type: "SYS",
                  eventName: "SESSION_REFRESHED",
                  level: "INFO",
                  summary:
                    "Developer session refreshed - reconnecting WebSocket",
                  meta: [],
                  payload: { event: "SESSION_REFRESHED", data: { projectId } },
                },
                { bypassPause: true },
              );
              connect();
            }
            return;
          } catch (refreshErr) {
            if (disposed) return;
            const status = refreshErr?.response?.status;
            const isHardAuthError = status === 401 || status === 403;

            if (isHardAuthError) {
              setConnectionStatus("auth_error");
              pushEvent(
                {
                  type: "SYS",
                  eventName: "AUTH_REQUIRED",
                  level: "ERR",
                  summary:
                    "Session authentication failed - sign in again to stream events",
                  meta: [{ key: "status", value: String(status) }],
                  payload: {
                    event: "AUTH_REQUIRED",
                    data: { status, projectId },
                  },
                },
                { bypassPause: true },
              );
              return;
            }
          } finally {
            refreshing = false;
          }
        }

        if (retryCount < MAX_TRANSIENT_RETRIES) {
          retryCount += 1;
          const delayMs = Math.min(1000 * 2 ** (retryCount - 1), 30000);
          setConnectionStatus("reconnecting");
          pushEvent(
            {
              type: "SYS",
              eventName: "WS_RETRY",
              level: "WARN",
              summary: `Connection lost - retrying in ${Math.round(delayMs / 1000)}s`,
              meta: [
                {
                  key: "attempt",
                  value: `${retryCount}/${MAX_TRANSIENT_RETRIES}`,
                },
              ],
              payload: {
                event: "WS_RETRY",
                data: {
                  retryCount,
                  delayMs,
                  maxRetries: MAX_TRANSIENT_RETRIES,
                },
              },
            },
            { bypassPause: true },
          );
          retryTimer = setTimeout(() => {
            retryTimer = null;
            if (!disposed) {
              refreshAttempted = false;
              connect();
            }
          }, delayMs);
        } else {
          setConnectionStatus("disconnected");
          pushEvent(
            {
              type: "SYS",
              eventName: "WS_DISCONNECTED",
              level: "ERR",
              summary: "Unable to connect after maximum retry attempts",
              meta: [
                {
                  key: "retries",
                  value: `${MAX_TRANSIENT_RETRIES}/${MAX_TRANSIENT_RETRIES}`,
                },
              ],
              payload: {
                event: "WS_DISCONNECTED",
                data: { maxRetries: MAX_TRANSIENT_RETRIES },
              },
            },
            { bypassPause: true },
          );
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [backendUrl, projectId, reconnectNonce]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !autoScroll || paused) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: prefersReduced ? "auto" : "smooth",
    });
  }, [events.length, autoScroll, paused]);

  const categoryCounts = useMemo(() => {
    const counts = { ALL: events.length, AUTH: 0, TOKEN: 0, SYS: 0 };
    for (const item of events) {
      if (item.type === "AUTH") counts.AUTH += 1;
      else if (item.type === "TOKEN") counts.TOKEN += 1;
      else if (item.type === "SYS") counts.SYS += 1;
    }
    return counts;
  }, [events]);

  const pipelineCounts = useMemo(() => {
    const counts = {
      AUTH_REQUEST: 0,
      AUTH_CODE_ISSUED: 0,
      TOKEN_EXCHANGED: 0,
      TOKEN_REFRESHED: 0,
    };
    for (const item of events) {
      if (Object.hasOwn(counts, item.eventName)) {
        counts[item.eventName] += 1;
      }
    }
    return counts;
  }, [events]);

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return events.filter((item) => {
      if (categoryFilter !== "ALL" && item.type !== categoryFilter) {
        return false;
      }
      if (eventTypeFilter && item.eventName !== eventTypeFilter) {
        return false;
      }
      if (!query) return true;

      const haystack = [
        item.eventName,
        item.summary,
        item.type,
        item.level,
        ...(item.meta || []).map((m) => `${m.key}=${m.value}`),
        JSON.stringify(item.payload || {}),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [events, categoryFilter, eventTypeFilter, searchQuery]);

  const handleTogglePause = () => {
    if (paused) {
      const pendingCount = queuedEvents.length;
      if (pendingCount > 0) {
        setEvents((prev) => [...prev, ...queuedEvents].slice(-MAX_BUFFER));
        setQueuedEvents([]);
      }
      pausedRef.current = false;
      setPaused(false);
      setAnnouncement(
        pendingCount > 0
          ? `Stream resumed with ${pendingCount} queued events`
          : "Stream resumed",
      );
    } else {
      pausedRef.current = true;
      setPaused(true);
      setAnnouncement("Stream paused; incoming telemetry will be buffered");
    }
  };

  const handleReconnect = () => {
    setConnectionStatus("connecting");
    setReconnectNonce((n) => n + 1);
    setAnnouncement("Reconnecting WebSocket stream");
  };

  const handleClear = () => {
    setEvents([]);
    setQueuedEvents([]);
    setSelectedEvent(null);
    setAnnouncement("Event buffer cleared");
    toast.success("Cleared live event buffer");
  };

  const handleCopyText = async (text, feedbackId, successMessage) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(feedbackId);
      setAnnouncement(successMessage);
      toast.success(successMessage);
      setTimeout(() => {
        setCopiedId((prev) => (prev === feedbackId ? null : prev));
      }, 1800);
    } catch {
      setAnnouncement("Copy to clipboard failed");
      toast.error("Failed to copy to clipboard");
    }
  };

  const handleCopyStream = () => {
    const serialized = JSON.stringify(
      filteredEvents.map((e) => ({
        timestamp: e.timestamp,
        type: e.type,
        level: e.level,
        event: e.eventName,
        summary: e.summary,
        data: e.payload?.data ?? {},
      })),
      null,
      2,
    );
    handleCopyText(
      serialized,
      "stream",
      `Copied ${filteredEvents.length} event${filteredEvents.length === 1 ? "" : "s"} as JSON`,
    );
  };

  const handleResetFilters = () => {
    setCategoryFilter("ALL");
    setEventTypeFilter(null);
    setSearchQuery("");
  };

  const statusMeta =
    CONNECTION_STATUS_MAP[connectionStatus] || CONNECTION_STATUS_MAP.connecting;
  const StatusIcon = statusMeta.Icon;
  const hasActiveFilters =
    categoryFilter !== "ALL" ||
    Boolean(eventTypeFilter) ||
    searchQuery.trim() !== "";
  const onlySystemBootEvent =
    events.length <= 1 && events.every((e) => e.type === "SYS");

  return (
    <div className="space-y-6">
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Top Section Header & Stream Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
            <Radio className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                Real-time Event Stream
              </h2>
              <Badge variant="outline" className={statusMeta.pillClass}>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                  aria-hidden="true"
                />
                <StatusIcon className="h-3 w-3" aria-hidden="true" />
                {statusMeta.label}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Live WebSocket telemetry over{" "}
              <code className="font-mono text-foreground/85">/ws</code> for
              authorization requests, PKCE code issuance, and token rotations.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={paused ? "default" : "outline"}
            size="sm"
            aria-pressed={paused}
            onClick={handleTogglePause}
            className="h-8 gap-1.5 font-mono text-xs"
          >
            {paused ? (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Resume
                {queuedEvents.length > 0 && (
                  <span className="ml-1 rounded bg-background/20 px-1.5 py-0.5 text-[10px]">
                    +{queuedEvents.length}
                  </span>
                )}
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                Pause
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReconnect}
            className="h-8 gap-1.5 font-mono text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reconnect
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyStream}
            disabled={filteredEvents.length === 0}
            className="h-8 gap-1.5 font-mono text-xs"
          >
            {copiedId === "stream" ? (
              <>
                <Check
                  className="h-3.5 w-3.5 text-emerald-400"
                  aria-hidden="true"
                />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy JSON
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClear}
            disabled={events.length === 0 && queuedEvents.length === 0}
            className="h-8 gap-1.5 font-mono text-xs text-muted-foreground hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </Button>
        </div>
      </div>

      {/* 4 Real Emitted Event Stage Cards (Interactive Quick-Filters) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {PIPELINE_METRICS.map((metric) => {
          const isSelected = eventTypeFilter === metric.eventName;
          const MetricIcon = metric.Icon;
          const count = pipelineCounts[metric.eventName] || 0;

          return (
            <button
              key={metric.eventName}
              type="button"
              aria-pressed={isSelected}
              onClick={() =>
                setEventTypeFilter((prev) =>
                  prev === metric.eventName ? null : metric.eventName,
                )
              }
              className={`group text-left rounded-xl border p-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isSelected
                  ? metric.activeRing
                  : "border-border bg-card hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`h-7 w-7 rounded-md border flex items-center justify-center shrink-0 ${metric.iconBg}`}
                >
                  <MetricIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <span className="font-mono text-lg font-semibold tabular-nums text-foreground">
                  {count}
                </span>
              </div>
              <div className="mt-2.5 min-w-0">
                <div className="font-mono text-[11px] font-medium text-foreground truncate">
                  {metric.eventName}
                </div>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <span className="text-[11px] text-muted-foreground truncate">
                    {metric.label}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground/80 shrink-0 hidden sm:inline">
                    {metric.source}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Console Stream Card */}
      <div className="border border-border bg-card rounded-xl overflow-hidden shadow-xs">
        {/* Card Header Bar */}
        <div className="bg-muted/50 border-b border-border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground shrink-0">
              Channel
            </span>
            <div className="min-w-0 flex items-center gap-1.5 rounded-md border border-border bg-(--code-bg) px-2.5 py-1">
              <code className="font-mono text-[11px] text-zinc-200 truncate">
                {wsUrl || `/ws?projectId=${projectId}`}
              </code>
              {wsUrl && (
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      wsUrl,
                      "ws-url",
                      "Copied WebSocket endpoint URL",
                    )
                  }
                  aria-label="Copy WebSocket endpoint URL"
                  className="text-zinc-400 hover:text-zinc-100 p-0.5 rounded shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {copiedId === "ws-url" ? (
                    <Check
                      className="h-3 w-3 text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={autoScroll}
              onClick={() => setAutoScroll((prev) => !prev)}
              className={`font-mono text-[11px] h-7 gap-1.5 ${
                autoScroll
                  ? "text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/15 hover:text-emerald-300"
                  : "text-muted-foreground"
              }`}
            >
              <ArrowDownToLine className="h-3 w-3" aria-hidden="true" />
              Auto-scroll: {autoScroll ? "On" : "Off"}
            </Button>

            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              buffer: {events.length}/{MAX_BUFFER}
            </span>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="border-b border-border px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-card">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter stream by category"
              className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5"
            >
              {[
                { id: "ALL", label: "All", count: categoryCounts.ALL },
                { id: "AUTH", label: "Auth", count: categoryCounts.AUTH },
                { id: "TOKEN", label: "Token", count: categoryCounts.TOKEN },
                { id: "SYS", label: "System", count: categoryCounts.SYS },
              ].map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`min-h-7 px-2.5 rounded-md font-mono text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? "bg-background text-foreground shadow-xs font-medium"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="text-[10px] tabular-nums opacity-75">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {eventTypeFilter && (
              <Badge
                variant="outline"
                className="font-mono text-[11px] border-sky-500/30 bg-sky-500/10 text-sky-300 gap-1 pr-1"
              >
                <span>{eventTypeFilter}</span>
                <button
                  type="button"
                  onClick={() => setEventTypeFilter(null)}
                  aria-label={`Clear ${eventTypeFilter} filter`}
                  className="rounded-full p-0.5 hover:bg-sky-500/20"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </Badge>
            )}
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Filter events by event name, email, provider, or IP"
              placeholder="Filter email, provider, IP, event..."
              className="h-8 pl-8 pr-8 font-mono text-xs bg-background"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search query"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Log Stream Viewport */}
        <div
          ref={viewportRef}
          className="bg-(--code-bg) h-[440px] overflow-y-auto overscroll-contain font-mono text-xs flex flex-col"
        >
          {filteredEvents.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="h-10 w-10 rounded-full border border-zinc-800 bg-zinc-900/80 flex items-center justify-center text-zinc-400 mb-3">
                <Radio className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="text-sm font-sans font-medium text-zinc-200">
                {events.length === 0
                  ? "No buffered events yet"
                  : "No events match current filters"}
              </p>
              <p className="text-xs text-zinc-400 mt-1 max-w-md font-sans">
                {events.length === 0
                  ? `Subscribed to project ${String(projectId || "").slice(0, 8)}... Events will appear as SDK authorize, token, and refresh requests arrive.`
                  : "Adjust category chips or clear your search query to inspect buffered events."}
              </p>
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetFilters}
                  className="mt-4 h-8 font-mono text-xs"
                >
                  Reset filters
                </Button>
              )}
            </div>
          ) : (
            <ul role="list" className="divide-y divide-(--code-divider)">
              {filteredEvents.map((event) => (
                <EventStreamRow
                  key={event.id}
                  event={event}
                  onInspect={setSelectedEvent}
                />
              ))}
            </ul>
          )}

          {/* Quiet Listening Prompt at Bottom When No Live OAuth Events Have Arrived Yet */}
          {onlySystemBootEvent &&
            filteredEvents.length > 0 &&
            connectionStatus === "connected" && (
              <div className="mt-auto border-t border-(--code-divider) bg-(--code-bg) px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 font-sans">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full bg-emerald-400 motion-safe:animate-pulse shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Stream ready. Trigger an authentication flow (
                    <code className="font-mono text-zinc-200">
                      GET /sdk/authorize
                    </code>
                    ,{" "}
                    <code className="font-mono text-zinc-200">
                      POST /sdk/token
                    </code>
                    ,{" "}
                    <code className="font-mono text-zinc-200">
                      POST /sdk/refresh
                    </code>
                    ) to inspect live payloads here.
                  </span>
                </div>
                <span className="font-mono text-[10px] text-zinc-400">
                  FIFO ring buffer ({MAX_BUFFER} max)
                </span>
              </div>
            )}
        </div>

        {/* Footer Summary Bar */}
        <div className="bg-muted/30 border-t border-border px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              showing {filteredEvents.length} of {events.length} buffered
            </span>
            {paused && (
              <span className="text-amber-400">
                paused ({queuedEvents.length} queued)
              </span>
            )}
          </div>
          <span>project: {projectId}</span>
        </div>
      </div>

      {/* JSON Payload Inspection Dialog */}
      <EventPayloadDialog
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        copiedId={copiedId}
        onCopy={handleCopyText}
      />
    </div>
  );
};

export default LiveEventsStream;
