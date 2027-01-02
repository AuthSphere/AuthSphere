import { useState } from "react";
import { format, formatDistanceToNow, isValid } from "date-fns";
import {
  Activity,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Cpu,
  ExternalLink,
  FileSpreadsheet,
  Key,
  Layers,
  ShieldCheck,
  Terminal,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChartTooltip } from "./ChartTooltip";

const PROVIDER_DEFS = [
  { key: "google", name: "Google", proto: "OIDC / OAuth 2.0" },
  { key: "github", name: "GitHub", proto: "OAuth 2.0" },
  { key: "discord", name: "Discord", proto: "OAuth 2.0" },
  {
    key: "local",
    name: "Email & Password",
    proto: "Bcrypt (10 salt rounds)",
  },
];

export const DashboardOverviewTab = ({
  stats,
  projects,
  totalVolume,
  peakDayVolume,
  setActiveTab,
  navigate,
}) => {
  const [sdkTab, setSdkTab] = useState("npm");
  const [copiedCode, setCopiedCode] = useState(false);

  const backendUrl =
    import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
  const sdkSnippets = {
    npm: "npm install @authsphere/sdk",
    pnpm: "pnpm add @authsphere/sdk",
    react: `import { AuthSphereProvider, useAuth } from "@authsphere/sdk";

export function App() {
  return (
    <AuthSphereProvider
      config={{
        publicKey: "YOUR_PUBLIC_KEY",
        projectId: "YOUR_PROJECT_ID",
        redirectUri: "http://localhost:5173/callback",
        baseUrl: "${backendUrl}",
      }}
    >
      <Main />
    </AuthSphereProvider>
  );
}`,
    curl: `curl -X POST ${backendUrl.replace(/\/+$/, "")}/sdk/token \\
  -H "Content-Type: application/json" \\
  -d '{"code": "AUTH_CODE", "public_key": "YOUR_PUBLIC_KEY", "code_verifier": "PKCE_VERIFIER"}'`,
  };

  const handleCopyCode = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      toast.success("Code snippet copied to clipboard");
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      toast.error("Could not copy snippet. Please copy it manually.");
    }
  };

  const enabledCount = PROVIDER_DEFS.filter((prov) =>
    projects.some((p) =>
      (p.providers || []).map((x) => x.toLowerCase()).includes(prov.key),
    ),
  ).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* PRIMARY CONTENT STREAM (lg: col-span-8) */}
      <div className="lg:col-span-8 space-y-6">
        {/* 1. COMPACT REAL-TIME TELEMETRY GRAPH */}
        <Card className="bg-card border border-border rounded-lg p-5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-border gap-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-foreground" />
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-foreground">
                  Authentication Activity (30 Days)
                </h3>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Total Volume: {totalVolume} events · Peak Day: {peakDayVolume}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setActiveTab("activity")}
              className="text-xs font-mono text-muted-foreground hover:text-foreground cursor-pointer h-7 px-2"
            >
              View Full Activity
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>

          <div className="pt-4 h-48 sm:h-56">
            {stats.signupTrend?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={stats.signupTrend}
                  margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="overviewColorSignups"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="var(--chart-1)"
                        stopOpacity={0.2}
                      />
                      <stop
                        offset="95%"
                        stopColor="var(--chart-1)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="2 3"
                    vertical={false}
                    stroke="#eaeaea"
                    className="dark:stroke-[#1f2026]"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fontSize: 9.5,
                      fontFamily: "monospace",
                      fill: "#888888",
                    }}
                    tickFormatter={(str) => {
                      const d = new Date(str);
                      return isValid(d) ? format(d, "MMM d") : "";
                    }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fontSize: 9.5,
                      fontFamily: "monospace",
                      fill: "#888888",
                    }}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="signups"
                    stroke="var(--chart-1)"
                    strokeWidth={1.75}
                    fillOpacity={1}
                    fill="url(#overviewColorSignups)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center border border-dashed border-border rounded-md">
                <Activity className="h-6 w-6 text-muted-foreground mb-1" />
                <p className="text-xs text-muted-foreground font-mono">
                  No recent activity recorded
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* 2. RECENT AUTHENTICATIONS STREAM */}
        <Card className="bg-card border border-border rounded-lg overflow-hidden shadow-2xs">
          <CardHeader className="p-5 border-b border-border flex flex-row items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Users className="h-4 w-4 text-foreground" />
                <CardTitle className="text-base font-bold text-foreground">
                  Recent Sign-ins
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Recent authenticated users across all your projects
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setActiveTab("users")}
              className="text-xs font-mono text-muted-foreground hover:text-foreground cursor-pointer"
            >
              View All ({stats.totalEndUsers})
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            {stats.recentUsers.length > 0 ? (
              <div className="divide-y divide-border">
                {stats.recentUsers.slice(0, 5).map((u) => (
                  <div
                    key={u._id}
                    className="flex items-center justify-between p-4 hover:bg-muted/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-md border border-border bg-muted flex items-center justify-center font-mono text-xs font-bold text-foreground shrink-0">
                        {u.username.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-semibold text-foreground truncate">
                            {u.username}
                          </p>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[9px] font-medium">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            Verified
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-muted-foreground truncate">
                          {u.email}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 ml-4">
                      <span className="inline-block px-2 py-0.5 rounded border border-border bg-muted/50 font-mono text-[10px] text-foreground mb-1">
                        {u.projectId?.name || "Global Production"}
                      </span>
                      <div className="flex items-center justify-end gap-1 text-[10px] font-mono text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        <span>
                          {formatDistanceToNow(new Date(u.createdAt), {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-14 px-4">
                <Users className="h-8 w-8 mx-auto mb-2 text-muted-foreground/60" />
                <p className="text-xs font-medium text-muted-foreground">
                  No authentication events recorded yet.
                </p>
                <p className="text-[11px] text-muted-foreground/70 mt-1">
                  Deploy a project and connect an OAuth provider to begin
                  authenticating users.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. INTERACTIVE CLIENT SDK SNIPPET HUB */}
        <Card className="bg-card border border-border rounded-lg p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-foreground" />
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Quick Start SDK Integration
                </span>
              </div>
              <p className="text-xs font-semibold text-foreground">
                Drop-in authentication for your client applications
              </p>
            </div>

            <div className="flex items-center bg-muted border border-border rounded p-0.5 self-start sm:self-auto">
              {["npm", "pnpm", "react", "curl"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSdkTab(tab)}
                  className={`px-2.5 py-1 text-[10px] font-mono rounded cursor-pointer transition-colors ${
                    sdkTab === tab
                      ? "bg-background text-foreground font-bold shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="relative rounded-md bg-muted/40 border border-border p-3.5 font-mono text-xs text-foreground overflow-x-auto group">
            <pre className="text-[11px] leading-relaxed select-all">
              <code>{sdkSnippets[sdkTab]}</code>
            </pre>
            <button
              type="button"
              onClick={() => handleCopyCode(sdkSnippets[sdkTab])}
              aria-label="Copy SDK code snippet"
              className="absolute top-2.5 right-2.5 p-1.5 rounded border border-border bg-background text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors cursor-pointer"
              title="Copy snippet"
            >
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
            <span>Zero external dependencies · Built-in token refresh</span>
            <button
              type="button"
              onClick={() => navigate("/docs")}
              className="inline-flex items-center gap-1 font-mono text-foreground hover:underline cursor-pointer"
            >
              <span>Full SDK Guide</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        </Card>
      </div>

      {/* SIDEBAR: SYSTEM TOPOLOGY & QUICK OPERATIONS (lg: col-span-4) */}
      <div className="lg:col-span-4 space-y-6">
        {/* 1. IDENTITY PROVIDERS STATUS HUB */}
        <Card className="bg-card border border-border rounded-lg p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-foreground" />
              <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-foreground">
                Connected Providers
              </h3>
            </div>
            <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
              {enabledCount}/4 ENABLED
            </span>
          </div>

          <div className="space-y-2.5 font-mono text-xs">
            {PROVIDER_DEFS.map((prov) => {
              const count = projects.filter((p) =>
                (p.providers || [])
                  .map((x) => x.toLowerCase())
                  .includes(prov.key),
              ).length;
              const active = count > 0;
              return (
                <div
                  key={prov.key}
                  className="flex items-center justify-between p-2 rounded border border-border bg-muted/50"
                >
                  <div>
                    <p className="text-[11px] font-semibold text-foreground">
                      {prov.name}
                    </p>
                    <p className="text-[9.5px] text-muted-foreground">
                      {prov.proto}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-medium flex items-center gap-1 ${
                      active
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground"
                    }`}
                  >
                    {active && <CheckCircle2 className="h-3 w-3" />}
                    {active
                      ? `${count} project${count === 1 ? "" : "s"}`
                      : "Not enabled"}
                  </span>
                </div>
              );
            })}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveTab("projects")}
            className="w-full mt-4 h-8 text-xs font-mono border-border bg-card hover:bg-accent text-foreground cursor-pointer"
          >
            <span>Manage Provider Keys</span>
            <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
          </Button>
        </Card>

        {/* 2. SECURITY ENCLAVE SPECIFICATION */}
        <Card className="bg-card border border-border rounded-lg p-5 shadow-2xs">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="h-4 w-4 text-foreground" />
            <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-foreground">
              Security &amp; Standards
            </h3>
          </div>

          <p className="text-[11px] text-muted-foreground mb-3 leading-relaxed">
            Standard security specifications and protocol configurations.
          </p>

          <div className="space-y-2 font-mono text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-border">
              <span className="text-[11px] text-muted-foreground">
                OAuth 2.0 / OIDC
              </span>
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                RFC-6749 Active
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-border">
              <span className="text-[11px] text-muted-foreground">
                PKCE Challenge
              </span>
              <span className="text-[11px] font-semibold text-foreground">
                S256 Enforced
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-border">
              <span className="text-[11px] text-muted-foreground">
                Token Signature
              </span>
              <span className="text-[11px] font-semibold text-foreground">
                Standard JWT (HS256)
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-border">
              <span className="text-[11px] text-muted-foreground">
                Token Rotation
              </span>
              <span className="text-[11px] font-semibold text-foreground">
                Automatic Refresh
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5">
              <span className="text-[11px] text-muted-foreground">
                Session Revocation
              </span>
              <span className="text-[11px] font-semibold text-foreground">
                Real-time Invalidation
              </span>
            </div>
          </div>
        </Card>

        {/* 3. DEVELOPER QUICK OPERATIONS */}
        <Card className="bg-card border border-border rounded-lg p-5 shadow-2xs">
          <div className="flex items-center gap-2 mb-3">
            <Layers className="h-4 w-4 text-foreground" />
            <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-foreground">
              Developer Operations
            </h3>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => navigate("/audit-logs")}
              className="w-full flex items-center justify-between p-2.5 rounded-md hover:bg-muted text-xs font-medium text-foreground transition-colors border border-transparent hover:border-border cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                <span>Audit Logs</span>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/settings/sessions")}
              className="w-full flex items-center justify-between p-2.5 rounded-md hover:bg-muted text-xs font-medium text-foreground transition-colors border border-transparent hover:border-border cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Activity className="h-4 w-4 text-muted-foreground" />
                <span>Session Manager</span>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/settings")}
              className="w-full flex items-center justify-between p-2.5 rounded-md hover:bg-muted text-xs font-medium text-foreground transition-colors border border-transparent hover:border-border cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Key className="h-4 w-4 text-muted-foreground" />
                <span>Developer Settings</span>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default DashboardOverviewTab;
