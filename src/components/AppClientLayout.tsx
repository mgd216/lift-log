"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { WorkoutProvider, useWorkout } from "@/context/WorkoutContext";
import { PWAInstallProvider } from "@/context/PWAInstallContext";
import QueryProvider from "@/providers/QueryProvider";
import RestTimerOverlay from "./RestTimerOverlay";
import InstallPromptModal from "./InstallPromptModal";
import { Dumbbell, History, Notebook, User2, Activity, WifiOff, RefreshCw } from "lucide-react";
import Link from "next/link";

interface TabItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TABS: TabItem[] = [
  { name: "History", href: "/history", icon: History },
  { name: "Exercises", href: "/exercises", icon: Notebook },
  { name: "Workout", href: "/workout", icon: Dumbbell },
  { name: "Assessments", href: "/assessments", icon: Activity },
  { name: "Profile", href: "/profile", icon: User2 }
];

function InnerAppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isOnline, syncStatus, pendingSyncCount, triggerSync } = useWorkout();

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-50 antialiased selection:bg-blue-500 selection:text-white">
      {/* Offline / Sync Banner */}
      {!isOnline && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-1.5 text-center text-xs font-semibold text-amber-400 flex items-center justify-center gap-1.5 pt-[max(0.375rem,env(safe-area-inset-top,0px))]">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Offline Mode • Storing workouts in local storage</span>
        </div>
      )}

      {isOnline && pendingSyncCount > 0 && (
        <div className="bg-blue-500/10 border-b border-blue-500/20 px-4 py-1.5 text-center text-xs font-semibold text-blue-400 flex items-center justify-center gap-2 pt-[max(0.375rem,env(safe-area-inset-top,0px))]">
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${syncStatus === "syncing" ? "animate-spin" : ""}`} />
          <span>
            {syncStatus === "syncing"
              ? "Syncing changes to cloud..."
              : `${pendingSyncCount} pending local change${pendingSyncCount > 1 ? "s" : ""}`}
          </span>
          {syncStatus !== "syncing" && (
            <button
              onClick={() => triggerSync()}
              className="underline text-blue-300 hover:text-white ml-1 font-bold"
            >
              Sync Now
            </button>
          )}
        </div>
      )}

      {/* Main Content Viewport with iPhone notch & safe-area paddings */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-4 pb-[calc(5rem+env(safe-area-inset-bottom,0px))]">
        {children}
      </main>

      {/* Floating Timer */}
      <RestTimerOverlay />

      {/* PWA Installation Prompt Modal */}
      <InstallPromptModal />

      {/* Bottom Tab Bar (Touch targeted with iOS safe area padding) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-800 bg-zinc-900/90 shadow-2xl backdrop-blur-lg pb-[env(safe-area-inset-bottom,0px)]">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-around px-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = pathname === tab.href || (tab.href === "/workout" && pathname === "/");
            
            return (
              <Link
                key={tab.name}
                href={tab.href}
                className={`flex flex-col items-center justify-center gap-1 w-20 h-full transition ${
                  isActive 
                    ? "text-blue-400 font-semibold" 
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Icon className={`h-5 w-5 ${isActive ? "scale-110" : ""}`} />
                <span className="text-[10px] tracking-wide">{tab.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function AppClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <WorkoutProvider>
        <PWAInstallProvider>
          <InnerAppLayout>{children}</InnerAppLayout>
        </PWAInstallProvider>
      </WorkoutProvider>
    </QueryProvider>
  );
}

