import { Check, Code2, Copy, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AVAILABLE_EVENTS, DELIVERY_HEADERS } from "./webhookConstants";

export const WebhookContractPanel = ({
  codeTab,
  setCodeTab,
  sampleEvent,
  setSampleEvent,
  activeCodeSnippet,
  copiedId,
  copyText,
}) => (
  <div className="lg:col-span-5 space-y-6">
    {/* Runtime Delivery & Security Contract */}
    <div className="border border-border bg-card rounded-xl overflow-hidden shadow-xs">
      <div className="bg-muted/50 border-b border-border px-4 py-3 flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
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
        <div className="rounded-lg border border-border bg-(--code-bg) divide-y divide-(--code-divider)">
          {DELIVERY_HEADERS.map((header) => (
            <div
              key={header.name}
              className="px-3 py-2 flex items-center justify-between gap-2 text-[11px] font-mono"
            >
              <span className={`${header.color} truncate`}>{header.name}</span>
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
                  className="text-zinc-400 hover:text-zinc-100 p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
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

      <div className="relative bg-(--code-bg)">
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
          className="absolute top-2.5 right-2.5 h-7 gap-1 font-mono text-[10px] bg-(--code-surface) border-(--code-border) text-zinc-200 hover:bg-white/10"
        >
          {copiedId === `snippet-${codeTab}` ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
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
);

export default WebhookContractPanel;
