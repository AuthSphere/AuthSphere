import React from "react";
import { Link } from "react-router-dom";
import { Github, X, Menu } from "lucide-react";

const DocsHeader = ({
  sections,
  activeSection,
  isSidebarOpen,
  setIsSidebarOpen,
}) => {
  return (
    <div className="sticky top-16 z-40 border-b border-border bg-background/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between">
        <div className="flex items-center gap-2 overflow-hidden text-xs text-muted-foreground">
          <Link
            to="/"
            className="hover:text-foreground transition-colors font-medium"
          >
            AuthSphere
          </Link>
          <span className="text-border" aria-hidden="true">
            /
          </span>
          <span className="hidden sm:inline">Documentation</span>
          <span className="hidden sm:inline text-border" aria-hidden="true">
            /
          </span>
          <span className="font-semibold text-foreground truncate">
            {sections.find((s) => s.id === activeSection)?.title}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 pr-3 border-r border-border">
            <a
              href="https://github.com/AuthSphere/AuthSphere/tree/main/docs"
              target="_blank"
              rel="noreferrer"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <Github className="h-4 w-4" />
            </a>
          </div>

          <button
            className="md:hidden p-1.5 text-muted-foreground hover:text-foreground flex items-center gap-1.5 font-mono text-xs cursor-pointer"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          >
            <span>{isSidebarOpen ? "CLOSE" : "MENU"}</span>
            {isSidebarOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DocsHeader;
