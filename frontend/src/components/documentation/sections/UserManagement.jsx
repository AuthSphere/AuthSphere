import React from "react";
import DocsCodeBlock from "../DocsCodeBlock";

const UserManagement = () => {
  const lifecycleStates = [
    {
      state: "PENDING_VERIFICATION",
      badgeColor:
        "text-amber-600 dark:text-amber-400 border-amber-500/20 bg-amber-500/10",
      description:
        "User registered via email/password but has not cleared the 6-digit OTP challenge.",
      canMintTokens: "No (403 EMAIL_NOT_VERIFIED)",
      action: "Resend verification OTP or manually mark verified in dashboard.",
    },
    {
      state: "ACTIVE",
      badgeColor:
        "text-emerald-600 dark:text-emerald-400 border-emerald-500/20 bg-emerald-500/10",
      description:
        "Identity verified. Can authenticate, initiate OAuth flows, and mint HS256 JWTs.",
      canMintTokens: "Yes (15-min JWT + 7-day Refresh)",
      action: "Standard user operations and session rotation.",
    },
    {
      state: "BANNED",
      badgeColor:
        "text-red-600 dark:text-red-400 border-red-500/20 bg-red-500/10",
      description:
        "Administratively suspended due to malicious activity, abuse, or security request.",
      canMintTokens: "Hard Block (403 USER_BANNED)",
      action: "All active database sessions are immediately invalidated.",
    },
  ];

  return (
    <article className="space-y-8 text-foreground font-sans">
      <div className="border-b border-border pb-4 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          User Management &amp; Access Control
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
          Manage user verification status, active session revocation, and
          administrative account blocks per project.
        </p>
      </div>

      <div className="space-y-8">
        {/* User Lifecycle States */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Account States
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Every project user is in one of three states controlling whether new
            tokens can be issued:
          </p>

          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-2.5 border-b border-border bg-muted/40 text-[11px] font-mono text-muted-foreground font-semibold uppercase tracking-wider flex items-center justify-between">
              <span>STATE &amp; STATUS</span>
              <span>TOKEN ISSUANCE &amp; ACTIONS</span>
            </div>
            <div className="divide-y divide-border">
              {lifecycleStates.map((item, idx) => (
                <div
                  key={idx}
                  className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4 text-xs font-mono"
                >
                  <div className="space-y-1.5 max-w-md">
                    <span
                      className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${item.badgeColor}`}
                    >
                      {item.state}
                    </span>
                    <p className="text-xs font-sans text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <div className="space-y-1 text-left md:text-right">
                    <div className="text-foreground font-bold">
                      {item.canMintTokens}
                    </div>
                    <p className="text-[11px] text-muted-foreground font-sans">
                      {item.action}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Immediate Invalidation */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            How Session Revocation Works
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            When an administrator suspends a user (<code>BANNED</code>) or
            clicks &ldquo;Revoke All Sessions&rdquo;, the following steps run:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-border bg-card space-y-2">
              <div className="text-xs font-semibold text-foreground">
                1. Database Revocation
              </div>
              <p className="text-xs text-muted-foreground font-sans leading-relaxed">
                All sessions mapped to the user in MongoDB are immediately
                invalidated and removed.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card space-y-2">
              <div className="text-xs font-semibold text-foreground">
                2. Refresh Blocking
              </div>
              <p className="text-xs text-muted-foreground font-sans leading-relaxed">
                Subsequent requests to <code>/sdk/refresh</code> fail with{" "}
                <code>TOKEN_REVOKED</code>, preventing new access tokens.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card space-y-2">
              <div className="text-xs font-semibold text-foreground">
                3. Audit Log Entry
              </div>
              <p className="text-xs text-muted-foreground font-sans leading-relaxed">
                An audit log entry is saved with the admin ID, user ID, and
                revocation timestamp.
              </p>
            </div>
          </div>
        </section>

        {/* Admin API (Server-to-Server) */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Backend Administrative API
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            For backend scripts, migrations, or support tooling, call the
            server-side REST API using your project&apos;s{" "}
            <strong>Secret Key</strong> (never expose this in browser code):
          </p>

          <DocsCodeBlock
            id="admin-user-ban"
            code={`// Example: Suspending a compromised user from your Node.js backend
const response = await fetch('https://api.authsphere.io/api/v1/admin/users/usr_88a91c/status', {
  method: 'PATCH',
  headers: {
    'Authorization': \`Bearer \${process.env.AUTHSPHERE_SECRET_KEY}\`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    status: 'banned',
    reason: 'Security team: credential stuffing anomaly detected'
  })
});

const data = await response.json();
console.log('Revocation confirmed:', data.revokedSessionsCount);`}
            language="javascript"
          />
        </section>
      </div>
    </article>
  );
};

export default UserManagement;
