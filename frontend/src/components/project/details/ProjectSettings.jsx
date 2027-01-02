import { useState, useMemo } from "react";
import {
  Save,
  Settings,
  Globe,
  ShieldCheck,
  Lock,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { updateProject, deleteProject } from "@/api/ProjectAPI";
import { toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import { allProvidersList } from "@/lib/providers";
import TechSeparator from "@/components/common/TechSeparator";
import {
  cleanList,
  isValidHttpUrl,
  validateOrigin,
} from "./settings/settingsHelpers";
import { ProjectAuthFlowSection } from "./settings/ProjectAuthFlowSection";
import { ProjectSecuritySection } from "./settings/ProjectSecuritySection";
import { ProjectDangerZoneSection } from "./settings/ProjectDangerZoneSection";

const ProjectSettings = ({ project, onUpdated }) => {
  const navigate = useNavigate();

  // Form State
  const [name, setName] = useState(project.name || "");
  const [logoUrl, setLogoUrl] = useState(project.logoUrl || "");
  const [logoFailed, setLogoFailed] = useState(false);

  const [redirectUris, setRedirectUris] = useState(
    project.redirectUris?.length ? project.redirectUris : [""],
  );
  const [allowedOrigins, setAllowedOrigins] = useState(
    project.allowedOrigins?.length ? project.allowedOrigins : [""],
  );

  const [requireEmail, setRequireEmail] = useState(
    Boolean(project.settings?.requireEmailVerification),
  );
  const [mfaEnabled, setMfaEnabled] = useState(
    Boolean(project.settings?.mfaEnabled),
  );

  const [accessTokenVal, setAccessTokenVal] = useState(
    project.settings?.tokenValidity?.accessToken?.toString() || "900",
  );
  const [refreshTokenVal, setRefreshTokenVal] = useState(
    project.settings?.tokenValidity?.refreshToken?.toString() || "604800",
  );

  const [bruteForceEnabled, setBruteForceEnabled] = useState(
    project.settings?.bruteForceProtection?.enabled ?? true,
  );
  const [maxAttempts, setMaxAttempts] = useState(
    project.settings?.bruteForceProtection?.maxAttempts?.toString() || "5",
  );
  const [lockoutDuration, setLockoutDuration] = useState(
    project.settings?.bruteForceProtection?.lockoutDuration?.toString() ||
      "900",
  );

  // UI State
  const [activeSection, setActiveSection] = useState("general");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [confirmName, setConfirmName] = useState("");
  const [copiedId, setCopiedId] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const sections = [
    { id: "general", label: "General", icon: Settings },
    { id: "auth", label: "Auth Flow", icon: Globe },
    { id: "security", label: "Security", icon: Lock },
    { id: "providers", label: "Identity Providers", icon: ShieldCheck },
    { id: "danger", label: "Danger Zone", icon: AlertTriangle },
  ];

  const activeProvidersList = useMemo(
    () => allProvidersList.filter((p) => project.providers?.includes(p.id)),
    [project.providers],
  );

  const hasChanges = useMemo(() => {
    const cleanRedirects = cleanList(redirectUris);
    const cleanOrigins = cleanList(allowedOrigins);

    return (
      name.trim() !== (project.name || "") ||
      logoUrl.trim() !== (project.logoUrl || "") ||
      JSON.stringify(cleanRedirects) !==
        JSON.stringify(project.redirectUris || []) ||
      JSON.stringify(cleanOrigins) !==
        JSON.stringify(project.allowedOrigins || []) ||
      requireEmail !== Boolean(project.settings?.requireEmailVerification) ||
      mfaEnabled !== Boolean(project.settings?.mfaEnabled) ||
      accessTokenVal !==
        (project.settings?.tokenValidity?.accessToken?.toString() || "900") ||
      refreshTokenVal !==
        (project.settings?.tokenValidity?.refreshToken?.toString() ||
          "604800") ||
      bruteForceEnabled !==
        (project.settings?.bruteForceProtection?.enabled ?? true) ||
      maxAttempts !==
        (project.settings?.bruteForceProtection?.maxAttempts?.toString() ||
          "5") ||
      lockoutDuration !==
        (project.settings?.bruteForceProtection?.lockoutDuration?.toString() ||
          "900")
    );
  }, [
    name,
    logoUrl,
    redirectUris,
    allowedOrigins,
    requireEmail,
    mfaEnabled,
    accessTokenVal,
    refreshTokenVal,
    bruteForceEnabled,
    maxAttempts,
    lockoutDuration,
    project,
  ]);

  const clearError = (key) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const setError = (key, message) => {
    setFieldErrors((prev) => ({ ...prev, [key]: message }));
  };

  const validateSingleField = (key, value) => {
    const trimmed = value.trim();
    if (key === "name") {
      if (trimmed.length < 2) {
        setError("name", "Project name must be at least 2 characters.");
        return false;
      }
      if (trimmed.length > 100) {
        setError("name", "Project name must be 100 characters or fewer.");
        return false;
      }
    }
    if (key === "logoUrl" && trimmed && !isValidHttpUrl(trimmed)) {
      setError("logoUrl", "Logo URL must be a valid http:// or https:// URL.");
      return false;
    }
    if (key.startsWith("redirect:")) {
      if (trimmed && !isValidHttpUrl(trimmed)) {
        setError(key, "Enter a full URL starting with http:// or https://");
        return false;
      }
    }
    if (key.startsWith("origin:") && trimmed) {
      const originErr = validateOrigin(trimmed);
      if (originErr) {
        setError(key, originErr);
        return false;
      }
    }
    clearError(key);
    return true;
  };

  const validateAll = () => {
    const errors = {};
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      errors.name = "Project name must be between 2 and 100 characters.";
    }

    const trimmedLogo = logoUrl.trim();
    if (trimmedLogo && !isValidHttpUrl(trimmedLogo)) {
      errors.logoUrl = "Logo URL must be a valid http:// or https:// URL.";
    }

    const nonEmptyRedirects = cleanList(redirectUris);
    if (nonEmptyRedirects.length === 0) {
      errors["redirect:0"] = "At least one OAuth redirect URI is required.";
    }
    redirectUris.forEach((uri, idx) => {
      const trimmed = uri.trim();
      if (trimmed && !isValidHttpUrl(trimmed)) {
        errors[`redirect:${idx}`] =
          "Enter a full URL starting with http:// or https://";
      }
    });

    allowedOrigins.forEach((origin, idx) => {
      const trimmed = origin.trim();
      if (trimmed) {
        const msg = validateOrigin(trimmed);
        if (msg) errors[`origin:${idx}`] = msg;
      }
    });

    setFieldErrors(errors);

    const firstKey = Object.keys(errors)[0];
    if (firstKey) {
      if (firstKey === "name" || firstKey === "logoUrl") {
        setActiveSection("general");
      } else if (
        firstKey.startsWith("redirect:") ||
        firstKey.startsWith("origin:")
      ) {
        setActiveSection("auth");
      }
      toast.error(errors[firstKey]);
      return false;
    }
    return true;
  };

  const updateList = (list, setList, index, value, prefix) => {
    const updated = [...list];
    updated[index] = value;
    setList(updated);
    clearError(`${prefix}:${index}`);
  };

  const addToList = (list, setList) => setList([...list, ""]);

  const removeFromList = (list, setList, index, prefix) => {
    const next = list.filter((_, i) => i !== index);
    setList(next.length ? next : [""]);
    setFieldErrors((prev) => {
      const cleaned = { ...prev };
      Object.keys(cleaned).forEach((k) => {
        if (k.startsWith(`${prefix}:`)) delete cleaned[k];
      });
      return cleaned;
    });
  };

  const handleReset = () => {
    setName(project.name || "");
    setLogoUrl(project.logoUrl || "");
    setLogoFailed(false);
    setRedirectUris(project.redirectUris?.length ? project.redirectUris : [""]);
    setAllowedOrigins(
      project.allowedOrigins?.length ? project.allowedOrigins : [""],
    );
    setRequireEmail(Boolean(project.settings?.requireEmailVerification));
    setMfaEnabled(Boolean(project.settings?.mfaEnabled));
    setAccessTokenVal(
      project.settings?.tokenValidity?.accessToken?.toString() || "900",
    );
    setRefreshTokenVal(
      project.settings?.tokenValidity?.refreshToken?.toString() || "604800",
    );
    setBruteForceEnabled(
      project.settings?.bruteForceProtection?.enabled ?? true,
    );
    setMaxAttempts(
      project.settings?.bruteForceProtection?.maxAttempts?.toString() || "5",
    );
    setLockoutDuration(
      project.settings?.bruteForceProtection?.lockoutDuration?.toString() ||
        "900",
    );
    setFieldErrors({});
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(project._id);
      setCopiedId(true);
      toast.success("Project ID copied");
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.error("Failed to copy Project ID");
    }
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!validateAll()) return;

    try {
      setSaving(true);
      const payload = {
        name: name.trim(),
        logoUrl: logoUrl.trim(),
        redirectUris: cleanList(redirectUris),
        allowedOrigins: cleanList(allowedOrigins),
        settings: {
          requireEmailVerification: requireEmail,
          mfaEnabled,
          bruteForceProtection: {
            enabled: bruteForceEnabled,
            maxAttempts: parseInt(maxAttempts, 10),
            lockoutDuration: parseInt(lockoutDuration, 10),
          },
          tokenValidity: {
            accessToken: parseInt(accessTokenVal, 10),
            refreshToken: parseInt(refreshTokenVal, 10),
          },
        },
      };

      const res = await updateProject(project._id, payload);
      if (res?.success) {
        if (res.data) {
          setName(res.data.name || "");
          setLogoUrl(res.data.logoUrl || "");
          setRedirectUris(
            res.data.redirectUris?.length ? res.data.redirectUris : [""],
          );
          setAllowedOrigins(
            res.data.allowedOrigins?.length ? res.data.allowedOrigins : [""],
          );
        }
        toast.success("Project settings saved");
        await onUpdated?.();
      }
    } catch (err) {
      toast.error(err?.message || "Failed to update settings");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = async () => {
    try {
      setDeleting(true);
      await deleteProject(project._id);
      toast.success("Project deleted");
      navigate("/dashboard");
    } catch {
      toast.error("Failed to delete project");
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 items-start mt-2">
      {/* Sidebar Navigation */}
      <aside className="w-full lg:w-64 shrink-0 lg:sticky lg:top-24">
        <nav
          aria-label="Project settings sections"
          className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0 no-scrollbar border-b lg:border-b-0 lg:border-r border-border lg:pr-6"
        >
          {sections.map((section) => {
            const Icon = section.icon;
            const isActive = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => setActiveSection(section.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-mono transition-colors whitespace-nowrap lg:w-full cursor-pointer ${
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                    : section.id === "danger"
                      ? "text-destructive dark:text-rose-400 hover:bg-destructive/10"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{section.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <form
        id="project-settings-form"
        onSubmit={handleSave}
        noValidate
        className="flex-1 space-y-6 min-w-0 pb-24 w-full"
      >
        {/* 1. GENERAL */}
        {activeSection === "general" && (
          <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
            <div className="px-6 py-3.5 border-b border-border flex items-center justify-between text-xs font-mono bg-muted/50">
              <span className="font-semibold text-foreground flex items-center gap-2">
                <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                <span>GENERAL</span>
              </span>
              <span className="text-[11px] text-muted-foreground">
                STATUS: {(project.status || "active").toUpperCase()}
              </span>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label
                    htmlFor="project-name"
                    className="text-xs font-semibold text-foreground"
                  >
                    Project Name
                  </Label>
                  <Input
                    id="project-name"
                    name="name"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      clearError("name");
                    }}
                    onBlur={(e) => validateSingleField("name", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={
                      fieldErrors.name
                        ? "project-name-error"
                        : "project-name-help"
                    }
                    placeholder="Acme Web App"
                    className="bg-background/50 text-sm"
                  />
                  {fieldErrors.name ? (
                    <p
                      id="project-name-error"
                      className="text-[11px] text-destructive dark:text-rose-400"
                    >
                      {fieldErrors.name}
                    </p>
                  ) : (
                    <p
                      id="project-name-help"
                      className="text-[11px] text-muted-foreground leading-relaxed"
                    >
                      Shown in the dashboard, audit logs, and OTP email headers.
                      Changing it does not affect API keys.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="project-logo"
                    className="text-xs font-semibold text-foreground"
                  >
                    Logo URL
                  </Label>
                  <div className="flex items-center gap-2.5">
                    {logoUrl.trim() && !logoFailed && (
                      <div className="h-9 w-9 rounded-md border border-border bg-muted/60 flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                        <img
                          src={logoUrl.trim()}
                          alt={`${name || "Project"} logo`}
                          className="h-full w-full object-contain"
                          onError={() => setLogoFailed(true)}
                        />
                      </div>
                    )}
                    <Input
                      id="project-logo"
                      name="logoUrl"
                      type="url"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={logoUrl}
                      onChange={(e) => {
                        setLogoUrl(e.target.value);
                        setLogoFailed(false);
                        clearError("logoUrl");
                      }}
                      onBlur={(e) =>
                        validateSingleField("logoUrl", e.target.value)
                      }
                      aria-invalid={Boolean(fieldErrors.logoUrl)}
                      aria-describedby={
                        fieldErrors.logoUrl
                          ? "project-logo-error"
                          : "project-logo-help"
                      }
                      placeholder="https://example.com/logo.png"
                      className="bg-background/50 font-mono text-xs"
                    />
                  </div>
                  {fieldErrors.logoUrl ? (
                    <p
                      id="project-logo-error"
                      className="text-[11px] text-destructive dark:text-rose-400"
                    >
                      {fieldErrors.logoUrl}
                    </p>
                  ) : (
                    <p
                      id="project-logo-help"
                      className="text-[11px] text-muted-foreground leading-relaxed"
                    >
                      Optional public HTTPS image (PNG, JPG, or SVG) used in
                      email templates and consent branding.
                    </p>
                  )}
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label
                  htmlFor="project-id-readonly"
                  className="text-xs font-semibold text-foreground"
                >
                  Project ID
                </Label>
                <div className="flex items-center justify-between gap-3 px-3 py-2 bg-muted/50 rounded-lg border border-border font-mono text-xs">
                  <span
                    id="project-id-readonly"
                    className="text-foreground truncate select-all"
                  >
                    {project._id}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    aria-label="Copy Project ID"
                    className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  >
                    {copiedId ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-400">
                          COPIED
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>COPY</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Immutable project identifier. Pass as{" "}
                  <code className="px-1 py-0.5 rounded bg-muted text-foreground font-mono text-[10px]">
                    AUTH_SPHERE_PROJECT_ID
                  </code>{" "}
                  or{" "}
                  <code className="px-1 py-0.5 rounded bg-muted text-foreground font-mono text-[10px]">
                    projectId
                  </code>{" "}
                  in <code className="font-mono text-[10px]">initAuth()</code>.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* 2. AUTH FLOW */}
        {activeSection === "auth" && (
          <ProjectAuthFlowSection
            redirectUris={redirectUris}
            setRedirectUris={setRedirectUris}
            allowedOrigins={allowedOrigins}
            setAllowedOrigins={setAllowedOrigins}
            fieldErrors={fieldErrors}
            updateList={updateList}
            addToList={addToList}
            removeFromList={removeFromList}
            validateSingleField={validateSingleField}
          />
        )}

        {/* 3. SECURITY */}
        {activeSection === "security" && (
          <ProjectSecuritySection
            projectId={project._id}
            requireEmail={requireEmail}
            setRequireEmail={setRequireEmail}
            mfaEnabled={mfaEnabled}
            setMfaEnabled={setMfaEnabled}
            accessTokenVal={accessTokenVal}
            setAccessTokenVal={setAccessTokenVal}
            refreshTokenVal={refreshTokenVal}
            setRefreshTokenVal={setRefreshTokenVal}
            bruteForceEnabled={bruteForceEnabled}
            setBruteForceEnabled={setBruteForceEnabled}
            maxAttempts={maxAttempts}
            setMaxAttempts={setMaxAttempts}
            lockoutDuration={lockoutDuration}
            setLockoutDuration={setLockoutDuration}
          />
        )}

        {/* 4. IDENTITY PROVIDERS */}
        {activeSection === "providers" && (
          <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
            <div className="px-6 py-3.5 border-b border-border flex items-center justify-between text-xs font-mono bg-muted/50">
              <span className="font-semibold text-foreground flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                <span>ENROLLED IDENTITY PROVIDERS</span>
              </span>
              <span className="text-[11px] text-muted-foreground">
                {activeProvidersList.length} ACTIVE
              </span>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
                  Providers enabled on this project are accepted by{" "}
                  <code className="font-mono text-[11px] text-foreground">
                    /sdk/authorize
                  </code>
                  . Toggle providers or inspect callback URLs in the Providers
                  catalog.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  asChild
                  className="gap-1.5 shrink-0 self-start sm:self-auto font-mono text-xs cursor-pointer"
                >
                  <Link to={`/projects/${project._id}/providers`}>
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Manage Providers</span>
                  </Link>
                </Button>
              </div>

              {activeProvidersList.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-xl border border-dashed border-border bg-muted/20">
                  <p className="text-xs font-mono text-muted-foreground">
                    No providers enabled for this project.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {activeProvidersList.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col items-center justify-between p-4 rounded-lg border border-border bg-background/50 text-center"
                    >
                      <div className="w-full flex items-center justify-between text-[10px] font-mono text-muted-foreground mb-2.5">
                        <span className="truncate uppercase">
                          {p.type?.split(" ")[0] || "AUTH"}
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          <span>ACTIVE</span>
                        </span>
                      </div>

                      <div className="h-10 w-10 rounded-lg bg-muted border border-border flex items-center justify-center p-2 mb-2.5">
                        {p.logo ? (
                          <img
                            src={p.logo}
                            alt=""
                            className={`h-full w-full object-contain ${
                              p.monochrome ? "dark:invert" : ""
                            }`}
                            loading="lazy"
                          />
                        ) : (
                          <ShieldCheck className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>

                      <div className="w-full min-w-0">
                        <p className="text-xs font-semibold font-mono text-foreground truncate">
                          {p.name}
                        </p>
                        <p className="text-[10px] font-mono text-muted-foreground truncate mt-0.5">
                          {p.id}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* 5. DANGER ZONE */}
        {activeSection === "danger" && (
          <ProjectDangerZoneSection
            projectName={project.name}
            deleteDialogOpen={deleteDialogOpen}
            setDeleteDialogOpen={setDeleteDialogOpen}
            confirmName={confirmName}
            setConfirmName={setConfirmName}
            deleting={deleting}
            onDeleteProject={handleDeleteProject}
          />
        )}
      </form>

      {/* Unsaved Changes Action Bar */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 lg:left-auto lg:right-12 lg:translate-x-0 z-30">
        <div
          role="status"
          className={`flex items-center gap-3 p-2.5 pl-4 rounded-xl border border-border bg-card/95 backdrop-blur-md shadow-2xl transition-[opacity,transform] duration-200 font-mono ${
            hasChanges
              ? "scale-100 opacity-100 translate-y-0"
              : "scale-95 opacity-0 translate-y-10 pointer-events-none"
          }`}
        >
          <span className="text-xs font-semibold text-foreground flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            <span>Unsaved changes</span>
          </span>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            disabled={saving}
            className="h-8 px-2.5 font-mono text-xs text-muted-foreground hover:text-foreground cursor-pointer gap-1.5"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </Button>

          <Button
            type="submit"
            form="project-settings-form"
            disabled={saving}
            size="sm"
            className="rounded-lg px-4 h-8 font-mono text-xs font-semibold cursor-pointer shadow-xs gap-1.5"
          >
            <Save className="h-3 w-3" />
            <span>{saving ? "Saving…" : "Save Changes"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ProjectSettings;
