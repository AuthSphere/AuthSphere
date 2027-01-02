import { AlertCircle, CheckCircle2, RefreshCw, Send, Zap } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AVAILABLE_EVENTS } from "./webhookConstants";

export const TestWebhookDialog = ({
  open,
  onClose,
  webhook,
  testEvent,
  setTestEvent,
  testResult,
  testing,
  onSendTest,
}) => (
  <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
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
          <div className="p-2.5 rounded-lg border border-border bg-(--code-bg) font-mono text-xs text-zinc-200 break-all">
            {webhook?.url || "Unavailable"}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="test-event-select" className="text-xs font-medium">
            Event Type
          </Label>
          <Select value={testEvent} onValueChange={setTestEvent}>
            <SelectTrigger id="test-event-select" className="font-mono text-xs">
              <SelectValue placeholder="Select event to simulate" />
            </SelectTrigger>
            <SelectContent>
              {(webhook?.events || []).map((ev) => {
                const info = AVAILABLE_EVENTS.find((e) => e.id === ev);
                const EvIcon = info?.Icon || Zap;
                return (
                  <SelectItem key={ev} value={ev} className="font-mono text-xs">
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
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {testResult.success ? "Delivery Succeeded" : "Delivery Failed"}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-[11px] wrap-break-word text-zinc-200">
              {testResult.message}
            </p>
            {testResult.details && (
              <pre className="mt-2 p-2.5 rounded bg-(--code-bg) border border-border font-mono text-[11px] text-zinc-300 overflow-x-auto max-h-36">
                {typeof testResult.details === "string"
                  ? testResult.details
                  : JSON.stringify(testResult.details, null, 2)}
              </pre>
            )}
          </div>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Close
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onSendTest}
          disabled={testing}
          className="gap-1.5 font-mono text-xs"
        >
          {testing ? (
            <>
              <RefreshCw
                className="h-3.5 w-3.5 animate-spin"
                aria-hidden="true"
              />
              Sending…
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
);

export const DeleteWebhookDialog = ({
  webhook,
  deleting,
  onClose,
  onConfirm,
}) => (
  <AlertDialog
    open={Boolean(webhook)}
    onOpenChange={(isOpen) => {
      if (!isOpen && !deleting) onClose();
    }}
  >
    <AlertDialogContent className="bg-card border-border">
      <AlertDialogHeader>
        <AlertDialogTitle>Delete webhook endpoint?</AlertDialogTitle>
        <AlertDialogDescription className="space-y-2">
          <span className="block">
            AuthSphere will immediately stop delivering events to:
          </span>
          {webhook?.url && (
            <code className="block rounded bg-(--code-bg) border border-border px-2.5 py-2 font-mono text-xs text-zinc-200 break-all">
              {webhook.url}
            </code>
          )}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
        <AlertDialogAction
          onClick={(e) => {
            e.preventDefault();
            onConfirm();
          }}
          disabled={deleting}
          className="bg-destructive text-white hover:bg-destructive/90"
        >
          {deleting ? "Deleting…" : "Delete Endpoint"}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);
