import React, { useState } from "react";
import { LayoutGrid, List, Plus, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

const IPV4_REGEX =
  /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

export const ApiDefaultsSection = ({
  preferences,
  setPreferences,
  isDirty,
  onSave,
  saving,
}) => {
  const [ipDraft, setIpDraft] = useState("");
  const [ipError, setIpError] = useState("");

  const apiPrefs = preferences.api || {};
  const dashPrefs = preferences.dashboard || {};
  const allowedIPs = Array.isArray(apiPrefs.allowedIPs)
    ? apiPrefs.allowedIPs
    : [];

  const handleAddIp = () => {
    const trimmed = ipDraft.trim();
    if (!trimmed) return;
    if (!IPV4_REGEX.test(trimmed)) {
      setIpError("Enter a valid IPv4 address (e.g. 203.0.113.10).");
      return;
    }
    if (allowedIPs.includes(trimmed)) {
      setIpError("This IP address is already in the list.");
      return;
    }
    setPreferences((prev) => ({
      ...prev,
      api: {
        ...prev.api,
        allowedIPs: [...(prev.api?.allowedIPs || []), trimmed],
      },
    }));
    setIpDraft("");
    setIpError("");
  };

  const handleRemoveIp = (ip) => {
    setPreferences((prev) => ({
      ...prev,
      api: {
        ...prev.api,
        allowedIPs: (prev.api?.allowedIPs || []).filter((item) => item !== ip),
      },
    }));
  };

  const rateLimit = Number(apiPrefs.defaultRateLimit ?? 1000);
  const rateLimitValid = !Number.isNaN(rateLimit) && rateLimit >= 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (isDirty && rateLimitValid && !saving) onSave();
      }}
      className="space-y-6"
    >
      {/* Default API Policies */}
      <div className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border bg-muted/40">
          <h2 className="text-sm font-semibold text-foreground">
            Default API Policies
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Baseline security and rate-limit settings applied when creating new
            projects.
          </p>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-1.5 max-w-sm">
            <Label
              htmlFor="settings-rate-limit"
              className="text-xs font-medium text-foreground"
            >
              Default rate limit (requests / hour)
            </Label>
            <Input
              id="settings-rate-limit"
              type="number"
              min={0}
              value={apiPrefs.defaultRateLimit ?? 1000}
              onChange={(e) => {
                const raw = e.target.value;
                const parsed = raw === "" ? "" : Math.max(0, Number(raw));
                setPreferences((prev) => ({
                  ...prev,
                  api: { ...prev.api, defaultRateLimit: parsed },
                }));
              }}
              className="h-9 text-xs font-mono bg-background border-input text-foreground tabular-nums"
            />
            <p className="text-xs text-muted-foreground">
              Set 0 to inherit global server defaults without a project limit.
            </p>
          </div>

          <div className="pt-4 border-t border-border flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label
                htmlFor="settings-enable-cors"
                className="text-xs sm:text-[13px] font-semibold text-foreground cursor-pointer"
              >
                Strict CORS origin verification
              </Label>
              <p className="text-xs text-muted-foreground">
                Require browser requests to match each project&apos;s configured
                allowed origins list.
              </p>
            </div>
            <Switch
              id="settings-enable-cors"
              checked={apiPrefs.enableCors !== false}
              onCheckedChange={(val) =>
                setPreferences((prev) => ({
                  ...prev,
                  api: { ...prev.api, enableCors: val },
                }))
              }
              className="cursor-pointer shrink-0"
            />
          </div>

          <div className="pt-4 border-t border-border space-y-3">
            <div className="space-y-0.5">
              <Label
                htmlFor="settings-ip-allowlist"
                className="text-xs sm:text-[13px] font-semibold text-foreground"
              >
                Trusted IPv4 allowlist
              </Label>
              <p className="text-xs text-muted-foreground">
                Optional server IPv4 addresses associated with your
                administrative API workflows.
              </p>
            </div>

            <div className="flex gap-2 max-w-md">
              <Input
                id="settings-ip-allowlist"
                placeholder="e.g. 203.0.113.10"
                value={ipDraft}
                onChange={(e) => {
                  setIpDraft(e.target.value);
                  if (ipError) setIpError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddIp();
                  }
                }}
                aria-invalid={Boolean(ipError)}
                className="h-9 text-xs font-mono bg-background border-input"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddIp}
                className="h-9 px-3 text-xs font-medium shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add IP
              </Button>
            </div>

            {ipError && (
              <p className="text-xs text-destructive dark:text-rose-400">
                {ipError}
              </p>
            )}

            {allowedIPs.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {allowedIPs.map((ip) => (
                  <span
                    key={ip}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-muted/60 font-mono text-xs text-foreground"
                  >
                    <span>{ip}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveIp(ip)}
                      aria-label={`Remove IP ${ip}`}
                      className="text-muted-foreground hover:text-destructive cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Console Display Defaults */}
      <div className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-border bg-muted/40">
          <h2 className="text-sm font-semibold text-foreground">
            Console Preferences
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Default project list presentation and summary visibility in the
            developer dashboard.
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-foreground block">
                Default projects layout
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-lg border border-border bg-muted/60">
                {[
                  { id: "grid", label: "Grid", icon: LayoutGrid },
                  { id: "list", label: "List", icon: List },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = (dashPrefs.defaultView || "grid") === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setPreferences((prev) => ({
                          ...prev,
                          dashboard: { ...prev.dashboard, defaultView: opt.id },
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-background text-foreground shadow-xs border border-border"
                          : "text-muted-foreground hover:text-foreground border border-transparent"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="settings-items-per-page"
                className="text-xs font-medium text-foreground"
              >
                Rows per table page
              </Label>
              <Select
                value={String(dashPrefs.itemsPerPage || 10)}
                onValueChange={(val) =>
                  setPreferences((prev) => ({
                    ...prev,
                    dashboard: {
                      ...prev.dashboard,
                      itemsPerPage: Number(val),
                    },
                  }))
                }
              >
                <SelectTrigger
                  id="settings-items-per-page"
                  className="h-9 w-full sm:w-44 text-xs font-mono bg-background border-input"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[10, 20, 50, 100].map((num) => (
                    <SelectItem
                      key={num}
                      value={String(num)}
                      className="text-xs font-mono"
                    >
                      {num} items
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="pt-4 border-t border-border flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label
                htmlFor="settings-show-analytics"
                className="text-xs sm:text-[13px] font-semibold text-foreground cursor-pointer"
              >
                Show signup analytics chart on overview
              </Label>
              <p className="text-xs text-muted-foreground">
                Display the 30-day authentication trend panel in the dashboard
                overview tab.
              </p>
            </div>
            <Switch
              id="settings-show-analytics"
              checked={dashPrefs.showAnalytics !== false}
              onCheckedChange={(val) =>
                setPreferences((prev) => ({
                  ...prev,
                  dashboard: { ...prev.dashboard, showAnalytics: val },
                }))
              }
              className="cursor-pointer shrink-0"
            />
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-border bg-muted/30 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            {isDirty
              ? "You have unsaved policy changes."
              : "API and console defaults saved."}
          </span>
          <Button
            type="submit"
            disabled={!isDirty || !rateLimitValid || saving}
            size="sm"
            className="h-8 px-4 text-xs font-medium cursor-pointer"
          >
            <Save className="h-3.5 w-3.5 mr-1.5" />
            {saving ? "Saving…" : "Save Policies"}
          </Button>
        </div>
      </div>
    </form>
  );
};
