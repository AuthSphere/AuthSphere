import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, BookOpen } from "lucide-react";
import AuthSphereLogo from "@/components/common/AuthSphereLogo";
import useAuthStore from "@/store/authStore";

export const NotFound = () => {
  const { user } = useAuthStore();
  return (
    <div className="min-h-screen bg-background text-foreground antialiased flex flex-col justify-center items-center p-4 relative isolate selection:bg-primary selection:text-primary-foreground overflow-x-clip">
      <div
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none -z-10 overflow-hidden bg-background"
      >
        <div className="absolute inset-0 grid-matrix opacity-55 dark:opacity-20" />
        <div className="absolute inset-0 bg-radial from-transparent via-transparent to-neutral-300/40 dark:to-black/60" />
      </div>
      <div className="w-full max-w-lg space-y-4">
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="p-8 text-center space-y-6">
            <div className="flex justify-center mb-2">
              <AuthSphereLogo className="h-8 w-auto" />
            </div>

            <div className="space-y-2">
              <div className="text-5xl font-mono font-bold tracking-tight text-foreground tabular-nums">
                404
              </div>
              <h1 className="text-base font-bold font-mono uppercase tracking-wider text-foreground">
                Page Not Found
              </h1>
              <p className="text-xs text-muted-foreground font-mono max-w-sm mx-auto leading-relaxed">
                The requested page could not be found or has been moved.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button
                asChild
                className="w-full sm:w-auto h-9 px-5 font-mono text-xs bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
              >
                {user ? (
                  <Link to="/dashboard">
                    <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                    Back to Dashboard
                  </Link>
                ) : (
                  <Link to="/">
                    <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                    Back to Home
                  </Link>
                )}
              </Button>
              <Button
                asChild
                variant="outline"
                className="w-full sm:w-auto h-9 px-5 font-mono text-xs border-border"
              >
                <Link to="/docs">
                  <BookOpen className="h-3.5 w-3.5 mr-1.5" />
                  Documentation
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
