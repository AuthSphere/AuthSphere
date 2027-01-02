import React from "react";
import { useSessions } from "@/hooks/useSessions";
import { Button } from "@/components/ui/button";
import {
  Shield,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Clock,
  MapPin,
  LogOut,
  Trash2,
  AlertTriangle,
  ArrowLeft,
  Key,
  Activity,
  Loader2,
  CheckCircle2,
  Cpu,
} from "lucide-react";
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
import { formatDistanceToNow } from "date-fns";
import { Link, useNavigate } from "react-router-dom";

const DeviceIcon = ({ device }) => {
  const d = device?.toLowerCase() || "";
  if (d.includes("mobile") || d.includes("phone"))
    return <Smartphone className="h-4 w-4" />;
  if (d.includes("tablet")) return <Tablet className="h-4 w-4" />;
  return <Monitor className="h-4 w-4" />;
};

const SessionCard = ({ session, onRevoke }) => (
  <div
    className={`rounded-xl border bg-card text-card-foreground overflow-hidden shadow-xs transition-colors ${
      session.current
        ? "border-primary ring-1 ring-primary/20"
        : "border-border"
    }`}
  >
    {/* Card Header Bar */}
    <div
      className={`px-5 py-2.5 border-b text-xs font-mono flex items-center justify-between ${
        session.current
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-muted/50 text-muted-foreground border-border"
      }`}
    >
      <div className="flex items-center gap-2">
        <DeviceIcon device={session.deviceInfo?.device} />
        <span className="font-medium">
          {session.deviceInfo?.os || "Unknown OS"} /{" "}
          {session.deviceInfo?.browser || "Unknown browser"}
        </span>
      </div>
      {session.current ? (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-emerald-500/20 text-emerald-300 dark:bg-emerald-900/15 dark:text-emerald-800 px-2 py-0.5 rounded">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 dark:bg-emerald-700" />
          Current session
        </span>
      ) : (
        <span className="text-[11px] text-muted-foreground font-mono">
          {session._id?.slice(-8) || "session"}
        </span>
      )}
    </div>

    {/* Body Details */}
    <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
            <span>
              {session.location?.city || "Unknown Location"},{" "}
              {session.location?.country || "Earth"}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-foreground font-semibold">
              {session.ipAddress}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3 w-3" />
            <span>
              Created:{" "}
              {new Date(session.createdAt).toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <Activity className="h-3 w-3 text-emerald-500" />
            <span>
              Last active: {formatDistanceToNow(new Date(session.lastActive))}{" "}
              ago
            </span>
          </span>
        </div>
      </div>

      {!session.current && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs font-medium border-destructive/30 text-destructive dark:text-rose-400 hover:bg-destructive/10 self-start md:self-auto cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              <span>Revoke Session</span>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="border border-border bg-card text-card-foreground">
            <AlertDialogHeader>
              <div className="h-10 w-10 rounded-lg bg-destructive/10 flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="h-5 w-5 text-destructive" />
              </div>
              <AlertDialogTitle className="text-center font-bold text-base">
                Revoke Session?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-center text-xs text-muted-foreground">
                This action will immediately sign out this session on the remote
                device.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="font-mono text-xs">
                CANCEL
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => onRevoke(session._id)}
                className="font-mono text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                REVOKE SESSION
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  </div>
);

const SessionManagement = () => {
  const { sessions, isLoading, revokeSession, revokeOthers, revokeAllAsync } =
    useSessions();
  const navigate = useNavigate();

  const handleRevokeAll = async () => {
    try {
      await revokeAllAsync();
      navigate("/login");
    } catch {
      // Error toast is handled by useSessions mutation onError
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 font-mono text-xs">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        <span className="text-muted-foreground">Loading active sessions…</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-foreground antialiased relative isolate selection:bg-primary selection:text-primary-foreground">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Top breadcrumb bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-3 gap-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link
              to="/settings"
              className="hover:text-foreground inline-flex items-center gap-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Settings</span>
            </Link>
            <span className="text-border" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-foreground">Active Sessions</span>
          </div>
          <span className="text-xs text-muted-foreground">
            Database-backed session revocation
          </span>
        </div>

        {/* Page Title & Actions */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Session Management
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Manage your active login sessions across devices and browsers.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  className="h-8 text-xs font-medium border-border"
                >
                  Revoke Other Sessions
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="border border-border bg-card text-card-foreground">
                <AlertDialogHeader>
                  <AlertDialogTitle className="font-bold text-base text-center">
                    Revoke Other Device Sessions?
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-xs text-muted-foreground text-center">
                    This will invalidate all refresh tokens on all devices
                    except your current session.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="text-xs">
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction onClick={revokeOthers} className="text-xs">
                    Revoke Others
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  className="h-8 text-xs font-medium gap-1.5"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Revoke All</span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="border border-border bg-card text-card-foreground">
                <AlertDialogHeader>
                  <AlertDialogTitle className="font-bold text-base text-center text-destructive dark:text-rose-400">
                    Revoke All Sessions?
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-xs text-muted-foreground text-center">
                    This will end all sessions, including this one, and sign you
                    out immediately.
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
                    Revoke All Sessions
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Summary Metric Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-border bg-card text-card-foreground p-5 shadow-xs">
            <span className="text-xs font-medium text-muted-foreground block mb-1">
              Active Sessions
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono text-foreground tabular-nums">
                {sessions.length}
              </span>
              <span className="text-xs text-muted-foreground">
                device{sessions.length !== 1 ? "s" : ""}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card text-card-foreground p-5 shadow-xs">
            <span className="text-xs font-medium text-muted-foreground block mb-1">
              Cookie Storage
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-foreground">
                HTTP-Only Cookie
              </span>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                Enabled
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card text-card-foreground p-5 shadow-xs">
            <span className="text-xs font-medium text-muted-foreground block mb-1">
              Session Lifetime
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono text-foreground tabular-nums">
                7
              </span>
              <span className="text-xs text-muted-foreground">
                days sliding
              </span>
            </div>
          </div>
        </div>

        {/* Sessions List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground pb-1">
            <span className="font-medium text-foreground">
              Active Sessions ({sessions.length})
            </span>
            <span className="font-mono">JWT (HS256)</span>
          </div>

          <div className="space-y-3">
            {sessions.map((session) => (
              <SessionCard
                key={session._id}
                session={session}
                onRevoke={revokeSession}
              />
            ))}
          </div>
        </div>

        {/* Footer Info Panel */}
        <div className="rounded-xl border border-border bg-card text-card-foreground p-6 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <Shield className="h-4 w-4 text-emerald-500" />
            <span>How session revocation works</span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            When a session is revoked, its refresh token is invalidated in the
            database immediately so no further access tokens can be issued.
          </p>
        </div>
      </div>
    </div>
  );
};

export default SessionManagement;
