import React from "react";
import { Globe, AlertTriangle } from "lucide-react";
import DocsCodeBlock from "../DocsCodeBlock";

const Configuration = () => {
  const rateLimitRules = [
    {
      endpoint: "Auth Endpoints (/sdk/login-local, /sdk/register)",
      limit: "20 attempts / 1 hour",
      action: "HTTP 429 Too Many Requests",
      scope: "Per IP address via authLimiter",
    },
    {
      endpoint: "Brute Force Protection",
      limit: "5 failed attempts",
      action: "15-minute lockout (configurable in Project settings)",
      scope: "Per account credential",
    },
    {
      endpoint: "Global API Limiter",
      limit: "100 requests / 15 minutes",
      action: "HTTP 429 Too Many Requests with RateLimit-* headers",
      scope: "Per IP address via globalLimiter",
    },
    {
      endpoint: "POST /sdk/verify-otp",
      limit: "5 attempts per code",
      action: "Invalidates OTP; user must request new code",
      scope: "Per email + transaction ID",
    },
  ];

  return (
    <article className="space-y-8 text-foreground font-sans">
      <div className="border-b border-border pb-4 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Project Configuration &amp; Policies
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
          Configure CORS allowed origins, email verification rules, rate limits,
          and transactional email branding per project.
        </p>
      </div>

      <div className="space-y-8">
        {/* Origin & CORS Policies */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            CORS &amp; Allowed Origins
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Every browser request to the AuthSphere SDK sends an{" "}
            <code>Origin</code> header. Requests from unlisted origins are
            rejected with <code>403 Forbidden</code> (
            <code>ORIGIN_NOT_ALLOWED</code>) before processing credentials.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl border border-border bg-card space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                <Globe className="h-4 w-4" />
                <span>VALID ORIGIN EXAMPLES</span>
              </div>
              <ul className="text-xs font-mono space-y-2 text-muted-foreground">
                <li className="p-2 rounded bg-muted/40 border border-border">
                  <code>https://app.yourdomain.com</code>
                </li>
                <li className="p-2 rounded bg-muted/40 border border-border">
                  <code>http://localhost:5173</code> (Dev only)
                </li>
                <li className="p-2 rounded bg-muted/40 border border-border">
                  <code>capacitor://localhost</code> (Mobile)
                </li>
              </ul>
            </div>

            <div className="p-5 rounded-xl border border-border bg-card space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4" />
                <span>ORIGIN CONSTRAINTS</span>
              </div>
              <ul className="text-xs font-sans space-y-2 text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="font-mono text-[10px] text-muted-foreground mt-0.5">
                    •
                  </span>
                  <span>
                    No trailing slashes: <code>https://example.com/</code> will
                    fail matching.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono text-[10px] text-muted-foreground mt-0.5">
                    •
                  </span>
                  <span>
                    No wildcards (<code>*</code>) allowed in production
                    projects.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono text-[10px] text-muted-foreground mt-0.5">
                    •
                  </span>
                  <span>
                    Ports must be explicitly included for non-standard ports
                    (e.g. <code>:3000</code>).
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Strict Verification Policy */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Required Email Verification
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Under <strong>Policies</strong> in project settings, you can require
            verified email ownership before issuing session tokens.
          </p>

          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-foreground">
                Policy Behavior: strictVerification = true
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                ENFORCED
              </span>
            </div>
            <p className="text-xs text-muted-foreground font-sans leading-relaxed">
              When a user submits credentials via <code>loginLocal()</code>,
              AuthSphere checks the user's email verification status in the
              database. If <code>is_verified: false</code>, the server halts
              execution and responds with:
            </p>
            <DocsCodeBlock
              id="strict-verif-response"
              code={`// HTTP 403 Forbidden
{
  "success": false,
  "error_code": "EMAIL_NOT_VERIFIED",
  "message": "User email address is not verified. Complete OTP verification.",
  "sdk_request": "as_req_99f2b8a71c..."
}`}
              language="json"
            />
          </div>
        </section>

        {/* Rate Limiting */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Rate Limiting &amp; Lockout Thresholds
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            AuthSphere enforces express-rate-limit middleware with standard{" "}
            <code>RateLimit-*</code> headers and project-level lockout
            thresholds, returning <code>429 Too Many Requests</code> when limits
            are exceeded:
          </p>

          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-2.5 border-b border-border bg-muted/40 text-[11px] font-mono text-muted-foreground font-semibold uppercase tracking-wider flex items-center justify-between">
              <span>ENDPOINT</span>
              <span>THRESHOLD &amp; ENFORCEMENT</span>
            </div>
            <div className="divide-y divide-border">
              {rateLimitRules.map((rule, idx) => (
                <div
                  key={idx}
                  className="px-5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs font-mono"
                >
                  <div className="space-y-0.5">
                    <span className="font-bold text-foreground">
                      {rule.endpoint}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      Scope: {rule.scope}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {rule.limit}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {rule.action}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Brand & Template Configuration */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Transactional Email Branding
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Customize outbound OTP verification emails in the{" "}
            <strong>Email Customization</strong> tab of your project settings:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-border bg-card space-y-1.5">
              <p className="text-xs font-semibold text-foreground">
                Primary Accent Color
              </p>
              <p className="text-xs text-muted-foreground font-sans leading-relaxed">
                Controls the color of verification action buttons, OTP code
                styling, and email header accents.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card space-y-1.5">
              <p className="text-xs font-semibold text-foreground">Logo URL</p>
              <p className="text-xs text-muted-foreground font-sans leading-relaxed">
                HTTPS URL to your SVG or PNG logo, displayed in the header of
                verification emails.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card space-y-1.5">
              <p className="text-xs font-semibold text-foreground">
                Support &amp; Legal Links
              </p>
              <p className="text-xs text-muted-foreground font-sans leading-relaxed">
                Configurable Privacy Policy and Support URLs included in the
                email footer.
              </p>
            </div>
          </div>
        </section>
      </div>
    </article>
  );
};

export default Configuration;
