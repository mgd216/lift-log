"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useWorkout, Exercise, SetLog } from "@/context/WorkoutContext";
import { 
  Plus, Search, ChevronRight, X, Pin, Dumbbell, TrendingUp, 
  Activity, Calendar, BarChart2 
} from "lucide-react";

const BODY_PARTS = ["chest", "back", "legs", "shoulders", "arms", "core", "cardio", "olympic", "other", "full body"];
const CATEGORIES = ["barbell", "dumbbell", "machine", "cables", "bodyweight", "cardio", "olympic", "other"];

const AVAILABLE_BODY_PARTS = ["chest", "back", "legs", "shoulders", "arms", "core", "cardio", "olympic", "other", "full body"];
const AVAILABLE_CATEGORIES = ["barbell", "dumbbell", "machine", "cables", "bodyweight", "cardio", "olympic", "other"];

export default function ExercisesPage() {
  const { 
    exercises, 
    history, 
    pinnedNotes, 
    savePinnedNote, 
    createCustomExercise 
  } = useWorkout();

  // Search/Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBodyPart, setSelectedBodyPart] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  // Custom Exercise Creation
  const [newExName, setNewExName] = useState("");
  const [newExBodyPart, setNewExBodyPart] = useState("chest");
  const [newExCategory, setNewExCategory] = useState("barbell");

  // Pinned Note text
  const [pinnedNoteText, setPinnedNoteText] = useState("");

  const filteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      const matchesSearch = ex.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesBodyPart = !selectedBodyPart || ex.body_part === selectedBodyPart;
      const matchesCategory = !selectedCategory || ex.category === selectedCategory;
      return matchesSearch && matchesBodyPart && matchesCategory;
    });
  }, [exercises, searchQuery, selectedBodyPart, selectedCategory]);

  const handleCreateExercise = async () => {
    if (!newExName.trim()) {
      alert("Please enter an exercise name");
      return;
    }
    await createCustomExercise(newExName.trim(), newExCategory, newExBodyPart);
    setShowAddModal(false);
    setNewExName("");
  };

  const openExerciseDetail = (ex: Exercise) => {
    setSelectedExercise(ex);
    setPinnedNoteText(pinnedNotes[ex.id] || "");
    setDetailModalOpen(true);
  };

  // Sync pinned note changes
  const handlePinnedNoteChange = (text: string) => {
    setPinnedNoteText(text);
    if (selectedExercise) {
      savePinnedNote(selectedExercise.id, text);
    }
  };

  // Performance calculations for exercise
  const historyLogs = useMemo(() => {
    if (!selectedExercise) return [];
    const exerciseId = selectedExercise.id;
    const logs: Array<{ date: string; volume: number; sets: SetLog[] }> = [];

    history.forEach((workout) => {
      const setsMatched = workout.sets.filter((s) => s.exercise_id === exerciseId && s.completed);
      if (setsMatched.length > 0) {
        const volume = setsMatched.reduce((acc, set) => acc + set.weight * set.reps, 0);
        logs.push({
          date: new Date(workout.start_time).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric"
          }),
          volume,
          sets: setsMatched,
        });
      }
    });

    return logs;
  }, [selectedExercise, history]);

  const stats = useMemo(() => {
    if (!selectedExercise) return { maxWeight: 0, oneRepMax: 0, maxVolume: 0 };
    const exerciseId = selectedExercise.id;

    let maxWeight = 0;
    let oneRepMax = 0;
    let maxVolume = 0;

    history.forEach((workout) => {
      const setsMatched = workout.sets.filter((s) => s.exercise_id === exerciseId && s.completed);
      if (setsMatched.length > 0) {
        const workoutVolume = setsMatched.reduce((acc, set) => acc + set.weight * set.reps, 0);
        if (workoutVolume > maxVolume) maxVolume = workoutVolume;

        setsMatched.forEach((set) => {
          if (set.weight > maxWeight) maxWeight = set.weight;
          const calc1RM = set.weight * (1 + set.reps / 30);
          if (calc1RM > oneRepMax) oneRepMax = calc1RM;
        });
      }
    });

    return { maxWeight, oneRepMax, maxVolume };
  }, [selectedExercise, history]);

  // SVG Coordinates for Chart Trend mapping
  const chartData = useMemo(() => {
    if (historyLogs.length === 0) return { points: [], linePath: "", areaPath: "" };

    const sortedLogs = [...historyLogs].reverse().slice(-5);
    if (sortedLogs.length === 0) return { points: [], linePath: "", areaPath: "" };

    const rawPoints = sortedLogs.map((log) => {
      let maxSessionEst1RM = 0;
      log.sets.forEach((set) => {
        const est = set.weight * (1 + set.reps / 30);
        if (est > maxSessionEst1RM) maxSessionEst1RM = est;
      });
      const parts = log.date.split(",");
      const shortDate = parts[0] || log.date;
      return { label: shortDate, val: maxSessionEst1RM };
    });

    const vals = rawPoints.map((p) => p.val);
    const maxVal = Math.max(...vals, 100);
    const minVal = Math.min(...vals, 0);
    const delta = maxVal - minVal || 1;

    // Boundary: width 350, height 140
    // Left/Right padding: 30, Top padding: 25, Bottom: 40
    const chartW = 290;
    const chartH = 75;
    const numPoints = rawPoints.length;

    const points = rawPoints.map((p, idx) => {
      const x = 30 + idx * (chartW / Math.max(1, numPoints - 1));
      const y = 100 - ((p.val - minVal) / delta) * chartH;
      return { x, y, label: p.label, val: p.val };
    });

    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
    const areaPath = points.length > 0 
      ? `${linePath} L ${points[points.length - 1].x} 115 L ${points[0].x} 115 Z`
      : "";

    return { points, linePath, areaPath };
  }, [historyLogs]);

  const capitalize = (val: string) => {
    if (!val) return "";
    return val.charAt(0).toUpperCase() + val.slice(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight text-white uppercase">Exercises</h1>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-500" />
        <input
          type="text"
          placeholder="Search exercises..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-xl bg-zinc-900/50 py-3 pl-11 pr-4 text-sm text-white placeholder-zinc-550 border border-zinc-850/80 focus:border-zinc-700 outline-none transition"
        />
      </div>

      {/* Scrollable Filters */}
      <div className="space-y-2">
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {BODY_PARTS.map((part) => (
            <button
              key={part}
              onClick={() => setSelectedBodyPart(selectedBodyPart === part ? null : part)}
              className={`rounded-full px-4 py-1 text-xs font-semibold whitespace-nowrap transition border ${
                selectedBodyPart === part
                  ? "bg-blue-500 border-blue-400 text-white"
                  : "bg-zinc-900 border-zinc-800 text-zinc-450 hover:text-white hover:border-zinc-700"
              }`}
            >
              {capitalize(part)}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
              className={`rounded-full px-4 py-1 text-xs font-semibold whitespace-nowrap transition border ${
                selectedCategory === cat
                  ? "bg-purple-500 border-purple-400 text-white"
                  : "bg-zinc-900 border-zinc-800 text-zinc-450 hover:text-white hover:border-zinc-700"
              }`}
            >
              {capitalize(cat)}
            </button>
          ))}
        </div>
      </div>

      {/* Exercises List */}
      <div className="rounded-xl border border-zinc-900 divide-y divide-zinc-900 bg-zinc-900/20 overflow-hidden">
        {filteredExercises.length > 0 ? (
          filteredExercises.map((ex) => (
            <button
              key={ex.id}
              onClick={() => openExerciseDetail(ex)}
              className="flex w-full items-center justify-between p-4 hover:bg-zinc-900/50 text-left transition"
            >
              <div className="flex items-center">
                {ex.icon_url ? (
                  <img 
                    src={ex.icon_url} 
                    alt="" 
                    className="w-11 h-11 rounded-lg bg-zinc-850 object-contain mr-3.5 border border-zinc-800/80" 
                  />
                ) : (
                  <div className="w-11 h-11 rounded-lg bg-zinc-850 border border-zinc-800/80 flex items-center justify-center text-white font-black text-lg uppercase mr-3.5">
                    {ex.name.charAt(0)}
                  </div>
                )}
                <div>
                  <h3 className="font-bold text-white text-sm">{ex.name}</h3>
                  <p className="text-xs text-zinc-400 mt-1 uppercase tracking-wider font-semibold text-[10px]">
                    {capitalize(ex.body_part)} • {capitalize(ex.category)}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-600" />
            </button>
          ))
        ) : (
          <div className="text-center py-10 text-zinc-500 text-sm">No exercises found.</div>
        )}
      </div>

      {/* Create Custom Exercise Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center">
          <div className="w-full max-w-sm rounded-t-2xl bg-zinc-900 border border-zinc-850 p-6 shadow-2xl animate-in slide-in-from-bottom duration-250 sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4">
              <h4 className="text-base font-bold text-white">Create Custom Exercise</h4>
              <button
                onClick={() => setShowAddModal(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-850 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Exercise Name</label>
                <input
                  type="text"
                  placeholder="e.g. Incline Bench Press"
                  value={newExName}
                  onChange={(e) => setNewExName(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white placeholder-zinc-650 border border-zinc-800 focus:border-zinc-700 outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Target Muscle Group</label>
                <select
                  value={newExBodyPart}
                  onChange={(e) => setNewExBodyPart(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white border border-zinc-800 outline-none focus:border-zinc-700"
                >
                  {AVAILABLE_BODY_PARTS.map((part) => (
                    <option key={part} value={part}>
                      {capitalize(part)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Equipment Category</label>
                <select
                  value={newExCategory}
                  onChange={(e) => setNewExCategory(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white border border-zinc-800 outline-none focus:border-zinc-700"
                >
                  {AVAILABLE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {capitalize(cat)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleCreateExercise}
                className="w-full rounded-xl bg-blue-500 py-3 text-sm font-bold text-white hover:bg-blue-600 transition shadow-lg shadow-blue-500/10 mt-2"
              >
                Create Exercise
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exercise Detail View Modal */}
      {detailModalOpen && selectedExercise && (
        <div className="fixed inset-0 z-45 flex flex-col bg-zinc-950 p-0 sm:inset-y-6 sm:mx-auto sm:max-w-lg sm:rounded-2xl sm:border sm:border-zinc-800 sm:shadow-2xl overflow-hidden">
          {/* Header */}
          <header className="border-b border-zinc-900 bg-zinc-900/50 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {selectedExercise.icon_url ? (
                <img 
                  src={selectedExercise.icon_url} 
                  alt="" 
                  className="w-12 h-12 rounded-lg bg-zinc-850 object-contain border border-zinc-800/80" 
                />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-zinc-850 border border-zinc-800/80 flex items-center justify-center text-white font-black text-xl uppercase">
                  {selectedExercise.name.charAt(0)}
                </div>
              )}
              <div>
                <h3 className="font-black text-white text-base leading-snug">{selectedExercise.name}</h3>
                <div className="flex gap-1.5 mt-1">
                  <span className="rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[9px] font-black text-blue-400 uppercase tracking-wider">
                    {selectedExercise.body_part}
                  </span>
                  <span className="rounded-full bg-purple-500/10 px-2.5 py-0.5 text-[9px] font-black text-purple-400 uppercase tracking-wider">
                    {selectedExercise.category}
                  </span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setDetailModalOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
            {/* Pinned Setup Notes Card */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-4 space-y-2">
              <div className="flex items-center gap-2 text-yellow-500">
                <Pin className="h-4 w-4" />
                <h4 className="font-bold text-white text-sm">Pinned Setup Notes</h4>
              </div>
              <p className="text-[11px] text-zinc-400 leading-normal">
                Save seat heights, barbell configurations, or form setup triggers here.
              </p>
              <textarea
                placeholder="e.g. Seat level: 4, grip width: ring fingers on marks..."
                value={pinnedNoteText}
                onChange={(e) => handlePinnedNoteChange(e.target.value)}
                className="w-full rounded-lg bg-zinc-950 p-2.5 text-xs text-white placeholder-zinc-650 border border-zinc-850 outline-none focus:border-zinc-700 resize-none h-20"
              />
            </div>

            {/* Stats Dashboard Grid */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-3 flex flex-col justify-between">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-500/10 text-blue-400">
                  <Dumbbell className="h-3.5 w-3.5" />
                </div>
                <div className="mt-3">
                  <span className="text-[9px] font-bold text-zinc-550 uppercase tracking-wider block">MAX WEIGHT</span>
                  <span className="text-sm font-black text-white mt-0.5 block">
                    {stats.maxWeight} <span className="text-[9px] font-normal text-zinc-400">lbs</span>
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-3 flex flex-col justify-between">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-red-500/10 text-red-400">
                  <TrendingUp className="h-3.5 w-3.5" />
                </div>
                <div className="mt-3">
                  <span className="text-[9px] font-bold text-zinc-550 uppercase tracking-wider block">EST. 1RM</span>
                  <span className="text-sm font-black text-white mt-0.5 block">
                    {Math.round(stats.oneRepMax)} <span className="text-[9px] font-normal text-zinc-400">lbs</span>
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-3 flex flex-col justify-between">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-green-500/10 text-green-400">
                  <Activity className="h-3.5 w-3.5" />
                </div>
                <div className="mt-3">
                  <span className="text-[9px] font-bold text-zinc-550 uppercase tracking-wider block">MAX VOLUME</span>
                  <span className="text-sm font-black text-white mt-0.5 block">
                    {stats.maxVolume} <span className="text-[9px] font-normal text-zinc-400">lbs</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Pure-SVG Progress Trend Chart */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-850 pb-2">
                <div className="flex items-center gap-2 text-blue-500">
                  <BarChart2 className="h-4.5 w-4.5" />
                  <h4 className="font-bold text-white text-xs">Estimated 1RM Progress</h4>
                </div>
                {chartData.points.length > 1 && (
                  <span className="rounded-full bg-green-500/10 py-0.5 px-2.5 text-[10px] font-bold text-green-450">
                    +{Math.max(0, Math.round(stats.oneRepMax - chartData.points[0].val))} lbs overall
                  </span>
                )}
              </div>

              <div className="w-full flex items-center justify-center h-44">
                {chartData.points.length > 0 ? (
                  <svg viewBox="0 0 350 140" width="100%" height="140" className="overflow-visible">
                    {/* Grid lines */}
                    <line x1="10" y1="20" x2="340" y2="20" stroke="#27272a" strokeDasharray="4" />
                    <line x1="10" y1="65" x2="340" y2="65" stroke="#27272a" strokeDasharray="4" />
                    <line x1="10" y1="110" x2="340" y2="110" stroke="#3f3f46" />

                    {/* Gradient Area */}
                    <path d={chartData.areaPath} fill="url(#blue-gradient-glow)" opacity="0.15" />

                    {/* Trend Line */}
                    <path d={chartData.linePath} fill="none" stroke="#3b82f6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

                    {/* Points */}
                    {chartData.points.map((p, idx) => (
                      <g key={idx}>
                        <circle cx={p.x} cy={p.y} r="5" fill="#3b82f6" stroke="#09090b" strokeWidth="2" />
                        <text x={p.x} y={p.y - 12} fontSize="9" fill="#93c5fd" fontWeight="800" textAnchor="middle">
                          {Math.round(p.val)}
                        </text>
                        <text x={p.x} y="128" fontSize="8" fill="#71717a" textAnchor="middle" fontWeight="600">
                          {p.label}
                        </text>
                      </g>
                    ))}

                    <defs>
                      <linearGradient id="blue-gradient-glow" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3b82f6" />
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                  </svg>
                ) : (
                  <p className="text-zinc-550 text-xs py-10">Add completed logs to trigger chart trend mapping</p>
                )}
              </div>
            </div>

            {/* Workout History logs list */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Exercise History Logs</h4>

              {historyLogs.length > 0 ? (
                <div className="space-y-3">
                  {historyLogs.map((log, idx) => (
                    <div key={idx} className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-3 space-y-3">
                      <div className="flex items-center justify-between border-b border-zinc-850 pb-2">
                        <div className="flex items-center gap-1.5 text-zinc-400 text-xs">
                          <Calendar className="h-3.5 w-3.5 text-blue-500" />
                          <span className="font-bold">{log.date}</span>
                        </div>
                        <span className="text-[10px] text-zinc-500 font-bold bg-zinc-950 py-0.5 px-2 rounded-md border border-zinc-850">
                          Vol: {log.volume} lbs
                        </span>
                      </div>

                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="text-zinc-500">
                            <th className="pb-1 w-8 font-bold">SET</th>
                            <th className="pb-1 w-16 font-bold">TYPE</th>
                            <th className="pb-1 font-bold">WEIGHT</th>
                            <th className="pb-1 font-bold">REPS</th>
                            <th className="pb-1 w-10 font-bold">RPE</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-850">
                          {log.sets.map((set, sIdx) => (
                            <tr key={sIdx} className="align-middle">
                              <td className="py-1.5 font-bold text-zinc-500">{set.order}</td>
                              <td className="py-1.5">
                                <span className={`text-[8px] font-black tracking-wider py-0.5 px-1.5 rounded uppercase ${
                                  set.set_type === "warmup" ? "bg-yellow-500/10 text-yellow-500 border border-yellow-500/20" :
                                  set.set_type === "drop" ? "bg-blue-500/10 text-blue-500 border border-blue-500/20" :
                                  set.set_type === "failure" ? "bg-red-500/10 text-red-500 border border-red-500/20" :
                                  "bg-zinc-800 text-zinc-400"
                                }`}>
                                  {set.set_type}
                                </span>
                              </td>
                              <td className="py-1.5 text-white font-semibold">
                                {set.weight} <span className="text-[10px] font-normal text-zinc-500">lbs</span>
                              </td>
                              <td className="py-1.5 text-white font-semibold">
                                {set.reps} <span className="text-[10px] font-normal text-zinc-500">reps</span>
                              </td>
                              <td className="py-1.5">
                                {set.rpe ? (
                                  <span className="text-yellow-500 font-bold">@{set.rpe}</span>
                                ) : (
                                  <span className="text-zinc-700">-</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-zinc-500 text-xs border border-dashed border-zinc-800 rounded-xl">
                  No completed logs found for this exercise.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
