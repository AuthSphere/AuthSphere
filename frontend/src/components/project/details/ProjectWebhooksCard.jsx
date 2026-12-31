import { useId, useRef, useState } from "react";
import { format } from "date-fns";
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserPlus,
  Webhook,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { addWebhook, deleteWebhook, testWebhook } from "@/api/ProjectAPI";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const AVAILABLE_EVENTS = [
  {
    id: "user.registered",
    label: "User Registered",
    description: "Fires after a new end-user completes registration.",
    badgeClass: "border-sky-500/25 bg-sky-500/10 text-sky-300",
    iconClass: "border-sky-500/20 bg-sky-500/10 text-sky-400",
    Icon: UserPlus,
  },
  {
    id: "user.login",
    label: "User Login",
    description: "Fires when an authorization code is exchanged for tokens.",
    badgeClass: "border-emerald-500/25 bg-emerald-500/10 text-emerald-300",
    iconClass: "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
    Icon: LogIn,
  },
  {
    id: "user.deleted",
    label: "User Deleted",
    description: "Fires when an end-user account is removed from this project.",
    badgeClass: "border-rose-500/25 bg-rose-500/10 text-rose-300",
    iconClass: "border-rose-500/20 bg-rose-500/10 text-rose-400",
    Icon: UserMinus,
  },
  {
    id: "api_key.rotated",
    label: "API Key Rotated",
    description: "Fires when project SDK public or private keys are rotated.",
    badgeClass: "border-amber-500/25 bg-amber-500/10 text-amber-300",
    iconClass: "border-amber-500/20 bg-amber-500/10 text-amber-400",
    Icon: KeyRound,
  },
];

const DELIVERY_HEADERS = [
  {
    name: "X-AuthSphere-Signature",
    value: "<hex HMAC-SHA256>",
    color: "text-violet-300",
  },
  {
    name: "X-AuthSphere-Event",
    value: "user.registered | user.login | ...",
    color: "text-sky-300",
  },
  {
    name: "X-AuthSphere-Delivery",
    value: "<uuid> (or test)",
    color: "text-emerald-300",
  },
  {
    name: "Content-Type",
    value: "application/json",
    color: "text-zinc-300",
  },
];

const isDisallowedPrivateHost = (hostname) => {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host === "::" ||
    host === "::1" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map(Number);
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }

  return false;
};

const validateWebhookUrl = (raw) => {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "Enter a destination webhook URL.";
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "Webhook URL must start with https:// or http://.";
    }
    if (isDisallowedPrivateHost(parsed.hostname)) {
      return "Loopback and private/local hosts are blocked by SSRF policy.";
    }
    return "";
  } catch {
    return "Enter a valid URL (for example https://api.yourapp.com/webhooks/authsphere).";
  }
};

const buildSamplePayload = (eventId, projectId) => {
  const ts = "2026-12-31T09:20:00.000Z";
  const pid = projectId || "6b32482ac4ef8f5985aa5c4d";

  switch (eventId) {
    case "user.login":
      return {
        event: "user.login",
        timestamp: ts,
        projectId: pid,
        data: {
          userId: "67a9f2d8c4ef8f5985aa9102",
          email: "alice@example.com",
          username: "alice",
          provider: "google",
          ip: "203.0.113.42",
          timestamp: ts,
        },
      };
    case "user.deleted":
      return {
        event: "user.deleted",
        timestamp: ts,
        projectId: pid,
        data: {
          userId: "67a9f2d8c4ef8f5985aa9102",
          email: "alice@example.com",
          projectId: pid,
        },
      };
    case "api_key.rotated":
      return {
        event: "api_key.rotated",
        timestamp: ts,
        projectId: pid,
        data: {
          projectId: pid,
          timestamp: ts,
        },
      };
    case "user.registered":
    default:
      return {
        event: "user.registered",
        timestamp: ts,
        projectId: pid,
        data: {
          userId: "67a9f2d8c4ef8f5985aa9102",
          email: "alice@example.com",
          username: "alice",
          provider: "local",
          timestamp: ts,
        },
      };
  }
};

