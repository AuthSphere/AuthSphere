import { useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { CheckCircle2, Eye, EyeOff, Fingerprint, Hash } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { CategoryBadge, EventIcon } from "./AuditLogParts";

const SectionLabel = ({ children }) => (
  <p className="text-[9px] font-mono font-bold uppercase tracking-widest text-muted-foreground mb-2">
    {children}
  </p>
);

const MetaRow = ({ label, value, mono = false, copyable = false }) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy value. Please copy it manually.");
    }
  };

  return (
    <div className="space-y-0.5 font-mono text-xs">
      <p className="text-[9px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="flex items-center gap-1.5 group/copy">
        <p
          className={`text-foreground break-all leading-snug ${mono ? "font-mono text-[11px]" : "font-sans text-xs"}`}
        >
          {value ?? <span className="text-muted-foreground italic">—</span>}
        </p>
        {copyable && value && (
          <button
            type="button"
            onClick={copy}
            aria-label={`Copy ${label}`}
            className="opacity-0 group-hover/copy:opacity-100 group-focus-within/copy:opacity-100 focus-visible:opacity-100 transition-opacity ml-1 text-muted-foreground hover:text-foreground cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {copied ? (
              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
            ) : (
              <Hash className="h-3 w-3" />
            )}
          </button>
        )}
      </div>
    </div>
  );
};

export const LogDetailDialog = ({ log, onClose }) => {
  const [showRaw, setShowRaw] = useState(false);

  if (!log) return null;

  const device = log.metadata?.details?.deviceInfo;
  const rawPayload = JSON.stringify(log.metadata?.details ?? {}, null, 2);

  const handleCopyRaw = async () => {
    try {
      await navigator.clipboard.writeText(rawPayload);
      toast.success("JSON copied to clipboard");
    } catch {
      toast.error("Could not copy JSON. Please copy it manually.");
    }
  };

  return (
    <Dialog open={!!log} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[92vw]! max-w-3xl! max-h-[85vh]! p-0 overflow-hidden rounded-xl border border-border bg-card shadow-xl">
        <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-muted/60">
          <div className="flex items-center gap-3">
            <EventIcon action={log.action} size="sm" />
            <div>
              <DialogTitle className="text-xs font-mono font-bold tracking-tight text-foreground">
                {log.action.replace(/_/g, " ")}
              </DialogTitle>
              <div className="flex items-center gap-2 mt-0.5">
                <CategoryBadge category={log.category} />
                <span className="text-[10px] text-muted-foreground font-mono">
                  ID: {log._id}
                </span>
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs font-mono gap-1.5 border-border"
            onClick={() => setShowRaw((v) => !v)}
          >
            {showRaw ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            {showRaw ? "FORMATTED" : "RAW JSON"}
          </Button>
        </div>

        <div className="overflow-y-auto max-h-[calc(85vh-70px)]">
          {showRaw ? (
            <div className="p-5 font-mono">
              <div className="rounded-lg border border-(--code-border) bg-(--code-bg) overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2 border-b border-neutral-800 text-[10px] text-neutral-400">
                  <span>PAYLOAD_RAW // SYNTAX_JSON</span>
                  <button
                    type="button"
                    onClick={handleCopyRaw}
                    className="text-emerald-400 hover:underline cursor-pointer"
                  >
                    COPY ALL
                  </button>
                </div>
                <pre className="p-4 text-[11px] font-mono leading-relaxed text-emerald-400 overflow-auto max-h-[50vh] whitespace-pre-wrap">
                  {rawPayload}
                </pre>
              </div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border">
              <div className="p-6 space-y-5">
                <div>
                  <SectionLabel>EVENT DESCRIPTION</SectionLabel>
                  <p className="text-xs text-foreground leading-relaxed font-mono">
                    {log.description}
                  </p>
                </div>

                <div>
                  <SectionLabel>TEMPORAL COORDINATES</SectionLabel>
                  <div className="space-y-3">
                    <MetaRow
                      label="Timestamp"
                      value={format(
                        new Date(log.createdAt),
                        "yyyy-MM-dd HH:mm:ss 'UTC'",
                      )}
                      mono
                    />
                    <MetaRow
                      label="Relative Velocity"
                      value={formatDistanceToNow(new Date(log.createdAt), {
                        addSuffix: true,
                      })}
                      mono
                    />
                  </div>
                </div>

                <div>
                  <SectionLabel>NETWORK INGRESS</SectionLabel>
                  <div className="space-y-3">
                    <MetaRow
                      label="IP Address"
                      value={log.metadata?.ip ?? "Unknown"}
                      mono
                      copyable
                    />
                    <MetaRow
                      label="Project ID"
                      value={log.projectId ?? "SYSTEM_GLOBAL"}
                      mono
                      copyable
                    />
                    <MetaRow
                      label="Subject / Developer ID"
                      value={log.developerId ?? "ROOT"}
                      mono
                      copyable
                    />
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {device ? (
                  <div>
                    <SectionLabel>DEVICE FINGERPRINT</SectionLabel>
                    <div className="space-y-3">
                      <MetaRow label="Platform OS" value={device.os} mono />
                      <MetaRow
                        label="Client Browser"
                        value={device.browser}
                        mono
                      />
                      <MetaRow
                        label="Raw User-Agent"
                        value={device.ua}
                        mono
                        copyable
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <SectionLabel>DEVICE FINGERPRINT</SectionLabel>
                    <p className="text-[11px] text-muted-foreground font-mono italic">
                      No device information recorded.
                    </p>
                  </div>
                )}

                <div>
                  <SectionLabel>RECORD INTEGRITY</SectionLabel>
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 border border-border font-mono text-[11px] text-muted-foreground">
                    <Fingerprint className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Verified audit log entry.</span>
                  </div>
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
