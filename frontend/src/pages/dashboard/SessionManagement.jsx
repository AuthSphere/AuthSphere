import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { format, formatDistanceToNow, isValid } from "date-fns";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Globe,
  Laptop,
  LogOut,
  MapPin,
  Monitor,
  RefreshCw,
  Search,
  Shield,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from "lucide-react";
import { useSessions } from "@/hooks/useSessions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const LOOPBACK_IPS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

const formatDisplayIp = (ip) => {
  if (!ip) return "Unavailable";
  if (ip.startsWith("::ffff:")) return ip.slice(7);
  return ip;
};

const isKnownValue = (val) => {
  if (!val || typeof val !== "string") return false;
  const trimmed = val.trim().toLowerCase();
  return trimmed !== "" && trimmed !== "unknown" && trimmed !== "null";
};

const formatLocationLabel = (location, ipAddress) => {
  const parts = [location?.city, location?.country].filter(isKnownValue);
  if (parts.length > 0) return parts.join(", ");
  if (ipAddress && LOOPBACK_IPS.has(ipAddress)) return "Localhost";
  return "Location unavailable";
};

const formatDeviceTitle = (deviceInfo) => {
  const browser = isKnownValue(deviceInfo?.browser)
    ? deviceInfo.browser.trim()
    : null;
  const os = isKnownValue(deviceInfo?.os) ? deviceInfo.os.trim() : null;
  if (browser && os) return `${browser} on ${os}`;
  if (browser) return browser;
  if (os) return os;
  return "Web session";
};

const getDeviceCategory = (deviceInfo) => {
  const raw = (deviceInfo?.device || "").toLowerCase();
  if (raw.includes("mobile") || raw.includes("phone")) return "mobile";
  if (raw.includes("tablet")) return "tablet";
  return "desktop";
};

const getDeviceBadgeLabel = (deviceInfo) => {
  const category = getDeviceCategory(deviceInfo);
  if (category === "mobile") return "Mobile";
  if (category === "tablet") return "Tablet";
  return "Desktop";
};

const DeviceIcon = ({ deviceInfo, className = "h-4 w-4" }) => {
  const category = getDeviceCategory(deviceInfo);
  if (category === "mobile") return <Smartphone className={className} />;
  if (category === "tablet") return <Tablet className={className} />;
  return <Laptop className={className} />;
};

const formatRelative = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || !isValid(date)) return "Unknown";
  return `${formatDistanceToNow(date)} ago`;
};

const formatExactDate = (value, pattern = "MMM d, yyyy") => {
  const date = value ? new Date(value) : null;
  if (!date || !isValid(date)) return "—";
  return format(date, pattern);
};

