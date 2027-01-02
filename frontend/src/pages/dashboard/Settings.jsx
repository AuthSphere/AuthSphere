import React, { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Building2,
  Code,
  Globe,
  RefreshCw,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import useAuthStore from "@/store/authStore";
import { deleteAccount } from "@/api/DeveloperAPI";
import {
  useDeveloperSettings,
  useUpdateOrganization,
  useUpdatePreferences,
  useUpdateProfile,
} from "@/hooks/queries/useDeveloperSettings";
import { Button } from "@/components/ui/button";
import { ProfileSection } from "@/components/settings/ProfileSection";
import { OrganizationSection } from "@/components/settings/OrganizationSection";
import { NotificationsSection } from "@/components/settings/NotificationsSection";
import { ApiDefaultsSection } from "@/components/settings/ApiDefaultsSection";
import { DangerZoneSection } from "@/components/settings/DangerZoneSection";

const DEFAULT_PREFERENCES = {
  notifications: {
    email: {
      projectUpdates: true,
      securityAlerts: true,
      weeklyDigest: false,
      newUserSignups: false,
    },
    inApp: {
      enabled: true,
      sound: false,
    },
  },
  api: {
    defaultRateLimit: 1000,
    enableCors: true,
    allowedIPs: [],
  },
  dashboard: {
    defaultView: "grid",
    itemsPerPage: 10,
    showAnalytics: true,
  },
};

const mergePreferences = (incoming) => ({
  notifications: {
    email: {
      ...DEFAULT_PREFERENCES.notifications.email,
      ...(incoming?.notifications?.email || {}),
    },
    inApp: {
      ...DEFAULT_PREFERENCES.notifications.inApp,
      ...(incoming?.notifications?.inApp || {}),
    },
  },
  api: {
    ...DEFAULT_PREFERENCES.api,
    ...(incoming?.api || {}),
    allowedIPs: Array.isArray(incoming?.api?.allowedIPs)
      ? incoming.api.allowedIPs
      : [],
  },
  dashboard: {
    ...DEFAULT_PREFERENCES.dashboard,
    ...(incoming?.dashboard || {}),
  },
});

const NAV_ITEMS = [
  { id: "profile", label: "Profile & Theme", icon: User },
  { id: "organization", label: "Organization", icon: Building2 },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "api", label: "API & Console", icon: Code },
  { id: "advanced", label: "Danger Zone", icon: Trash2, danger: true },
];

const SettingsSkeleton = () => (
  <div className="min-h-screen text-foreground antialiased">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="h-4 w-44 rounded bg-muted animate-pulse" />
      <div className="pb-6 border-b border-border space-y-2">
        <div className="h-8 w-52 rounded bg-muted animate-pulse" />
        <div className="h-4 w-80 max-w-full rounded bg-muted animate-pulse" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-3 space-y-2">
          <div className="h-52 rounded-xl border border-border bg-card animate-pulse" />
        </div>
        <div className="lg:col-span-9 space-y-6">
          <div className="h-64 rounded-xl border border-border bg-card animate-pulse" />
          <div className="h-32 rounded-xl border border-border bg-card animate-pulse" />
        </div>
      </div>
    </div>
  </div>
);

