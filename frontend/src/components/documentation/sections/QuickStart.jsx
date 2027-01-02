import React from "react";
import DocsCodeBlock from "../DocsCodeBlock";

const QuickStart = ({ publicKey, projectId }) => {
  return (
    <article className="space-y-8 text-foreground font-sans">
      <div className="border-b border-border pb-4 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Quick Start
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
          Integrate AuthSphere into your web application, configure allowed
          origins, and start authenticating users with PKCE S256 in four steps.
        </p>
      </div>

      <div className="space-y-8">
        {/* Step 1: Install SDK */}
        <section className="space-y-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
            <span className="w-5 h-5 rounded border border-border bg-muted flex items-center justify-center font-mono text-xs tabular-nums">
              1
            </span>
            <span>Install the Client SDK</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Install the JavaScript SDK with your package manager:
          </p>
          <DocsCodeBlock
            id="install-cmd"
            code="npm install @authsphere/sdk"
            language="bash"
          />
        </section>

        {/* Step 2: Configure Origin in Dashboard */}
        <section className="space-y-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
            <span className="w-5 h-5 rounded border border-border bg-muted flex items-center justify-center font-mono text-xs tabular-nums">
              2
            </span>
            <span>Add Allowed Frontend Origins</span>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            AuthSphere validates request origins against your project&apos;s
            CORS allowlist. Add your local dev server and production domain in
            project settings:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
            <div className="p-3 rounded-lg border border-border bg-muted/30">
              <span className="text-[10px] text-muted-foreground block mb-1 uppercase">
                LOCAL DEVELOPMENT
              </span>
              <code className="text-emerald-600 dark:text-emerald-400">
                http://localhost:5173
              </code>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/30">
              <span className="text-[10px] text-muted-foreground block mb-1 uppercase">
                PRODUCTION DOMAIN
              </span>
              <code className="text-emerald-600 dark:text-emerald-400">
                https://app.yourdomain.com
              </code>
            </div>
          </div>
        </section>

        {/* Step 3: Initialize the SDK */}
        <section className="space-y-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
            <span className="w-5 h-5 rounded border border-border bg-muted flex items-center justify-center font-mono text-xs tabular-nums">
              3
            </span>
            <span>Initialize the SDK</span>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Call <code>initAuth()</code> once at your application entrypoint
            (e.g. <code>main.jsx</code> or <code>App.jsx</code>):
          </p>
          <DocsCodeBlock
            id="quickstart-init"
            code={`import AuthSphere from '@authsphere/sdk';

AuthSphere.initAuth({
  publicKey: '${publicKey || "as_pub_live_7721..."}',
  projectId: '${projectId || "67a3f890..."}',
  redirectUri: window.location.origin + '/callback',
  baseUrl: 'https://api.authsphere.dev',
  options: {
    autoRefresh: true, // Silently rotates access tokens before 15m expiry
    storageType: 'local', // Or 'session'
  }
});`}
            language="javascript"
          />
        </section>

        {/* Step 4: Handle the Redirect Callback */}
        <section className="space-y-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
            <span className="w-5 h-5 rounded border border-border bg-muted flex items-center justify-center font-mono text-xs tabular-nums">
              4
            </span>
            <span>Handle the Redirect Callback</span>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Add a route matching your <code>redirectUri</code> (e.g.{" "}
            <code>/callback</code>) to finish the PKCE token exchange:
          </p>
          <DocsCodeBlock
            id="quickstart-callback"
            code={`import { useEffect } from 'react';
import AuthSphere from '@authsphere/sdk';

export const Callback = () => {
  useEffect(() => {
    async function exchange() {
      try {
        const { user, tokens } = await AuthSphere.handleAuthCallback();
        console.log('Logged in as:', user.email);
        window.location.href = '/dashboard';
      } catch (err) {
        console.error('Authentication callback failed:', err.message);
        window.location.href = '/login?error=' + encodeURIComponent(err.message);
      }
    }
    exchange();
  }, []);

  return <div>Signing you in...</div>;
};`}
            language="javascript"
          />
        </section>
      </div>
    </article>
  );
};

export default QuickStart;
