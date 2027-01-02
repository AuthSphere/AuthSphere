import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ExternalLink,
  Github,
  Mail,
} from "lucide-react";

const SUPPORT_EMAIL = "authsphere3@gmail.com";
const GITHUB_REPO_URL = "https://github.com/AuthSphere/AuthSphere";

/**
 * Shared monochrome architectural shell for legal documentation routes (`/privacy`, `/terms`).
 * Implements sticky CSS scrollspy (`scroll-target-group: auto`) with an IntersectionObserver
 * fallback, accessible landmarks/headings, and synchronized `aria-current` navigation state.
 */
export const LegalDocumentLayout = ({
  category,
  title,
  subtitle,
  badgeText,
  lastUpdated,
  version,
  highlights = [],
  sections = [],
  siblingDoc,
  headerAction,
}) => {
  const { pathname, hash } = useLocation();
  const [activeId, setActiveId] = useState(() => sections[0]?.id || "");
  const navRef = useRef(null);
  const articleTopRef = useRef(null);

  // Sync SPA page title cleanly per route
  useEffect(() => {
    const prevTitle = document.title;
    document.title = `${title} | AuthSphere`;
    return () => {
      document.title = prevTitle;
    };
  }, [title]);

  // Handle route changes & URL hash navigation
  useEffect(() => {
    if (hash) {
      const targetId = hash.replace(/^#/, "");
      const targetEl = document.getElementById(targetId);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname, hash]);

  // Native scroll-target-group scrollspy on supported browsers + IntersectionObserver fallback
  useEffect(() => {
    if (!sections.length) return undefined;

    const supportsScrollTargetGroup =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("scroll-target-group: auto");

    if (supportsScrollTargetGroup) {
      const syncAriaFromNativeTarget = () => {
        const currentLink = navRef.current?.querySelector("a:target-current");
        const nextHref = currentLink?.getAttribute("href");
        if (nextHref?.startsWith("#")) {
          setActiveId(nextHref.slice(1));
        }
      };

      const rafId = window.requestAnimationFrame(syncAriaFromNativeTarget);
      document.addEventListener("scrollend", syncAriaFromNativeTarget, {
        passive: true,
      });
      return () => {
        window.cancelAnimationFrame(rafId);
        document.removeEventListener("scrollend", syncAriaFromNativeTarget);
      };
    }

    const sectionNodes = sections
      .map((s) => document.getElementById(s.id))
      .filter(Boolean);

    if (!sectionNodes.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: 0 },
    );

    sectionNodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [sections]);

  const handleBackToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    articleTopRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="min-h-screen bg-background text-foreground antialiased selection:bg-primary selection:text-primary-foreground relative isolate">
      {/* Precision Matrix Background matching Pricing & Documentation */}
      <div className="fixed inset-0 w-full h-full pointer-events-none -z-10 overflow-hidden bg-background">
        <div className="absolute inset-0 grid-matrix opacity-40 dark:opacity-20" />
        <div className="absolute inset-0 bg-radial from-transparent via-transparent to-muted/40 dark:to-black/60" />
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16 space-y-12">
        {/* Top Metadata & Route Switcher Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-4 gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors rounded-md px-2 py-1 -ml-2 min-h-8 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Home</span>
            </Link>
            <span className="text-border" aria-hidden="true">
              /
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              {badgeText}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-muted-foreground">
            <span>Last updated: {lastUpdated}</span>
            <span className="text-border" aria-hidden="true">
              ·
            </span>
            <span className="px-2 py-0.5 rounded bg-muted border border-border text-foreground">
              v{version}
            </span>
            {siblingDoc && (
              <Link
                to={siblingDoc.to}
                className="inline-flex items-center gap-1 text-foreground hover:underline underline-offset-4 ml-1"
              >
                <span>{siblingDoc.shortLabel}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        {/* Editorial Hero Header */}
        <header className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                {category}
              </p>
              <h1
                id="legal-document-title"
                ref={articleTopRef}
                tabIndex={-1}
                className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground leading-[1.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
              >
                {title}
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
                {subtitle}
              </p>
            </div>

            {headerAction && (
              <div className="shrink-0 flex items-center gap-2.5">
                {headerAction}
              </div>
            )}
          </div>

          {/* At-a-Glance Summary Cards */}
          {highlights.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {highlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-md bg-muted border border-border flex items-center justify-center shrink-0">
                        <Icon
                          className="h-4 w-4 text-foreground"
                          aria-hidden="true"
                        />
                      </div>
                      <h2 className="text-sm font-semibold tracking-tight text-foreground">
                        {item.title}
                      </h2>
                    </div>
                    <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </header>

        {/* Mobile Section Jump Strip */}
        <nav
          aria-label="Jump to section"
          className="lg:hidden rounded-xl border border-border bg-card p-4 shadow-xs"
        >
          <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Table of Contents
          </p>
          <div className="flex flex-wrap gap-2">
            {sections.map((section, idx) => {
              const isActive = activeId === section.id;
              return (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  aria-current={isActive ? "location" : undefined}
                  onClick={() => setActiveId(section.id)}
                  className={[
                    "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-mono border transition-colors min-h-8",
                    isActive
                      ? "bg-primary text-primary-foreground border-primary font-semibold"
                      : "bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted",
                  ].join(" ")}
                >
                  <span>{String(idx + 1).padStart(2, "0")}</span>
                  <span>{section.shortTitle || section.title}</span>
                </a>
              );
            })}
          </div>
        </nav>

        {/* Desktop Split Grid: Sticky TOC + Structured Article */}
        <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-10 items-start">
          <aside className="hidden lg:block sticky top-24 space-y-6">
            <nav
              ref={navRef}
              aria-label="On this page"
              className="legal-toc-nav rounded-xl border border-border bg-card p-3 shadow-xs space-y-1"
            >
              <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground px-2.5 py-2">
                ON THIS PAGE
              </div>
              <ul className="space-y-1">
                {sections.map((section, idx) => {
                  const isActive = activeId === section.id;
                  return (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        aria-current={isActive ? "location" : undefined}
                        onClick={() => setActiveId(section.id)}
                        className={[
                          "legal-toc-link flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-mono transition-colors min-h-9 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
                          isActive
                            ? "target-current shadow-xs"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        ].join(" ")}
                      >
                        <span className="legal-toc-index text-[10px] opacity-60 shrink-0">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="truncate">
                          {section.shortTitle || section.title}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>

            {/* Support & Repository Card */}
            <div className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
              <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground">
                CONTACT &amp; SOURCE
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Questions about how AuthSphere handles identity data or hosted
                usage?
              </p>
              <div className="space-y-2 pt-1">
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="flex items-center gap-2 text-xs font-mono text-foreground hover:underline underline-offset-4 py-1"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{SUPPORT_EMAIL}</span>
                </a>
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors py-1"
                >
                  <span className="flex items-center gap-2">
                    <Github
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>AuthSphere/AuthSphere</span>
                  </span>
                  <ExternalLink
                    className="h-3 w-3 shrink-0"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>
          </aside>

          {/* Main Legal Article Body */}
          <article className="space-y-6 min-w-0">
            {sections.map((section, idx) => (
              <section
                key={section.id}
                id={section.id}
                tabIndex={-1}
                className="scroll-mt-24 rounded-xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-baseline gap-3 border-b border-border pb-3">
                  <span className="font-mono text-xs font-semibold text-muted-foreground shrink-0">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                    {section.title}
                  </h2>
                </div>
                <div className="space-y-4 text-sm text-muted-foreground leading-7">
                  {section.content}
                </div>
              </section>
            ))}

            {/* Bottom Navigation & Sibling Legal Document Card */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              {siblingDoc ? (
                <Link
                  to={siblingDoc.to}
                  className="group flex flex-col gap-1 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 rounded-md"
                >
                  <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                    RELATED DOCUMENT
                  </span>
                  <span className="text-sm font-semibold text-foreground inline-flex items-center gap-2 group-hover:underline underline-offset-4">
                    <span>{siblingDoc.label}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={handleBackToTop}
                className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-md border border-border bg-background hover:bg-muted text-xs font-mono text-foreground transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to top</span>
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
};

export default LegalDocumentLayout;
