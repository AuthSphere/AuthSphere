import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Search,
  ArrowLeft,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Clock,
  SlidersHorizontal,
  RotateCcw,
  Terminal,
  X,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  getProject,
  updateProject,
  getConfiguredProviders,
} from "@/api/ProjectAPI";
import { allProvidersList } from "@/lib/providers";
import TechSeparator from "@/components/common/TechSeparator";

const BACKEND_BASE_URL = (
  import.meta.env.VITE_BACKEND_URL || "http://localhost:8000"
).replace(/\/+$/, "");

const CATEGORIES = [
  "all",
  "Core",
  "Social",
  "Enterprise",
  "Developer",
  "Commerce & Apps",
  "Regional",
];

const STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "ready", label: "Ready" },
  { id: "setup", label: "Setup Req" },
  { id: "roadmap", label: "Roadmap" },
];

const getCallbackUrl = (providerId) =>
  `${BACKEND_BASE_URL}/auth/${providerId}/callback`;

const buildEnvSnippet = (provider) => {
  if (!provider.env_vars?.length) return "";
  const lines = provider.env_vars.map((v) => `${v}=`);
  if (provider.id !== "local" && provider.id !== "magic-link") {
    lines.push(
      `${provider.id.toUpperCase().replace(/-/g, "_")}_REDIRECT_URI=${getCallbackUrl(provider.id)}`,
    );
  }
  return lines.join("\n");
};

const buildSdkSnippet = (provider) => {
  if (provider.id === "local") {
    return `await AuthSphere.loginLocal({\n  email,\n  password,\n  sdk_request,\n});`;
  }
  return `await AuthSphere.redirectToLogin("${provider.id}");`;
};

const ProviderLogo = ({ provider, size = "md" }) => {
  const [imageError, setImageError] = useState(false);
  const sizeClass =
    size === "lg" ? "h-11 w-11 rounded-xl p-2" : "h-10 w-10 rounded-lg p-2";

  return (
    <div
      className={`${sizeClass} bg-muted/70 border border-border/80 flex items-center justify-center shrink-0 overflow-hidden`}
    >
      {!imageError && provider.logo ? (
        <img
          src={provider.logo}
          alt=""
          className={`h-full w-full object-contain ${
            provider.monochrome ? "dark:invert" : ""
          }`}
          onError={() => setImageError(true)}
        />
      ) : (
        <span className="text-xs font-bold font-mono text-muted-foreground">
          {provider.name.charAt(0)}
        </span>
      )}
    </div>
  );
};