const VERIFY_SNIPPETS = {
  node: `import crypto from "node:crypto";
import express from "express";

const app = express();

function verifySignature(rawBody, signature, secret) {
  if (!signature || typeof signature !== "string") return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

// Preserve raw JSON bytes before middleware parses req.body
app.post(
  "/webhooks/authsphere",
  express.raw({ type: "application/json" }),
  (req, res) => {
    const signature = req.headers["x-authsphere-signature"];
    if (!verifySignature(req.body, signature, process.env.WEBHOOK_SECRET)) {
      return res.status(401).send("Invalid signature");
    }

    const payload = JSON.parse(req.body.toString("utf8"));
    console.log(payload.event, payload.data);
    return res.status(200).send("OK");
  },
);`,
  webcrypto: `export async function POST(request) {
  const rawBody = await request.text();
  const sigHex = request.headers.get("x-authsphere-signature") || "";
  if (!/^[0-9a-f]{64}$/i.test(sigHex)) {
    return new Response("Invalid signature", { status: 401 });
  }

  const sigBytes = new Uint8Array(
    sigHex.match(/.{2}/g).map((byte) => parseInt(byte, 16)),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(process.env.WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );

  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes,
    new TextEncoder().encode(rawBody),
  );
  if (!valid) return new Response("Invalid signature", { status: 401 });

  const payload = JSON.parse(rawBody);
  return Response.json({ received: payload.event });
}`,
};

const formatDateLabel = (value) => {
  if (!value) return null;
  try {
    return format(new Date(value), "MMM d, yyyy");
  } catch {
    return null;
  }
};

