"use client";

import React, { useMemo } from "react";
import { X } from "lucide-react";

interface PlateCalculatorModalProps {
  isOpen: boolean;
  targetWeight: number;
  onDismiss: () => void;
  onSelectWeight?: (w: number) => void;
}

const AVAILABLE_PLATES = [45, 35, 25, 10, 5, 2.5];

export default function PlateCalculatorModal({
  isOpen,
  targetWeight,
  onDismiss,
  onSelectWeight,
}: PlateCalculatorModalProps) {
  // Calculate plates on each side
  const loadedPlates = useMemo(() => {
    let weightPerSide = (targetWeight - 45) / 2;
    const result: number[] = [];

    if (weightPerSide <= 0) return [];

    for (const plate of AVAILABLE_PLATES) {
      while (weightPerSide >= plate) {
        result.push(plate);
        weightPerSide -= plate;
      }
    }
    return result;
  }, [targetWeight]);

  const groupedPlates = useMemo(() => {
    const counts: Record<number, number> = {};
    loadedPlates.forEach((plate) => {
      counts[plate] = (counts[plate] || 0) + 1;
    });
    return counts;
  }, [loadedPlates]);

  if (!isOpen) return null;

  const getPlateColor = (plate: number) => {
    if (plate === 45) return "bg-red-600 border-red-500 text-white";
    if (plate === 35) return "bg-blue-600 border-blue-500 text-white";
    if (plate === 25) return "bg-green-600 border-green-500 text-white";
    if (plate === 10) return "bg-yellow-500 border-yellow-400 text-black";
    if (plate === 5) return "bg-zinc-800 border-zinc-700 text-white";
    return "bg-zinc-300 border-zinc-400 text-zinc-900";
  };

  const getPlateHeight = (plate: number) => {
    if (plate === 45) return "h-36";
    if (plate === 35) return "h-32";
    if (plate === 25) return "h-28";
    if (plate === 10) return "h-20";
    if (plate === 5) return "h-16";
    return "h-12";
  };

  const getPlateWidth = (plate: number) => {
    if (plate === 45) return "w-6";
    if (plate === 35) return "w-5.5";
    if (plate === 25) return "w-5";
    if (plate === 10) return "w-4";
    if (plate === 5) return "w-3.5";
    return "w-3";
  };

  const handleQuickWeight = (w: number) => {
    if (onSelectWeight) {
      onSelectWeight(w);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-t-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl animate-in slide-in-from-bottom duration-300 sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-white">Plate Calculator</h3>
            <p className="text-xs text-zinc-400 mt-0.5">Barbell: 45 lbs (Standard)</p>
          </div>
          <button
            onClick={onDismiss}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Barbell Visual Representation */}
        <div className="my-8 flex items-center justify-center rounded-xl bg-zinc-950 p-6 border border-zinc-800/50">
          <div className="relative flex items-center justify-center w-full max-w-xs h-40">
            {/* Left sleeve */}
            <div className="flex flex-row-reverse items-center gap-0.5 bg-zinc-700 h-6 w-24 rounded-l-md px-1">
              {loadedPlates.map((plate, idx) => (
                <div
                  key={`l-${idx}`}
                  className={`flex items-center justify-center rounded-sm font-bold text-[9px] border shadow-md ${getPlateWidth(plate)} ${getPlateHeight(plate)} ${getPlateColor(plate)}`}
                >
                  <span className="origin-center -rotate-90 select-none">{plate}</span>
                </div>
              ))}
            </div>

            {/* Shaft */}
            <div className="h-3 w-16 bg-zinc-500 shadow-inner"></div>

            {/* Right sleeve */}
            <div className="flex flex-row items-center gap-0.5 bg-zinc-700 h-6 w-24 rounded-r-md px-1">
              {[...loadedPlates].reverse().map((plate, idx) => (
                <div
                  key={`r-${idx}`}
                  className={`flex items-center justify-center rounded-sm font-bold text-[9px] border shadow-md ${getPlateWidth(plate)} ${getPlateHeight(plate)} ${getPlateColor(plate)}`}
                >
                  <span className="origin-center -rotate-90 select-none">{plate}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Target weight */}
        <div className="text-center mb-6">
          <span className="text-sm font-medium text-zinc-400 uppercase tracking-wider block">Target Weight</span>
          <span className="text-3xl font-black text-white mt-1 block">{targetWeight} <span className="text-lg font-normal text-zinc-400">lbs</span></span>
        </div>

        {/* Detailed breakdown list */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Plates on EACH side:</h4>
          {loadedPlates.length > 0 ? (
            <div className="max-h-40 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {Object.entries(groupedPlates).map(([plate, count]) => (
                <div key={plate} className="flex items-center justify-between rounded-lg bg-zinc-800/50 py-2.5 px-4 border border-zinc-800">
                  <div className="flex items-center gap-3">
                    <span className={`inline-block w-3 h-6 rounded-sm ${getPlateColor(Number(plate))}`}></span>
                    <span className="text-sm font-semibold text-white">{plate} lbs plate</span>
                  </div>
                  <span className="rounded-full bg-blue-500/10 py-1 px-3 text-xs font-bold text-blue-400">
                    {count}x
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500 py-2">No extra plates needed for 45 lbs. Just lock the collar!</p>
          )}
        </div>

        {/* Quick common weights */}
        <div className="mt-8 border-t border-zinc-800 pt-6">
          <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider block mb-3">Quick target select:</span>
          <div className="flex flex-wrap gap-2 justify-center">
            {[135, 185, 225, 275, 315].map((w) => (
              <button
                key={w}
                onClick={() => handleQuickWeight(w)}
                className={`rounded-full py-1.5 px-4 text-xs font-bold transition ${
                  targetWeight === w
                    ? "bg-blue-500 text-white shadow-lg shadow-blue-500/20"
                    : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                }`}
              >
                {w} lbs
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
