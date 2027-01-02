import { Clock, ExternalLink, Lock, Mail, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";

export const ProjectSecuritySection = ({
  projectId,
  requireEmail,
  setRequireEmail,
  mfaEnabled,
  setMfaEnabled,
  accessTokenVal,
  setAccessTokenVal,
  refreshTokenVal,
  setRefreshTokenVal,
  bruteForceEnabled,
  setBruteForceEnabled,
  maxAttempts,
  setMaxAttempts,
  lockoutDuration,
  setLockoutDuration,
}) => (
  <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
    <div className="px-6 py-3.5 border-b border-border flex items-center justify-between text-xs font-mono bg-muted/50">
      <span className="font-semibold text-foreground flex items-center gap-2">
        <Lock className="h-3.5 w-3.5 text-muted-foreground" />
        <span>SECURITY &amp; SESSION POLICY</span>
      </span>
    </div>

    <div className="p-6 space-y-8">
      {/* Verification & MFA */}
      <div className="space-y-4">
        <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
          Authentication Controls
        </h3>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-4 bg-background/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <Label
                  htmlFor="require-email-switch"
                  className="text-sm font-semibold cursor-pointer"
                >
                  Require Email Verification
                </Label>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Unverified users are sent a 6-digit OTP and blocked from
                completing local login until verified.
              </p>
              {requireEmail && (
                <div className="pt-1">
                  <Link
                    to={`/projects/${projectId}/email-customization`}
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono text-foreground underline underline-offset-4 hover:text-primary"
                  >
                    <span>Customize verification email</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              )}
            </div>
            <Switch
              id="require-email-switch"
              checked={requireEmail}
              onCheckedChange={setRequireEmail}
              className="cursor-pointer shrink-0"
            />
          </div>

          <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-4 bg-background/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                <Label
                  htmlFor="mfa-enabled-switch"
                  className="text-sm font-semibold cursor-pointer"
                >
                  MFA Policy Flag
                </Label>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-border bg-muted text-muted-foreground">
                  PREVIEW
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Stores TOTP multi-factor preference on the project record for
                upcoming runtime enforcement.
              </p>
            </div>
            <Switch
              id="mfa-enabled-switch"
              checked={mfaEnabled}
              onCheckedChange={setMfaEnabled}
              className="cursor-pointer shrink-0"
            />
          </div>
        </div>
      </div>

      <Separator />

      {/* Session Token Lifetimes */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
              Session Token Lifetimes
            </h3>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">
            Applied on /sdk/token and /sdk/refresh
          </span>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <Label
              htmlFor="access-token-ttl"
              className="text-xs font-semibold text-foreground"
            >
              Access Token TTL (JWT)
            </Label>
            <Select value={accessTokenVal} onValueChange={setAccessTokenVal}>
              <SelectTrigger
                id="access-token-ttl"
                className="bg-background/50 font-mono text-xs"
              >
                <SelectValue placeholder="Select duration" />
              </SelectTrigger>
              <SelectContent className="font-mono text-xs">
                <SelectItem value="300">5 Minutes (300s)</SelectItem>
                <SelectItem value="900">15 Minutes (900s · Default)</SelectItem>
                <SelectItem value="3600">1 Hour (3600s)</SelectItem>
                <SelectItem value="14400">4 Hours (14400s)</SelectItem>
                <SelectItem value="86400">24 Hours (86400s)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Signed bearer JWT used for API calls. Keep short; the SDK
              refreshes expired tokens automatically via{" "}
              <code className="font-mono text-[10px]">fetchWithAuth()</code>.
            </p>
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="refresh-token-ttl"
              className="text-xs font-semibold text-foreground"
            >
              Refresh Token TTL (Session)
            </Label>
            <Select value={refreshTokenVal} onValueChange={setRefreshTokenVal}>
              <SelectTrigger
                id="refresh-token-ttl"
                className="bg-background/50 font-mono text-xs"
              >
                <SelectValue placeholder="Select duration" />
              </SelectTrigger>
              <SelectContent className="font-mono text-xs">
                <SelectItem value="86400">24 Hours (1d)</SelectItem>
                <SelectItem value="604800">7 Days (Default)</SelectItem>
                <SelectItem value="2592000">30 Days</SelectItem>
                <SelectItem value="7776000">90 Days</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Opaque session token hashed in MongoDB and rotated atomically per
              refresh. Reusing a rotated token revokes the session family.
            </p>
          </div>
        </div>
      </div>

      <Separator />

      {/* Brute-Force Policy */}
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-4 bg-background/40">
          <div className="space-y-1">
            <Label
              htmlFor="bruteforce-switch"
              className="text-sm font-semibold cursor-pointer"
            >
              Brute-Force Protection Policy
            </Label>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Configures threshold and lockout values on the project settings
              object alongside AuthSphere&apos;s active route rate limiters.
            </p>
          </div>
          <Switch
            id="bruteforce-switch"
            checked={bruteForceEnabled}
            onCheckedChange={setBruteForceEnabled}
            className="cursor-pointer shrink-0"
          />
        </div>

        {bruteForceEnabled && (
          <div className="grid gap-6 md:grid-cols-2 pl-4 border-l-2 border-border">
            <div className="space-y-2">
              <Label
                htmlFor="max-attempts-select"
                className="text-xs font-semibold text-foreground"
              >
                Max Failed Attempts
              </Label>
              <Select value={maxAttempts} onValueChange={setMaxAttempts}>
                <SelectTrigger
                  id="max-attempts-select"
                  className="bg-background/50 font-mono text-xs"
                >
                  <SelectValue placeholder="Attempts" />
                </SelectTrigger>
                <SelectContent className="font-mono text-xs">
                  <SelectItem value="3">3 Attempts</SelectItem>
                  <SelectItem value="5">5 Attempts (Default)</SelectItem>
                  <SelectItem value="10">10 Attempts</SelectItem>
                  <SelectItem value="20">20 Attempts</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="lockout-duration-select"
                className="text-xs font-semibold text-foreground"
              >
                Lockout Duration
              </Label>
              <Select
                value={lockoutDuration}
                onValueChange={setLockoutDuration}
              >
                <SelectTrigger
                  id="lockout-duration-select"
                  className="bg-background/50 font-mono text-xs"
                >
                  <SelectValue placeholder="Duration" />
                </SelectTrigger>
                <SelectContent className="font-mono text-xs">
                  <SelectItem value="300">5 Minutes (300s)</SelectItem>
                  <SelectItem value="900">
                    15 Minutes (900s · Default)
                  </SelectItem>
                  <SelectItem value="1800">30 Minutes (1800s)</SelectItem>
                  <SelectItem value="3600">1 Hour (3600s)</SelectItem>
                  <SelectItem value="86400">24 Hours (86400s)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>
    </div>
  </section>
);
