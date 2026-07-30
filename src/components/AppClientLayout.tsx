"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { WorkoutProvider } from "@/context/WorkoutContext";
import RestTimerOverlay from "./RestTimerOverlay";
import { Dumbbell, History, Notebook, User2, Activity } from "lucide-react";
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

export default function AppClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <WorkoutProvider>
      <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-50 antialiased">
        {/* Main Content Viewport */}
        <main className="flex-1 pb-20 w-full max-w-lg mx-auto px-4 pt-4">
          {children}
        </main>

        {/* Floating Timer */}
        <RestTimerOverlay />

        {/* Bottom Tab Bar (Touch targeted) */}
        <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-800 bg-zinc-900/90 shadow-2xl backdrop-blur-lg">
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
                      ? "text-blue-400 font-semiboldScale" 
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
    </WorkoutProvider>
  );
}
