import React, { useState } from "react";
import {
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  Globe,
  ShieldCheck,
  AlertTriangle,
  Code2,
  Terminal as TerminalIcon,
  CheckCircle2,
  AlertCircle,
  Lock,
  ListChecks,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { rotateProjectKeys } from "@/api/ProjectAPI";
import { allProvidersList } from "@/lib/providers";

const BASE_BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL || "http://localhost:8000"
).replace(/\/+$/, "");

const isLoopbackUrl = (raw) => {
  try {
    const u = new URL(raw);
    return /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(u.hostname);
  } catch {
    return false;
  }
};

const formatDuration = (seconds, fallback) => {
  const s = Number(seconds) || fallback;
  if (s >= 86400) return `${Math.round(s / 86400)}d`;
  if (s >= 3600) return `${Math.round(s / 3600)}h`;
  return `${Math.round(s / 60)}m`;
};

const SDK_ENDPOINTS = [
  {
    method: "GET",
    path: "/authorize",
    summary: "Start PKCE OAuth / login redirect",
    badgeClass:
      "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  },
  {
    method: "POST",
    path: "/token",
    summary: "Exchange auth code + code_verifier",
    badgeClass:
      "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
  },
  {
    method: "POST",
    path: "/refresh",
    summary: "Rotate refresh token & issue new JWT",
    badgeClass:
      "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
  },
  {
    method: "GET",
    path: "/userinfo",
    summary: "Fetch user profile via Bearer JWT",
    badgeClass:
      "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  },
  {
    method: "POST",
    path: "/logout",
    summary: "Revoke active session family",
    badgeClass:
      "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
];

const ProjectKeysCard = ({ project, onKeysRotated }) => {
  const [copiedTarget, setCopiedTarget] = useState(null);
  const [envFormat, setEnvFormat] = useState("vite");
  const [codeTab, setCodeTab] = useState("init");
  const [pkgManager, setPkgManager] = useState("npm");
  const [rotating, setRotating] = useState(false);

  const sdkBaseUrl = `${BASE_BACKEND_URL}/sdk`;
  const primaryRedirect =
    project.redirectUris?.[0] || "http://localhost:3000/callback";
  const primaryProvider = project.providers?.[0] || "google";
  const isLocalBackend = isLoopbackUrl(BASE_BACKEND_URL);

  const accessTtlLabel = formatDuration(
    project.settings?.tokenValidity?.accessToken,
    900,
  );
  const refreshTtlLabel = formatDuration(
    project.settings?.tokenValidity?.refreshToken,
    604800,
  );

  const redirectCount = project.redirectUris?.length || 0;
  const originCount = project.allowedOrigins?.length || 0;
  const providersCount = project.providers?.length || 0;
  const emailOtpRequired = Boolean(project.settings?.requireEmailVerification);

  const copyValue = async (key, text, message = "Copied to clipboard") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(key);
      toast.success(message);
      setTimeout(() => {
        setCopiedTarget((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      toast.error("Failed to copy to clipboard");
    }
  };

  const handleRotateKeys = async () => {
    try {
      setRotating(true);
      const res = await rotateProjectKeys(project._id);
      if (res.success) {
        toast.success("API keys rotated successfully");
        onKeysRotated?.();
      } else {
        toast.error(res.message || "Failed to rotate keys");
      }
    } catch (err) {
      toast.error(err.message || "Server error while rotating keys");
    } finally {
      setRotating(false);
    }
  };

  const getEnvSnippet = () => {
    if (envFormat === "vite") {
      return `VITE_AUTHSPHERE_PUBLIC_KEY="${project.publicKey}"\nVITE_AUTHSPHERE_PROJECT_ID="${project._id}"\nVITE_AUTHSPHERE_BASE_URL="${BASE_BACKEND_URL}"`;
    }
    if (envFormat === "nextjs") {
      return `NEXT_PUBLIC_AUTHSPHERE_PUBLIC_KEY="${project.publicKey}"\nNEXT_PUBLIC_AUTHSPHERE_PROJECT_ID="${project._id}"\nNEXT_PUBLIC_AUTHSPHERE_BASE_URL="${BASE_BACKEND_URL}"`;
    }
    return `AUTH_SPHERE_CLIENT_ID="${project.publicKey}"\nAUTH_SPHERE_PROJECT_ID="${project._id}"\nAUTH_SPHERE_BASE_URL="${BASE_BACKEND_URL}"`;
  };

  const getInstallCommand = () =>
    pkgManager === "pnpm"
      ? "pnpm add @authsphere/sdk"
      : "npm install @authsphere/sdk";

  const getCodeSnippet = () => {
    if (codeTab === "init") {
      return `import AuthSphere from "@authsphere/sdk";

AuthSphere.initAuth({
  publicKey: "${project.publicKey}",
  projectId: "${project._id}",
  redirectUri: "${primaryRedirect}",
  baseUrl: "${BASE_BACKEND_URL}",
});

// Start PKCE redirect or handle callback on ${primaryRedirect}
// await AuthSphere.redirectToLogin("${primaryProvider}");
// const session = await AuthSphere.handleAuthCallback();`;
    }
    if (codeTab === "react") {
      return `import AuthSphere from "@authsphere/sdk";
import { AuthSphereProvider, useAuth } from "@authsphere/sdk/react";

AuthSphere.initAuth({
  publicKey: "${project.publicKey}",
  projectId: "${project._id}",
  redirectUri: window.location.origin + "/callback",
  baseUrl: "${BASE_BACKEND_URL}",
});

export function App() {
  return (
    <AuthSphereProvider>
      <AuthGate />
    </AuthSphereProvider>
  );
}

function AuthGate() {
  const { user, isAuthenticated, logout } = useAuth();
  return isAuthenticated ? <button onClick={logout}>{user?.email}</button> : null;
}`;
    }
    if (codeTab === "login") {
      return `import AuthSphere from "@authsphere/sdk";

// 1. Trigger OAuth provider login (${primaryProvider})
await AuthSphere.redirectToLogin("${primaryProvider}");

// 2. Or call authenticated project APIs with auto-refresh
const res = await AuthSphere.fetchWithAuth("${sdkBaseUrl}/userinfo");
const profile = await res.json();`;
    }
    return `curl -X POST "${sdkBaseUrl}/token" \\
  -H "Content-Type: application/json" \\
  -d '{
    "public_key": "${project.publicKey}",
    "redirect_uri": "${primaryRedirect}",
    "code": "AUTH_CODE",
    "code_verifier": "PKCE_VERIFIER"
  }'`;
  };

  return (
    <div className="space-y-6 mt-2">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            API Credentials &amp; SDK Integration
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Client identifiers, live{" "}
            <code className="font-mono text-[11px] text-foreground">/sdk</code>{" "}
            endpoints, and PKCE setup for {project.name}.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() =>
              copyValue(
                "install-pill",
                getInstallCommand(),
                "Install command copied",
              )
            }
            className="h-8 px-3 rounded-md border border-border bg-card hover:bg-accent text-xs font-mono text-foreground inline-flex items-center gap-2 cursor-pointer transition-colors"
            title="Copy install command"
          >
            <TerminalIcon className="h-3.5 w-3.5 text-violet-500" />
            <span>{getInstallCommand()}</span>
            {copiedTarget === "install-pill" ? (
              <Check className="h-3 w-3 text-emerald-500" />
            ) : (
              <Copy className="h-3 w-3 text-muted-foreground" />
            )}
          </button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={rotating}
                className="h-8 px-3 font-mono text-xs gap-2 text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/10 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3 w-3 ${rotating ? "animate-spin" : ""}`}
                />
                <span>Rotate Keys</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="border border-border bg-card text-card-foreground">
              <AlertDialogHeader>
                <div className="h-12 w-12 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto mb-3">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <AlertDialogTitle className="text-center font-bold text-lg text-foreground">
                  Rotate API Keys?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-center text-xs font-mono text-muted-foreground leading-relaxed">
                  This immediately invalidates your current public and private
                  keys and generates a new key pair. Update client apps with the
                  new Public Key after rotating.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="mt-4">
                <AlertDialogCancel className="font-mono text-xs">
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleRotateKeys}
                  className="font-mono text-xs bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                >
                  Confirm Key Rotation
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Main Dynamic Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Workspace */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* Credentials + Live SDK Endpoints */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            {/* Active Credentials */}
            <section className="md:col-span-5 border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden flex flex-col justify-between">
              <div className="px-5 py-3 border-b border-border flex items-center justify-between text-xs font-mono bg-muted/50">
                <span className="font-semibold text-foreground flex items-center gap-2">
                  <span className="h-6 w-6 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center">
                    <KeyRound className="h-3.5 w-3.5" />
                  </span>
                  <span>ACTIVE CREDENTIALS</span>
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  PKCE S256
                </span>
              </div>

              <div className="p-5 space-y-4 flex-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-muted-foreground">
                      PUBLIC KEY (CLIENT ID)
                    </span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                      CLIENT-SAFE
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 bg-muted/60 rounded-lg border border-border font-mono text-xs">
                    <span className="text-foreground truncate select-all">
                      {project.publicKey}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyValue(
                          "publicKey",
                          project.publicKey,
                          "Public Key copied",
                        )
                      }
                      aria-label="Copy Public Key"
                      className="p-1 hover:bg-muted rounded transition-colors text-muted-foreground hover:text-foreground ml-2 shrink-0 cursor-pointer"
                    >
                      {copiedTarget === "publicKey" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono text-muted-foreground block">
                    PROJECT ID
                  </span>
                  <div className="flex items-center justify-between px-3 py-2 bg-muted/60 rounded-lg border border-border font-mono text-xs">
                    <span className="text-foreground truncate select-all">
                      {project._id}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyValue("projectId", project._id, "Project ID copied")
                      }
                      aria-label="Copy Project ID"
                      className="p-1 hover:bg-muted rounded transition-colors text-muted-foreground hover:text-foreground ml-2 shrink-0 cursor-pointer"
                    >
                      {copiedTarget === "projectId" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1 font-mono">
                  <div className="p-2.5 rounded-lg border border-border bg-background/50">
                    <span className="text-[10px] text-muted-foreground block">
                      ACCESS JWT
                    </span>
                    <span className="text-xs font-semibold text-foreground mt-0.5 block">
                      {accessTtlLabel}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-border bg-background/50">
                    <span className="text-[10px] text-muted-foreground block">
                      REFRESH TTL
                    </span>
                    <span className="text-xs font-semibold text-foreground mt-0.5 block">
                      {refreshTtlLabel}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-5 py-2.5 border-t border-border bg-muted/30 text-[11px] font-mono text-muted-foreground flex items-center justify-between">
                <span>Private Key</span>
                <span className="text-foreground">Server-only (hidden)</span>
              </div>
            </section>

            {/* Live SDK Endpoints */}
            <section className="md:col-span-7 border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden flex flex-col justify-between">
              <div className="px-5 py-3 border-b border-border flex items-center justify-between text-xs font-mono bg-muted/50">
                <span className="font-semibold text-foreground flex items-center gap-2">
                  <span className="h-6 w-6 rounded-md bg-sky-500/10 border border-sky-500/20 text-sky-500 flex items-center justify-center">
                    <Globe className="h-3.5 w-3.5" />
                  </span>
                  <span>SDK ENDPOINTS</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    copyValue("baseUrl", sdkBaseUrl, "Base URL copied")
                  }
                  className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {copiedTarget === "baseUrl" ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-500" />
                      <span className="text-emerald-500">COPIED</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>COPY BASE URL</span>
                    </>
                  )}
                </button>
              </div>

              <div className="p-4 space-y-2 flex-1">
                <div className="px-3 py-2 rounded-lg bg-muted/50 border border-border font-mono text-[11px] flex items-center justify-between gap-2">
                  <span className="text-muted-foreground shrink-0">BASE</span>
                  <code className="text-foreground truncate select-all">
                    {sdkBaseUrl}
                  </code>
                </div>

                <div className="divide-y divide-border/70 border border-border rounded-lg overflow-hidden bg-background/40">
                  {SDK_ENDPOINTS.map((ep) => {
                    const fullUrl = `${sdkBaseUrl}${ep.path}`;
                    const copyKey = `ep:${ep.path}`;
                    return (
                      <div
                        key={ep.path}
                        className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold w-12 text-center shrink-0 ${ep.badgeClass}`}
                          >
                            {ep.method}
                          </span>
                          <div className="min-w-0">
                            <code className="text-xs font-mono text-foreground block truncate">
                              /sdk{ep.path}
                            </code>
                            <span className="text-[11px] text-muted-foreground block truncate">
                              {ep.summary}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            copyValue(copyKey, fullUrl, `${ep.path} URL copied`)
                          }
                          aria-label={`Copy ${fullUrl}`}
                          title={`Copy ${fullUrl}`}
                          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer shrink-0 transition-colors"
                        >
                          {copiedTarget === copyKey ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* Environment Variables */}
          <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between gap-3 flex-wrap text-xs font-mono bg-muted/50">
              <span className="font-semibold text-foreground flex items-center gap-2">
                <span className="h-6 w-6 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center">
                  <Code2 className="h-3.5 w-3.5" />
                </span>
                <span>ENVIRONMENT VARIABLES (.env)</span>
              </span>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-background/70 border border-border rounded-md p-0.5">
                  {[
                    { id: "vite", label: "VITE" },
                    { id: "nextjs", label: "NEXT.JS" },
                    { id: "raw", label: "RAW" },
                  ].map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setEnvFormat(fmt.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                        envFormat === fmt.id
                          ? "bg-primary text-primary-foreground font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    copyValue("envAll", getEnvSnippet(), ".env block copied")
                  }
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground hover:text-foreground cursor-pointer pl-1"
                >
                  {copiedTarget === "envAll" ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-500" />
                      <span className="text-emerald-500 font-semibold">
                        COPIED
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>COPY ALL</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="p-4">
              <pre className="bg-(--code-bg) rounded-lg p-4 font-mono text-xs text-emerald-400 border border-(--code-border) overflow-x-auto leading-relaxed">
                {getEnvSnippet()}
              </pre>
            </div>
          </section>

          {/* SDK Quick Start */}
          <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between gap-3 flex-wrap text-xs font-mono bg-muted/50">
              <div className="flex items-center gap-2">
                <span className="h-6 w-6 rounded-md bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center">
                  <TerminalIcon className="h-3.5 w-3.5" />
                </span>
                <span className="font-semibold text-foreground">
                  SDK QUICK START
                </span>
                <div className="hidden sm:flex items-center gap-1 ml-2 text-[10px]">
                  {["npm", "pnpm"].map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPkgManager(pm)}
                      className={`px-1.5 py-0.5 rounded border cursor-pointer uppercase ${
                        pkgManager === pm
                          ? "border-border bg-card text-foreground font-semibold"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {pm}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1">
                {[
                  { id: "init", label: "INIT" },
                  { id: "react", label: "REACT" },
                  { id: "login", label: "AUTH CALL" },
                  { id: "curl", label: "CURL" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCodeTab(tab.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                      codeTab === tab.id
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4">
              <div className="relative bg-(--code-bg) rounded-lg p-4 pr-12 font-mono text-xs text-neutral-200 border border-(--code-border) overflow-x-auto">
                <button
                  type="button"
                  onClick={() =>
                    copyValue("codeSnippet", getCodeSnippet(), "Snippet copied")
                  }
                  aria-label="Copy code snippet"
                  title="Copy snippet"
                  className="absolute top-3 right-3 p-1.5 rounded bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                >
                  {copiedTarget === "codeSnippet" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                <pre className="text-xs font-mono leading-relaxed text-neutral-200">
                  {getCodeSnippet()}
                </pre>
              </div>
            </div>
          </section>
        </div>

        {/* Right Sticky Sidebar */}
        <aside className="xl:col-span-4 space-y-5 xl:sticky xl:top-24 min-w-0">
          {/* Runtime Posture */}
          <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between text-xs font-mono bg-muted/50">
              <span className="font-semibold text-foreground flex items-center gap-2">
                <span className="h-5 w-5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </span>
                <span>RUNTIME POSTURE</span>
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            </div>

            <div className="p-4 space-y-3 text-xs font-mono">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">SDK ORIGIN</span>
                <span
                  className={`font-semibold ${
                    isLocalBackend
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-sky-600 dark:text-sky-400"
                  }`}
                >
                  {isLocalBackend ? "LOCALHOST" : "REMOTE HTTPS"}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">CORS ENFORCEMENT</span>
                <span
                  className={`font-semibold ${
                    originCount > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {originCount > 0 ? `STRICT (${originCount})` : "OPEN (*)"}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">EMAIL OTP</span>
                <span className="text-foreground font-semibold">
                  {emailOtpRequired ? "REQUIRED" : "OPTIONAL"}
                </span>
              </div>

              <div className="h-px bg-border" />

              <div>
                <p className="text-[11px] font-mono text-muted-foreground mb-2 uppercase">
                  ENROLLED PROVIDERS ({providersCount})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {project.providers?.map((providerId) => {
                    const p = allProvidersList.find(
                      (item) => item.id === providerId,
                    );
                    return (
                      <div
                        key={providerId}
                        className="h-7 px-2 rounded-md border border-border bg-muted/60 flex items-center gap-1.5 text-[11px] font-mono text-foreground"
                        title={p?.name || providerId}
                      >
                        {p?.logo && (
                          <img
                            src={p.logo}
                            alt=""
                            className={`h-3.5 w-3.5 object-contain ${
                              p?.monochrome ? "dark:invert" : ""
                            }`}
                          />
                        )}
                        <span>{p?.name || providerId}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Setup Readiness */}
          <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center gap-2 text-xs font-mono font-semibold text-foreground bg-muted/50">
              <span className="h-5 w-5 rounded bg-sky-500/10 border border-sky-500/20 text-sky-500 flex items-center justify-center">
                <ListChecks className="h-3.5 w-3.5" />
              </span>
              <span>INTEGRATION READINESS</span>
            </div>

            <div className="p-4 space-y-2.5 font-mono text-xs">
              {[
                {
                  label: "Public Key Active",
                  detail: `${project.publicKey?.slice(0, 8)}…`,
                  ok: Boolean(project.publicKey),
                },
                {
                  label: "Redirect URIs",
                  detail: `${redirectCount} registered`,
                  ok: redirectCount > 0,
                },
                {
                  label: "CORS Allowlist",
                  detail:
                    originCount > 0
                      ? `${originCount} restricted`
                      : "All allowed",
                  ok: originCount > 0,
                },
                {
                  label: "Identity Providers",
                  detail: `${providersCount} active`,
                  ok: providersCount > 0,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {item.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    )}
                    <span
                      className={
                        item.ok ? "text-foreground" : "text-muted-foreground"
                      }
                    >
                      {item.label}
                    </span>
                  </div>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {item.detail}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* PKCE Security Note */}
          <section className="p-4 rounded-xl border border-amber-500/25 bg-amber-500/5 text-xs font-mono space-y-1.5">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>PKCE SECURITY MODEL</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed font-sans">
              Your Public Key and Project ID identify the app in frontend code
              and require no client secret.{" "}
              <code className="font-mono text-[10px] text-foreground">
                /sdk/token
              </code>{" "}
              enforces SHA-256{" "}
              <code className="font-mono text-[10px] text-foreground">
                code_verifier
              </code>{" "}
              verification, and refresh tokens rotate atomically per use.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default ProjectKeysCard;