const ProjectWebhooksCard = ({
  project,
  onUpdated,
  newlyCreatedWebhook: controlledWebhook,
  onWebhookCreated,
  onDismissWebhookSecret,
}) => {
  const formHeadingId = useId();
  const urlInputId = useId();
  const urlHelpId = useId();
  const urlErrorId = useId();
  const eventsErrorId = useId();
  const urlInputRef = useRef(null);

  const [isAdding, setIsAdding] = useState(false);
  const [loading, setLoading] = useState(false);
  const [url, setUrl] = useState("");
  const [urlTouched, setUrlTouched] = useState(false);
  const [urlError, setUrlError] = useState("");
  const [eventsError, setEventsError] = useState("");
  const [selectedEvents, setSelectedEvents] = useState(["user.registered"]);
  const [localWebhook, setLocalWebhook] = useState(null);

  // Test delivery modal
  const [testWebhookId, setTestWebhookId] = useState(null);
  const [testEvent, setTestEvent] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // Delete confirmation modal
  const [webhookToDelete, setWebhookToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Docs & Contract tabs
  const [codeTab, setCodeTab] = useState("payload");
  const [sampleEvent, setSampleEvent] = useState("user.registered");
  const [copiedId, setCopiedId] = useState(null);
  const [announcement, setAnnouncement] = useState("");

  const webhooks = Array.isArray(project?.webhooks) ? project.webhooks : [];
  const activeCount = webhooks.filter((w) => w.isActive !== false).length;

  const newlyCreatedWebhook =
    controlledWebhook !== undefined ? controlledWebhook : localWebhook;
  const setNewlyCreatedWebhook = onWebhookCreated || setLocalWebhook;
  const dismissWebhookSecret =
    onDismissWebhookSecret || (() => setLocalWebhook(null));

  const currentTestWebhook = webhooks.find((w) => w._id === testWebhookId);

  const samplePayloadText = JSON.stringify(
    buildSamplePayload(sampleEvent, project?._id),
    null,
    2,
  );

  const activeCodeSnippet =
    codeTab === "payload"
      ? samplePayloadText
      : codeTab === "webcrypto"
        ? VERIFY_SNIPPETS.webcrypto
        : VERIFY_SNIPPETS.node;

  const copyText = async (text, feedbackKey, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(feedbackKey);
      setAnnouncement(`${label} copied to clipboard`);
      toast.success(`${label} copied to clipboard`);
      setTimeout(() => {
        setCopiedId((prev) => (prev === feedbackKey ? null : prev));
      }, 1800);
    } catch {
      setAnnouncement("Copy to clipboard failed");
      toast.error("Failed to copy to clipboard");
    }
  };

  const resetForm = () => {
    setUrl("");
    setUrlTouched(false);
    setUrlError("");
    setEventsError("");
    setSelectedEvents(["user.registered"]);
    setIsAdding(false);
  };

  const handleUrlChange = (e) => {
    const next = e.target.value;
    setUrl(next);
    if (urlError || urlTouched) {
      const nextErr = validateWebhookUrl(next);
      if (!nextErr) setUrlError("");
    }
  };

  const handleUrlBlur = () => {
    setUrlTouched(true);
    setUrlError(validateWebhookUrl(url));
  };

  const toggleEvent = (eventId) => {
    setSelectedEvents((prev) => {
      const next = prev.includes(eventId)
        ? prev.filter((id) => id !== eventId)
        : [...prev, eventId];
      if (next.length > 0 && eventsError) {
        setEventsError("");
      }
      return next;
    });
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const nextUrlError = validateWebhookUrl(url);
    const nextEventsError =
      selectedEvents.length === 0
        ? "Select at least one event to subscribe."
        : "";

    setUrlTouched(true);
    setUrlError(nextUrlError);
    setEventsError(nextEventsError);

    if (nextUrlError) {
      urlInputRef.current?.focus();
      return;
    }
    if (nextEventsError) {
      return;
    }

    try {
      setLoading(true);
      const res = await addWebhook(project._id, {
        url: url.trim(),
        events: selectedEvents,
      });
      const created = res?.data;
      if (created?.secret) {
        setNewlyCreatedWebhook({
          _id: created._id,
          url: created.url,
          secret: created.secret,
        });
      }
      toast.success("Webhook endpoint registered");
      setAnnouncement("Webhook endpoint registered");
      resetForm();
      onUpdated();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!webhookToDelete) return;

    try {
      setDeleting(true);
      await deleteWebhook(project._id, webhookToDelete._id);
      toast.success("Webhook endpoint deleted");
      setAnnouncement("Webhook endpoint deleted");
      setWebhookToDelete(null);
      onUpdated();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleTest = async () => {
    if (!testEvent) return toast.error("Please select an event type");

    try {
      setTesting(true);
      setTestResult(null);
      const res = await testWebhook(project._id, testWebhookId, testEvent);
      setTestResult({ success: true, message: res.message });
      toast.success("Test payload delivered");
    } catch (error) {
      setTestResult({
        success: false,
        message: error.message || "Failed to deliver test payload",
        details: error.details,
      });
      toast.error("Test delivery failed");
    } finally {
      setTesting(false);
    }
  };

  const openTestDialog = (webhook) => {
    setTestWebhookId(webhook._id);
    setTestEvent(webhook.events?.[0] || "user.registered");
    setTestResult(null);
  };

  return (
    <div className="space-y-6">
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Top Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
            <Webhook className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                Webhook Endpoints
              </h2>
              <Badge
                variant="outline"
                className={
                  activeCount > 0
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                    : "border-border bg-muted/50 text-muted-foreground"
                }
              >
                {activeCount > 0
                  ? `${activeCount} Active`
                  : `${webhooks.length} Configured`}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Push HMAC-SHA256 signed POST notifications on identity and key
              lifecycle events.
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          variant={isAdding ? "outline" : "default"}
          onClick={() => (isAdding ? resetForm() : setIsAdding(true))}
          className="h-8 gap-1.5 font-mono text-xs shrink-0"
        >
          {isAdding ? (
            <>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Endpoint
            </>
          )}
        </Button>
      </div>

      {/* One-Time Signing Secret Banner */}
      {newlyCreatedWebhook && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/5 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="h-8 w-8 rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-amber-300">
                  Save signing secret for {newlyCreatedWebhook.url}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Shown once at registration. Store this in your server&apos;s{" "}
                  <code className="font-mono text-foreground/90">
                    WEBHOOK_SECRET
                  </code>{" "}
                  environment variable before dismissing.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={dismissWebhookSecret}
              className="h-7 font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              Dismiss
            </Button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-[#0a0b0e] px-3 py-2.5">
            <code className="font-mono text-xs text-zinc-100 break-all">
              {newlyCreatedWebhook.secret}
            </code>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() =>
                copyText(
                  newlyCreatedWebhook.secret,
                  "new-secret",
                  "Signing secret",
                )
              }
              className="h-7 gap-1.5 font-mono text-xs shrink-0"
            >
              {copiedId === "new-secret" ? (
                <>
                  <Check
                    className="h-3 w-3 text-emerald-400"
                    aria-hidden="true"
                  />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  Copy
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* 12-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Add Endpoint Form + Registered Endpoints */}
        <div className="lg:col-span-7 space-y-6">
          {isAdding && (
            <div className="border border-primary/40 bg-card rounded-xl overflow-hidden shadow-xs">
              <div className="bg-muted/50 border-b border-border px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="h-6 w-6 rounded-md border border-sky-500/20 bg-sky-500/10 text-sky-400 flex items-center justify-center">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <h3
                    id={formHeadingId}
                    className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground"
                  >
                    Register Destination Endpoint
                  </h3>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={resetForm}
                  aria-label="Close registration form"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>

              <form
                onSubmit={handleAdd}
                aria-labelledby={formHeadingId}
                noValidate
                className="p-5 space-y-5"
              >
                <div className="space-y-1.5">
                  <Label htmlFor={urlInputId} className="text-xs font-semibold">
                    Destination URL <span aria-hidden="true">*</span>
                  </Label>
                  <p id={urlHelpId} className="text-xs text-muted-foreground">
                    Public HTTP/HTTPS endpoint responding with 2xx within 5s.
                    Loopback and private IPs are rejected.
                  </p>
                  <div className="relative mt-1">
                    <Globe
                      className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <Input
                      ref={urlInputRef}
                      id={urlInputId}
                      name="url"
                      type="url"
                      required
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={url}
                      onChange={handleUrlChange}
                      onBlur={handleUrlBlur}
                      aria-invalid={Boolean(urlError)}
                      aria-describedby={
                        urlError ? `${urlHelpId} ${urlErrorId}` : urlHelpId
                      }
                      placeholder="https://api.yourapp.com/webhooks/authsphere"
                      className="pl-9 font-mono text-xs bg-background"
                    />
                  </div>
                  {urlError && (
                    <p
                      id={urlErrorId}
                      className="text-xs text-rose-400 flex items-center gap-1.5 pt-0.5"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{urlError}</span>
                    </p>
                  )}
                </div>

                <fieldset
                  aria-describedby={eventsError ? eventsErrorId : undefined}
                  className="space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <legend className="text-xs font-semibold text-foreground">
                      Subscribed Events <span aria-hidden="true">*</span>
                    </legend>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setEventsError("");
                        setSelectedEvents(
                          selectedEvents.length === AVAILABLE_EVENTS.length
                            ? ["user.registered"]
                            : AVAILABLE_EVENTS.map((ev) => ev.id),
                        );
                      }}
                      className="h-6 px-2 font-mono text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      {selectedEvents.length === AVAILABLE_EVENTS.length
                        ? "Default only"
                        : "Select all"}
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {AVAILABLE_EVENTS.map((event) => {
                      const checkboxId = `wh-event-${event.id}`;
                      const checked = selectedEvents.includes(event.id);
                      const EventIcon = event.Icon;

                      return (
                        <label
                          key={event.id}
                          htmlFor={checkboxId}
                          className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                            checked
                              ? "border-primary/50 bg-primary/5"
                              : "border-border bg-muted/20 hover:bg-muted/40"
                          }`}
                        >
                          <input
                            id={checkboxId}
                            type="checkbox"
                            name="events"
                            value={event.id}
                            checked={checked}
                            onChange={() => toggleEvent(event.id)}
                            className="mt-1 h-4 w-4 rounded border-border accent-primary shrink-0"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-5 w-5 rounded border flex items-center justify-center shrink-0 ${event.iconClass}`}
                              >
                                <EventIcon
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </span>
                              <span className="text-xs font-semibold text-foreground truncate">
                                {event.label}
                              </span>
                            </div>
                            <code className="block font-mono text-[10px] text-muted-foreground">
                              {event.id}
                            </code>
                            <p className="text-[11px] text-muted-foreground leading-snug">
                              {event.description}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {eventsError && (
                    <p
                      id={eventsErrorId}
                      className="text-xs text-rose-400 flex items-center gap-1.5"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{eventsError}</span>
                    </p>
                  )}
                </fieldset>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetForm}
                    disabled={loading}
                    className="h-8 font-mono text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={loading}
                    className="h-8 gap-1.5 font-mono text-xs"
                  >
                    {loading ? (
                      <>
                        <RefreshCw
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        Registering...
                      </>
                    ) : (
                      <>
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Register Endpoint
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* Registered Endpoints Panel */}
          <div className="border border-border bg-card rounded-xl overflow-hidden shadow-xs">
            <div className="bg-muted/50 border-b border-border px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity
                  className="h-4 w-4 text-emerald-400"
                  aria-hidden="true"
                />
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                  Registered Destinations
                </h3>
              </div>
              <Badge variant="mono">{webhooks.length} total</Badge>
            </div>

            {webhooks.length > 0 ? (
              <ul role="list" className="divide-y divide-border">
                {webhooks.map((webhook) => {
                  const isActive = webhook.isActive !== false;
                  const createdLabel = formatDateLabel(webhook.createdAt);

                  return (
                    <li
                      key={webhook._id}
                      className="p-4 hover:bg-muted/20 transition-colors space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              variant="outline"
                              className={
                                isActive
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400 font-mono text-[10px]"
                                  : "border-border bg-muted text-muted-foreground font-mono text-[10px]"
                              }
                            >
                              {isActive ? "Active" : "Paused"}
                            </Badge>
                            {createdLabel && (
                              <span className="font-mono text-[11px] text-muted-foreground">
                                Added {createdLabel}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 min-w-0">
                            <code className="font-mono text-xs sm:text-sm font-medium text-foreground break-all">
                              {webhook.url}
                            </code>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(
                                  webhook.url,
                                  `url-${webhook._id}`,
                                  "Endpoint URL",
                                )
                              }
                              aria-label={`Copy URL ${webhook.url}`}
                              className="text-muted-foreground hover:text-foreground p-1 rounded shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {copiedId === `url-${webhook._id}` ? (
                                <Check
                                  className="h-3.5 w-3.5 text-emerald-400"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Copy
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => openTestDialog(webhook)}
                            className="h-7 gap-1.5 font-mono text-xs text-amber-400 border-amber-500/25 hover:bg-amber-500/10 hover:text-amber-300"
                          >
                            <Play className="h-3 w-3" aria-hidden="true" />
                            Test
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => setWebhookToDelete(webhook)}
                            aria-label={`Delete webhook ${webhook.url}`}
                            className="h-7 w-7 text-muted-foreground hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {(webhook.events || []).map((ev) => {
                          const info = AVAILABLE_EVENTS.find(
                            (item) => item.id === ev,
                          );
                          const EvIcon = info?.Icon || Zap;
                          return (
                            <span
                              key={ev}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                                info?.badgeClass ||
                                "border-border bg-muted text-muted-foreground"
                              }`}
                            >
                              <EvIcon className="h-3 w-3" aria-hidden="true" />
                              {ev}
                            </span>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Lock
                            className="h-3 w-3 text-amber-400"
                            aria-hidden="true"
                          />
                          {webhook.secret
                            ? `Secret: ${webhook.secret.slice(0, 10)}...${webhook.secret.slice(-4)}`
                            : "HMAC secret stored server-side (shown once at registration)"}
                        </span>
                        {webhook.secret && (
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                webhook.secret,
                                `sec-${webhook._id}`,
                                "Signing secret",
                              )
                            }
                            className="text-foreground hover:underline inline-flex items-center gap-1"
                          >
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            Copy secret
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="py-14 px-6 flex flex-col items-center justify-center text-center">
                <div className="h-11 w-11 rounded-full border border-border bg-muted/40 flex items-center justify-center text-muted-foreground mb-3">
                  <Webhook className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  No webhook endpoints registered
                </p>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                  Add a public HTTP/HTTPS endpoint to receive signed JSON events
                  when users register, log in, or rotate keys.
                </p>
                {!isAdding && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsAdding(true)}
                    className="mt-4 h-8 gap-1.5 font-mono text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add First Endpoint
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Delivery Contract + Verified Examples */}
        <div className="lg:col-span-5 space-y-6">
          {/* Runtime Delivery & Security Contract */}
          <div className="border border-border bg-card rounded-xl overflow-hidden shadow-xs">
            <div className="bg-muted/50 border-b border-border px-4 py-3 flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 text-emerald-400"
                aria-hidden="true"
              />
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                Dispatch &amp; Security Contract
              </h3>
            </div>

            <div className="grid grid-cols-2 divide-x divide-y divide-border text-xs">
              <div className="p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Signature
                </div>
                <div className="font-mono font-semibold text-violet-400 mt-1">
                  HMAC-SHA256
                </div>
              </div>
              <div className="p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Request Timeout
                </div>
                <div className="font-mono font-semibold text-sky-400 mt-1">
                  5,000 ms
                </div>
              </div>
              <div className="p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Retry Policy
                </div>
                <div className="font-mono font-semibold text-amber-400 mt-1">
                  2 retries (5xx/net)
                </div>
              </div>
              <div className="p-3.5">
                <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  SSRF Guard
                </div>
                <div className="font-mono font-semibold text-emerald-400 mt-1">
                  Public IP Pinned
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-border space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                HTTP Request Headers
              </div>
              <div className="rounded-lg border border-border bg-[#0a0b0e] divide-y divide-[#181a22]">
                {DELIVERY_HEADERS.map((header) => (
                  <div
                    key={header.name}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-[11px] font-mono"
                  >
                    <span className={`${header.color} truncate`}>
                      {header.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-zinc-400 truncate max-w-[160px]">
                        {header.value}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            header.name,
                            `hdr-${header.name}`,
                            `Header ${header.name}`,
                          )
                        }
                        aria-label={`Copy header ${header.name}`}
                        className="text-zinc-400 hover:text-zinc-100 p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {copiedId === `hdr-${header.name}` ? (
                          <Check
                            className="h-3 w-3 text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Payload & Signature Verification Code */}
          <div className="border border-border bg-card rounded-xl overflow-hidden shadow-xs">
            <div className="bg-muted/50 border-b border-border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                  Payload &amp; Verify
                </h3>
              </div>

              <div
                role="group"
                aria-label="Select inspection tab"
                className="inline-flex items-center rounded-md border border-border bg-background/60 p-0.5"
              >
                {[
                  { id: "payload", label: "Payload" },
                  { id: "node", label: "Express" },
                  { id: "webcrypto", label: "Web Crypto" },
                ].map((tab) => {
                  const active = codeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCodeTab(tab.id)}
                      className={`min-h-6 px-2 rounded font-mono text-[10px] transition-colors cursor-pointer ${
                        active
                          ? "bg-muted text-foreground font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {codeTab === "payload" && (
              <div className="px-4 py-2 border-b border-border bg-card flex flex-wrap items-center gap-1.5">
                {AVAILABLE_EVENTS.map((ev) => {
                  const active = sampleEvent === ev.id;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSampleEvent(ev.id)}
                      className={`px-2 py-1 rounded font-mono text-[10px] border transition-colors cursor-pointer ${
                        active
                          ? ev.badgeClass
                          : "border-border bg-muted/30 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {ev.id}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="relative bg-[#0a0b0e]">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  copyText(
                    activeCodeSnippet,
                    `snippet-${codeTab}`,
                    codeTab === "payload"
                      ? "Sample payload JSON"
                      : "Verification snippet",
                  )
                }
                className="absolute top-2.5 right-2.5 h-7 gap-1 font-mono text-[10px] bg-[#14161d] border-[#262936] text-zinc-200 hover:bg-[#1b1e28]"
              >
                {copiedId === `snippet-${codeTab}` ? (
                  <>
                    <Check
                      className="h-3 w-3 text-emerald-400"
                      aria-hidden="true"
                    />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy
                  </>
                )}
              </Button>

              <pre className="p-4 pt-11 font-mono text-[11px] leading-relaxed text-zinc-200 overflow-x-auto max-h-80">
                <code>{activeCodeSnippet}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>

      {/* Test Webhook Delivery Modal */}
      <Dialog
        open={Boolean(testWebhookId)}
        onOpenChange={(open) => !open && setTestWebhookId(null)}
      >
        <DialogContent className="sm:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Zap className="h-4 w-4 text-amber-400" aria-hidden="true" />
              Test Webhook Delivery
            </DialogTitle>
            <DialogDescription className="text-xs">
              Send a signed sample payload (
              <code className="font-mono">isTest: true</code>) with header{" "}
              <code className="font-mono">X-AuthSphere-Delivery: test</code>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground block">
                Target Endpoint
              </span>
              <div className="p-2.5 rounded-lg border border-border bg-[#0a0b0e] font-mono text-xs text-zinc-200 break-all">
                {currentTestWebhook?.url || "Unavailable"}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="test-event-select"
                className="text-xs font-medium"
              >
                Event Type
              </Label>
              <Select value={testEvent} onValueChange={setTestEvent}>
                <SelectTrigger
                  id="test-event-select"
                  className="font-mono text-xs"
                >
                  <SelectValue placeholder="Select event to simulate" />
                </SelectTrigger>
                <SelectContent>
                  {(currentTestWebhook?.events || []).map((ev) => {
                    const info = AVAILABLE_EVENTS.find((e) => e.id === ev);
                    const EvIcon = info?.Icon || Zap;
                    return (
                      <SelectItem
                        key={ev}
                        value={ev}
                        className="font-mono text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <EvIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{ev}</span>
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {testResult && (
              <div
                className={`p-3.5 rounded-lg text-xs border ${
                  testResult.success
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                }`}
              >
                <div className="font-semibold flex items-center gap-2">
                  {testResult.success ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {testResult.success
                      ? "Delivery Succeeded"
                      : "Delivery Failed"}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-[11px] break-words text-zinc-200">
                  {testResult.message}
                </p>
                {testResult.details && (
                  <pre className="mt-2 p-2.5 rounded bg-[#0a0b0e] border border-border font-mono text-[11px] text-zinc-300 overflow-x-auto max-h-36">
                    {typeof testResult.details === "string"
                      ? testResult.details
                      : JSON.stringify(testResult.details, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTestWebhookId(null)}
            >
              Close
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleTest}
              disabled={testing}
              className="gap-1.5 font-mono text-xs"
            >
              {testing ? (
                <>
                  <RefreshCw
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Send Test Request
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Webhook Confirmation Dialog */}
      <AlertDialog
        open={Boolean(webhookToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setWebhookToDelete(null);
        }}
      >
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete webhook endpoint?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                AuthSphere will immediately stop delivering events to:
              </span>
              {webhookToDelete?.url && (
                <code className="block rounded bg-[#0a0b0e] border border-border px-2.5 py-2 font-mono text-xs text-zinc-200 break-all">
                  {webhookToDelete.url}
                </code>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete Endpoint"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ProjectWebhooksCard;
