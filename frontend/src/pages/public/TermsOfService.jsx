import React from "react";
import { Link } from "react-router-dom";
import { Scale, KeyRound, AlertTriangle, Shield } from "lucide-react";
import LegalDocumentLayout from "@/components/legal/LegalDocumentLayout";

const LICENSE_SCOPE_ROWS = [
  {
    surface: "Open-Source Codebase",
    governedBy: "MIT License",
    termsSummary:
      "Freely use, copy, modify, merge, publish, distribute, or sell commercial and private software built on AuthSphere source code.",
  },
  {
    surface: "Hosted Console & API (authsphere.pages.dev)",
    governedBy: "These Terms of Service",
    termsSummary:
      "Best-effort hosted developer environment subject to edge rate limiting, acceptable use rules, and zero uptime SLA.",
  },
  {
    surface: "@authsphere/sdk (npm)",
    governedBy: "MIT License",
    termsSummary:
      "Permissive client SDK package for connecting frontend apps to hosted or self-hosted AuthSphere backends.",
  },
];

export const TermsOfService = () => {
  const highlights = [
    {
      icon: Scale,
      title: "MIT Open Source",
      description:
        "AuthSphere source code is MIT-licensed for commercial and personal use; these Terms cover the hosted portal and API.",
    },
    {
      icon: KeyRound,
      title: "Developer Security",
      description:
        "You are responsible for safeguarding private API keys, OAuth client secrets, webhook secrets, and allowed redirect URIs.",
    },
    {
      icon: AlertTriangle,
      title: "Best-Effort Hosting",
      description:
        "The hosted Cloudflare deployment is provided as-is without SLA guarantees. Self-host for dedicated production SLAs.",
    },
  ];

  const sections = [
    {
      id: "acceptance",
      shortTitle: "Acceptance",
      title: "Acceptance of Terms",
      content: (
        <>
          <p>
            By accessing or using the hosted AuthSphere developer console at{" "}
            <code className="text-xs px-1.5 py-0.5 rounded bg-muted border border-border text-foreground">
              https://authsphere.pages.dev
            </code>
            , the hosted authentication API at{" "}
            <code className="text-xs px-1.5 py-0.5 rounded bg-muted border border-border text-foreground">
              https://authsphere-backend.madhavsemwal9.workers.dev
            </code>
            , or creating a developer account (together, the &ldquo;Hosted
            Service&rdquo;), you agree to be bound by these Terms of Service and
            our{" "}
            <Link
              to="/privacy"
              className="text-foreground underline underline-offset-4 hover:opacity-80"
            >
              Privacy Policy
            </Link>
            .
          </p>
          <p>
            If you are using the Hosted Service on behalf of an organization or
            project team, you represent that you have authority to bind that
            organization to these Terms.
          </p>
        </>
      ),
    },
    {
      id: "mit-vs-hosted",
      shortTitle: "MIT vs. Hosted",
      title: "Open-Source MIT License vs. Hosted Service",
      content: (
        <>
          <p>
            AuthSphere separates open-source software licensing from use of our
            shared hosted infrastructure:
          </p>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left border-collapse text-xs">
              <caption className="sr-only">
                Comparison between MIT License and Hosted Terms of Service
              </caption>
              <thead className="bg-muted/60 border-b border-border text-foreground">
                <tr>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Surface
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Governing Terms
                  </th>
                  <th scope="col" className="py-3 px-4 font-semibold">
                    Scope
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-background/60">
                {LICENSE_SCOPE_ROWS.map((row) => (
                  <tr key={row.surface} className="align-top">
                    <th
                      scope="row"
                      className="py-3.5 px-4 font-mono font-medium text-foreground whitespace-nowrap"
                    >
                      {row.surface}
                    </th>
                    <td className="py-3.5 px-4 text-foreground font-medium whitespace-nowrap">
                      {row.governedBy}
                    </td>
                    <td className="py-3.5 px-4 text-muted-foreground leading-relaxed min-w-52">
                      {row.termsSummary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Nothing in these Terms limits the permissions granted to you under
            the{" "}
            <a
              href="https://github.com/AuthSphere/AuthSphere/blob/main/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground underline underline-offset-4 hover:opacity-80"
            >
              MIT License
            </a>{" "}
            when self-hosting AuthSphere source code on your own infrastructure.
          </p>
        </>
      ),
    },
    {
      id: "accounts-keys",
      shortTitle: "Accounts & Keys",
      title: "Accounts, Credentials & API Keys",
      content: (
        <>
          <p>
            When registering developer accounts or provisioning projects on the
            Hosted Service, you agree to:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              Provide accurate registration information and maintain control
              over your email address and OAuth logins.
            </li>
            <li>
              Keep project{" "}
              <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
                privateKey
              </code>{" "}
              values, webhook signing secrets, and third-party OAuth client
              secrets confidential and out of client-side source code or public
              repositories.
            </li>
            <li>
              Configure strict, accurate{" "}
              <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
                redirectUris
              </code>{" "}
              and{" "}
              <code className="text-xs px-1 py-0.5 rounded bg-muted border border-border text-foreground">
                allowedOrigins
              </code>{" "}
              for every project so authorization codes and user sessions cannot
              be redirected to unauthorized origins.
            </li>
            <li>
              Notify{" "}
              <a
                href="mailto:authsphere3@gmail.com"
                className="text-foreground underline underline-offset-4 hover:opacity-80"
              >
                authsphere3@gmail.com
              </a>{" "}
              promptly and rotate affected credentials if you suspect key or
              account compromise.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "developer-duties",
      shortTitle: "Developer Duties",
      title: "Developer & Application Obligations",
      content: (
        <>
          <p>
            AuthSphere operates as authentication infrastructure for your own
            applications. When building apps with AuthSphere:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              You are solely responsible for your application&apos;s behavior,
              compliance with applicable privacy and consumer-protection laws,
              and providing your own Terms and Privacy Notice to your end users.
            </li>
            <li>
              If you deploy production workloads via self-hosting or custom
              OAuth apps, you must register and maintain your own OAuth client
              applications in accordance with third-party provider rules (such
              as Google, GitHub, Discord, and GitLab).
            </li>
            <li>
              Verification emails and webhook payloads sent through your
              projects must relate solely to legitimate authentication events
              for users of your application.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "acceptable-use",
      shortTitle: "Acceptable Use",
      title: "Acceptable Use Policy",
      content: (
        <>
          <p>
            You agree not to misuse the Hosted Service or assist others in doing
            so. Prohibited activities include:
          </p>
          <ol className="list-decimal pl-5 space-y-2">
            <li>
              Credential stuffing, brute-force password guessing, or automated
              token harvesting against hosted endpoints.
            </li>
            <li>
              Attempting to bypass Cloudflare rate limiters, CORS origin checks,
              PKCE state verification, or SSRF webhook restrictions (including
              targeting loopback, link-local, or private RFC-1918 addresses).
            </li>
            <li>
              Creating misleading OAuth applications, phishing flows, or
              impersonating AuthSphere or third-party brands.
            </li>
            <li>
              Sending unsolicited bulk email or abusive content using custom
              email verification templates.
            </li>
            <li>
              Running unannounced load tests, denial-of-service attacks, or
              vulnerability scanning against hosted production endpoints without
              prior written permission.
            </li>
          </ol>
        </>
      ),
    },
    {
      id: "availability",
      shortTitle: "Availability & Limits",
      title: "Service Availability, Rate Limits & Modifications",
      content: (
        <>
          <p>
            The Hosted Service is maintained as an open-source reference and
            developer sandbox environment on a best-effort basis without
            guaranteed uptime or Service Level Agreements (SLAs). Edge rate
            limits apply across authentication, refresh, and administrative
            endpoints to protect platform stability.
          </p>
          <p>
            We may modify, rate-limit, upgrade, or discontinue hosted endpoints
            or inactive demo project data at any time. For mission-critical or
            high-volume production workloads, we recommend{" "}
            <Link
              to="/docs#configuration"
              className="text-foreground underline underline-offset-4 hover:opacity-80"
            >
              self-hosting AuthSphere
            </Link>{" "}
            with your own database and compute resources.
          </p>
        </>
      ),
    },
    {
      id: "liability",
      shortTitle: "Liability & Termination",
      title: "Suspension, Disclaimer & Limitation of Liability",
      content: (
        <>
          <p>
            We reserve the right to revoke project keys, rate-limit traffic, or
            suspend developer accounts that violate these Terms or threaten the
            security or availability of the Hosted Service.
          </p>
          <p className="uppercase text-xs font-mono tracking-wide text-foreground/90 leading-relaxed bg-muted/50 border border-border rounded-lg p-4">
            THE HOSTED SERVICE AND OPEN-SOURCE SOFTWARE ARE PROVIDED &ldquo;AS
            IS&rdquo;, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
            INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
            FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. TO THE
            MAXIMUM EXTENT PERMITTED BY LAW, IN NO EVENT SHALL THE AUTHORS,
            COPYRIGHT HOLDERS, OR MAINTAINERS BE LIABLE FOR ANY INDIRECT,
            INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES, LOSS OF
            DATA, OR LOSS OF PROFITS ARISING FROM USE OF THE SERVICE OR
            SOFTWARE.
          </p>
        </>
      ),
    },
    {
      id: "changes-contact",
      shortTitle: "Changes & Contact",
      title: "Changes to Terms & Contact Information",
      content: (
        <>
          <p>
            We may revise these Terms from time to time by updating the version
            and &ldquo;Last updated&rdquo; date above. Continued use of the
            Hosted Service after updated Terms are posted constitutes acceptance
            of the revised Terms.
          </p>
          <p>
            Questions regarding these Terms, abuse reports, or licensing may be
            sent to{" "}
            <a
              href="mailto:authsphere3@gmail.com"
              className="text-foreground underline underline-offset-4 hover:opacity-80"
            >
              authsphere3@gmail.com
            </a>{" "}
            or submitted on{" "}
            <a
              href="https://github.com/AuthSphere/AuthSphere"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground underline underline-offset-4 hover:opacity-80"
            >
              GitHub
            </a>
            .
          </p>
        </>
      ),
    },
  ];

  return (
    <LegalDocumentLayout
      category="LEGAL & USAGE AGREEMENT"
      title="Terms of Service"
      subtitle="Terms governing access to the hosted AuthSphere console and API, alongside clear boundaries with the MIT open-source license."
      badgeText="Terms & MIT Notice"
      lastUpdated="December 29, 2026"
      version="1.0"
      highlights={highlights}
      sections={sections}
      siblingDoc={{
        to: "/privacy",
        shortLabel: "Privacy Policy",
        label: "Privacy Policy",
      }}
      headerAction={
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-border bg-card text-xs font-mono text-muted-foreground shadow-xs">
          <Shield className="h-3.5 w-3.5 text-foreground" aria-hidden="true" />
          <span>Source Code: MIT License</span>
        </div>
      }
    />
  );
};

export default TermsOfService;