const SettingsFormWorkspace = ({
  dev,
  user,
  setUser,
  activeTab,
  setActiveTab,
}) => {
  const navigate = useNavigate();

  const initialOrg = useMemo(
    () => ({
      organization: dev?.organization || "",
      website: dev?.website || "",
      bio: dev?.bio || "",
    }),
    [dev],
  );
  const initialPrefs = useMemo(() => mergePreferences(dev?.preferences), [dev]);

  const [username, setUsername] = useState(
    dev?.username || user?.username || "",
  );
  const [orgData, setOrgData] = useState(initialOrg);
  const [preferences, setPreferences] = useState(initialPrefs);
  const [deleting, setDeleting] = useState(false);

  const profileMutation = useUpdateProfile();
  const orgMutation = useUpdateOrganization();
  const prefsMutation = useUpdatePreferences();

  const prefsDirty = useMemo(
    () => JSON.stringify(preferences) !== JSON.stringify(initialPrefs),
    [preferences, initialPrefs],
  );

  const handleProfileSave = async (e) => {
    e.preventDefault();
    const clean = username.trim();
    if (clean.length < 3) return;
    try {
      const res = await profileMutation.mutateAsync({ username: clean });
      if (res?.success) {
        setUser({ ...user, username: res.data.username });
        toast.success("Profile updated");
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to update profile",
      );
    }
  };

  const handleOrgSave = async () => {
    try {
      const res = await orgMutation.mutateAsync({
        organization: orgData.organization.trim(),
        website: orgData.website.trim(),
        bio: orgData.bio.trim(),
      });
      if (res?.success) {
        toast.success("Organization details updated");
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to update organization",
      );
    }
  };

  const handlePrefsSave = async () => {
    try {
      const payload = {
        ...preferences,
        api: {
          ...preferences.api,
          defaultRateLimit:
            preferences.api.defaultRateLimit === ""
              ? 0
              : Number(preferences.api.defaultRateLimit),
        },
      };
      const res = await prefsMutation.mutateAsync(payload);
      if (res?.success) {
        toast.success("Preferences saved");
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to save preferences",
      );
    }
  };

  const handleDeleteAccount = async () => {
    try {
      setDeleting(true);
      const res = await deleteAccount();
      if (res?.success) {
        toast.success("Account deleted");
        localStorage.removeItem("auth-storage");
        setUser(null);
        navigate("/");
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Failed to delete account",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Navigation Sidebar (Horizontal scroll pill strip on mobile, sticky rail on lg+) */}
      <aside className="lg:col-span-3 space-y-4 lg:sticky lg:top-24">
        <nav
          aria-label="Settings sections"
          className="rounded-xl border border-border bg-card p-1.5 shadow-xs flex lg:flex-col gap-1 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer text-left shrink-0 lg:w-full ${
                  active
                    ? item.danger
                      ? "bg-destructive/10 text-destructive dark:text-rose-400 font-semibold"
                      : "bg-muted text-foreground font-semibold"
                    : item.danger
                      ? "text-destructive/80 dark:text-rose-400/80 hover:bg-destructive/5 hover:text-destructive dark:hover:text-rose-400"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Related Security Pages */}
        <div className="hidden lg:block rounded-xl border border-border bg-card p-4 shadow-xs space-y-2.5">
          <div className="text-xs font-semibold text-foreground">
            Security &amp; Activity
          </div>
          <div className="space-y-1">
            <Link
              to="/settings/sessions"
              className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Globe className="h-3.5 w-3.5" />
                <span>Active Sessions</span>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/audit-logs"
              className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Activity className="h-3.5 w-3.5" />
                <span>Audit Logs</span>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:col-span-9 min-w-0">
        {activeTab === "profile" && (
          <ProfileSection
            user={user}
            dev={dev}
            username={username}
            setUsername={setUsername}
            onSave={handleProfileSave}
            saving={profileMutation.isPending}
          />
        )}

        {activeTab === "organization" && (
          <OrganizationSection
            orgData={orgData}
            setOrgData={setOrgData}
            initialOrgData={initialOrg}
            onSave={handleOrgSave}
            saving={orgMutation.isPending}
          />
        )}

        {activeTab === "notifications" && (
          <NotificationsSection
            preferences={preferences}
            setPreferences={setPreferences}
            isDirty={prefsDirty}
            onSave={handlePrefsSave}
            saving={prefsMutation.isPending}
          />
        )}

        {activeTab === "api" && (
          <ApiDefaultsSection
            preferences={preferences}
            setPreferences={setPreferences}
            isDirty={prefsDirty}
            onSave={handlePrefsSave}
            saving={prefsMutation.isPending}
          />
        )}

        {activeTab === "advanced" && (
          <DangerZoneSection
            userEmail={dev?.email || user?.email}
            onDeleteAccount={handleDeleteAccount}
            deleting={deleting}
          />
        )}
      </div>
    </div>
  );
};

const Settings = () => {
  const { user, setUser } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    data: dev,
    dataUpdatedAt,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useDeveloperSettings();

  const validTabIds = [
    "profile",
    "organization",
    "notifications",
    "api",
    "advanced",
  ];
  const tabParam = searchParams.get("tab");
  const activeTab = validTabIds.includes(tabParam) ? tabParam : "profile";

  const setActiveTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === "profile") next.delete("tab");
    else next.set("tab", tab);
    setSearchParams(next, { replace: true });
  };

  if (isLoading) {
    return <SettingsSkeleton />;
  }

  return (
    <div className="min-h-screen text-foreground antialiased relative isolate selection:bg-primary selection:text-primary-foreground">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Top Breadcrumb Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs text-muted-foreground"
          >
            <Link
              to="/dashboard"
              className="hover:text-foreground inline-flex items-center gap-1.5 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </Link>
            <span className="text-border" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-foreground">Settings</span>
          </nav>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 mr-1.5 ${isFetching ? "animate-spin" : ""}`}
            />
            <span>{isFetching ? "Refreshing…" : "Refresh"}</span>
          </Button>
        </div>

        {/* Page Title & Quick Actions */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-border">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Developer Settings
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
              Manage your account identity, workspace profile, notification
              channels, and default API policies.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-9 px-3.5 text-xs font-medium border-border bg-card hover:bg-accent shrink-0 self-start md:self-auto"
          >
            <Link to="/settings/sessions" className="gap-1.5">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Active Sessions</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
            </Link>
          </Button>
        </header>

        {isError ? (
          <div className="rounded-xl border border-destructive/30 bg-card p-8 text-center space-y-3 shadow-xs">
            <div className="h-10 w-10 rounded-lg bg-destructive/10 text-destructive dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                Unable to load settings
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                There was an error fetching your developer preferences from the
                server.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="h-8 text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Try again
            </Button>
          </div>
        ) : (
          <SettingsFormWorkspace
            key={`${dev?._id || "dev"}-${dataUpdatedAt}`}
            dev={dev}
            user={user}
            setUser={setUser}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
        )}
      </div>
    </div>
  );
};

export default Settings;
