import React, { useState } from "react";
import { CheckCircle2, Copy } from "lucide-react";

const DocsCodeBlock = ({ code, language = "bash" }) => {
  const [copied, setCopied] = useState(false);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable (e.g. insecure context or denied permission)
    }
  };

  return (
    <div className="relative group my-4">
      <div className="absolute left-4 -top-2.5 px-2 py-0.5 bg-card rounded text-xs font-mono text-muted-foreground border shadow-sm z-10">
        {language}
      </div>
      <div className="absolute right-3 top-3 z-20 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={copyCode}
          aria-label={copied ? "Code copied" : "Copy code"}
          className="p-1.5 bg-muted hover:bg-muted/80 rounded text-muted-foreground border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {copied ? (
            <CheckCircle2 size={14} className="text-emerald-500" />
          ) : (
            <Copy size={14} />
          )}
        </button>
      </div>
      <pre className="bg-zinc-950 dark:bg-zinc-900 rounded-lg p-5 pt-8 overflow-x-auto border border-zinc-800 shadow-sm">
        <code className="text-sm font-mono leading-relaxed text-zinc-50">
          {code}
        </code>
      </pre>
    </div>
  );
};

export default DocsCodeBlock;
