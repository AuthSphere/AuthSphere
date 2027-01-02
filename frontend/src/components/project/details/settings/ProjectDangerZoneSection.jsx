import { AlertTriangle, Trash2 } from "lucide-react";
import TechSeparator from "@/components/common/TechSeparator";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const ProjectDangerZoneSection = ({
  projectName,
  deleteDialogOpen,
  setDeleteDialogOpen,
  confirmName,
  setConfirmName,
  deleting,
  onDeleteProject,
}) => (
  <section className="border border-destructive/30 bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
    <div className="px-6 py-3.5 border-b border-destructive/20 flex items-center justify-between text-xs font-mono bg-destructive/10">
      <span className="font-semibold text-destructive dark:text-rose-400 flex items-center gap-2">
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>
          DANGER ZONE
          <TechSeparator />
          IRREVERSIBLE
        </span>
      </span>
    </div>

    <div className="p-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 border border-destructive/20 rounded-xl bg-destructive/5 gap-4">
        <div className="space-y-1">
          <h3 className="text-xs font-mono font-bold text-destructive dark:text-rose-400 uppercase tracking-wider">
            Delete Project
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
            Permanently deletes this project, invalidates its API keys, and
            removes all associated settings and configuration.
          </p>
        </div>

        <Dialog
          open={deleteDialogOpen}
          onOpenChange={(open) => {
            setDeleteDialogOpen(open);
            if (!open) setConfirmName("");
          }}
        >
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="gap-2 font-mono text-xs cursor-pointer shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Project
            </Button>
          </DialogTrigger>

          <DialogContent className="sm:max-w-md border border-border bg-card text-card-foreground font-mono text-xs">
            <DialogHeader>
              <div className="h-11 w-11 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto mb-2">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <DialogTitle className="text-center text-base font-bold text-foreground font-sans">
                Delete &ldquo;{projectName}&rdquo;?
              </DialogTitle>
              <DialogDescription className="text-center text-muted-foreground leading-relaxed text-xs font-sans">
                This action cannot be undone. Type{" "}
                <strong className="text-foreground font-mono">
                  {projectName}
                </strong>{" "}
                below to confirm deletion.
              </DialogDescription>
            </DialogHeader>

            <div className="py-2">
              <Label htmlFor="confirm-delete-name" className="sr-only">
                Confirm project name
              </Label>
              <Input
                id="confirm-delete-name"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={projectName}
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                className="text-center h-9 font-mono text-xs font-semibold border-input bg-background"
              />
            </div>

            <DialogFooter className="sm:flex-col gap-2">
              <Button
                type="button"
                variant="destructive"
                disabled={confirmName !== projectName || deleting}
                onClick={onDeleteProject}
                className="w-full h-9 font-mono text-xs cursor-pointer"
              >
                {deleting ? "Deleting…" : "Confirm Permanent Delete"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDeleteDialogOpen(false)}
                className="w-full h-9 font-mono text-xs cursor-pointer"
              >
                Cancel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  </section>
);
