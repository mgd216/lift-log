"use client";

import React, { useEffect } from "react";
import { usePWAInstall } from "@/context/PWAInstallContext";
import {
  Dumbbell,
  Download,
  Share,
  PlusSquare,
  X,
  Zap,
  WifiOff,
  Maximize2,
  Smartphone,
  Monitor
} from "lucide-react";

export default function InstallPromptModal() {
  const {
    isStandalone,
    canPromptNative,
    isIOS,
    isDesktop,
    showPrompt,
    promptToInstall,
    dismissPrompt
  } = usePWAInstall();

  // Handle ESC key to dismiss
  useEffect(() => {
    if (!showPrompt) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dismissPrompt(7);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showPrompt, dismissPrompt]);

  if (!showPrompt || isStandalone) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={() => dismissPrompt(7)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-900/95 p-5 sm:p-6 shadow-2xl backdrop-blur-xl space-y-5 animate-in slide-in-from-bottom-5 sm:slide-in-from-bottom-2 duration-300 text-zinc-100 mb-[env(safe-area-inset-bottom,0px)]"
      >
        {/* Close Button */}
        <button
          onClick={() => dismissPrompt(7)}
          aria-label="Close install prompt"
          className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition"
        >
          <X className="h-5 w-5" />
        </button>

        {/* App Header & Icon */}
        <div className="flex items-center gap-3.5 pr-8">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 shadow-inner">
            <Dumbbell className="h-6 w-6" />
          </div>
          <div>
            <h3 id="pwa-install-title" className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
              <span>Install LiftLog</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                PWA
              </span>
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Save to {isIOS ? "Home Screen" : isDesktop ? "Desktop" : "Home Screen"} for the best gym experience.
            </p>
          </div>
        </div>

        {/* Value Highlights */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-950/60 p-3 text-center">
          <div className="flex flex-col items-center gap-1">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
              <Zap className="h-3.5 w-3.5" />
            </div>
            <span className="text-[11px] font-bold text-zinc-200">Instant Launch</span>
            <span className="text-[9px] text-zinc-400 leading-tight">One tap to log</span>
          </div>

          <div className="flex flex-col items-center gap-1 border-x border-zinc-850">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <WifiOff className="h-3.5 w-3.5" />
            </div>
            <span className="text-[11px] font-bold text-zinc-200">100% Offline</span>
            <span className="text-[9px] text-zinc-400 leading-tight">Works anywhere</span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/10 text-purple-400">
              <Maximize2 className="h-3.5 w-3.5" />
            </div>
            <span className="text-[11px] font-bold text-zinc-200">Full Screen</span>
            <span className="text-[9px] text-zinc-400 leading-tight">No browser bars</span>
          </div>
        </div>

        {/* Platform-Specific Install Guides & Buttons */}
        {isIOS ? (
          // iOS Safari Step-by-Step Guide
          <div className="space-y-3.5 rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-400">
              <Smartphone className="h-4 w-4 shrink-0" />
              <span>How to add on iPhone & iPad:</span>
            </div>

            <ol className="space-y-2 text-xs text-zinc-300">
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-[10px] font-bold text-blue-300">
                  1
                </span>
                <span>
                  Tap the <span className="font-semibold text-white">Share</span> button{" "}
                  <Share className="inline h-3.5 w-3.5 text-blue-400 align-text-bottom mx-0.5" /> in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-[10px] font-bold text-blue-300">
                  2
                </span>
                <span>
                  Scroll down and tap <span className="font-semibold text-white">Add to Home Screen</span>{" "}
                  <PlusSquare className="inline h-3.5 w-3.5 text-blue-400 align-text-bottom mx-0.5" />.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-[10px] font-bold text-blue-300">
                  3
                </span>
                <span>
                  Tap <span className="font-semibold text-white">Add</span> in the top-right corner.
                </span>
              </li>
            </ol>

            <button
              onClick={() => dismissPrompt(7)}
              className="w-full mt-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white py-2.5 text-xs font-bold transition shadow-lg shadow-blue-500/20"
            >
              Got It
            </button>
          </div>
        ) : canPromptNative ? (
          // Chrome / Edge / Android Native Install Flow
          <div className="space-y-2 pt-1">
            <button
              onClick={() => promptToInstall()}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white py-3.5 text-sm font-bold transition shadow-lg shadow-blue-500/20 active:scale-[0.99]"
            >
              <Download className="h-4.5 w-4.5" />
              <span>Install LiftLog</span>
            </button>
            <button
              onClick={() => dismissPrompt(7)}
              className="w-full py-2.5 text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition"
            >
              Maybe Later
            </button>
          </div>
        ) : (
          // Desktop Safari / Firefox / Generic Browser Fallback
          <div className="space-y-3.5 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
              <Monitor className="h-4 w-4 text-blue-400 shrink-0" />
              <span>Desktop Installation:</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              In macOS Safari, click <span className="font-semibold text-zinc-200">File &gt; Add to Dock...</span> to install as a standalone desktop app. In Chrome or Edge, click the install icon in the address bar.
            </p>
            <button
              onClick={() => dismissPrompt(7)}
              className="w-full rounded-xl bg-zinc-800 hover:bg-zinc-750 text-white py-2.5 text-xs font-bold transition"
            >
              Got It
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