const ProviderCard = ({
  p,
  isSelected,
  isConfigured,
  backendMessage,
  onToggle,
  onViewDocs,
  isUpcoming,
}) => {
  const handleToggle = (checked) => {
    if (isUpcoming) return;
    if (!isConfigured && checked) {
      toast.error(`${p.name} requires backend credentials`, {
        description:
          backendMessage || "Add the required environment variables first.",
      });
      onViewDocs(p);
      return;
    }
    onToggle(p.id);
  };

  return (
    <article
      className={`group flex flex-col justify-between rounded-xl border p-4 transition-colors duration-150 ${
        isSelected
          ? "border-emerald-500/50 bg-card shadow-xs"
          : isUpcoming
            ? "border-border/70 bg-card/50 hover:border-border"
            : "border-border bg-card hover:border-foreground/25 shadow-2xs"
      }`}
    >
      {/* Card Header: Logo + Title + Control */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ProviderLogo provider={p} />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground leading-snug break-words">
              {p.name}
            </h3>
            <p className="text-[11px] font-mono text-muted-foreground truncate mt-0.5">
              {p.type}
            </p>
          </div>
        </div>

        <div className="shrink-0 pt-0.5">
          {isUpcoming ? (
            <Badge variant="mono" className="px-2 py-0.5 text-[10px]">
              PLANNED
            </Badge>
          ) : isConfigured ? (
            <Switch
              checked={Boolean(isSelected)}
              onCheckedChange={handleToggle}
              aria-label={`Enable ${p.name}`}
              className="cursor-pointer data-[state=checked]:bg-emerald-600 dark:data-[state=checked]:bg-emerald-500"
            />
          ) : (
            <Badge variant="warning" className="font-mono text-[10px] px-2">
              <KeyRound className="h-2.5 w-2.5" />
              <span>KEYS</span>
            </Badge>
          )}
        </div>
      </div>

      {/* Card Body: Description */}
      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 mt-3 mb-4">
        {p.description}
      </p>

      {/* Card Footer: Accessible Status + Action Button */}
      <div className="pt-2.5 border-t border-border/60 flex items-center justify-between gap-2 mt-auto">
        {isSelected ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-medium text-emerald-600 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Active</span>
          </span>
        ) : isUpcoming ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
            <Clock className="h-3 w-3 shrink-0" />
            <span>{p.category}</span>
          </span>
        ) : isConfigured ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
            <span>Ready</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-amber-600 dark:text-amber-400">
            <AlertCircle className="h-3 w-3 shrink-0" />
            <span>Env required</span>
          </span>
        )}

        <Button
          type="button"
          variant={!isUpcoming && !isConfigured ? "outline" : "ghost"}
          size="sm"
          onClick={() => onViewDocs(p)}
          className={`h-7 px-2.5 text-[11px] font-mono cursor-pointer gap-1.5 ${
            !isUpcoming && !isConfigured
              ? "border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {!isUpcoming && !isConfigured ? (
            <>
              <SlidersHorizontal className="h-3 w-3" />
              <span>Setup Guide</span>
            </>
          ) : (
            <>
              <Info className="h-3 w-3" />
              <span>Specs</span>
            </>
          )}
        </Button>
      </div>
    </article>
  );
};

const CopyInlineButton = ({ text, label = "Copy" }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy to clipboard");
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleCopy}
      className="h-7 px-2 text-[11px] font-mono text-muted-foreground hover:text-foreground gap-1.5 cursor-pointer shrink-0"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-500" />
          <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>{label}</span>
        </>
      )}
    </Button>
  );
};

const ProvidersPage = ({ embedded = false, onBack, onUpdated }) => {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshingConfig, setRefreshingConfig] = useState(false);
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [roadmapExpanded, setRoadmapExpanded] = useState(false);

  const [savedProviders, setSavedProviders] = useState({});
  const [selectedProviders, setSelectedProviders] = useState({});
  const [selectedSpec, setSelectedSpec] = useState(null);
  const [backendConfig, setBackendConfig] = useState({});

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;

    const loadCatalog = async () => {
      try {
        const [projectRes, configRes] = await Promise.all([
          getProject(projectId),
          getConfiguredProviders(projectId),
        ]);
        if (cancelled) return;

        if (projectRes?.success) {
          setProject(projectRes.data);
          const providerMap = {};
          projectRes.data.providers?.forEach((p) => {
            providerMap[p] = true;
          });
          setSavedProviders(providerMap);
          setSelectedProviders(providerMap);
        }

        if (configRes?.success) {
          setBackendConfig(configRes.data || {});
        }
      } catch {
        if (!cancelled) toast.error("Failed to fetch provider catalog");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const refreshEnvConfig = async () => {
    try {
      setRefreshingConfig(true);
      const configRes = await getConfiguredProviders(projectId);
      if (configRes?.success) {
        setBackendConfig(configRes.data || {});
        toast.success("Server provider status refreshed");
      }
    } catch {
      toast.error("Failed to refresh provider status");
    } finally {
      setRefreshingConfig(false);
    }
  };

  const activeKeys = useMemo(
    () =>
      Object.keys(selectedProviders)
        .filter((id) => selectedProviders[id])
        .sort(),
    [selectedProviders],
  );

  const savedKeys = useMemo(
    () =>
      Object.keys(savedProviders)
        .filter((id) => savedProviders[id])
        .sort(),
    [savedProviders],
  );

  const hasChanges = useMemo(
    () => JSON.stringify(activeKeys) !== JSON.stringify(savedKeys),
    [activeKeys, savedKeys],
  );

  const counts = useMemo(() => {
    let ready = 0;
    let setup = 0;
    let roadmap = 0;
    allProvidersList.forEach((p) => {
      if (p.status === "coming_soon") {
        roadmap += 1;
      } else if (backendConfig[p.id]?.isConfigured) {
        ready += 1;
      } else {
        setup += 1;
      }
    });
    return {
      all: allProvidersList.length,
      active: activeKeys.length,
      ready,
      setup,
      roadmap,
    };
  }, [backendConfig, activeKeys.length]);

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProvidersList.filter((p) => {
      const isUpcoming = p.status === "coming_soon";
      const isConfigured = Boolean(backendConfig[p.id]?.isConfigured);
      const isSelected = Boolean(selectedProviders[p.id]);

      if (categoryFilter !== "all" && p.category !== categoryFilter) {
        return false;
      }

      if (statusFilter === "active" && !isSelected) return false;
      if (statusFilter === "ready" && (isUpcoming || !isConfigured))
        return false;
      if (statusFilter === "setup" && (isUpcoming || isConfigured))
        return false;
      if (statusFilter === "roadmap" && !isUpcoming) return false;

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.env_vars?.some((v) => v.toLowerCase().includes(q))
      );
    });
  }, [
    searchQuery,
    categoryFilter,
    statusFilter,
    backendConfig,
    selectedProviders,
  ]);

  const activeProviders = useMemo(
    () =>
      filteredProviders.filter(
        (p) => p.status !== "coming_soon" && backendConfig[p.id]?.isConfigured,
      ),
    [filteredProviders, backendConfig],
  );

  const setupProviders = useMemo(
    () =>
      filteredProviders.filter(
        (p) => p.status !== "coming_soon" && !backendConfig[p.id]?.isConfigured,
      ),
    [filteredProviders, backendConfig],
  );

  const upcomingProviders = useMemo(
    () => filteredProviders.filter((p) => p.status === "coming_soon"),
    [filteredProviders],
  );

  const shouldAutoExpandRoadmap =
    Boolean(searchQuery.trim()) ||
    categoryFilter !== "all" ||
    statusFilter === "roadmap";
  const isRoadmapVisible = roadmapExpanded || shouldAutoExpandRoadmap;

  const toggleProvider = (id) => {
    const provider = allProvidersList.find((p) => p.id === id);
    if (!provider || provider.status === "coming_soon") return;
    setSelectedProviders((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleReset = () => {
    setSelectedProviders(savedProviders);
  };

  const handleSave = async () => {
    if (activeKeys.length === 0) {
      toast.error("At least one identity provider must stay active");
      return;
    }

    try {
      setSaving(true);
      const res = await updateProject(projectId, {
        providers: activeKeys,
      });

      if (res?.success) {
        const nextMap = {};
        activeKeys.forEach((k) => {
          nextMap[k] = true;
        });
        setSavedProviders(nextMap);
        toast.success("Identity providers updated");
        onUpdated?.();
      }
    } catch {
      toast.error("Failed to update providers");
    } finally {
      setSaving(false);
    }
  };

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setCategoryFilter("all");
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 font-mono text-xs">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        <span className="text-muted-foreground">
          QUERYING IDENTITY CATALOG...
        </span>
      </div>
    );
  }

  return (
    <div
      className={
        embedded
          ? "space-y-6 mt-2"
          : "min-h-screen bg-background text-foreground antialiased relative isolate"
      }
    >
      {/* Matrix Background for Standalone Route */}
      {!embedded && (
        <div className="fixed inset-0 w-full h-full pointer-events-none -z-10 overflow-hidden bg-background">
          <div className="absolute inset-0 grid-matrix opacity-40 dark:opacity-20" />
          <div className="absolute inset-0 bg-radial from-transparent via-transparent to-muted/50 dark:to-background/60" />
        </div>
      )}

      {/* Standalone Top Bar */}
      {!embedded && (
        <header className="border-b border-border bg-background/85 backdrop-blur-md sticky top-0 z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() =>
                  onBack ? onBack() : navigate(`/projects/${projectId}`)
                }
                aria-label="Back to project"
                className="h-8 w-8 rounded border-border cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </Button>
              <div>
                <div className="flex items-center text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
                  <span>{project?.name || "PROJECT"}</span>
                  <TechSeparator />
                  <span>IDENTITY RUNTIME</span>
                </div>
                <h1 className="text-base font-bold text-foreground">
                  Identity Provider Catalog
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={refreshEnvConfig}
                disabled={refreshingConfig}
                className="h-8 px-3 text-xs font-mono border-border cursor-pointer gap-1.5"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshingConfig ? "animate-spin" : ""}`}
                />
                <span>Check Env</span>
              </Button>

              {hasChanges && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  disabled={saving}
                  className="h-8 px-2.5 text-xs font-mono cursor-pointer text-muted-foreground hover:text-foreground"
                >
                  Discard
                </Button>
              )}

              <Button
                type="button"
                onClick={handleSave}
                disabled={saving || !hasChanges || activeKeys.length === 0}
                className="h-8 px-4 text-xs font-mono shrink-0 cursor-pointer shadow-xs"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                ) : (
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                )}
                <span>{hasChanges ? "Save Changes" : "Synced"}</span>
              </Button>
            </div>
          </div>
        </header>
      )}

      <div
        className={
          embedded
            ? "space-y-6"
            : "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6"
        }
      >
        {/* Embedded Section Header (Matches API Keys & Users tabs) */}
        {embedded && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                Identity Providers
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Toggle authentication providers for this project, inspect OAuth
                callback URLs, and check backend credential readiness.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={refreshEnvConfig}
                disabled={refreshingConfig}
                title="Re-check backend environment configuration"
                className="h-9 px-3 text-xs font-mono border-border bg-card hover:bg-accent cursor-pointer gap-1.5"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshingConfig ? "animate-spin" : ""}`}
                />
                <span>Refresh Status</span>
              </Button>

              {hasChanges && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReset}
                  disabled={saving}
                  className="h-9 px-3 text-xs font-mono border-border cursor-pointer gap-1.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Discard</span>
                </Button>
              )}

              <Button
                type="button"
                onClick={handleSave}
                disabled={saving || !hasChanges || activeKeys.length === 0}
                className="h-9 px-4 text-xs font-mono shrink-0 cursor-pointer shadow-xs gap-1.5"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : hasChanges ? (
                  <Save className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>{hasChanges ? "Save Selection" : "Saved"}</span>
              </Button>
            </div>
          </div>
        )}

        {/* Filter & Search Toolbar */}
        <div className="rounded-xl border border-border bg-card p-3 sm:p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                type="text"
                aria-label="Search identity providers"
                placeholder="Search providers, protocols, or env vars..."
                className="pl-9 pr-9 h-9 text-xs font-mono bg-background border-input text-foreground"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger
                aria-label="Filter by category"
                className="h-9 w-full sm:w-44 text-xs font-mono bg-background border-input"
              >
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent className="font-mono text-xs">
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat === "all" ? "All Categories" : cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Status Filter Pills */}
          <div
            className="flex items-center gap-1 flex-wrap"
            role="group"
            aria-label="Filter providers by status"
          >
            {STATUS_FILTERS.map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-mono inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isActive
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      isActive
                        ? "bg-primary-foreground/15 text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {counts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pending Changes / Validation Notice */}
        {(hasChanges || activeKeys.length === 0) && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono ${
              activeKeys.length === 0
                ? "border-destructive/40 bg-destructive/5 text-destructive"
                : "border-emerald-500/30 bg-emerald-500/5 text-foreground"
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  activeKeys.length === 0
                    ? "bg-destructive"
                    : "bg-emerald-500 animate-pulse"
                }`}
              />
              {activeKeys.length === 0 ? (
                <span>
                  At least one identity provider must remain enabled before
                  saving.
                </span>
              ) : (
                <span>
                  Unsaved selection ({activeKeys.length} active:{" "}
                  <span className="text-muted-foreground">
                    {activeKeys.join(", ")}
                  </span>
                  )
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleReset}
                className="h-7 px-2.5 text-[11px] font-mono cursor-pointer"
              >
                Reset
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSave}
                disabled={saving || activeKeys.length === 0}
                className="h-7 px-3 text-[11px] font-mono cursor-pointer"
              >
                {saving ? "Saving..." : "Apply Changes"}
              </Button>
            </div>
          </div>
        )}

        {/* Empty Filter State */}
        {filteredProviders.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-card/50 py-14 px-6 text-center space-y-3">
            <Search className="h-8 w-8 mx-auto text-muted-foreground/50" />
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                No matching identity providers
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Try adjusting your search term, category, or status filter.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={clearFilters}
              className="h-8 px-3 text-xs font-mono cursor-pointer"
            >
              Reset Filters
            </Button>
          </div>
        )}

        {/* Section 1: Ready to Use */}
        {activeProviders.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2 font-mono text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <h3 className="font-bold text-foreground uppercase tracking-wider">
                  Ready to Use
                </h3>
              </div>
              <span className="text-muted-foreground text-[11px]">
                {activeProviders.filter((p) => selectedProviders[p.id]).length}{" "}
                ACTIVE / {activeProviders.length} CONFIGURED
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {activeProviders.map((p) => (
                <ProviderCard
                  key={p.id}
                  p={p}
                  isSelected={selectedProviders[p.id]}
                  isConfigured={true}
                  backendMessage={backendConfig[p.id]?.message}
                  onToggle={toggleProvider}
                  onViewDocs={setSelectedSpec}
                />
              ))}
            </div>
          </section>
        )}

        {/* Section 2: Setup Required */}
        {setupProviders.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2 font-mono text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                <h3 className="font-bold text-foreground uppercase tracking-wider">
                  Setup Required
                </h3>
              </div>
              <span className="text-muted-foreground text-[11px]">
                {setupProviders.length} NEED CREDENTIALS
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {setupProviders.map((p) => (
                <ProviderCard
                  key={p.id}
                  p={p}
                  isSelected={selectedProviders[p.id]}
                  isConfigured={false}
                  backendMessage={backendConfig[p.id]?.message}
                  onToggle={toggleProvider}
                  onViewDocs={setSelectedSpec}
                />
              ))}
            </div>
          </section>
        )}

        {/* Section 3: Protocol Roadmap (Collapsible unless searched/filtered) */}
        {upcomingProviders.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <button
                type="button"
                aria-expanded={isRoadmapVisible}
                onClick={() => setRoadmapExpanded((prev) => !prev)}
                className="flex items-center gap-2 font-mono text-xs font-bold text-muted-foreground hover:text-foreground uppercase tracking-wider cursor-pointer transition-colors"
              >
                {isRoadmapVisible ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                <span>Protocol Roadmap</span>
                <Badge variant="mono" className="ml-1">
                  {upcomingProviders.length} PLANNED
                </Badge>
              </button>

              {!isRoadmapVisible && (
                <button
                  type="button"
                  onClick={() => setRoadmapExpanded(true)}
                  className="text-[11px] font-mono text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Show all planned
                </button>
              )}
            </div>

            {isRoadmapVisible && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {upcomingProviders.map((p) => (
                  <ProviderCard
                    key={p.id}
                    p={p}
                    isSelected={false}
                    onToggle={toggleProvider}
                    onViewDocs={setSelectedSpec}
                    isUpcoming
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Provider Specification & Setup Dialog */}
      <Dialog
        open={Boolean(selectedSpec)}
        onOpenChange={(open) => !open && setSelectedSpec(null)}
      >
        <DialogContent className="max-w-2xl bg-card border border-border p-0 overflow-hidden rounded-xl shadow-xl text-card-foreground max-h-[85dvh] flex flex-col">
          {selectedSpec && (
            <>
              <div className="p-6 border-b border-border bg-muted/40">
                <div className="flex items-start justify-between gap-4 pr-6">
                  <div className="flex items-center gap-4 min-w-0">
                    <ProviderLogo provider={selectedSpec} size="lg" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <DialogTitle className="text-base font-bold text-foreground">
                          {selectedSpec.name}
                        </DialogTitle>
                        {selectedSpec.status === "coming_soon" ? (
                          <Badge variant="mono">ROADMAP</Badge>
                        ) : selectedProviders[selectedSpec.id] ? (
                          <Badge
                            variant="success"
                            className="font-mono text-[10px]"
                          >
                            ACTIVE IN PROJECT
                          </Badge>
                        ) : backendConfig[selectedSpec.id]?.isConfigured ? (
                          <Badge
                            variant="info"
                            className="font-mono text-[10px]"
                          >
                            READY ON SERVER
                          </Badge>
                        ) : (
                          <Badge
                            variant="warning"
                            className="font-mono text-[10px]"
                          >
                            SETUP REQUIRED
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider mt-1">
                        {selectedSpec.type} · {selectedSpec.category}
                      </p>
                    </div>
                  </div>
                </div>
                <DialogDescription className="text-xs text-muted-foreground leading-relaxed mt-3">
                  {selectedSpec.description}
                </DialogDescription>
              </div>

              <div className="p-6 space-y-6 overflow-y-auto overscroll-contain text-xs">
                {/* OAuth Callback URI */}
                {selectedSpec.id !== "local" &&
                  selectedSpec.id !== "magic-link" && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-wider">
                          OAuth Callback URI
                        </span>
                        <CopyInlineButton
                          text={getCallbackUrl(selectedSpec.id)}
                          label="Copy URL"
                        />
                      </div>
                      <div className="p-2.5 rounded-lg bg-muted/60 border border-border font-mono text-[11px] text-foreground break-all select-all">
                        {getCallbackUrl(selectedSpec.id)}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Register this exact redirect URL inside your{" "}
                        {selectedSpec.name} developer application settings.
                      </p>
                    </div>
                  )}

                {/* Backend Environment Variables */}
                {selectedSpec.env_vars?.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-wider">
                        Backend Environment Variables (.env)
                      </span>
                      <CopyInlineButton
                        text={buildEnvSnippet(selectedSpec)}
                        label="Copy .env"
                      />
                    </div>
                    <pre className="p-3 rounded-lg bg-[#0a0b0e] border border-[#22242c] font-mono text-[11px] text-emerald-400 overflow-x-auto leading-relaxed">
                      {buildEnvSnippet(selectedSpec)}
                    </pre>
                  </div>
                )}

                {/* SDK Integration Preview */}
                {selectedSpec.status !== "coming_soon" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                        <Terminal className="h-3 w-3" />
                        <span>SDK Usage (@authsphere/sdk)</span>
                      </span>
                      <CopyInlineButton
                        text={buildSdkSnippet(selectedSpec)}
                        label="Copy Snippet"
                      />
                    </div>
                    <pre className="p-3 rounded-lg bg-[#0a0b0e] border border-[#22242c] font-mono text-[11px] text-neutral-200 overflow-x-auto leading-relaxed">
                      {buildSdkSnippet(selectedSpec)}
                    </pre>
                  </div>
                )}

                {/* Flows & Capabilities */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1">
                  <div className="space-y-4">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                        Supported Flows
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedSpec.flows.map((f) => (
                          <span
                            key={f}
                            className="px-2 py-0.5 bg-muted border border-border rounded text-[11px] font-mono text-foreground"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>

                    {selectedSpec.platforms?.length > 0 && (
                      <div>
                        <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                          Target Platforms
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedSpec.platforms.map((pl) => (
                            <span
                              key={pl}
                              className="px-2 py-0.5 bg-muted/50 border border-border rounded text-[11px] font-mono text-muted-foreground"
                            >
                              {pl}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                        Capabilities
                      </span>
                      <ul className="space-y-1.5 text-muted-foreground text-xs">
                        {selectedSpec.capabilities.map((c) => (
                          <li key={c} className="flex items-center gap-2">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {selectedSpec.limitations && (
                      <div>
                        <span className="text-[10px] font-mono font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                          Limitations
                        </span>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {selectedSpec.limitations}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-border bg-muted/30 flex items-center justify-between gap-3">
                {selectedSpec.status !== "coming_soon" &&
                backendConfig[selectedSpec.id]?.isConfigured ? (
                  <Button
                    type="button"
                    variant={
                      selectedProviders[selectedSpec.id] ? "outline" : "default"
                    }
                    size="sm"
                    onClick={() => toggleProvider(selectedSpec.id)}
                    className="h-8 px-3 text-xs font-mono cursor-pointer"
                  >
                    {selectedProviders[selectedSpec.id]
                      ? "Disable for Project"
                      : "Enable for Project"}
                  </Button>
                ) : (
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {selectedSpec.status === "coming_soon"
                      ? "Scheduled on protocol roadmap"
                      : "Configure backend .env then refresh status"}
                  </span>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedSpec(null)}
                  className="h-8 px-4 text-xs font-mono border-border cursor-pointer"
                >
                  Close
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProvidersPage;
