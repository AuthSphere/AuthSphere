import React from "react";
import ProjectDetail from "@/components/project/details/ProjectDetail";

const ProjectDetailPage = () => {
  return (
    <div className="min-h-screen text-foreground antialiased selection:bg-primary selection:text-primary-foreground relative isolate">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ProjectDetail />
      </div>
    </div>
  );
};

export default ProjectDetailPage;
