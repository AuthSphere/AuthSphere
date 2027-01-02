import React from "react";
import { Link } from "react-router-dom";
import { Globe, Mail, ShieldCheck, UserCircle } from "lucide-react";
import useThemeStore from "@/store/themeStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Laptop, Moon, Save, Sun } from "lucide-react";

const THEME_OPTIONS = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Laptop },
];

export const ProfileSection = ({
  user,
  dev,
  username,
  setUsername,
  onSave,
  saving,
}) => {
  const { theme, setTheme } = useThemeStore();
  const trimmedUsername = username.trim();
  const usernameError =
    trimmedUsername.length > 0 && trimmedUsername.length < 3
      ? "Username must be at least 3 characters."
      : "";
  const isDirty = trimmedUsername !== (user?.username || "");
  const canSave = isDirty && trimmedUsername.length >= 3 && !saving;

  const authProvider = dev?.provider || "local";
  const providerLabel =
    authProvider === "local" ? "Email & password" : `${authProvider} OAuth`;

  const memberSince = dev?.createdAt
    ? new Date(dev.createdAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Public Identity Card */}
      <form
        onSubmit={onSave}
        className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-border bg-muted/40 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Account Profile
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Your display handle and verified sign-in identity across
              AuthSphere.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-background text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span>{providerLabel}</span>
          </span>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row items-start gap-5">
            <div className="h-16 w-16 rounded-xl border border-border bg-muted flex items-center justify-center overflow-hidden shrink-0">
              {user?.picture ? (
                <img
                  src={user.picture}
                  alt={user.username || "Developer avatar"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserCircle className="h-8 w-8 text-muted-foreground" />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 w-full">
              <div className="space-y-1.5">
                <Label
                  htmlFor="settings-username"
                  className="text-xs font-medium text-foreground"
                >
                  Username
                </Label>
                <Input
                  id="settings-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="developer"
                  aria-invalid={Boolean(usernameError)}
                  aria-describedby={
                    usernameError ? "settings-username-error" : undefined
                  }
                  className="h-9 text-xs font-mono bg-background border-input text-foreground"
                />
                {usernameError ? (
                  <p
                    id="settings-username-error"
                    className="text-xs text-destructive dark:text-rose-400"
                  >
                    {usernameError}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Used in dashboard greetings and audit log actor labels.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="settings-email"
                  className="text-xs font-medium text-foreground"
                >
                  Primary email
                </Label>
                <div className="relative">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    id="settings-email"
                    disabled
                    value={user?.email || ""}
                    className="h-9 pl-9 text-xs font-mono bg-muted/70 border-input text-muted-foreground cursor-not-allowed"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Email address tied to your developer account.
                </p>
              </div>
            </div>
          </div>

          {memberSince && (
            <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>Account created {memberSince}</span>
              <span className="font-mono">
                ID {user?._id?.slice(-8) || dev?._id?.slice(-8) || "—"}
              </span>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-border bg-muted/30 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            {isDirty ? "You have unsaved changes." : "Profile is up to date."}
          </span>
          <Button
            type="submit"
            disabled={!canSave}
            size="sm"
            className="h-8 px-4 text-xs font-medium cursor-pointer"
          >
            <Save className="h-3.5 w-3.5 mr-1.5" />
            {saving ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </form>

      {/* Appearance Card */}
      <div className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border bg-muted/40">
          <h2 className="text-sm font-semibold text-foreground">Appearance</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Choose how AuthSphere renders across your browser sessions.
          </p>
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              Interface theme
            </div>
            <p className="text-xs text-muted-foreground">
              Follow your OS setting or pin a light or dark workspace palette.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Interface theme"
            className="inline-flex items-center gap-1 p-1 rounded-lg border border-border bg-muted/60 self-start sm:self-auto"
          >
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setTheme(option.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    selected
                      ? "bg-background text-foreground shadow-xs border border-border"
                      : "text-muted-foreground hover:text-foreground border border-transparent"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sessions Cross-link Card */}
      <div className="rounded-xl border border-border bg-card text-card-foreground p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg border border-border bg-muted/60 flex items-center justify-center shrink-0 text-foreground">
            <Globe className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              Browser &amp; device sessions
            </div>
            <p className="text-xs text-muted-foreground">
              Inspect signed-in browsers, IP addresses, and revoke remote
              access.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          asChild
          className="h-8 text-xs font-medium border-border self-start sm:self-auto shrink-0"
        >
          <Link to="/settings/sessions">Manage Sessions</Link>
        </Button>
      </div>
    </div>
  );
};
