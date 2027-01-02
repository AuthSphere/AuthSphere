import React from "react";
import { GitMerge } from "lucide-react";
import DocsCodeBlock from "../DocsCodeBlock";

const SocialLogin = () => {
  return (
    <article className="space-y-8 text-foreground font-sans">
      <div className="border-b border-border pb-4 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Social Login &amp; OAuth 2.0
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
          Authenticate users via Google, GitHub, and Discord with PKCE S256
          challenges, CSRF state verification, and normalized user profiles.
        </p>
      </div>

      <div className="space-y-8">
        {/* Triggering Login */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Starting OAuth Login
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Call <code>redirectToLogin(provider)</code>. The SDK creates a{" "}
            <code>code_verifier</code> and <code>code_challenge</code> (PKCE
            S256), saves the CSRF state nonce, and redirects the browser to the
            provider:
          </p>
          <DocsCodeBlock
            id="social-login-call"
            code={`import AuthSphere from '@authsphere/sdk';

// Trigger OAuth redirects on button click:
const handleGoogle = () => AuthSphere.redirectToLogin('google');
const handleGitHub = () => AuthSphere.redirectToLogin('github');
const handleDiscord = () => AuthSphere.redirectToLogin('discord');`}
            language="javascript"
          />
        </section>

        {/* Normalized User Object */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Normalized User Profile
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Different providers return different claims (for example, GitHub
            uses <code>avatar_url</code> and <code>login</code>, while Google
            uses <code>picture</code> and <code>email_verified</code>).
            AuthSphere normalizes these into a single shape:
          </p>
          <DocsCodeBlock
            id="normalized-user-schema"
            code={`// Returned by AuthSphere.getUser() and handleAuthCallback():
{
  id: "usr_77a28b901fc",
  email: "developer@example.com",
  username: "octodev",
  name: "Alex Rivera",
  picture: "https://avatars.githubusercontent.com/u/1029384",
  provider: "github", // 'google' | 'github' | 'discord' | 'local'
  emailVerified: true,
  createdAt: "2026-03-14T09:20:00.000Z"
}`}
            language="json"
          />
        </section>

        {/* Account Linking & Collisions */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Email Collisions &amp; Account Linking
          </h2>
          <div className="rounded-xl border border-border bg-card p-5 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <GitMerge className="h-4 w-4 text-emerald-500" />
              <span>Automatic Account Linking</span>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              If a user signs in with Google using{" "}
              <code>alice@company.com</code> after previously registering with
              password auth using the same email, AuthSphere automatically links
              the Google identity provider to the existing account once the
              email ownership is verified, preventing duplicate split profiles.
            </p>
          </div>
        </section>
      </div>
    </article>
  );
};

export default SocialLogin;
