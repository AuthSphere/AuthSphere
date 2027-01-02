import React from "react";
import AuthSphereLogo from "@/components/common/AuthSphereLogo";

const SECURITY_DEFAULTS = [
  {
    name: "Multi-Tenant Project Keys",
    detail:
      "Scoped public/private keys, allowed origins, and OAuth redirect allowlists per project.",
  },
  {
    name: "Password & Breach Checks",
    detail:
      "10-round bcrypt hashing with HaveIBeenPwned k-anonymity range verification.",
  },
  {
    name: "Signed Webhooks & Audit Logs",
    detail:
      "Outbound events signed with project HMAC-SHA256 secrets plus private-IP SSRF guards.",
  },
];

export const ArchitectureSpecification = ({ className = "" }) => {
  return (
    <div
      className={`absolute inset-0 w-full h-full flex items-center justify-center overflow-hidden bg-background dark:bg-[#080909] text-foreground select-none isolate transition-colors duration-300 ${className}`}
    >
      {/* Subtle architectural Cartesian grid */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <pattern
            id="registerCartesianGrid"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 48 0 L 0 0 0 48"
              fill="none"
              stroke="currentColor"
              className="text-neutral-900/10 dark:text-white/5"
              strokeWidth="0.75"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#registerCartesianGrid)" />
      </svg>

      {/* Top-left brand lockup */}
      <div className="hidden lg:flex items-center gap-3 absolute top-10 left-12 z-20">
        <AuthSphereLogo className="w-8 h-8 object-contain" />
        <span className="font-semibold text-[17px] tracking-tight text-foreground font-sans">
          AuthSphere
        </span>
      </div>

      {/* Main content container */}
      <div className="relative z-10 w-full max-w-xl px-10 xl:px-14 space-y-7">
        <div className="space-y-2.5">
          <h2 className="text-2xl xl:text-[26px] font-semibold tracking-tight text-foreground leading-snug">
            Self-hostable auth infrastructure with full project isolation.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Create projects for web and mobile applications, configure OAuth
            providers and email templates, and integrate with a lightweight
            TypeScript SDK.
          </p>
        </div>

        {/* Code snippet card */}
        <div className="rounded-xl border border-(--code-border) bg-(--code-bg) text-neutral-200 overflow-hidden shadow-sm">
          <div className="px-4 py-2.5 border-b border-neutral-800 flex items-center justify-between text-xs font-mono text-neutral-400">
            <span>src/auth.ts</span>
            <span>@authsphere/sdk</span>
          </div>
          <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto text-neutral-300 select-text">
            <code>{`import AuthSphere from "@authsphere/sdk";

AuthSphere.initAuth({
  publicKey: "YOUR_PROJECT_PUBLIC_KEY",
  projectId: "YOUR_PROJECT_ID",
  redirectUri: window.location.origin + "/callback",
});

// Start OAuth 2.0 + PKCE login
AuthSphere.redirectToLogin("github");`}</code>
          </pre>
        </div>

        {/* Security Defaults */}
        <div className="grid grid-cols-1 gap-3">
          {SECURITY_DEFAULTS.map((item) => (
            <div
              key={item.name}
              className="rounded-lg border border-border bg-card/85 px-4 py-3 shadow-2xs"
            >
              <div className="text-xs font-semibold text-foreground">
                {item.name}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ArchitectureSpecification;
