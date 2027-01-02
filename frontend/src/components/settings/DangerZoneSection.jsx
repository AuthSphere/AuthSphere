import React, { useState } from "react";
import { AlertCircle, Trash2 } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const DangerZoneSection = ({ userEmail, onDeleteAccount, deleting }) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const confirmed = confirmation.trim() === "DELETE";

  return (
    <div className="rounded-xl border border-destructive/30 bg-card text-card-foreground shadow-xs overflow-hidden">
      <div className="px-6 py-4 border-b border-destructive/20 bg-destructive/10 flex flex-wrap items-center justify-between gap-2 text-destructive dark:text-rose-400">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Danger Zone</span>
        </div>
        <span className="text-xs">Permanent &amp; irreversible</span>
      </div>

      <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-xl">
          <h3 className="text-sm font-semibold text-foreground">
            Delete Developer Account
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Deleting{" "}
            <span className="font-mono text-foreground">
              {userEmail || "your account"}
            </span>{" "}
            immediately revokes all API keys, deletes every project and end-user
            record you own, and signs out all active sessions.
          </p>
        </div>

        <AlertDialog
          open={dialogOpen}
          onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) setConfirmation("");
          }}
        >
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleting}
              className="h-9 px-4 text-xs font-medium shrink-0 cursor-pointer self-start sm:self-center"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              {deleting ? "Deleting…" : "Delete Account"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="border border-border bg-card text-card-foreground">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-base font-semibold text-destructive dark:text-rose-400">
                Permanently delete your account?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                This will permanently remove your AuthSphere developer account,
                all hosted projects, end users, and active sessions. This action
                cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="space-y-1.5 py-2">
              <Label
                htmlFor="confirm-delete-account"
                className="text-xs font-medium text-foreground"
              >
                Type <span className="font-mono font-semibold">DELETE</span> to
                confirm
              </Label>
              <Input
                id="confirm-delete-account"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder="DELETE"
                autoComplete="off"
                className="h-9 text-xs font-mono bg-background border-input"
              />
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel className="text-xs">Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={onDeleteAccount}
                disabled={!confirmed || deleting}
                className="text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete Permanently"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
};
