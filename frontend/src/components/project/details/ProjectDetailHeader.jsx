import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Hash,
  BarChart3,
  Copy,
  Check,
  KeyRound,
  ExternalLink,
  RefreshCw,
  Key,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import TechSeparator from "@/components/common/TechSeparator";
import { allProvidersList } from "@/lib/providers";

const CopyChip = ({ icon: Icon, label, value, displayValue, tooltipText }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`${label} copied`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in non-secure context
    }
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${label}`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-border bg-muted/70 hover:bg-accent text-foreground transition-colors cursor-pointer"
        >
          <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="text-[11px] text-muted-foreground">{label}:</span>
          <span className="text-[11px] font-mono tracking-tight text-foreground">
            {displayValue || value}
          </span>
          {copied ? (
            <Check className="h-3 w-3 text-emerald-500 shrink-0 ml-0.5" />
          ) : (
            <Copy className="h-3 w-3 text-muted-foreground shrink-0 ml-0.5" />
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="font-mono text-[11px]">
        {copied ? "Copied to clipboard" : tooltipText}
      </TooltipContent>
    </Tooltip>
  );
};

const ProjectDetailHeader = ({ project, onRefresh, refreshing = false }) => {
  const navigate = useNavigate();
  const [failedLogoUrl, setFailedLogoUrl] = useState(null);
  const logoFailed = Boolean(
    project.logoUrl && failedLogoUrl === project.logoUrl,
  );

  const isActive = (project.status || "active") === "active";
  const activeProviderIds = project.providers || [];
  const activeProviders = activeProviderIds
    .map((id) => allProvidersList.find((item) => item.id === id))
    .filter(Boolean);

  const redirectCount = project.redirectUris?.length || 0;
  const originCount = project.allowedOrigins?.length || 0;
  const emailOtpRequired = Boolean(project.settings?.requireEmailVerification);
  const accessTtlMinutes = Math.round(
    (project.settings?.tokenValidity?.accessToken || 900) / 60,
  );

  const createdDate = project.createdAt
    ? new Date(project.createdAt).toISOString().split("T")[0]
    : "—";

  const shortPublicKey = project.publicKey
    ? `${project.publicKey.slice(0, 8)}…${project.publicKey.slice(-4)}`
    : null;

  return (
    <header className="space-y-4 pb-6 border-b border-border">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1 text-xs font-mono"
      >
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors group"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          <span>CONSOLE</span>
        </Link>
        <TechSeparator />
        <span className="text-muted-foreground uppercase">PROJECTS</span>
        <TechSeparator />
        <span className="font-semibold text-foreground uppercase tracking-wider truncate max-w-52 sm:max-w-xs">
          {project.name}
        </span>
      </nav>

      {/* Main Title & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 overflow-hidden p-1.5">
            {project.logoUrl && !logoFailed ? (
              <img
                src={project.logoUrl}
                alt={`${project.name} logo`}
                className="h-full w-full object-contain rounded-sm"
                onError={() => setFailedLogoUrl(project.logoUrl)}
              />
            ) : (
              <KeyRound className="w-5 h-5 text-foreground" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground truncate">
                {project.name}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-mono font-semibold uppercase tracking-wider ${
                  isActive
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "border-border bg-muted text-muted-foreground"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isActive ? "bg-emerald-500" : "bg-muted-foreground"
                  }`}
                />
                <span>{isActive ? "ACTIVE" : "INACTIVE"}</span>
              </span>
            </div>

            {/* Real Runtime Posture Line */}
            <p className="text-xs font-mono text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>PKCE S256</span>
              <span aria-hidden="true">·</span>
              <span>
                {redirectCount} {redirectCount === 1 ? "callback" : "callbacks"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                CORS:{" "}
                <span className="text-foreground">
                  {originCount > 0
                    ? `${originCount} ${originCount === 1 ? "origin" : "origins"}`
                    : "open (*)"}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Email OTP:{" "}
                <span className="text-foreground">
                  {emailOtpRequired ? "required" : "optional"}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span>JWT {accessTtlMinutes}m</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {onRefresh && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={onRefresh}
              disabled={refreshing}
              aria-label="Refresh project details"
              title="Refresh project"
              className="h-8 w-8 border-border bg-card hover:bg-accent text-foreground cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate(`/projects/${project._id}/analytics`)}
            className="h-8 px-3 text-xs font-mono border-border bg-card hover:bg-accent text-foreground cursor-pointer"
          >
            <BarChart3 className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            <span>Analytics</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-8 px-3 text-xs font-mono border-border bg-card hover:bg-accent text-foreground cursor-pointer"
          >
            <a href="/docs" target="_blank" rel="noreferrer">
              <ExternalLink className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
              <span>Docs</span>
            </a>
          </Button>
        </div>
      </div>

      {/* Metadata Strip */}
      <TooltipProvider>
        <div className="pt-1 flex flex-wrap items-center gap-2.5 text-xs font-mono">
          <CopyChip
            icon={Hash}
            label="ID"
            value={project._id}
            tooltipText="Click to copy Project ID"
          />

          {shortPublicKey && (
            <CopyChip
              icon={Key}
              label="PUBLIC KEY"
              value={project.publicKey}
              displayValue={shortPublicKey}
              tooltipText="Click to copy full Public Key"
            />
          )}

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-border bg-card text-muted-foreground text-[11px]">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span>CREATED {createdDate}</span>
          </div>

          <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-border bg-card text-muted-foreground text-[11px]">
            {activeProviders.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                {activeProviders.slice(0, 5).map((p) => (
                  <img
                    key={p.id}
                    src={p.logo}
                    alt={p.name}
                    title={p.name}
                    className={`h-3.5 w-3.5 object-contain ${
                      p.monochrome ? "dark:invert" : ""
                    }`}
                  />
                ))}
              </span>
            )}
            <span>
              {activeProviderIds.length}{" "}
              {activeProviderIds.length === 1 ? "PROVIDER" : "PROVIDERS"}
            </span>
          </div>
        </div>
      </TooltipProvider>
    </header>
  );
};

export default ProjectDetailHeader;
