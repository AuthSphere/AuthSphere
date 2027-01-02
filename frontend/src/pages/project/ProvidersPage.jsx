import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Search,
  ArrowLeft,
  Save,
  Loader2,
  Info,
  CheckCircle2,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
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

const ProviderLogo = ({ provider, size = "md" }) => {
  const [imageError, setImageError] = useState(false);
  const sizeClass =
    size === "lg" ? "h-10 w-10 rounded-lg p-2" : "h-10 w-10 rounded-lg p-2";

  return (
    <div
      className={`${sizeClass} bg-muted border border-border flex items-center justify-center shrink-0 overflow-hidden`}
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
        <span className="text-[11px] font-bold font-mono text-muted-foreground">
          {provider.name.charAt(0)}
        </span>
      )}
    </div>
  );
};

const CopyButton = ({ text, label = "COPY" }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-500" />
          <span className="text-emerald-600 dark:text-emerald-400">COPIED</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
};

const ProviderCard = ({
  p,
  isSelected,
  isConfigured,
  onToggle,
  onViewDocs,
  isUpcoming,
}) => {
  const handleCardAction = () => {
    if (isUpcoming || !isConfigured) {
      onViewDocs(p);
      return;
    }
    onToggle(p.id);
  };

  return (
    <article
      className={`group relative rounded-lg border transition-colors duration-150 ${
        isSelected
          ? "border-primary bg-card shadow-xs"
          : isUpcoming
            ? "border-border/60 bg-background/40 hover:border-border"
            : "border-border bg-background/50 hover:border-primary/40"
      }`}
    >
      {/* Stretched primary button keeps card 1-click without nesting interactive controls */}
      <button
        type="button"
        onClick={handleCardAction}
        aria-pressed={
          !isUpcoming && isConfigured ? Boolean(isSelected) : undefined
        }
        className="w-full flex flex-col items-center justify-between p-4 pr-4 text-center cursor-pointer rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="w-full flex items-center justify-start min-h-4 mb-1.5">
          {isSelected ? (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>selected</span>
            </span>
          ) : isConfigured ? (
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
          ) : null}
        </div>

        <div className="my-1">
          <ProviderLogo provider={p} />
        </div>

        <div className="w-full min-w-0 mt-2.5 space-y-1">
          <p className="text-xs font-semibold font-mono text-foreground truncate">
            {p.name}
          </p>
          <div className="flex items-center justify-center min-h-3.5">
            {isSelected ? (
              <span className="text-[10px] font-bold font-mono text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
                ACTIVE
              </span>
            ) : !isUpcoming && !isConfigured ? (
              <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 uppercase tracking-widest">
                SETUP REQ
              </span>
            ) : (
              <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">
                {isUpcoming ? "ROADMAP" : "AVAILABLE"}
              </span>
            )}
          </div>
        </div>
      </button>

      {/* Sibling details button above card button */}
      <button
        type="button"
        onClick={() => onViewDocs(p)}
        aria-label={`${p.name} specifications`}
        title={`${p.name} specs & setup`}
        className="absolute top-2 right-2 z-10 h-6 w-6 rounded flex items-center justify-center text-muted-foreground/60 hover:text-foreground hover:bg-muted transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
    </article>
  );
};

