import { useEffect, useState, useRef } from "react";
import { format } from "date-fns";
import { refreshDeveloperSession } from "@/api/axios";

const buildWsUrl = (backendUrl, projectId) => {
  const url = new URL("/ws", backendUrl);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("projectId", projectId);
  return url.toString();
};

const LiveEventsStream = ({ projectId }) => {
  const [events, setEvents] = useState([]);
  const [connected, setConnected] = useState(false);
  const scrollRef = useRef(null);
  const socketRef = useRef(null);

  const addEvent = (event) => {
    setEvents((prev) => [
      ...prev.slice(-99),
      {
        ...event,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      },
    ]);
  };

  useEffect(() => {
    if (!projectId) return;

    const backendUrl =
      import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

    let disposed = false;
    let openedOnce = false;
    let refreshAttempted = false;
    let refreshing = false;
    let retryCount = 0;
    let retryTimer = null;
    const MAX_TRANSIENT_RETRIES = 5;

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
        setConnected(true);
        addEvent({
          type: "SYS",
          level: "INFO",
          message: "websocket connection established",
          color: "#00ff00",
        });
      };

      ws.onmessage = (msg) => {
        try {
          const { event, data = {} } = JSON.parse(msg.data);
          switch (event) {
            case "AUTH_REQUEST":
              addEvent({
                type: "AUTH",
                level: "INFO",
                message: `auth_request provider=${data.provider} ip=${data.ip}`,
                details: `req_id=${String(data.requestId || "").slice(0, 12)}`,
                color: "#00aaff",
                timestamp: data.timestamp,
              });
              break;
            case "AUTH_CODE_ISSUED":
              addEvent({
                type: "AUTH",
                level: "OK",
                message: `identity_verified user=${data.email} provider=${data.provider}`,
                details: "authorization_code_issued",
                color: "#00ff00",
                timestamp: data.timestamp,
              });
              break;
            case "TOKEN_EXCHANGED":
              addEvent({
                type: "TOKEN",
                level: "OK",
                message: `token_exchange_complete user=${data.email}`,
                details: `ip=${data.ip} session_established`,
                color: "#00ff00",
                timestamp: data.timestamp,
              });
              break;
            case "TOKEN_REFRESHED":
              addEvent({
                type: "TOKEN",
                level: "INFO",
                message: `token_refresh user=${data.email}`,
                details: "new_jwt_issued session_extended",
                color: "#aa00ff",
                timestamp: data.timestamp,
              });
              break;
            default:
              break;
          }
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onclose = async () => {
        if (disposed) return;
        setConnected(false);

        // If the connection failed before opening, attempt a session refresh
        // once (in case the access token cookie expired) with backoff for
        // transient network/server errors.
        if (!openedOnce && !refreshAttempted && !refreshing) {
          refreshAttempted = true;
          refreshing = true;
          try {
            await refreshDeveloperSession();
            if (!disposed) {
              retryCount = 0;
              addEvent({
                type: "SYS",
                level: "INFO",
                message: "session refreshed - reconnecting websocket",
                color: "#00aaff",
              });
              connect();
            }
            return;
          } catch (refreshErr) {
            if (disposed) return;
            const status = refreshErr?.response?.status;
            const isHardAuthError = status === 401 || status === 403;

            if (isHardAuthError) {
              addEvent({
                type: "SYS",
                level: "ERR",
                message: "session refresh failed - please log in again",
                color: "#ff5555",
              });
              return;
            }
          } finally {
            refreshing = false;
          }
        }

        if (retryCount < MAX_TRANSIENT_RETRIES) {
          retryCount += 1;
          const delayMs = Math.min(1000 * 2 ** (retryCount - 1), 30000);
          addEvent({
            type: "SYS",
            level: "WARN",
            message: `connection lost - retrying in ${Math.round(delayMs / 1000)}s (${retryCount}/${MAX_TRANSIENT_RETRIES})`,
            color: "#ffaa00",
          });
          retryTimer = setTimeout(() => {
            retryTimer = null;
            if (!disposed) {
              refreshAttempted = false;
              connect();
            }
          }, delayMs);
        } else {
          addEvent({
            type: "SYS",
            level: "ERR",
            message: "unable to connect after multiple retries",
            color: "#ff5555",
          });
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
  }, [projectId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [events]);

  return (
    <div className="flex flex-col h-150 bg-black border border-[#00ff00]/20 font-mono text-sm overflow-hidden shadow-[0_0_30px_rgba(0,255,0,0.15)]">
      {/* Terminal Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#0a0a0a] border-b border-[#00ff00]/20">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[#00ff00] text-xs">●</span>
            <span className="text-[#00ff00]/70 text-xs uppercase tracking-wider">
              authsphere-telemetry
            </span>
          </div>
          <span className="text-[#00ff00]/30 text-xs">|</span>
          <span className="text-[#00ff00]/50 text-[10px]">
            {connected ? "CONNECTED" : "DISCONNECTED"}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-[#00ff00]/40">
          <span>buffer:{events.length}/100</span>
        </div>
      </div>

      {/* Terminal Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-0.5 bg-black scrollbar-thin scrollbar-track-transparent scrollbar-thumb-[#00ff00]/20">
        {events.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center space-y-2">
              <div className="text-[#00ff00]/30 text-xs animate-pulse">
                [WAITING FOR EVENTS...]
              </div>
              <div className="text-[#00ff00]/20 text-[10px]">
                listening on project {String(projectId || "").slice(0, 8)}...
              </div>
            </div>
          </div>
        ) : (
          events.map((event, idx) => {
            const timestamp = event.timestamp
              ? format(new Date(event.timestamp), "HH:mm:ss.SSS")
              : format(new Date(), "HH:mm:ss.SSS");

            return (
              <div
                key={event.id}
                className="leading-tight"
                ref={idx === events.length - 1 ? scrollRef : null}
              >
                <div className="flex items-start gap-2 text-xs">
                  {/* Timestamp */}
                  <span className="text-[#00ff00]/40 shrink-0 w-21.25">
                    [{timestamp}]
                  </span>

                  {/* Level */}
                  <span
                    className="shrink-0 w-11.25 font-bold"
                    style={{ color: event.color }}
                  >
                    {event.level}
                  </span>

                  {/* Type */}
                  <span className="text-[#00ff00]/60 shrink-0 w-12.5">
                    [{event.type}]
                  </span>

                  {/* Message */}
                  <span className="text-[#00ff00] flex-1">{event.message}</span>
                </div>

                {/* Details line */}
                {event.details && (
                  <div className="flex items-start gap-2 text-xs ml-45 mt-0.5">
                    <span className="text-[#00ff00]/50">└─</span>
                    <span className="text-[#00ff00]/60">{event.details}</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Terminal Footer / Prompt */}
      <div className="px-3 py-2 bg-[#0a0a0a] border-t border-[#00ff00]/20 flex items-center gap-2">
        <span className="text-[#00ff00]">$</span>
        <span className="text-[#00ff00]/50 text-xs animate-pulse">_</span>
        <span className="text-[#00ff00]/30 text-[10px] ml-auto">
          {connected ? "stream active" : "reconnecting..."}
        </span>
      </div>
    </div>
  );
};

export default LiveEventsStream;
