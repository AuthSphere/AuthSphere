import React from "react";
import { Link } from "react-router-dom";
import { Database, Lock, Shield, Server } from "lucide-react";
import LegalDocumentLayout from "@/components/legal/LegalDocumentLayout";

const DATA_INVENTORY_ROWS = [
  {
    category: "Developer Accounts",
    fields:
      "Email, username, optional profile avatar URL, OAuth provider identifier (when using social login), bcrypt password hash, preferences, and optional bio/website.",
    purpose:
      "Authenticate developer console access, enforce unique identities, and send transactional notifications.",
    retention: "Retained until account deletion.",
  },
  {
    category: "Projects & SDK Config",
    fields:
      "Project name, public/private API keys, allowed origins, OAuth redirect URIs, enabled providers, email templates, and webhook endpoints/secrets.",
    purpose:
      "Isolate multi-tenant authentication environments and verify authorized SDK callbacks and webhooks.",
    retention: "Retained while the project exists.",
  },
  {
    category: "End-User SDK Records",
    fields:
      "End-user email, username, role, verification status, bcrypt password hash, OAuth provider ID, and block status scoped to a project.",
    purpose:
      "Sign up, verify, and authenticate end users for applications built by AuthSphere developers.",
    retention: "Managed by the project developer or deleted on request.",
  },
  {
    category: "Sessions & Device Metadata",
    fields:
      "SHA-256 hashed refresh tokens, token family identifiers, IP address, user-agent string, parsed device/OS metadata, and coarse geo metadata.",
    purpose:
      "Maintain active sessions, rotate single-use refresh tokens, detect token reuse, and power session revocation UI.",
    retention: "Auto-expired via MongoDB TTL indexes or deleted on logout.",
  },
  {
    category: "Ephemeral OAuth / OTP State",
    fields:
      "Single-use OAuth state nonces, PKCE S256 code challenges, temporary authorization codes, and hashed email OTPs.",
    purpose:
      "Protect OAuth callbacks against CSRF and authorization code interception.",
    retention:
      "Automatically purged within minutes by MongoDB TTL expiration indexes.",
  },
  {
    category: "Audit & Notification Logs",
    fields:
      "Security actions (project creation, key rotation, sign-in events), actor ID, timestamp, IP address, and user agent.",
    purpose:
      "Provide developers with security visibility and live operational audit trails.",
    retention: "Retained while the associated project or account is active.",
  },
];