const ProvidersPage = ({ embedded = false, onBack, onUpdated }) => {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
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
        if (!cancelled) toast.error("Failed to fetch project details");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const handleRefreshConfig = async () => {
    try {
      setRefreshing(true);
      const configRes = await getConfiguredProviders(projectId);
      if (configRes?.success) {
        setBackendConfig(configRes.data || {});
        toast.success("Provider environment status refreshed");
      }
    } catch {
      toast.error("Failed to refresh provider status");
    } finally {
      setRefreshing(false);
    }
  };

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allProvidersList;
    return allProvidersList.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q),
    );
  }, [searchQuery]);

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

  const isRoadmapVisible = roadmapExpanded || Boolean(searchQuery.trim());

  const toggleProvider = (id) => {
    const provider = allProvidersList.find((p) => p.id === id);
    if (!provider || provider.status === "coming_soon") return;
    setSelectedProviders((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSave = async () => {
    if (activeKeys.length === 0) {
      toast.error("At least one identity provider must be active");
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
      {!embedded && (
        <div className="fixed inset-0 w-full h-full pointer-events-none -z-10 overflow-hidden bg-background">
          <div className="absolute inset-0 grid-matrix opacity-40 dark:opacity-20" />
          <div className="absolute inset-0 bg-radial from-transparent via-transparent to-muted/50 dark:to-background/60" />
        </div>
      )}

      {/* Standalone Header */}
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
                  Federated Provider Catalog
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-1 sm:max-w-md justify-end">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search providers..."
                  className="pl-9 pr-8 h-8 text-xs font-mono bg-background border-input text-foreground"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleRefreshConfig}
                disabled={refreshing}
                title="Refresh backend provider status"
                className="h-8 w-8 border-border bg-card hover:bg-accent cursor-pointer shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
              </Button>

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
                <span>{hasChanges ? "SYNC CHANGES" : "SYNCED"}</span>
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
        {/* Embedded Section Header (Matches API Keys & Users Tabs) */}
        {embedded && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                Identity Providers
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Select authentication providers for this project or inspect
                backend configuration requirements.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search providers..."
                  className="pl-9 pr-8 h-9 w-56 sm:w-64 font-mono text-xs border-input bg-background text-foreground"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleRefreshConfig}
                disabled={refreshing}
                title="Refresh backend provider status"
                className="h-9 w-9 border-border bg-card hover:bg-accent text-foreground cursor-pointer shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
              </Button>

              {hasChanges && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedProviders(savedProviders)}
                  disabled={saving}
                  className="h-9 px-3 text-xs font-mono text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Reset
                </Button>
              )}

              <Button
                type="button"
                onClick={handleSave}
                disabled={saving || !hasChanges || activeKeys.length === 0}
                className="h-9 px-4 text-xs font-mono shrink-0 cursor-pointer shadow-xs"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                ) : (
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                )}
                <span>{hasChanges ? "SAVE SELECTION" : "SAVED"}</span>
              </Button>
            </div>
          </div>
        )}

        {/* Empty Search State */}
        {filteredProviders.length === 0 && (
          <div className="border border-border bg-card rounded-xl py-12 px-6 text-center space-y-2">
            <p className="text-xs font-mono text-muted-foreground">
              No providers matching &ldquo;{searchQuery}&rdquo;
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSearchQuery("")}
              className="h-8 px-3 text-xs font-mono cursor-pointer"
            >
              Clear Search
            </Button>
          </div>
        )}

        {/* Section 1: Ready to Use */}
        {activeProviders.length > 0 && (
          <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between text-xs font-mono bg-muted/50">
              <span className="font-semibold text-foreground uppercase tracking-wider">
                READY TO USE
              </span>
              <span className="text-muted-foreground text-[11px]">
                {activeKeys.length} ACTIVE · {activeProviders.length} READY
              </span>
            </div>
            <div className="p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {activeProviders.map((p) => (
                <ProviderCard
                  key={p.id}
                  p={p}
                  isSelected={selectedProviders[p.id]}
                  isConfigured={true}
                  onToggle={toggleProvider}
                  onViewDocs={setSelectedSpec}
                />
              ))}
            </div>
          </section>
        )}

        {/* Section 2: Setup Required */}
        {setupProviders.length > 0 && (
          <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between text-xs font-mono bg-muted/50">
              <span className="font-semibold text-foreground uppercase tracking-wider">
                SETUP REQUIRED
              </span>
              <span className="text-muted-foreground text-[11px]">
                {setupProviders.length} PROTOCOLS
              </span>
            </div>
            <div className="p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {setupProviders.map((p) => (
                <ProviderCard
                  key={p.id}
                  p={p}
                  isSelected={selectedProviders[p.id]}
                  isConfigured={false}
                  onToggle={toggleProvider}
                  onViewDocs={setSelectedSpec}
                />
              ))}
            </div>
          </section>
        )}

        {/* Section 3: Protocol Roadmap (Collapsible) */}
        {upcomingProviders.length > 0 && (
          <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
            <button
              type="button"
              aria-expanded={isRoadmapVisible}
              onClick={() => setRoadmapExpanded((prev) => !prev)}
              className="w-full px-5 py-3 flex items-center justify-between text-xs font-mono bg-muted/50 hover:bg-muted/70 transition-colors cursor-pointer"
            >
              <span className="font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                {isRoadmapVisible ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                <span>PROTOCOL ROADMAP</span>
              </span>
              <span className="text-muted-foreground text-[11px]">
                {upcomingProviders.length} UPCOMING
              </span>
            </button>

            {isRoadmapVisible && (
              <div className="p-5 border-t border-border grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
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

      {/* Specification & Setup Dialog */}
      <Dialog
        open={Boolean(selectedSpec)}
        onOpenChange={(open) => !open && setSelectedSpec(null)}
      >
        <DialogContent className="max-w-2xl bg-card border border-border p-0 overflow-hidden rounded-xl shadow-xl text-card-foreground max-h-[85dvh] flex flex-col">
          {selectedSpec && (
            <div className="flex flex-col text-xs font-mono overflow-hidden">
              <div className="p-6 border-b border-border bg-muted/50">
                <div className="flex items-center gap-4 mb-3 pr-6">
                  <ProviderLogo provider={selectedSpec} size="lg" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <DialogTitle className="text-sm font-bold text-foreground">
                        {selectedSpec.name}
                      </DialogTitle>
                      {selectedSpec.status === "coming_soon" ? (
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
                          · ROADMAP
                        </span>
                      ) : selectedProviders[selectedSpec.id] ? (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold uppercase tracking-wider">
                          · ACTIVE
                        </span>
                      ) : backendConfig[selectedSpec.id]?.isConfigured ? (
                        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
                          · AVAILABLE
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold uppercase tracking-wider">
                          · SETUP REQUIRED
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">
                      {selectedSpec.type}
                    </p>
                  </div>
                </div>
                <DialogDescription className="text-xs text-muted-foreground font-sans leading-relaxed">
                  {selectedSpec.description}
                </DialogDescription>
              </div>

              <div className="p-6 space-y-5 overflow-y-auto overscroll-contain">
                {selectedSpec.id !== "local" &&
                  selectedSpec.id !== "magic-link" && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                          OAUTH CALLBACK URI
                        </span>
                        <CopyButton
                          text={getCallbackUrl(selectedSpec.id)}
                          label="COPY URL"
                        />
                      </div>
                      <div className="p-2.5 rounded-lg bg-muted/60 border border-border text-[11px] text-foreground break-all select-all">
                        {getCallbackUrl(selectedSpec.id)}
                      </div>
                    </div>
                  )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                        SUPPORTED FLOWS
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedSpec.flows.map((f) => (
                          <span
                            key={f}
                            className="px-2 py-0.5 bg-muted border border-border rounded text-[10px] text-foreground"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>

                    {selectedSpec.env_vars?.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                            REQUIRED ENV VARIABLES
                          </span>
                          <CopyButton
                            text={buildEnvSnippet(selectedSpec)}
                            label="COPY .ENV"
                          />
                        </div>
                        <pre className="p-3 rounded-lg bg-(--code-bg) border border-(--code-border) text-[10px] text-emerald-400 overflow-x-auto leading-relaxed">
                          {buildEnvSnippet(selectedSpec)}
                        </pre>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                        CAPABILITIES
                      </span>
                      <ul className="space-y-1.5 text-muted-foreground font-sans text-xs">
                        {selectedSpec.capabilities.map((c) => (
                          <li key={c} className="flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {selectedSpec.limitations && (
                      <div>
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                          LIMITATIONS
                        </span>
                        <p className="text-[11px] text-muted-foreground leading-relaxed font-sans">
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
                    onClick={() => toggleProvider(selectedSpec.id)}
                    className="h-8 px-3 text-xs font-mono cursor-pointer"
                  >
                    {selectedProviders[selectedSpec.id]
                      ? "DEACTIVATE"
                      : "ACTIVATE"}
                  </Button>
                ) : (
                  <span className="text-[10px] text-muted-foreground">
                    {selectedSpec.status === "coming_soon"
                      ? "Scheduled on roadmap"
                      : "Add credentials to backend .env and refresh"}
                  </span>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedSpec(null)}
                  className="h-8 px-4 text-xs font-mono border-border cursor-pointer"
                >
                  DISMISS
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProvidersPage;
