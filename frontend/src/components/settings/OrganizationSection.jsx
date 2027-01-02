import React from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const isValidHttpUrl = (value) => {
  if (!value.trim()) return true;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const OrganizationSection = ({
  orgData,
  setOrgData,
  initialOrgData,
  onSave,
  saving,
}) => {
  const urlValid = isValidHttpUrl(orgData.website);
  const bioLength = orgData.bio.length;
  const isDirty =
    orgData.organization !== initialOrgData.organization ||
    orgData.website !== initialOrgData.website ||
    orgData.bio !== initialOrgData.bio;

  const canSave = isDirty && urlValid && bioLength <= 500 && !saving;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave) onSave();
      }}
      className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-border bg-muted/40">
        <h2 className="text-sm font-semibold text-foreground">
          Organization Details
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Optional workspace identity shared across your project documentation
          and developer profile.
        </p>
      </div>

      <div className="p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label
              htmlFor="settings-org-name"
              className="text-xs font-medium text-foreground"
            >
              Organization or team name
            </Label>
            <Input
              id="settings-org-name"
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
              htmlFor="settings-org-website"
              className="text-xs font-medium text-foreground"
            >
              Website URL
            </Label>
            <Input
              id="settings-org-website"
              type="url"
              placeholder="https://example.com"
              value={orgData.website}
              aria-invalid={!urlValid}
              aria-describedby={
                !urlValid ? "settings-org-url-error" : undefined
              }
              onChange={(e) =>
                setOrgData({ ...orgData, website: e.target.value })
              }
              className="h-9 text-xs font-mono bg-background border-input text-foreground"
            />
            {!urlValid && (
              <p
                id="settings-org-url-error"
                className="text-xs text-destructive dark:text-rose-400"
              >
                Enter a valid URL starting with https:// or http://.
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label
              htmlFor="settings-org-bio"
              className="text-xs font-medium text-foreground"
            >
              About your workspace
            </Label>
            <span className="text-xs font-mono text-muted-foreground tabular-nums">
              {bioLength} / 500
            </span>
          </div>
          <Textarea
            id="settings-org-bio"
            placeholder="Describe your team, product, or authentication use case…"
            value={orgData.bio}
            onChange={(e) => setOrgData({ ...orgData, bio: e.target.value })}
            rows={4}
            maxLength={500}
            className="text-xs bg-background border-input text-foreground leading-relaxed"
          />
        </div>
      </div>

      <div className="px-6 py-3.5 border-t border-border bg-muted/30 flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          {isDirty
            ? "You have unsaved changes."
            : "Organization details saved."}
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
  );
};
