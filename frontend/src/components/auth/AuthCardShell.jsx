import React from "react";
import TechSeparator from "@/components/common/TechSeparator";

/**
 * Shared centered card shell for standalone authentication flows
 * (email verification, OAuth callback exchange, etc.) that render
 * outside MainLayout.
 */
export const AuthCardShell = ({
  stepNumber,
  stepLabel,
  headerRight,
  topBar,
  footerBar,
  subFooter,
  children,
}) => {
  return (
    <div className="min-h-screen bg-background text-foreground antialiased flex flex-col justify-center items-center p-4 relative isolate selection:bg-primary selection:text-primary-foreground overflow-x-clip">
      <div
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none -z-10 overflow-hidden bg-background"
      >
        <div className="absolute inset-0 grid-matrix opacity-40 dark:opacity-20" />
        <div className="absolute inset-0 bg-radial from-transparent via-transparent to-neutral-200/50 dark:to-black/60" />
      </div>

      <div className="w-full max-w-md space-y-4">
        {topBar}

        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="px-5 py-3 border-b border-border bg-muted/50 flex items-center justify-between text-xs font-mono">
            <div className="flex items-center">
              <span className="font-bold text-foreground">{stepNumber}</span>
              <TechSeparator />
              <span className="text-muted-foreground uppercase tracking-wider">
                {stepLabel}
              </span>
            </div>
            {headerRight}
          </div>

          <div className="p-6 sm:p-8 space-y-6">{children}</div>

          {footerBar && (
            <div className="px-5 py-2.5 border-t border-border bg-muted/50 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
              {footerBar}
            </div>
          )}
        </div>

        {subFooter}
      </div>
    </div>
  );
};

export default AuthCardShell;
