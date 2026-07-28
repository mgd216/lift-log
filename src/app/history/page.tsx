"use client";

import React, { useMemo } from "react";
import { useWorkout, WorkoutLog, SetLog } from "@/context/WorkoutContext";
import { 
  Calendar, Clock, Dumbbell, Star, FileText, Trash2, Award 
} from "lucide-react";

export default function HistoryPage() {
  const { history, templates, exercises, deleteHistoryWorkout } = useWorkout();

  const getWorkoutTitle = (workout: WorkoutLog) => {
    if (workout.routine_id) {
      const template = templates.find((t) => t.id === workout.routine_id);
      if (template) return template.name;
    }
    return "Morning Empty Workout";
  };

  const formatWorkoutDateTime = (timestamp: string) => {
    const d = new Date(timestamp);
    return d.toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });
  };

  const getWorkoutDuration = (workout: WorkoutLog) => {
    if (!workout.end_time) return "10m";
    const start = new Date(workout.start_time).getTime();
    const end = new Date(workout.end_time).getTime();
    const deltaMins = Math.round((end - start) / 60000);
    return `${deltaMins} mins`;
  };

  const calculateWorkoutVolume = (workout: WorkoutLog) => {
    return workout.sets
      .filter((s) => s.completed)
      .reduce((acc, set) => acc + set.weight * set.reps, 0);
  };

  const getSetsCount = (workout: WorkoutLog) => {
    return workout.sets.filter((s) => s.completed).length;
  };

  const getExerciseSessionNote = (workout: WorkoutLog, exerciseId: string) => {
    return workout.exercise_notes?.find((n) => n.exercise_id === exerciseId)?.note || "";
  };

  const groupSetsByExercise = (sets: SetLog[]) => {
    const grouped: Record<string, { exerciseId: string; name: string; sets: SetLog[] }> = {};

    sets.forEach((set) => {
      if (!grouped[set.exercise_id]) {
        const exercise = exercises.find((e) => e.id === set.exercise_id);
        grouped[set.exercise_id] = {
          exerciseId: set.exercise_id,
          name: exercise ? exercise.name : "Exercise",
          sets: [],
        };
      }
      grouped[set.exercise_id].sets.push(set);
    });

    return Object.values(grouped);
  };

  const handleDeleteWorkout = async (id: string) => {
    const confirmDelete = confirm(
      "Are you sure you want to permanently delete this session from your history journal?"
    );
    if (confirmDelete) {
      await deleteHistoryWorkout(id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight text-white uppercase">History</h1>
      </div>

      {history.length > 0 ? (
        <div className="space-y-4 animate-in fade-in duration-300">
          {history.map((workout) => (
            <div
              key={workout.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-4 relative overflow-hidden"
            >
              {/* Header Info */}
              <div className="flex items-start justify-between border-b border-zinc-850 pb-3">
                <div className="space-y-1">
                  <h3 className="font-bold text-white text-base leading-snug">{getWorkoutTitle(workout)}</h3>
                  <p className="text-xs text-zinc-400 flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-blue-500" />
                    <span>{formatWorkoutDateTime(workout.start_time)}</span>
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteWorkout(workout.id)}
                  className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-red-400 transition"
                  title="Delete workout entry"
                >
                  <Trash2 className="h-4.5 w-4.5" />
                </button>
              </div>

              {/* Workout Performance Summary Stats */}
              <div className="flex flex-wrap gap-2">
                <div className="flex items-center gap-1.5 rounded-lg bg-zinc-800/50 py-1.5 px-3 border border-zinc-800 text-xs font-bold text-zinc-300">
                  <Clock className="h-3.5 w-3.5 text-blue-400" />
                  <span>{getWorkoutDuration(workout)}</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-zinc-800/50 py-1.5 px-3 border border-zinc-800 text-xs font-bold text-zinc-300">
                  <Dumbbell className="h-3.5 w-3.5 text-purple-400" />
                  <span>{calculateWorkoutVolume(workout)} lbs</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-zinc-800/50 py-1.5 px-3 border border-zinc-800 text-xs font-bold text-zinc-300">
                  <Star className="h-3.5 w-3.5 text-yellow-450" />
                  <span>{getSetsCount(workout)} sets</span>
                </div>
              </div>

              {/* Workout Master Note (Feeling bubble) */}
              {workout.notes && (
                <div className="flex items-start gap-2 rounded-xl border border-blue-500/10 bg-blue-500/5 p-3.5 text-xs text-blue-300 italic">
                  <FileText className="h-4 w-4 shrink-0 mt-0.5 text-blue-400" />
                  <p className="leading-relaxed">&ldquo;{workout.notes}&rdquo;</p>
                </div>
              )}

              {/* Nested Exercises Log list */}
              <div className="space-y-4 pt-2">
                {groupSetsByExercise(workout.sets).map((group) => (
                  <div key={group.exerciseId} className="space-y-2">
                    <div className="flex flex-col text-left">
                      <h4 className="font-bold text-white text-sm">{group.name}</h4>
                      {getExerciseSessionNote(workout, group.exerciseId) && (
                        <p className="text-[10px] text-yellow-500 font-bold mt-0.5">
                          Note: {getExerciseSessionNote(workout, group.exerciseId)}
                        </p>
                      )}
                    </div>

                    <div className="grid gap-1">
                      {group.sets.map((set) => (
                        <div
                          key={set.id}
                          className={`flex items-center justify-between rounded-lg bg-zinc-900/50 py-2 px-3 text-xs border border-zinc-850/50 ${
                            set.set_type === "warmup" ? "border-l-2 border-l-yellow-500" :
                            set.set_type === "drop" ? "border-l-2 border-l-blue-500" :
                            set.set_type === "failure" ? "border-l-2 border-l-red-500" : ""
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-extrabold text-zinc-550 w-3 text-center">{set.order}</span>
                            <span className={`text-[8px] font-black tracking-wider py-0.5 px-1 rounded uppercase ${
                              set.set_type === "warmup" ? "bg-yellow-500/10 text-yellow-500" :
                              set.set_type === "drop" ? "bg-blue-500/10 text-blue-400" :
                              set.set_type === "failure" ? "bg-red-500/10 text-red-400" :
                              "bg-zinc-800 text-zinc-500"
                            }`}>
                              {set.set_type === "normal" ? "normal" : set.set_type}
                            </span>
                            <span className="text-zinc-200">
                              <strong className="text-white text-sm">{set.weight}</strong> lbs x <strong className="text-white text-sm">{set.reps}</strong> reps
                            </span>
                          </div>
                          {set.rpe && (
                            <span className="rounded bg-yellow-500/10 py-0.5 px-2 text-[10px] font-black text-yellow-500">
                              @RPE {set.rpe}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="rounded-2xl border border-dashed border-zinc-800 py-16 px-6 text-center space-y-4 animate-in fade-in duration-300">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-zinc-900 border border-zinc-800 text-zinc-550">
            <Award className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-white">Workouts Journal is Empty</h2>
            <p className="text-xs text-zinc-500 max-w-xs mx-auto leading-relaxed">
              Your logged routines and empty strength workouts will appear here with detailed stat trends. Grab those plates and lift!
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
