import { useId, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Webhook,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { addWebhook, deleteWebhook, testWebhook } from "@/api/ProjectAPI";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AVAILABLE_EVENTS,
  VERIFY_SNIPPETS,
  buildSamplePayload,
  formatDateLabel,
  validateWebhookUrl,
} from "./webhooks/webhookConstants";
import { WebhookContractPanel } from "./webhooks/WebhookContractPanel";
import {
  DeleteWebhookDialog,
  TestWebhookDialog,
} from "./webhooks/WebhookModals";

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

          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-(--code-bg) px-3 py-2.5">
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
        <WebhookContractPanel
          codeTab={codeTab}
          setCodeTab={setCodeTab}
          sampleEvent={sampleEvent}
          setSampleEvent={setSampleEvent}
          activeCodeSnippet={activeCodeSnippet}
          copiedId={copiedId}
          copyText={copyText}
        />
      </div>

      {/* Test Webhook Delivery Modal */}
      <TestWebhookDialog
        open={Boolean(testWebhookId)}
        onClose={() => setTestWebhookId(null)}
        webhook={currentTestWebhook}
        testEvent={testEvent}
        setTestEvent={setTestEvent}
        testResult={testResult}
        testing={testing}
        onSendTest={handleTest}
      />

      {/* Delete Webhook Confirmation Dialog */}
      <DeleteWebhookDialog
        webhook={webhookToDelete}
        deleting={deleting}
        onClose={() => setWebhookToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

export default ProjectWebhooksCard;
