import React from "react";
import DocsCodeBlock from "../DocsCodeBlock";

const ErrorHandling = () => {
  const errorCatalog = [
    {
      code: "INVALID_CREDENTIALS",
      status: "401 Unauthorized",
      cause:
        "Supplied email or password does not match Bcrypt hashed credentials.",
      recovery: "Prompt user to re-enter password or initiate password reset.",
    },
    {
      code: "EMAIL_NOT_VERIFIED",
      status: "403 Forbidden",
      cause:
        "Project enforces strict verification and user has not verified email.",
      recovery:
        "Redirect user to /verify with email and sdk_request transaction ID.",
    },
    {
      code: "USER_ALREADY_EXISTS",
      status: "409 Conflict",
      cause:
        "Registration attempted with an email already bound to an identity.",
      recovery: "Advise user to log in or use forgot password flow.",
    },
    {
      code: "INVALID_OTP",
      status: "400 Bad Request",
      cause: "The 6-digit verification code is incorrect.",
      recovery:
        "Allow user to re-enter code (up to 5 attempts before invalidation).",
    },
    {
      code: "OTP_EXPIRED",
      status: "410 Gone",
      cause: "Verification code exceeded the 10-minute validity window.",
      recovery:
        "Trigger resend OTP endpoint to dispatch a fresh verification code.",
    },
    {
      code: "ORIGIN_NOT_ALLOWED",
      status: "403 Forbidden",
      cause: "HTTP Origin header does not match project's CORS whitelist.",
      recovery: "Add domain to Allowed Origins in AuthSphere dashboard.",
    },
    {
      code: "TOKEN_EXPIRED",
      status: "401 Unauthorized",
      cause:
        "HS256 access token has passed its 15-minute expiration timestamp.",
      recovery: "Call AuthSphere.refreshToken() to mint a new access token.",
    },
    {
      code: "TOKEN_REVOKED",
      status: "401 Unauthorized",
      cause:
        "Refresh token was invalidated in the database by user logout or admin revocation.",
      recovery: "Clear local session storage and redirect user to /login.",
    },
    {
      code: "RATE_LIMIT_EXCEEDED",
      status: "429 Too Many Requests",
      cause:
        "Request rate exceeded sliding window limit for IP address or token.",
      recovery:
        "Inspect Retry-After header and display backoff countdown timer.",
    },
  ];

  return (
    <article className="space-y-8 text-foreground font-sans">
      <div className="border-b border-border pb-4 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Error Codes &amp; Handling
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
          Consistent JSON error schemas, HTTP status mappings, and client
          recovery patterns.
        </p>
      </div>

      <div className="space-y-8">
        {/* Error Contract */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Error Response Shape
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Every error response returns a structured JSON payload so clients
            can handle cases using <code>error_code</code> instead of matching
            free-form messages:
          </p>

          <DocsCodeBlock
            id="error-schema"
            code={`{
  "success": false,
  "error_code": "EMAIL_NOT_VERIFIED",
  "message": "User email address is not verified. Complete OTP verification.",
  "status": 403,
  "sdk_request": "as_req_88f910ab3c...",
  "timestamp": "2026-11-07T11:45:00.000Z"
}`}
            language="json"
          />
        </section>

        {/* Error Code Catalog */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Error Code Reference
          </h2>

          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-2.5 border-b border-border bg-muted/40 text-[11px] font-mono text-muted-foreground font-semibold uppercase tracking-wider flex items-center justify-between">
              <span>ERROR CODE &amp; STATUS</span>
              <span>CAUSE &amp; RECOVERY STRATEGY</span>
            </div>
            <div className="divide-y divide-border">
              {errorCatalog.map((err, idx) => (
                <div
                  key={idx}
                  className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4 text-xs font-mono"
                >
                  <div className="space-y-1">
                    <span className="font-bold text-foreground block">
                      {err.code}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      HTTP {err.status}
                    </span>
                  </div>
                  <div className="space-y-1 md:max-w-md text-left md:text-right font-sans">
                    <p className="text-muted-foreground text-xs">{err.cause}</p>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono">
                      ↳ {err.recovery}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Client Catch Implementation */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Client Error Handling Example
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Example showing how to handle verification challenges, invalid
            credentials, and rate limits in client code:
          </p>

          <DocsCodeBlock
            id="error-catch-code"
            code={`import { AuthSphere, AuthError } from '@authsphere/sdk';

async function handleLogin(email, password) {
  try {
    const { user, tokens } = await AuthSphere.loginLocal({ email, password });
    console.log('Logged in as:', user.email);
    window.location.href = '/dashboard';
  } catch (err) {
    if (err instanceof AuthError) {
      switch (err.code) {
        case 'EMAIL_NOT_VERIFIED':
          // Pass the transaction ID to the verification page
          window.location.href = \`/verify?email=\${encodeURIComponent(email)}&sdk_request=\${encodeURIComponent(err.sdk_request || '')}\`;
          break;

        case 'INVALID_CREDENTIALS':
          setErrorMessage('Invalid email or password. Please verify your credentials.');
          break;

        case 'RATE_LIMIT_EXCEEDED':
          setErrorMessage('Too many attempts. Please wait 60 seconds before retrying.');
          break;

        default:
          setErrorMessage(err.message || 'An unexpected authentication error occurred.');
      }
    } else {
      console.error('Network or gateway failure:', err);
      setErrorMessage('Unable to reach authentication server. Check your connection.');
    }
  }
}`}
            language="javascript"
          />
        </section>
      </div>
    </article>
  );
};

export default ErrorHandling;
