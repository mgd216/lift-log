"use client";

import React, { useState, useMemo } from "react";
import { useWorkout, Exercise } from "@/context/WorkoutContext";
import { X, Plus, Search, ChevronRight } from "lucide-react";

interface ExerciseDbModalProps {
  isOpen: boolean;
  onSelect: (exercise: Exercise) => void;
  onDismiss: () => void;
}

const BODY_PARTS = ["chest", "back", "legs", "shoulders", "arms", "core", "cardio", "olympic", "other", "full body"];
const CATEGORIES = ["barbell", "dumbbell", "machine", "cables", "bodyweight", "cardio", "olympic", "other"];

const AVAILABLE_BODY_PARTS = ["chest", "back", "legs", "shoulders", "arms", "core", "cardio", "olympic", "other", "full body"];
const AVAILABLE_CATEGORIES = ["barbell", "dumbbell", "machine", "cables", "bodyweight", "cardio", "olympic", "other"];

export default function ExerciseDbModal({
  isOpen,
  onSelect,
  onDismiss,
}: ExerciseDbModalProps) {
  const { exercises, createCustomExercise } = useWorkout();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBodyPart, setSelectedBodyPart] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // New Exercise Form States
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newExName, setNewExName] = useState("");
  const [newExBodyPart, setNewExBodyPart] = useState("chest");
  const [newExCategory, setNewExCategory] = useState("barbell");

  const filteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      const matchesSearch = ex.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesBodyPart = !selectedBodyPart || ex.body_part === selectedBodyPart;
      const matchesCategory = !selectedCategory || ex.category === selectedCategory;
      return matchesSearch && matchesBodyPart && matchesCategory;
    });
  }, [exercises, searchQuery, selectedBodyPart, selectedCategory]);

  if (!isOpen) return null;

  const handleCreateExercise = async () => {
    if (!newExName.trim()) {
      alert("Please enter an exercise name");
      return;
    }
    await createCustomExercise(newExName.trim(), newExCategory, newExBodyPart);
    setShowAddDialog(false);
    setNewExName("");
  };

  const capitalize = (val: string) => {
    if (!val) return "";
    return val.charAt(0).toUpperCase() + val.slice(1);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-zinc-950 p-0 sm:inset-y-10 sm:mx-auto sm:max-w-lg sm:rounded-2xl sm:border sm:border-zinc-800 sm:shadow-2xl">
      {/* Header */}
      <header className="border-b border-zinc-900 bg-zinc-900/50 p-4">
        <div className="flex items-center justify-between">
          <button
            onClick={onDismiss}
            className="text-sm font-semibold text-zinc-400 hover:text-white"
          >
            Cancel
          </button>
          <h3 className="text-base font-bold text-white">Select Exercise</h3>
          <button
            onClick={() => setShowAddDialog(true)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500/10 text-blue-400 hover:bg-blue-500/20"
            title="Create Custom Exercise"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {/* Search */}
        <div className="relative mt-4">
          <Search className="absolute left-3 top-3 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            placeholder="Search exercises..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl bg-zinc-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-500 outline-none border border-zinc-800/80 focus:border-zinc-700"
          />
        </div>

        {/* Filters Scroll wrapper */}
        <div className="mt-3 space-y-2">
          {/* Body Parts */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {BODY_PARTS.map((part) => (
              <button
                key={part}
                onClick={() => setSelectedBodyPart(selectedBodyPart === part ? null : part)}
                className={`rounded-full px-4 py-1 text-xs font-semibold whitespace-nowrap transition border ${
                  selectedBodyPart === part
                    ? "bg-blue-500 border-blue-400 text-white"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                }`}
              >
                {capitalize(part)}
              </button>
            ))}
          </div>
          {/* Categories */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                className={`rounded-full px-4 py-1 text-xs font-semibold whitespace-nowrap transition border ${
                  selectedCategory === cat
                    ? "bg-purple-500 border-purple-400 text-white"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700"
                }`}
              >
                {capitalize(cat)}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Exercises list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1 custom-scrollbar">
        {filteredExercises.length > 0 ? (
          filteredExercises.map((ex) => (
            <button
              key={ex.id}
              onClick={() => onSelect(ex)}
              className="flex w-full items-center justify-between rounded-xl bg-zinc-900/30 p-3.5 border border-zinc-900/50 hover:bg-zinc-900 hover:border-zinc-800 text-left transition"
            >
              <div className="flex items-center">
                {ex.icon_url ? (
                  <img 
                    src={ex.icon_url} 
                    alt="" 
                    className="w-10 h-10 rounded bg-zinc-850 object-contain mr-3 border border-zinc-800/80" 
                  />
                ) : (
                  <div className="w-10 h-10 rounded bg-zinc-850 border border-zinc-800/80 flex items-center justify-center text-white font-black text-[15px] uppercase mr-3">
                    {ex.name.charAt(0)}
                  </div>
                )}
                <div>
                  <h4 className="font-semibold text-white text-sm">{ex.name}</h4>
                  <p className="text-xs text-zinc-400 mt-1 uppercase tracking-wider font-semibold text-[10px]">
                    {capitalize(ex.body_part)} • {capitalize(ex.category)}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-600" />
            </button>
          ))
        ) : (
          <div className="text-center py-10 text-zinc-500 text-sm">
            No exercises found matching filters.
          </div>
        )}
      </div>

      {/* New Exercise Creator Modal (Overlay Dialog) */}
      {showAddDialog && (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-black/75 p-4 sm:items-center">
          <div className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4">
              <h4 className="text-base font-bold text-white">New Exercise</h4>
              <button
                onClick={() => setShowAddDialog(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-850 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Name */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Exercise Name</label>
                <input
                  type="text"
                  placeholder="e.g. Incline DB Press"
                  value={newExName}
                  onChange={(e) => setNewExName(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white placeholder-zinc-600 border border-zinc-800 focus:border-zinc-700 outline-none"
                />
              </div>

              {/* Body Part */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Body Part</label>
                <select
                  value={newExBodyPart}
                  onChange={(e) => setNewExBodyPart(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white border border-zinc-800 focus:border-zinc-700 outline-none"
                >
                  {AVAILABLE_BODY_PARTS.map((part) => (
                    <option key={part} value={part}>
                      {capitalize(part)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Category */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Equipment</label>
                <select
                  value={newExCategory}
                  onChange={(e) => setNewExCategory(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white border border-zinc-800 focus:border-zinc-700 outline-none"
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
                className="w-full rounded-xl bg-blue-500 py-3 text-sm font-bold text-white hover:bg-blue-600 active:scale-98 transition shadow-lg shadow-blue-500/10 mt-2"
              >
                Create Exercise
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
