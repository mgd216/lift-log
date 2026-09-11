"use client";

import React from "react";
import { useWorkout } from "@/context/WorkoutContext";
import { AlarmClock, Plus, Minus, Square } from "lucide-react";

export default function RestTimerOverlay() {
  const { restTimer, adjustTimer, stopRestTimer } = useWorkout();

  if (!restTimer.isRunning) return null;

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] left-0 right-0 z-40 mx-auto max-w-lg px-4 pb-2 animate-in slide-in-from-bottom duration-300">
      <div className="flex items-center justify-between rounded-full border border-blue-500/30 bg-zinc-900/90 py-3 px-5 text-white shadow-lg shadow-black/40 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500/20 text-blue-400">
            <AlarmClock className="h-5 w-5 animate-pulse" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">Rest Active</span>
            <span className="text-lg font-bold tabular-nums text-white">
              {formatTime(restTimer.timeLeft)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => adjustTimer(-15)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            title="Minus 15 seconds"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            onClick={() => adjustTimer(15)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            title="Plus 15 seconds"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={stopRestTimer}
            className="ml-2 flex items-center gap-1.5 rounded-full bg-red-500/20 px-3.5 py-1.5 text-xs font-semibold text-red-400 transition hover:bg-red-500/30 hover:text-red-300"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>Skip</span>
          </button>
        </div>
      </div>
    </div>
  );
}
