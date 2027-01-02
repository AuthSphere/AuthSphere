import { Check, Copy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CATEGORY_BADGES } from "./eventStreamUtils";

export const EventPayloadDialog = ({ event, onClose, copiedId, onCopy }) => (
  <Dialog
    open={Boolean(event)}
    onOpenChange={(open) => {
      if (!open) onClose();
    }}
  >
    <DialogContent className="sm:max-w-xl bg-card border-border">
      {event && (
        <>
          <DialogHeader>
            <div className="flex items-center gap-2 pr-6">
              <Badge
                variant="outline"
                className={CATEGORY_BADGES[event.type] || CATEGORY_BADGES.SYS}
              >
                {event.type}
              </Badge>
              <DialogTitle className="font-mono text-base">
                {event.eventName}
              </DialogTitle>
            </div>
            <DialogDescription className="font-mono text-xs pt-1">
              {event.timestamp} • {event.summary}
            </DialogDescription>
          </DialogHeader>

          {event.meta?.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {event.meta.map((entry) => (
                <div
                  key={entry.key}
                  className="rounded-lg border border-border bg-muted/40 px-3 py-2 min-w-0"
                >
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {entry.key}
                  </div>
                  <div className="font-mono text-xs text-foreground break-all mt-0.5">
                    {entry.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Raw WebSocket Payload
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  onCopy(
                    JSON.stringify(event.payload, null, 2),
                    "dialog-json",
                    "Copied event payload JSON",
                  )
                }
                className="h-7 gap-1.5 font-mono text-[11px]"
              >
                {copiedId === "dialog-json" ? (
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
                    Copy JSON
                  </>
                )}
              </Button>
            </div>
            <pre className="rounded-lg border border-border bg-(--code-bg) p-3.5 font-mono text-xs text-zinc-200 overflow-x-auto max-h-72">
              {JSON.stringify(event.payload, null, 2)}
            </pre>
          </div>
        </>
      )}
    </DialogContent>
  </Dialog>
);
