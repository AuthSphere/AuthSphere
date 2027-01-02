import React from "react";
import { Button } from "@/components/ui/button";
import { FolderPlus } from "lucide-react";

const EmptyState = ({ onCreate }) => {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-12 sm:p-16 text-center bg-card text-card-foreground">
      <div className="h-12 w-12 rounded-lg border border-border bg-muted flex items-center justify-center text-foreground mb-4">
        <FolderPlus className="h-6 w-6" />
      </div>

      <h3 className="text-lg font-semibold text-foreground mb-1.5">
        No projects yet
      </h3>

      <p className="text-xs sm:text-sm text-muted-foreground mb-6 max-w-sm leading-relaxed">
        Create a project to configure OAuth providers, callback URIs, and API
        keys for your application.
      </p>

      <Button
        onClick={onCreate}
        className="h-9 px-4 text-xs font-semibold gap-2 cursor-pointer shadow-xs"
      >
        <FolderPlus className="h-4 w-4" />
        Create First Project
      </Button>
    </div>
  );
};

export default EmptyState;
