"use client";

import React, { useMemo } from "react";
import { NormBand } from "@/lib/assessmentNorms";

interface NormDistributionChartProps {
  value: number;
  bands: NormBand[];
  unit?: string;
}

export default function NormDistributionChart({
  value,
  bands,
  unit = "",
}: NormDistributionChartProps) {
  // Calculate exact position of the pin across the bands
  const { totalPct, activeBand } = useMemo(() => {
    if (!bands || bands.length === 0) {
      return { totalPct: 0, activeBand: null };
    }

    const firstBand = bands[0];
    const lastBand = bands[bands.length - 1];

    // Clamp value
    const clampedValue = Math.max(firstBand.min, Math.min(lastBand.max, value));

    // Find the matching band
    let idx = bands.findIndex((b) => clampedValue >= b.min && clampedValue <= b.max);
    if (idx === -1) {
      // Fallback
      if (clampedValue <= firstBand.min) idx = 0;
      else idx = bands.length - 1;
    }

    const band = bands[idx];
    const range = band.max - band.min;
    const pctInBand = range > 0 ? (clampedValue - band.min) / range : 0.5;

    // Total percentage
    const totalPct = ((idx + pctInBand) / bands.length) * 100;

    return {
      totalPct: Math.max(0, Math.min(100, totalPct)),
      activeBand: band,
    };
  }, [value, bands]);

  // Color mapping helper
  const getColorClasses = (color: string) => {
    switch (color) {
      case "red":
        return {
          bg: "bg-rose-500/20 text-rose-400 border-rose-500/30",
          bar: "bg-rose-500/80 shadow-rose-500/20",
          glow: "bg-rose-500 shadow-rose-500/50",
          text: "text-rose-400",
        };
      case "orange":
        return {
          bg: "bg-orange-500/20 text-orange-400 border-orange-500/30",
          bar: "bg-orange-500/80 shadow-orange-500/20",
          glow: "bg-orange-500 shadow-orange-500/50",
          text: "text-orange-400",
        };
      case "yellow":
        return {
          bg: "bg-amber-500/20 text-amber-400 border-amber-500/30",
          bar: "bg-amber-500/80 shadow-amber-500/20",
          glow: "bg-amber-500 shadow-amber-500/50",
          text: "text-amber-400",
        };
      case "blue":
        return {
          bg: "bg-blue-500/20 text-blue-400 border-blue-500/30",
          bar: "bg-blue-500/80 shadow-blue-500/20",
          glow: "bg-blue-500 shadow-blue-500/50",
          text: "text-blue-400",
        };
      case "green":
      case "emerald":
        return {
          bg: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
          bar: "bg-emerald-500/80 shadow-emerald-500/20",
          glow: "bg-emerald-500 shadow-emerald-500/50",
          text: "text-emerald-400",
        };
      default:
        return {
          bg: "bg-zinc-500/20 text-zinc-400 border-zinc-500/30",
          bar: "bg-zinc-500/85",
          glow: "bg-zinc-400 shadow-zinc-400/50",
          text: "text-zinc-400",
        };
    }
  };

  const activeColor = activeBand ? getColorClasses(activeBand.color) : getColorClasses("zinc");

  return (
    <div className="space-y-4 py-2 select-none animate-in fade-in duration-300">
      {/* Visual Chart Header (Score Pinpoint Callout) */}
      <div className="relative h-10 w-full">
        <div
          className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center transition-all duration-500 ease-out z-10"
          style={{ left: `${totalPct}%` }}
        >
          {/* Tooltip Card */}
          <div
            className={`px-2 py-0.5 rounded border text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-lg backdrop-blur-sm ${activeColor.bg}`}
          >
            <span>
              {value}
              {unit}
            </span>
            <span className="opacity-50">•</span>
            <span>{activeBand?.label}</span>
          </div>
          {/* Pointer needle */}
          <div className={`w-0.5 h-2 mt-0.5 ${activeColor.glow}`} />
        </div>
      </div>

      {/* Segmented Distribution Bar */}
      <div className="relative">
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-900 border border-zinc-800 p-0.5">
          {bands.map((band, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === bands.length - 1;
            const colors = getColorClasses(band.color);
            return (
              <div
                key={band.label}
                className={`h-full flex-1 transition ${colors.bar} ${
                  isFirst ? "rounded-l-full" : ""
                } ${isLast ? "rounded-r-full" : ""} border-r border-zinc-950 last:border-r-0`}
                title={`${band.label}: ${band.min}-${band.max}${unit}`}
              />
            );
          })}
        </div>

        {/* Needle Base Pinpoint Dot */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-500 ease-out"
          style={{ left: `${totalPct}%` }}
        >
          <div className={`h-4.5 w-4.5 rounded-full border-2 border-zinc-950 shadow-md ${activeColor.glow}`} />
        </div>
      </div>

      {/* Threshold Labels Grid */}
      <div className="flex justify-between text-[9px] text-zinc-550 font-bold uppercase tracking-wider px-1">
        <span>{bands[0].min}{unit}</span>
        <div className="flex gap-4">
          {bands.slice(1, -1).map((band) => (
            <span key={band.label} className={getColorClasses(band.color).text}>
              {band.min}{unit}
            </span>
          ))}
        </div>
        <span>{bands[bands.length - 1].max}+{unit}</span>
      </div>
    </div>
  );
}
