"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useSyncExternalStore } from "react";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface PWAInstallContextType {
  isStandalone: boolean;
  isInstalled: boolean;
  canPromptNative: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isDesktop: boolean;
  showPrompt: boolean;
  promptToInstall: () => Promise<void>;
  dismissPrompt: (days?: number) => void;
  openPromptManually: () => void;
  closePrompt: () => void;
}

const PWAInstallContext = createContext<PWAInstallContextType | null>(null);

const DISMISS_KEY = "liftlog_pwa_install_dismissed_until";

// Subscriptions & Snapshots for useSyncExternalStore
function subscribeStandalone(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia("(display-mode: standalone)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getStandaloneSnapshot() {
  if (typeof window === "undefined") return false;
  const isStandaloneMedia = window.matchMedia("(display-mode: standalone)").matches;
  const isStandaloneNav = Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
  const isFullscreen = window.matchMedia("(display-mode: fullscreen)").matches;
  return isStandaloneMedia || isStandaloneNav || isFullscreen;
}

function subscribeNoop() {
  return () => {};
}

function getIOSSnapshot() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIPadOS = window.navigator.maxTouchPoints > 1 && /Macintosh/.test(ua);
  return /iPad|iPhone|iPod/.test(ua) || isIPadOS;
}

function getAndroidSnapshot() {
  if (typeof window === "undefined") return false;
  return /Android/i.test(window.navigator.userAgent);
}

export function PWAInstallProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedViaEvent, setInstalledViaEvent] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  const isStandalone = useSyncExternalStore(subscribeStandalone, getStandaloneSnapshot, () => false);
  const isIOS = useSyncExternalStore(subscribeNoop, getIOSSnapshot, () => false);
  const isAndroid = useSyncExternalStore(subscribeNoop, getAndroidSnapshot, () => false);
  const isDesktop = !isIOS && !isAndroid;
  const isInstalled = isStandalone || installedViaEvent;

  useEffect(() => {
    if (isStandalone) return;

    const checkIsDismissed = () => {
      try {
        const val = localStorage.getItem(DISMISS_KEY);
        if (!val) return false;
        const ts = parseInt(val, 10);
        return !isNaN(ts) && Date.now() < ts;
      } catch {
        return false;
      }
    };

    let timer: ReturnType<typeof setTimeout> | null = null;

    // Listen for Chrome/Edge/Android beforeinstallprompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);

      if (!checkIsDismissed()) {
        timer = setTimeout(() => {
          setShowPrompt(true);
        }, 2500);
      }
    };

    // Listen for appinstalled
    const handleAppInstalled = () => {
      setInstalledViaEvent(true);
      setShowPrompt(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    // For iOS Safari (which doesn't fire beforeinstallprompt)
    if (isIOS && !checkIsDismissed()) {
      timer = setTimeout(() => {
        setShowPrompt(true);
      }, 3000);
    }

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [isStandalone, isIOS]);

  const dismissPrompt = useCallback((days: number = 7) => {
    setShowPrompt(false);
    try {
      const dismissedUntil = Date.now() + days * 24 * 60 * 60 * 1000;
      localStorage.setItem(DISMISS_KEY, dismissedUntil.toString());
    } catch (e) {
      console.warn("Failed to persist PWA dismissal", e);
    }
  }, []);

  const closePrompt = useCallback(() => {
    setShowPrompt(false);
  }, []);

  const openPromptManually = useCallback(() => {
    setShowPrompt(true);
  }, []);

  const promptToInstall = useCallback(async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setInstalledViaEvent(true);
          setShowPrompt(false);
        }
        setDeferredPrompt(null);
      } catch (err) {
        console.error("Error invoking native PWA prompt:", err);
      }
    } else {
      setShowPrompt(true);
    }
  }, [deferredPrompt]);

  return (
    <PWAInstallContext.Provider
      value={{
        isStandalone,
        isInstalled,
        canPromptNative: Boolean(deferredPrompt),
        isIOS,
        isAndroid,
        isDesktop,
        showPrompt,
        promptToInstall,
        dismissPrompt,
        openPromptManually,
        closePrompt,
      }}
    >
      {children}
    </PWAInstallContext.Provider>
  );
}

export function usePWAInstall() {
  const context = useContext(PWAInstallContext);
  if (!context) {
    throw new Error("usePWAInstall must be used within a PWAInstallProvider");
  }
  return context;
}