export const PrivacyPolicy = () => {
  const highlights = [
    {
      icon: Shield,
      title: "Zero Ad Tracking",
      description:
        "AuthSphere uses essential authentication cookies only. No third-party ad networks, analytics trackers, or behavioral profiling.",
    },
    {
      icon: Lock,
      title: "Hashed by Design",
      description:
        "Passwords use 10-round bcrypt, refresh tokens and OTPs are stored as SHA-256 hashes, and breach checks use k-anonymity.",
    },
    {
      icon: Database,
      title: "Self-Host Option",
      description:
        "Run AuthSphere under the MIT License on your own infrastructure to keep 100% of user records in your own database.",
    },
  ];

  const sections = [
    {
      id: "scope",
      shortTitle: "Scope & Roles",
      title: "Overview & Scope",
      content: (
        <>
          <p>
            This Privacy Policy explains how{" "}
            <strong className="text-foreground font-medium">AuthSphere</strong>{" "}
            collects, processes, and protects information when you use the
            hosted developer console at{" "}
            <code className="text-xs px-1.5 py-0.5 rounded bg-muted border border-border text-foreground">
              https://authsphere.pages.dev
            </code>{" "}
            and the hosted API at{" "}
            <code className="text-xs px-1.5 py-0.5 rounded bg-muted border border-border text-foreground">
              https://authsphere-backend.madhavsemwal9.workers.dev
            </code>{" "}
            (together, the &ldquo;Hosted Service&rdquo;).
          </p>
          <p>
            AuthSphere is also open-source software licensed under the MIT
            License. If you deploy and operate your own self-hosted AuthSphere
            instance (via Node.js, Docker, or Cloudflare Workers), you control
            your own database and this Privacy Policy does not govern data
            processed exclusively on your private infrastructure.
          </p>
        </>
      ),
    },
    {
      id: "data-collected",
      shortTitle: "Data Collected",
      title: "Information We Collect",
      content: (
        <>
          <p>
            We collect only the identity, session, and configuration data needed
            to operate authentication flows and security controls on the Hosted
            Service:
          </p>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left border-collapse text-xs">
              <caption className="sr-only">
                Summary of data categories processed by AuthSphere
              </caption>
              <thead className="bg-muted/60 border-b border-border text-foreground">
                <tr>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Stored Fields
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Purpose &amp; Retention
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-background/60">
                {DATA_INVENTORY_ROWS.map((row) => (
                  <tr key={row.category} className="align-top">
                    <th
                      scope="row"
                      className="py-3.5 px-4 font-mono font-medium text-foreground whitespace-nowrap"
                    >
                      {row.category}
                    </th>
                    <td className="py-3.5 px-4 text-muted-foreground leading-relaxed min-w-52">
                      {row.fields}
                    </td>
                    <td className="py-3.5 px-4 text-muted-foreground leading-relaxed min-w-52">
                      <span className="block">{row.purpose}</span>
                      <span className="block mt-1 font-mono text-[11px] text-foreground/80">
                        Retention: {row.retention}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ),
    },
    {
      id: "security",
      shortTitle: "Security Controls",
      title: "Cryptography & Security Practices",
      content: (
        <>
          <p>
            Identity payloads and credentials are protected with industry
            standard controls across both transit and storage:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong className="text-foreground font-medium">
                Password Hashing:
              </strong>{" "}
              Local passwords are salted and hashed with 10-round{" "}
              <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
                bcrypt
              </code>{" "}
              before database storage; plaintext passwords are never persisted.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                Compromised Password Screening:
              </strong>{" "}
              During registration, password checks use HaveIBeenPwned&apos;s
              k-anonymity range API, sending only the first 5 characters of a
              SHA-1 digest so full passwords or hashes are never transmitted.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                Token &amp; OAuth Protections:
              </strong>{" "}
              Access tokens are signed with HMAC-SHA256 (HS256), refresh tokens
              and email OTPs are stored as SHA-256 digests, and OAuth flows
              enforce PKCE S256 verification and single-use cryptographic state
              nonces.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                Webhook &amp; Transport Security:
              </strong>{" "}
              All hosted traffic uses HTTPS/TLS, and outbound webhooks are
              signed with project-scoped HMAC-SHA256 signatures and protected
              against SSRF targeting private/internal networks.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "cookies",
      shortTitle: "Cookies & Storage",
      title: "Cookies & Local Browser Storage",
      content: (
        <>
          <p>
            AuthSphere relies strictly on essential storage required to maintain
            authenticated sessions and interface preferences:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong className="text-foreground font-medium">
                Session Cookies:
              </strong>{" "}
              HTTP-only cookies (
              <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
                accessToken
              </code>{" "}
              and{" "}
              <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
                refreshToken
              </code>
              ) secured with{" "}
              <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
                Secure
              </code>{" "}
              and cross-site cookie attributes in production so the frontend can
              authenticate API requests without exposing tokens to page scripts.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                Local Storage:
              </strong>{" "}
              Stores lightweight UI preferences such as light/dark theme mode.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                No Advertising Cookies:
              </strong>{" "}
              We do not embed advertising pixels, third-party ad cookies, or
              cross-site tracking scripts.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "third-parties",
      shortTitle: "Third Parties",
      title: "Third-Party Infrastructure & OAuth Providers",
      content: (
        <>
          <p>
            Operating the Hosted Service involves a minimal set of
            infrastructure sub-processors and optional identity providers that
            you choose to connect:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong className="text-foreground font-medium">
                Cloudflare Workers &amp; Pages:
              </strong>{" "}
              Hosts the web application and edge API runtime, enforcing rate
              limiting and retaining short-lived operational request logs for
              reliability and abuse prevention.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                MongoDB Atlas:
              </strong>{" "}
              Stores developer, project, end-user, session, and audit-log
              collections for the Hosted Service.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                Email Delivery (Resend / SMTP):
              </strong>{" "}
              Dispatches verification OTP emails to end users when email
              verification is enabled by a project developer.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                Session Geolocation (ipapi.co):
              </strong>{" "}
              During password and social sign-in, AuthSphere sends the
              connecting client IP address to{" "}
              <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
                ipapi.co
              </code>{" "}
              to resolve approximate city, country, and coordinate metadata for
              session history and security checks.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                External OAuth Providers:
              </strong>{" "}
              When you or an end user authenticates via Google, GitHub, Discord,
              Microsoft, LinkedIn, GitLab, Twitch, or Bitbucket, AuthSphere
              requests only standard profile/email scopes (such as verified
              email, username, and avatar). Use of those providers is governed
              by their respective privacy policies.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "retention",
      shortTitle: "Retention & Rights",
      title: "Data Retention, Revocation & Your Rights",
      content: (
        <>
          <p>
            You remain in direct control of your developer account, sessions,
            and project records:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong className="text-foreground font-medium">
                Self-Service Controls:
              </strong>{" "}
              Revoke active sessions anytime from Session Management in the
              console, rotate API keys, remove end users, or delete entire
              projects.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                Automatic Expiration:
              </strong>{" "}
              Ephemeral OAuth nonces, authorization codes, and expired sessions
              are automatically purged by MongoDB TTL indexes.
            </li>
            <li>
              <strong className="text-foreground font-medium">
                Access, Export &amp; Erasure Requests:
              </strong>{" "}
              Depending on your jurisdiction, you may request access to,
              correction of, or permanent deletion of your Hosted Service data
              by emailing{" "}
              <a
                href="mailto:authsphere3@gmail.com"
                className="text-foreground underline underline-offset-4 hover:opacity-80"
              >
                authsphere3@gmail.com
              </a>
              .
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "developers",
      shortTitle: "SDK Developers",
      title: "Developer & Multi-Tenant Responsibilities",
      content: (
        <>
          <p>
            When you integrate{" "}
            <code className="text-xs px-1.5 py-0.5 rounded bg-muted border border-border text-foreground">
              @authsphere/sdk
            </code>{" "}
            into your own application, you act as the data controller for your
            end users&apos; personal information. You are responsible for
            publishing an accurate privacy notice for your application,
            configuring valid{" "}
            <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
              allowedOrigins
            </code>{" "}
            and{" "}
            <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
              redirectUris
            </code>
            , and honoring deletion requests from your own users.
          </p>
          <p>
            If you configure active project webhooks (such as{" "}
            <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
              user.login
            </code>{" "}
            or{" "}
            <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
              user.registered
            </code>
            ), AuthSphere transmits signed event payloads containing end-user
            fields such as{" "}
            <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
              userId
            </code>
            ,{" "}
            <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
              email
            </code>
            ,{" "}
            <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
              username
            </code>
            ,{" "}
            <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
              provider
            </code>
            ,{" "}
            <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
              ip
            </code>
            , and{" "}
            <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
              timestamp
            </code>{" "}
            to your configured webhook URLs when those authentication events
            occur.
          </p>
        </>
      ),
    },
    {
      id: "contact",
      shortTitle: "Updates & Contact",
      title: "Policy Updates & Contact Information",
      content: (
        <>
          <p>
            We may update this Privacy Policy as AuthSphere evolves. Any updates
            will revise the &ldquo;Last updated&rdquo; date at the top of this
            page and are tracked publicly alongside source changes in the{" "}
            <a
              href="https://github.com/AuthSphere/AuthSphere"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground underline underline-offset-4 hover:opacity-80"
            >
              AuthSphere GitHub repository
            </a>
            .
          </p>
          <p>
            For privacy questions, vulnerability reports, or deletion requests,
            contact{" "}
            <a
              href="mailto:authsphere3@gmail.com"
              className="text-foreground underline underline-offset-4 hover:opacity-80"
            >
              authsphere3@gmail.com
            </a>{" "}
            or review our{" "}
            <Link
              to="/terms"
              className="text-foreground underline underline-offset-4 hover:opacity-80"
            >
              Terms of Service
            </Link>
            .
          </p>
        </>
      ),
    },
  ];

  return (
    <LegalDocumentLayout
      category="PRIVACY & DATA GOVERNANCE"
      title="Privacy Policy"
      subtitle="Transparent explanation of the identity records, cryptographic tokens, session telemetry, and essential cookies processed by AuthSphere."
      badgeText="Privacy Specification"
      lastUpdated="December 29, 2026"
      version="1.0"
      highlights={highlights}
      sections={sections}
      siblingDoc={{
        to: "/terms",
        shortLabel: "Terms of Service",
        label: "Terms of Service",
      }}
      headerAction={
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-border bg-card text-xs font-mono text-muted-foreground shadow-xs">
          <Server className="h-3.5 w-3.5 text-foreground" aria-hidden="true" />
          <span>Data Controller: authsphere.pages.dev</span>
        </div>
      }
    />
  );
};

export default PrivacyPolicy;
