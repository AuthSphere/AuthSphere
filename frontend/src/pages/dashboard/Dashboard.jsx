import { useEffect, useState, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import useAuthStore from "@/store/authStore";
import ProjectList from "@/components/project/ProjectList";
import CreateProjectModal from "@/components/project/CreateProjectModal";
import { DashboardOverviewTab } from "@/components/dashboard/DashboardOverviewTab";
import { DashboardUsersTab } from "@/components/dashboard/DashboardUsersTab";
import { DashboardActivityTab } from "@/components/dashboard/DashboardActivityTab";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Activity,
  Code2,
  Download,
  FileSpreadsheet,
  FolderKanban,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { getDashboardStats } from "@/api/DeveloperAPI";
import { getProjects } from "@/api/ProjectAPI";
import { usePWA } from "@/hooks/usePWA";

export const Dashboard = () => {
  const { user, loading } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isInstallable, installPWA } = usePWA();

  const [stats, setStats] = useState({
    totalProjects: 0,
    totalEndUsers: 0,
    recentUsers: [],
    signupTrend: [],
  });
  const [projects, setProjects] = useState([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const validTabs = ["overview", "projects", "users", "activity"];
  const tabParam = searchParams.get("tab");
  const activeTab = validTabs.includes(tabParam) ? tabParam : "overview";
  const setActiveTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === "overview") next.delete("tab");
    else next.set("tab", tab);
    setSearchParams(next, { replace: true });
  };
  const [searchTerm, setSearchTerm] = useState("");
  const [activityRange, setActivityRange] = useState("30d");

  const fetchStats = async (isManual = false) => {
    try {
      if (isManual) setIsRefreshing(true);
      else setStatsLoading(true);
      const [res, projectsRes] = await Promise.allSettled([
        getDashboardStats(),
        getProjects(),
      ]);
      if (res.status === "fulfilled" && res.value?.success) {
        setStats(res.value.data);
        if (isManual) {
          toast.success("Dashboard data refreshed");
        }
      }
      if (projectsRes.status === "fulfilled" && projectsRes.value?.success) {
        setProjects(
          Array.isArray(projectsRes.value.data) ? projectsRes.value.data : [],
        );
      }
    } catch (error) {
      console.error("Failed to fetch dashboard stats", error);
      if (isManual) {
        toast.error("Failed to refresh dashboard data");
      }
    } finally {
      setStatsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login");
    } else if (user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchStats();
    }
  }, [user, loading, navigate]);

  const totalVolume = useMemo(
    () =>
      stats.signupTrend?.reduce((acc, curr) => acc + (curr.signups || 0), 0) ||
      0,
    [stats.signupTrend],
  );

  const peakDayVolume = useMemo(() => {
    if (!stats.signupTrend?.length) return 0;
    return Math.max(...stats.signupTrend.map((t) => t.signups || 0));
  }, [stats.signupTrend]);

  const filteredUsers = useMemo(
    () =>
      stats.recentUsers.filter(
        (u) =>
          u.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          u.projectId?.name?.toLowerCase().includes(searchTerm.toLowerCase()),
      ),
    [stats.recentUsers, searchTerm],
  );

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center">
        <div className="w-8 h-8 border-2 border-border border-t-foreground rounded-full animate-spin mb-3" />
        <p className="font-mono text-xs text-muted-foreground">
          Loading console…
        </p>
      </div>
    );
  }

  const metrics = [
    {
      title: "PROJECTS",
      label: "Total Projects",
      value: stats.totalProjects,
      icon: FolderKanban,
    },
    {
      title: "USERS",
      label: "Registered Users",
      value: stats.totalEndUsers,
      icon: Users,
    },
    {
      title: "RECENT SIGNUPS",
      label: "Latest Activity",
      value: stats.recentUsers.length,
      icon: Activity,
    },
    {
      title: "SIGNUP VOLUME",
      label: "Last 30 Days",
      value: totalVolume,
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen text-foreground antialiased selection:bg-primary selection:text-primary-foreground relative isolate">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <header className="pb-6 border-b border-border flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Console Overview
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
              Welcome back,{" "}
              <span className="font-semibold text-foreground">
                {user.username}
              </span>
              . Manage your applications, active sessions, and authentication
              security from one place.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchStats(true)}
              disabled={isRefreshing || statsLoading}
              title="Refresh dashboard stats"
              className="h-9 px-3 text-xs font-mono border-border bg-card hover:bg-accent text-foreground cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 mr-1.5 ${
                  isRefreshing ? "animate-spin text-emerald-500" : ""
                }`}
              />
              <span>Refresh</span>
            </Button>
            {isInstallable && (
              <Button
                variant="outline"
                size="sm"
                onClick={installPWA}
                className="h-9 px-3 text-xs font-mono border-border bg-card hover:bg-accent text-foreground cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Install PWA
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/audit-logs")}
              className="h-9 px-3 text-xs font-mono border-border bg-card hover:bg-accent text-foreground cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 mr-1.5" />
              Audit Logs
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/docs")}
              className="h-9 px-3 text-xs font-mono border-border bg-card hover:bg-accent text-foreground cursor-pointer"
            >
              <Code2 className="h-3.5 w-3.5 mr-1.5" />
              API Docs
            </Button>
            <Button
              size="sm"
              onClick={() => setCreateOpen(true)}
              className="h-9 px-4 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-xs gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Project</span>
            </Button>
          </div>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {metrics.map((metric) => (
            <Card
              key={metric.title}
              className="bg-card border border-border hover:border-foreground/40 transition-colors duration-200 rounded-lg p-5 shadow-2xs group relative overflow-hidden"
            >
              <div className="absolute top-1.5 left-1.5 w-1 h-1 border-t border-l border-border opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="absolute top-1.5 right-1.5 w-1 h-1 border-t border-r border-border opacity-0 group-hover:opacity-100 transition-opacity" />

              <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground mb-3">
                <span>{metric.title}</span>
                <div className="h-7 w-7 rounded border border-border bg-muted/50 flex items-center justify-center text-muted-foreground group-hover:text-foreground transition-colors">
                  <metric.icon className="h-3.5 w-3.5" />
                </div>
              </div>

              <div className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mb-1 tabular-nums">
                {statsLoading ? (
                  <div className="h-8 w-16 bg-muted animate-pulse rounded" />
                ) : (
                  metric.value
                )}
              </div>

              <p className="text-xs font-medium text-muted-foreground">
                {metric.label}
              </p>
            </Card>
          ))}
        </div>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="space-y-6"
        >
          <TabsList className="bg-muted border border-border p-1 rounded-md gap-1 h-auto flex flex-wrap">
            <TabsTrigger
              value="overview"
              className="px-4 py-1.5 text-xs font-mono rounded text-muted-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs transition-colors cursor-pointer"
            >
              Overview
            </TabsTrigger>
            <TabsTrigger
              value="projects"
              className="px-4 py-1.5 text-xs font-mono rounded text-muted-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs transition-colors cursor-pointer"
            >
              Projects ({stats.totalProjects})
            </TabsTrigger>
            <TabsTrigger
              value="users"
              className="px-4 py-1.5 text-xs font-mono rounded text-muted-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs transition-colors cursor-pointer"
            >
              Users Directory ({stats.totalEndUsers})
            </TabsTrigger>
            <TabsTrigger
              value="activity"
              className="px-4 py-1.5 text-xs font-mono rounded text-muted-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs transition-colors cursor-pointer"
            >
              Activity
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <DashboardOverviewTab
              stats={stats}
              projects={projects}
              totalVolume={totalVolume}
              peakDayVolume={peakDayVolume}
              setActiveTab={setActiveTab}
              navigate={navigate}
            />
          </TabsContent>

          <TabsContent value="projects">
            <ProjectList />
          </TabsContent>

          <TabsContent value="users">
            <DashboardUsersTab
              filteredUsers={filteredUsers}
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
            />
          </TabsContent>

          <TabsContent value="activity">
            <DashboardActivityTab
              stats={stats}
              totalVolume={totalVolume}
              peakDayVolume={peakDayVolume}
              activityRange={activityRange}
              setActivityRange={setActivityRange}
              navigate={navigate}
            />
          </TabsContent>
        </Tabs>

        <CreateProjectModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            fetchStats();
            setActiveTab("projects");
          }}
        />
      </div>
    </div>
  );
};

export default Dashboard;
