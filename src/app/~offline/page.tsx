"use client";

import React from "react";
import Link from "next/link";
import { WifiOff, Dumbbell, History, RefreshCw } from "lucide-react";

export default function OfflineFallbackPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center text-center px-4 space-y-6 animate-in fade-in duration-300">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-zinc-900 border border-zinc-800 text-amber-400 shadow-xl shadow-amber-500/5">
        <WifiOff className="h-10 w-10" />
      </div>

      <div className="space-y-2 max-w-sm">
        <h1 className="text-2xl font-black uppercase tracking-tight text-white">
          Offline Mode
        </h1>
        <p className="text-sm text-zinc-400 leading-relaxed">
          You are currently offline. LiftLog saves your workout sets, templates, and history directly in local storage on your iPhone or device.
        </p>
        <p className="text-xs text-zinc-500">
          Everything you log will automatically sync to your cloud account as soon as an internet connection is available.
        </p>
      </div>

      <div className="flex flex-col gap-3 w-full max-w-xs pt-2">
        <Link
          href="/workout"
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-500 py-3.5 px-4 text-sm font-bold text-white shadow-lg shadow-blue-500/15 hover:bg-blue-600 transition"
        >
          <Dumbbell className="h-4.5 w-4.5" />
          <span>Resume Workout</span>
        </Link>
        <Link
          href="/history"
          className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 py-3 px-4 text-sm font-semibold text-zinc-300 hover:bg-zinc-850 hover:text-white transition"
        >
          <History className="h-4.5 w-4.5" />
          <span>View Local History</span>
        </Link>
        <button
          onClick={() => window.location.reload()}
          className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-zinc-500 hover:text-zinc-300 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry Connection</span>
        </button>
      </div>
    </div>
  );
}