const CopyableIp = ({ ipAddress }) => {
  const [copied, setCopied] = useState(false);
  const displayIp = formatDisplayIp(ipAddress);

  const handleCopy = async () => {
    if (!ipAddress) return;
    try {
      await navigator.clipboard.writeText(displayIp);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy IP address");
    }
  };

  if (!ipAddress) {
    return <span className="font-mono text-xs text-muted-foreground">—</span>;
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy IP address ${displayIp}`}
      title="Copy IP address"
      className="inline-flex items-center gap-1.5 font-mono text-xs text-foreground tabular-nums rounded px-1.5 py-0.5 -mx-1.5 hover:bg-muted transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span>{displayIp}</span>
      {copied ? (
        <Check className="h-3 w-3 text-emerald-500 shrink-0" />
      ) : (
        <Copy className="h-3 w-3 text-muted-foreground shrink-0" />
      )}
    </button>
  );
};

const SessionsSkeleton = () => (
  <div className="min-h-screen text-foreground antialiased">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="h-4 w-48 rounded bg-muted animate-pulse" />
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-2">
          <div className="h-8 w-52 rounded bg-muted animate-pulse" />
          <div className="h-4 w-80 max-w-full rounded bg-muted animate-pulse" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-36 rounded-md bg-muted animate-pulse" />
          <div className="h-9 w-28 rounded-md bg-muted animate-pulse" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-4">
          <div className="h-72 rounded-xl border border-border bg-card p-6 animate-pulse" />
          <div className="h-36 rounded-xl border border-border bg-card p-5 animate-pulse" />
        </div>
        <div className="lg:col-span-8">
          <div className="h-80 rounded-xl border border-border bg-card p-6 animate-pulse" />
        </div>
      </div>
    </div>
  </div>
);

const CurrentSessionSpotlight = ({ session }) => {
  if (!session) return null;

  const title = formatDeviceTitle(session.deviceInfo);
  const deviceLabel = getDeviceBadgeLabel(session.deviceInfo);
  const locationLabel = formatLocationLabel(
    session.location,
    session.ipAddress,
  );

  return (
    <div className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden">
      <div className="px-5 py-3.5 border-b border-border bg-muted/40 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span>This device</span>
        </span>
        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md border border-border bg-background text-muted-foreground">
          {deviceLabel}
        </span>
      </div>

      <div className="p-5 space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="h-10 w-10 rounded-lg border border-border bg-muted/70 flex items-center justify-center text-foreground shrink-0">
            <DeviceIcon deviceInfo={session.deviceInfo} className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-base font-semibold tracking-tight text-foreground truncate">
              {title}
            </h2>
            <p className="text-xs text-muted-foreground truncate">
              Active right now in this browser session
            </p>
          </div>
        </div>

        <dl className="divide-y divide-border text-xs border-t border-border">
          <div className="py-3 flex items-center justify-between gap-3">
            <dt className="text-muted-foreground flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span>IP address</span>
            </dt>
            <dd>
              <CopyableIp ipAddress={session.ipAddress} />
            </dd>
          </div>

          <div className="py-3 flex items-center justify-between gap-3">
            <dt className="text-muted-foreground flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span>Location</span>
            </dt>
            <dd className="text-foreground font-medium text-right truncate max-w-44">
              {locationLabel}
            </dd>
          </div>

          <div className="py-3 flex items-center justify-between gap-3">
            <dt className="text-muted-foreground flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>Last active</span>
            </dt>
            <dd
              className="text-foreground font-medium tabular-nums text-right"
              title={formatExactDate(session.lastActive, "PPpp")}
            >
              {formatRelative(session.lastActive)}
            </dd>
          </div>

          <div className="py-3 flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Signed in</dt>
            <dd className="text-muted-foreground font-mono tabular-nums">
              {formatExactDate(session.createdAt, "MMM d, yyyy · HH:mm")}
            </dd>
          </div>

          <div className="pt-3 flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Session ID</dt>
            <dd className="text-muted-foreground font-mono tabular-nums">
              {session._id?.slice(-10) || "—"}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
};

const RemoteSessionRow = ({ session, onRevoke, isRevokingThis }) => {
  const title = formatDeviceTitle(session.deviceInfo);
  const deviceLabel = getDeviceBadgeLabel(session.deviceInfo);
  const locationLabel = formatLocationLabel(
    session.location,
    session.ipAddress,
  );
  const displayIp = formatDisplayIp(session.ipAddress);

  return (
    <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/35 transition-colors duration-150">
      <div className="flex items-start gap-3.5 min-w-0">
        <div className="h-9 w-9 rounded-lg border border-border bg-muted/60 flex items-center justify-center text-muted-foreground shrink-0 mt-0.5">
          <DeviceIcon deviceInfo={session.deviceInfo} className="h-4 w-4" />
        </div>

        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground truncate">
              {title}
            </span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded border border-border bg-muted/50 text-muted-foreground">
              {deviceLabel}
            </span>
            {session.current && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                Current
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3 w-3 shrink-0" />
              <span>{locationLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3 w-3 shrink-0" />
              <CopyableIp ipAddress={session.ipAddress} />
            </span>
            <span
              className="inline-flex items-center gap-1.5 tabular-nums"
              title={formatExactDate(session.lastActive, "PPpp")}
            >
              <Clock className="h-3 w-3 shrink-0" />
              <span>Active {formatRelative(session.lastActive)}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground/85 font-mono tabular-nums">
            <span>
              Signed in {formatExactDate(session.createdAt, "MMM d, yyyy")}
            </span>
            <span aria-hidden="true">·</span>
            <span>ID {session._id?.slice(-8) || "—"}</span>
          </div>
        </div>
      </div>

      {!session.current && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isRevokingThis}
              className="h-8 px-3 text-xs font-medium border-destructive/30 text-destructive dark:text-rose-400 hover:bg-destructive/10 hover:text-destructive dark:hover:text-rose-300 shrink-0 self-start sm:self-center cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              <span>{isRevokingThis ? "Revoking…" : "Revoke"}</span>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="border border-border bg-card text-card-foreground">
            <AlertDialogHeader>
              <div className="h-10 w-10 rounded-lg bg-destructive/10 flex items-center justify-center mb-2">
                <AlertTriangle className="h-5 w-5 text-destructive dark:text-rose-400" />
              </div>
              <AlertDialogTitle className="font-semibold text-base text-foreground">
                Revoke session on {title}?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                This immediately signs out{" "}
                <span className="font-medium text-foreground">{title}</span> (
                <span className="font-mono">{displayIp}</span>) and invalidates
                its refresh token. Any active tab on that device will need to
                sign in again.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="text-xs">Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => onRevoke(session._id)}
                className="text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Revoke Session
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
};

const SessionManagement = () => {
  const {
    sessions,
    isLoading,
    isFetching,
    isError,
    refetch,
    revokeSession,
    revokeOthers,
    revokeAllAsync,
    revokingId,
    isRevokingOthers,
    isRevokingAll,
  } = useSessions();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [deviceFilter, setDeviceFilter] = useState("all");

  const currentSession = useMemo(
    () => sessions.find((s) => s.current) || null,
    [sessions],
  );

  const otherSessions = useMemo(
    () =>
      currentSession
        ? sessions.filter((s) => s._id !== currentSession._id)
        : sessions,
    [sessions, currentSession],
  );

  const hasTabletSessions = useMemo(
    () =>
      otherSessions.some((s) => getDeviceCategory(s.deviceInfo) === "tablet"),
    [otherSessions],
  );

  const filterOptions = useMemo(() => {
    const base = [
      { id: "all", label: "All" },
      { id: "desktop", label: "Desktop" },
      { id: "mobile", label: "Mobile" },
    ];
    if (hasTabletSessions) {
      base.push({ id: "tablet", label: "Tablet" });
    }
    return base;
  }, [hasTabletSessions]);

  const filteredRemoteSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return otherSessions.filter((s) => {
      if (
        deviceFilter !== "all" &&
        getDeviceCategory(s.deviceInfo) !== deviceFilter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        s.deviceInfo?.browser,
        s.deviceInfo?.os,
        s.deviceInfo?.device,
        s.ipAddress,
        s.location?.city,
        s.location?.country,
        s._id,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [otherSessions, searchQuery, deviceFilter]);

  const handleRevokeAll = async () => {
    try {
      await revokeAllAsync();
      navigate("/login");
    } catch {
      // Error toast is handled by useSessions
    }
  };

  if (isLoading) {
    return <SessionsSkeleton />;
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
              to="/settings"
              className="hover:text-foreground inline-flex items-center gap-1.5 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Settings</span>
            </Link>
            <span className="text-border" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-foreground">Active Sessions</span>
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

        {/* Page Title & Bulk Actions */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Active Sessions
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
              Review devices signed in to your AuthSphere developer account and
              revoke any access you don&apos;t recognize.
            </p>
          </div>

          {sessions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {otherSessions.length > 0 && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isRevokingOthers}
                      className="h-9 px-3.5 text-xs font-medium border-border bg-card hover:bg-accent cursor-pointer"
                    >
                      {isRevokingOthers
                        ? "Revoking…"
                        : `Sign out other devices (${otherSessions.length})`}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="border border-border bg-card text-card-foreground">
                    <AlertDialogHeader>
                      <AlertDialogTitle className="font-semibold text-base text-foreground">
                        Sign out all other devices?
                      </AlertDialogTitle>
                      <AlertDialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        This will invalidate refresh tokens for{" "}
                        {otherSessions.length} other{" "}
                        {otherSessions.length === 1 ? "session" : "sessions"}.
                        Your current browser session will remain signed in.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="text-xs">
                        Cancel
                      </AlertDialogCancel>
                      <AlertDialogAction
                        onClick={revokeOthers}
                        className="text-xs"
                      >
                        Sign Out Others
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={isRevokingAll}
                    className="h-9 px-3.5 text-xs font-medium gap-1.5 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>
                      {isRevokingAll ? "Signing out…" : "Sign out all"}
                    </span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="border border-border bg-card text-card-foreground">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="font-semibold text-base text-destructive dark:text-rose-400">
                      Sign out of all devices?
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      This revokes all {sessions.length} active{" "}
                      {sessions.length === 1 ? "session" : "sessions"},
                      including this device. You will be redirected to sign in
                      again.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="text-xs">
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleRevokeAll}
                      className="text-xs bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                    >
                      Sign Out Everywhere
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
        </header>

        {/* Error Recovery Banner */}
        {isError ? (
          <div className="rounded-xl border border-destructive/30 bg-card p-8 text-center space-y-3 shadow-xs">
            <div className="h-10 w-10 rounded-lg bg-destructive/10 text-destructive dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                Unable to load active sessions
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                There was a problem fetching your signed-in devices from the
                server.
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
            {/* Current Session Spotlight (Left Top on Desktop, First on Mobile) */}
            {currentSession && (
              <div className="lg:col-span-4 lg:col-start-1">
                <CurrentSessionSpotlight session={currentSession} />
              </div>
            )}

            {/* Signed-in Devices List (Right Primary Column on Desktop, Above Security Policy on Mobile) */}
            <section
              aria-label="Signed-in devices"
              className="lg:col-span-8 lg:col-start-5 lg:row-start-1 lg:row-span-2 rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-border bg-muted/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Monitor className="h-4 w-4 text-muted-foreground" />
                  <h2 className="text-sm font-semibold text-foreground">
                    {currentSession
                      ? "Other Signed-in Devices"
                      : "All Signed-in Devices"}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-background border border-border text-muted-foreground tabular-nums">
                    {otherSessions.length}
                  </span>
                </div>

                {otherSessions.length > 1 && (
                  <div className="flex items-center gap-1 bg-background border border-border rounded-md p-0.5 self-start sm:self-auto">
                    {filterOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDeviceFilter(opt.id)}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                          deviceFilter === opt.id
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {otherSessions.length > 2 && (
                <div className="px-5 py-3 border-b border-border bg-background/50">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by browser, OS, IP address, or city…"
                      aria-label="Filter active sessions"
                      className="pl-9 pr-8 h-9 text-xs bg-background border-input"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear filter"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {otherSessions.length === 0 ? (
                <div className="py-16 sm:py-20 px-6 text-center space-y-3">
                  <div className="h-11 w-11 rounded-xl border border-border bg-muted/60 flex items-center justify-center mx-auto text-muted-foreground">
                    <Shield className="h-5 w-5 text-emerald-500" />
                  </div>
                  <div className="space-y-1 max-w-sm mx-auto">
                    <h3 className="text-sm font-semibold text-foreground">
                      {currentSession
                        ? "Only this device is signed in"
                        : "No active sessions found"}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {currentSession
                        ? "You have no other active browser or API console sessions open right now."
                        : "Sign in on any device to inspect its session status and revoke access from here."}
                    </p>
                  </div>
                </div>
              ) : filteredRemoteSessions.length === 0 ? (
                <div className="py-12 px-6 text-center space-y-3">
                  <p className="text-sm font-medium text-foreground">
                    No matching sessions
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Try adjusting your search or device filter.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery("");
                      setDeviceFilter("all");
                    }}
                    className="h-8 text-xs cursor-pointer"
                  >
                    Clear filters
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {filteredRemoteSessions.map((session) => (
                    <RemoteSessionRow
                      key={session._id}
                      session={session}
                      onRevoke={revokeSession}
                      isRevokingThis={revokingId === session._id}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Session Security Overview (Left Bottom on Desktop, Last on Mobile) */}
            <aside className="lg:col-span-4 lg:col-start-1">
              <div className="rounded-xl border border-border bg-card text-card-foreground p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <Shield className="h-4 w-4 text-emerald-500" />
                    <span>Session Security</span>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {sessions.length} total
                  </span>
                </div>

                <dl className="space-y-2.5 text-xs border-t border-border pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Refresh storage</dt>
                    <dd className="font-mono text-foreground">
                      HTTP-only cookie
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Access token</dt>
                    <dd className="font-mono text-foreground">JWT (HS256)</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Session expiry</dt>
                    <dd className="font-mono text-foreground">7 days</dd>
                  </div>
                </dl>

                <p className="text-xs text-muted-foreground leading-relaxed pt-1 border-t border-border">
                  Revoking a device deletes its refresh token grant immediately
                  and logs the event to your audit history.
                </p>

                <Link
                  to="/audit-logs"
                  className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:underline underline-offset-4"
                >
                  <span>Inspect security audit logs</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};

export default SessionManagement;
