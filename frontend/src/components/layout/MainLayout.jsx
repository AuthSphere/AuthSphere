import React, { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { WifiOff } from "lucide-react";

const MainLayout = ({ children, showNavAndFooter = true }) => {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col relative z-0 overflow-x-clip bg-background font-sans">
      {isOffline && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-destructive text-destructive-foreground py-1 text-center text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2">
          <WifiOff className="h-3 w-3" />
          Offline Mode - Using Cached Data
        </div>
      )}

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-md focus:bg-primary focus:text-primary-foreground focus:text-xs focus:font-mono focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      {/* Unified monochrome grid background (single layer for all MainLayout routes) */}
      <div className="fixed inset-0 z-0 pointer-events-none bg-background">
        <div className="absolute inset-0 grid-matrix opacity-40 dark:opacity-20" />
        <div className="absolute inset-0 bg-radial from-transparent via-transparent to-muted/40 dark:to-black/60" />
      </div>

      <div className="relative z-10 flex flex-col min-h-screen bg-transparent">
        {showNavAndFooter && <Navbar />}
        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
          {children || <Outlet />}
        </main>
        {showNavAndFooter && <Footer />}
      </div>
    </div>
  );
};

export default MainLayout;
