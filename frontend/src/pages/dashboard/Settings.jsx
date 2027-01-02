import React, { useState, useEffect } from "react";
import useAuthStore from "@/store/authStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  User,
  Mail,
  Bell,
  Palette,
  Globe,
  Trash2,
  Save,
  AlertCircle,
  UserCircle,
  Building2,
  Code,
  Zap,
  LayoutGrid,
  List,
  Shield,
  KeyRound,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  updateProfile,
  deleteAccount,
  getDeveloperSettings,
  updatePreferences,
  updateOrganization,
} from "@/api/DeveloperAPI";

const Settings = () => {
  const { user, setUser } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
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

  // Profile State
  const [profileData, setProfileData] = useState({
    username: user?.username || "",
    email: user?.email || "",
  });

  // Organization State
  const [orgData, setOrgData] = useState({
    organization: "",
    website: "",
    bio: "",
  });

  // Preferences State
  const [preferences, setPreferences] = useState({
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
  });

  const loadSettings = async () => {
    try {
      setSettingsLoading(true);
      const res = await getDeveloperSettings();
      if (res.success) {
        const dev = res.data;
        setOrgData({
          organization: dev.organization || "",
          website: dev.website || "",
          bio: dev.bio || "",
        });
        if (dev.preferences) {
          setPreferences(dev.preferences);
        }
      }
    } catch (error) {
      console.error("Failed to load settings:", error);
    } finally {
      setSettingsLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadSettings();
  }, []);

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await updateProfile({ username: profileData.username });
      if (res.success) {
        setUser({ ...user, username: res.data.username });
        toast.success("Profile updated");
      }
    } catch (error) {
      toast.error(error.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  const handleOrgUpdate = async () => {
    try {
      setLoading(true);
      const res = await updateOrganization(orgData);
      if (res.success) {
        toast.success("Organization details updated");
      }
    } catch (error) {
      toast.error(error.message || "Failed to update organization");
    } finally {
      setLoading(false);
    }
  };

  const handlePreferencesUpdate = async () => {
    try {
      setLoading(true);
      const res = await updatePreferences(preferences);
      if (res.success) {
        toast.success("Settings saved successfully!");
      }
    } catch (error) {
      toast.error(error.message || "Failed to update preferences");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      setLoading(true);
      const res = await deleteAccount();
      if (res.success) {
        toast.success("Account deleted. We're sorry to see you go.");
        localStorage.removeItem("auth-storage");
        setUser(null);
        navigate("/");
      }
    } catch (error) {
      toast.error(error.message || "Failed to delete account");
    } finally {
      setLoading(false);
    }
  };

  const updateNotificationPref = (category, key, value) => {
    setPreferences((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [category]: {
          ...prev.notifications[category],
          [key]: value,
        },
      },
    }));
  };

  const tabs = [
    { id: "profile", label: "Profile", icon: User },
    { id: "organization", label: "Organization", icon: Building2 },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "api", label: "API & Security", icon: Code },
    { id: "advanced", label: "Danger Zone", icon: Trash2 },
  ];

  if (settingsLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-xs">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent animate-spin rounded-full" />
        <span className="text-muted-foreground">Loading settings…</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-foreground antialiased relative isolate selection:bg-primary selection:text-primary-foreground">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Page Title & Intro */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Developer Settings
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Manage your profile, notifications, and API security controls.
            </p>
          </div>
          <Button
            variant="outline"
            asChild
            className="h-8 text-xs font-medium border-border"
          >
            <Link to="/settings/sessions" className="gap-2">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Active Sessions →</span>
            </Link>
          </Button>
        </div>

        {/* Section Tabs */}
        <div className="border-b border-border flex items-center gap-1 overflow-x-auto pb-px">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer border-b-2 -mb-px ${
                  isActive
                    ? "border-primary text-foreground font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Profile */}
        {activeTab === "profile" && (
          <div className="space-y-6">
            <div className="rounded-xl border border-border bg-card text-card-foreground overflow-hidden shadow-xs">
              <div className="px-5 py-3 border-b border-border bg-muted/50 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  Public Profile
                </span>
              </div>
              <div className="p-6 space-y-6">
                <div className="flex flex-col sm:flex-row items-start gap-6">
                  <div className="flex flex-col items-center gap-2">
                    <div className="h-20 w-20 rounded-xl border border-border bg-muted flex items-center justify-center overflow-hidden">
                      {user?.picture ? (
                        <img
                          src={user.picture}
                          alt="Profile"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <UserCircle className="h-10 w-10 text-muted-foreground" />
                      )}
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      Avatar
                    </span>
                  </div>

                  <div className="flex-1 space-y-4 w-full">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="username"
                        className="text-xs font-medium text-foreground"
                      >
                        Developer username
                      </Label>
                      <Input
                        id="username"
                        value={profileData.username}
                        onChange={(e) =>
                          setProfileData({
                            ...profileData,
                            username: e.target.value,
                          })
                        }
                        className="h-9 text-xs font-mono bg-background border-input text-foreground"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="email"
                        className="text-xs font-medium text-foreground"
                      >
                        Primary email address
                      </Label>
                      <Input
                        id="email"
                        disabled
                        value={profileData.email}
                        className="h-9 text-xs font-mono bg-muted border-input text-muted-foreground cursor-not-allowed"
                      />
                      <p className="text-xs text-muted-foreground">
                        Primary email address associated with your account.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="px-6 py-3 border-t border-border bg-muted/30 flex justify-end">
                <Button
                  onClick={handleProfileUpdate}
                  disabled={loading}
                  className="h-8 px-4 text-xs font-medium"
                >
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                  {loading ? "Saving…" : "Save Profile"}
                </Button>
              </div>
            </div>

            {/* Appearance Card */}
            <div className="rounded-xl border border-border bg-card text-card-foreground overflow-hidden shadow-xs">
              <div className="px-5 py-3 border-b border-border bg-muted/50 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  Appearance &amp; Theme
                </span>
              </div>
              <div className="p-6 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-foreground">
                    Theme Preference
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Switch between light and dark appearance.
                  </p>
                </div>
                <ThemeToggle />
              </div>
            </div>
          </div>
        )}

        {/* Organization */}
        {activeTab === "organization" && (
          <div className="rounded-xl border border-border bg-card text-card-foreground overflow-hidden shadow-xs">
            <div className="px-5 py-3 border-b border-border bg-muted/50 flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                Organization Details
              </span>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <Label
                  htmlFor="organization"
                  className="text-xs font-medium text-foreground"
                >
                  Organization name
                </Label>
                <Input
                  id="organization"
                  placeholder="e.g. Acme Inc."
                  value={orgData.organization}
                  onChange={(e) =>
                    setOrgData({ ...orgData, organization: e.target.value })
                  }
                  className="h-9 text-xs bg-background border-input text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="website"
                  className="text-xs font-medium text-foreground"
                >
                  Website URL
                </Label>
                <Input
                  id="website"
                  type="url"
                  placeholder="https://example.com"
                  value={orgData.website}
                  onChange={(e) =>
                    setOrgData({ ...orgData, website: e.target.value })
                  }
                  className="h-9 text-xs font-mono bg-background border-input text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="bio"
                  className="text-xs font-medium text-foreground"
                >
                  About
                </Label>
                <Textarea
                  id="bio"
                  placeholder="Short description of your team or project…"
                  value={orgData.bio}
                  onChange={(e) =>
                    setOrgData({ ...orgData, bio: e.target.value })
                  }
                  rows={4}
                  maxLength={500}
                  className="text-xs bg-background border-input text-foreground"
                />
                <p className="text-[11px] font-mono text-muted-foreground text-right tabular-nums">
                  {orgData.bio.length} / 500 characters
                </p>
              </div>
            </div>
            <div className="px-6 py-3 border-t border-border bg-muted/30 flex justify-end">
              <Button
                onClick={handleOrgUpdate}
                disabled={loading}
                className="h-8 px-4 text-xs font-medium"
              >
                <Save className="h-3.5 w-3.5 mr-1.5" />
                {loading ? "Saving…" : "Save Organization"}
              </Button>
            </div>
          </div>
        )}

        {/* Notifications */}
        {activeTab === "notifications" && (
          <div className="space-y-6">
            <div className="rounded-xl border border-border bg-card text-card-foreground overflow-hidden shadow-xs">
              <div className="px-5 py-3 border-b border-border bg-muted/50 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  Email Notifications
                </span>
              </div>
              <div className="p-6 divide-y divide-border">
                <div className="flex items-center justify-between py-3 first:pt-0">
                  <div className="space-y-0.5">
                    <Label className="text-xs font-semibold text-foreground">
                      Project Configuration Updates
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Sent when API keys are rotated or webhooks are modified.
                    </p>
                  </div>
                  <Switch
                    checked={preferences.notifications.email.projectUpdates}
                    onCheckedChange={(val) =>
                      updateNotificationPref("email", "projectUpdates", val)
                    }
                  />
                </div>

                <div className="flex items-center justify-between py-3">
                  <div className="space-y-0.5">
                    <Label className="text-xs font-semibold text-foreground">
                      Security &amp; Authentication Alerts
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Suspicious activity alerts, rate limit warnings, and
                      session revocations.
                    </p>
                  </div>
                  <Switch
                    checked={preferences.notifications.email.securityAlerts}
                    onCheckedChange={(val) =>
                      updateNotificationPref("email", "securityAlerts", val)
                    }
                  />
                </div>

                <div className="flex items-center justify-between py-3">
                  <div className="space-y-0.5">
                    <Label className="text-xs font-semibold text-foreground">
                      Weekly Activity Digest
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Summary of authentication volume, sign-in activity, and
                      provider distribution.
                    </p>
                  </div>
                  <Switch
                    checked={preferences.notifications.email.weeklyDigest}
                    onCheckedChange={(val) =>
                      updateNotificationPref("email", "weeklyDigest", val)
                    }
                  />
                </div>
              </div>
              <div className="px-6 py-3 border-t border-border bg-muted/30 flex justify-end">
                <Button
                  onClick={handlePreferencesUpdate}
                  disabled={loading}
                  className="h-8 px-4 text-xs font-medium"
                >
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                  {loading ? "Saving…" : "Save Preferences"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* API & Security */}
        {activeTab === "api" && (
          <div className="space-y-6">
            <div className="rounded-xl border border-border bg-card text-card-foreground overflow-hidden shadow-xs">
              <div className="px-5 py-3 border-b border-border bg-muted/50 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  Default API Policies
                </span>
              </div>
              <div className="p-6 space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground">
                    Default Rate Limit (req / hr)
                  </Label>
                  <Input
                    type="number"
                    value={preferences.api.defaultRateLimit}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        api: {
                          ...preferences.api,
                          defaultRateLimit: parseInt(e.target.value) || 1000,
                        },
                      })
                    }
                    className="h-9 text-xs font-mono bg-background border-input text-foreground"
                  />
                  <p className="text-xs text-muted-foreground">
                    Default rate limit applied to newly created projects.
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <div className="space-y-0.5">
                    <Label className="text-xs font-semibold text-foreground">
                      Enable Strict CORS by Default
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Restrict browser preflights to configured allowed origins.
                    </p>
                  </div>
                  <Switch
                    checked={preferences.api.enableCors}
                    onCheckedChange={(val) =>
                      setPreferences({
                        ...preferences,
                        api: { ...preferences.api, enableCors: val },
                      })
                    }
                  />
                </div>
              </div>
              <div className="px-6 py-3 border-t border-border bg-muted/30 flex justify-end">
                <Button
                  onClick={handlePreferencesUpdate}
                  disabled={loading}
                  className="h-8 px-4 text-xs font-medium"
                >
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                  {loading ? "Saving…" : "Save Policies"}
                </Button>
              </div>
            </div>

            {/* Active Sessions Quick-Link */}
            <div className="rounded-xl border border-border bg-card text-card-foreground p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
              <div className="space-y-1">
                <h4 className="text-xs font-semibold text-foreground flex items-center gap-2">
                  <Shield className="h-4 w-4 text-emerald-500" />
                  <span>Active Sessions</span>
                </h4>
                <p className="text-xs text-muted-foreground">
                  View active device sessions, IP addresses, and revoke access.
                </p>
              </div>
              <Button
                variant="outline"
                asChild
                className="h-8 text-xs font-medium border-border"
              >
                <Link to="/settings/sessions" className="gap-2">
                  <span>Manage Sessions</span>
                  <Globe className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        )}

        {/* Danger Zone */}
        {activeTab === "advanced" && (
          <div className="rounded-xl border border-destructive/30 bg-card text-card-foreground overflow-hidden shadow-xs">
            <div className="px-5 py-3 border-b border-destructive/20 bg-destructive/10 flex items-center justify-between text-xs text-destructive dark:text-rose-400">
              <span className="font-semibold flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                <span>Danger Zone</span>
              </span>
              <span className="text-xs">Permanent action</span>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h4 className="text-xs font-semibold text-destructive dark:text-rose-400">
                    Delete Account
                  </h4>
                  <p className="text-xs text-muted-foreground max-w-xl leading-relaxed">
                    Immediately revokes all API keys, ends connected sessions,
                    and permanently deletes your projects and users.
                  </p>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="destructive"
                      disabled={loading}
                      className="h-9 px-4 text-xs font-medium shrink-0 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                      {loading ? "Deleting…" : "Delete Account"}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="border border-border bg-card text-card-foreground">
                    <AlertDialogHeader>
                      <AlertDialogTitle className="text-base font-bold text-destructive dark:text-rose-400">
                        Permanently Delete Account?
                      </AlertDialogTitle>
                      <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
                        This will permanently delete your AuthSphere account,
                        revoke all API keys, terminate active sessions, and
                        remove all associated projects and users. This action
                        cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="text-xs">
                        Cancel
                      </AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDeleteAccount}
                        disabled={loading}
                        className="text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {loading ? "Deleting…" : "Delete Permanently"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Settings;
