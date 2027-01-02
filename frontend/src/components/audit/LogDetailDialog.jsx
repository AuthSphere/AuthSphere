import { useState } from "react";
import { format, formatDistanceToNow, isValid } from "date-fns";
import { Check, Code2, Copy, FileText, Info } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { formatActionLabel, normalizeIp } from "./auditConstants";
import { CategoryBadge, EventIcon } from "./AuditLogParts";

const SectionLabel = ({ children }) => (
  <h3 className="text-xs font-semibold text-foreground mb-2.5">{children}</h3>
);

const MetaRow = ({ label, value, mono = false, copyable = false }) => {
  const [copied, setCopied] = useState(false);
  const hasValue = value !== null && value !== undefined && value !== "";

  const copy = async () => {
    if (!hasValue) return;
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy value");
    }
  };

  return (
    <div className="py-2 flex items-start justify-between gap-4 text-xs">
      <dt className="text-muted-foreground shrink-0">{label}</dt>
      <dd className="flex items-center gap-1.5 text-right min-w-0">
        <span
          className={`text-foreground break-all ${mono ? "font-mono tabular-nums" : "font-sans"}`}
        >
          {hasValue ? value : <span className="text-muted-foreground">—</span>}
        </span>
        {copyable && hasValue && (
          <button
            type="button"
            onClick={copy}
            aria-label={`Copy ${label}`}
            className="text-muted-foreground hover:text-foreground transition-colors p-0.5 rounded shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </dd>
    </div>
  );
};

export const LogDetailDialog = ({ log, onClose }) => {
  const [showRaw, setShowRaw] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  if (!log) return null;

  const created = log.createdAt ? new Date(log.createdAt) : null;
  const validDate = created && isValid(created);
  const device = log.metadata?.details?.deviceInfo;
  const ip = normalizeIp(log.metadata?.ip);
  const rawPayload = JSON.stringify(log, null, 2);

  const extraDetails = Object.entries(log.metadata?.details ?? {}).filter(
    ([key]) => key !== "deviceInfo",
  );

  const handleCopyRaw = async () => {
    try {
      await navigator.clipboard.writeText(rawPayload);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1600);
    } catch {
      toast.error("Could not copy JSON");
    }
  };

  return (
    <Dialog open={Boolean(log)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[92vw]! max-w-3xl! max-h-[85vh]! p-0 overflow-hidden rounded-xl border border-border bg-card shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-border bg-muted/45 pr-12">
          <div className="flex items-center gap-3 min-w-0">
            <EventIcon action={log.action} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-sm sm:text-base font-semibold text-foreground truncate">
                  {formatActionLabel(log.action)}
                </DialogTitle>
                <CategoryBadge category={log.category} />
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs font-mono text-muted-foreground">
                <span>{log.action}</span>
                {log._id && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">ID {log._id}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs font-medium gap-1.5 border-border cursor-pointer"
            onClick={() => setShowRaw((v) => !v)}
          >
            {showRaw ? (
              <>
                <FileText className="h-3.5 w-3.5" />
                <span>Formatted</span>
              </>
            ) : (
              <>
                <Code2 className="h-3.5 w-3.5" />
                <span>Raw JSON</span>
              </>
            )}
          </Button>
        </div>

        <div className="overflow-y-auto max-h-[calc(85vh-82px)]">
          {showRaw ? (
            <div className="p-5">
              <div className="rounded-lg border border-(--code-border) bg-(--code-bg) overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-neutral-800 text-xs font-mono text-neutral-400">
                  <span>Event JSON</span>
                  <button
                    type="button"
                    onClick={handleCopyRaw}
                    className="inline-flex items-center gap-1.5 text-neutral-300 hover:text-white cursor-pointer"
                  >
                    {copiedJson ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-4 text-xs font-mono leading-relaxed text-neutral-200 overflow-auto max-h-[52vh] whitespace-pre-wrap">
                  {rawPayload}
                </pre>
              </div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border">
              <div className="p-6 space-y-6">
                <div>
                  <SectionLabel>Event Summary</SectionLabel>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {log.description}
                  </p>
                </div>

                <div>
                  <SectionLabel>Timestamps</SectionLabel>
                  <dl className="divide-y divide-border border-t border-border">
                    <MetaRow
                      label="Recorded"
                      value={
                        validDate
                          ? format(created, "yyyy-MM-dd HH:mm:ss 'UTC'")
                          : "—"
                      }
                      mono
                    />
                    <MetaRow
                      label="Relative"
                      value={
                        validDate
                          ? formatDistanceToNow(created, { addSuffix: true })
                          : "—"
                      }
                    />
                  </dl>
                </div>

                <div>
                  <SectionLabel>Network &amp; Scope</SectionLabel>
                  <dl className="divide-y divide-border border-t border-border">
                    <MetaRow label="IP address" value={ip} mono copyable />
                    <MetaRow
                      label="Project ID"
                      value={log.projectId}
                      mono
                      copyable={Boolean(log.projectId)}
                    />
                    <MetaRow
                      label="Actor"
                      value={
                        log.actor?.name
                          ? `${log.actor.name} (${log.actor.type || "developer"})`
                          : log.actor?.type || null
                      }
                    />
                    <MetaRow
                      label="Resource ID"
                      value={log.metadata?.resourceId}
                      mono
                      copyable={Boolean(log.metadata?.resourceId)}
                    />
                  </dl>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div>
                  <SectionLabel>Client Environment</SectionLabel>
                  {device || log.metadata?.userAgent ? (
                    <dl className="divide-y divide-border border-t border-border">
                      <MetaRow label="OS" value={device?.os} />
                      <MetaRow label="Browser" value={device?.browser} />
                      <MetaRow label="Device" value={device?.device} />
                      <MetaRow
                        label="User-Agent"
                        value={log.metadata?.userAgent}
                        mono
                        copyable={Boolean(log.metadata?.userAgent)}
                      />
                    </dl>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No client device details captured for this event.
                    </p>
                  )}
                </div>

                {extraDetails.length > 0 && (
                  <div>
                    <SectionLabel>Additional Context</SectionLabel>
                    <dl className="divide-y divide-border border-t border-border">
                      {extraDetails.map(([key, val]) => (
                        <MetaRow
                          key={key}
                          label={key}
                          value={
                            typeof val === "object"
                              ? JSON.stringify(val)
                              : String(val)
                          }
                          mono
                        />
                      ))}
                    </dl>
                  </div>
                )}

                <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-muted/45 border border-border text-xs text-muted-foreground">
                  <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  <span>
                    Stored with timestamp, actor metadata, and request context
                    for workspace audit review.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default LogDetailDialog;
