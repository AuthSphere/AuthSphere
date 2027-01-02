import React from "react";
import AuthSphereLogo from "@/components/common/AuthSphereLogo";

const PROTOCOL_STEPS = [
  {
    step: "1",
    label: "Authorization Request",
    detail:
      "SDK generates a S256 PKCE code challenge and random CSRF state nonce.",
    tag: "PKCE S256",
  },
  {
    step: "2",
    label: "Provider Verification",
    detail:
      "Users authenticate via Google, GitHub, Discord, or email + bcrypt credentials.",
    tag: "OAuth 2.0 / OTP",
  },
  {
    step: "3",
    label: "Token Issuance",
    detail:
      "AuthSphere issues a signed HS256 JWT (15m) paired with a 40-byte refresh token.",
    tag: "RFC 7519",
  },
  {
    step: "4",
    label: "Session Lifecycle",
    detail:
      "Single-use token rotation in MongoDB with real-time revocation across active clients.",
    tag: "WebSocket",
  },
];

export default function CommunityTopology() {
  return (
    <div className="absolute inset-0 w-full h-full flex items-center justify-center overflow-hidden bg-background dark:bg-[#080909] text-foreground select-none isolate transition-colors duration-300">
      {/* Subtle architectural Cartesian grid */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <pattern
            id="loginCartesianGrid"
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
        <rect width="100%" height="100%" fill="url(#loginCartesianGrid)" />
      </svg>

      {/* Top-left brand lockup */}
      <div className="absolute top-8 left-8 sm:top-12 sm:left-14 flex items-center gap-3 z-20">
        <AuthSphereLogo className="w-8 h-8 object-contain" />
        <span className="font-semibold text-[17px] tracking-tight text-foreground font-sans">
          AuthSphere
        </span>
      </div>

      {/* Main content container */}
      <div className="relative z-10 w-full max-w-xl px-10 xl:px-14 space-y-8">
        <div className="space-y-2.5">
          <h2 className="text-2xl xl:text-[26px] font-semibold tracking-tight text-foreground leading-snug">
            Standard authentication flows, ready out of the box.
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Every sign-in goes through project-isolated verification with PKCE
            challenge validation, hashed token storage, and per-session control.
          </p>
        </div>

        {/* Protocol Flow Architecture */}
        <div className="rounded-xl border border-border bg-card/90 shadow-xs overflow-hidden divide-y divide-border">
          {PROTOCOL_STEPS.map((item) => (
            <div
              key={item.step}
              className="px-5 py-4 flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span className="h-6 w-6 rounded-md bg-muted border border-border font-mono text-xs font-semibold text-foreground flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {item.step}
                </span>
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-medium text-foreground">
                    {item.label}
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-muted border border-border font-mono text-[11px] text-muted-foreground shrink-0">
                {item.tag}
              </span>
            </div>
          ))}
        </div>

        {/* Concrete Spec Summary */}
        <div className="grid grid-cols-3 gap-4 pt-2 border-t border-border font-mono text-xs">
          <div>
            <div className="text-[11px] text-muted-foreground">
              ACCESS TOKEN
            </div>
            <div className="font-semibold text-foreground mt-0.5">
              HS256 JWT
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">STORAGE</div>
            <div className="font-semibold text-foreground mt-0.5">
              MongoDB TTL
            </div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">PASSWORDS</div>
            <div className="font-semibold text-foreground mt-0.5">
              Bcrypt + HIBP
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
