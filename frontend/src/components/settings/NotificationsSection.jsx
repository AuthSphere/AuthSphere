import React from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const EMAIL_TOGGLES = [
  {
    key: "securityAlerts",
    label: "Security & authentication alerts",
    description:
      "Warnings for suspicious logins, rate-limit spikes, and remote session revocations.",
  },
  {
    key: "projectUpdates",
    label: "Project configuration updates",
    description:
      "Confirmation emails when API keys are rotated, webhooks added, or providers updated.",
  },
  {
    key: "newUserSignups",
    label: "New end-user signups",
    description:
      "Alerts when new users register inside one of your hosted projects.",
  },
  {
    key: "weeklyDigest",
    label: "Weekly activity summary",
    description:
      "Weekly digest of workspace sign-in volume and active provider distribution.",
  },
];

export const NotificationsSection = ({
  preferences,
  setPreferences,
  isDirty,
  onSave,
  saving,
}) => {
  const emailPrefs = preferences.notifications?.email || {};
  const inAppPrefs = preferences.notifications?.inApp || {};

  const toggleEmail = (key, value) => {
    setPreferences((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        email: {
          ...prev.notifications.email,
          [key]: value,
        },
      },
    }));
  };

  const toggleInApp = (key, value) => {
    setPreferences((prev) => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        inApp: {
          ...prev.notifications.inApp,
          [key]: value,
        },
      },
    }));
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (isDirty && !saving) onSave();
      }}
      className="space-y-6"
    >
      {/* Email Delivery Channels */}
      <div className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border bg-muted/40">
          <h2 className="text-sm font-semibold text-foreground">
            Email Notifications
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Choose which workspace events trigger an email to your primary
            address.
          </p>
        </div>

        <div className="px-6 divide-y divide-border">
          {EMAIL_TOGGLES.map((item) => {
            const id = `notif-email-${item.key}`;
            return (
              <div
                key={item.key}
                className="py-4 flex items-center justify-between gap-4"
              >
                <div className="space-y-0.5 pr-2">
                  <Label
                    htmlFor={id}
                    className="text-xs sm:text-[13px] font-semibold text-foreground cursor-pointer"
                  >
                    {item.label}
                  </Label>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <Switch
                  id={id}
                  checked={Boolean(emailPrefs[item.key])}
                  onCheckedChange={(val) => toggleEmail(item.key, val)}
                  className="cursor-pointer shrink-0"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* In-App Notifications */}
      <div className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border bg-muted/40">
          <h2 className="text-sm font-semibold text-foreground">
            In-App Notifications
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Control notification feed updates inside the developer console
            navbar.
          </p>
        </div>

        <div className="px-6 divide-y divide-border">
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label
                htmlFor="notif-inapp-enabled"
                className="text-xs sm:text-[13px] font-semibold text-foreground cursor-pointer"
              >
                Console notification bell
              </Label>
              <p className="text-xs text-muted-foreground">
                Show unread event alerts in the top navigation bar while signed
                in.
              </p>
            </div>
            <Switch
              id="notif-inapp-enabled"
              checked={inAppPrefs.enabled !== false}
              onCheckedChange={(val) => toggleInApp("enabled", val)}
              className="cursor-pointer shrink-0"
            />
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label
                htmlFor="notif-inapp-sound"
                className="text-xs sm:text-[13px] font-semibold text-foreground cursor-pointer"
              >
                Notification sound cue
              </Label>
              <p className="text-xs text-muted-foreground">
                Play a subtle audio cue when critical security alerts arrive.
              </p>
            </div>
            <Switch
              id="notif-inapp-sound"
              disabled={inAppPrefs.enabled === false}
              checked={Boolean(inAppPrefs.sound)}
              onCheckedChange={(val) => toggleInApp("sound", val)}
              className="cursor-pointer shrink-0"
            />
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-border bg-muted/30 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            {isDirty
              ? "You have unsaved notification changes."
              : "Notification preferences saved."}
          </span>
          <Button
            type="submit"
            disabled={!isDirty || saving}
            size="sm"
            className="h-8 px-4 text-xs font-medium cursor-pointer"
          >
            <Save className="h-3.5 w-3.5 mr-1.5" />
            {saving ? "Saving…" : "Save Preferences"}
          </Button>
        </div>
      </div>
    </form>
  );
};
