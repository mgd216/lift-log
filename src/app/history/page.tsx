"use client";

import React from "react";
import { useWorkout, WorkoutLog, SetLog } from "@/context/WorkoutContext";
import {
  Calendar,
  ChevronDown,
  Clock,
  Dumbbell,
  Star,
  FileText,
  Trash2,
  Award,
} from "lucide-react";

export default function HistoryPage() {
  const { history, templates, exercises, weightUnit, deleteHistoryWorkout } = useWorkout();

  const getWorkoutTitle = (workout: WorkoutLog) => {
    if (workout.routine_id) {
      const template = templates.find((t) => t.id === workout.routine_id);
      if (template) return template.name;
    }
    if (workout.routine_name) {
      return workout.routine_name;
    }
    return "Empty Workout";
  };

  const formatWorkoutDate = (timestamp: string) => {
    const d = new Date(timestamp);
    return d.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatWorkoutTime = (timestamp: string) => {
    const d = new Date(timestamp);
    return d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const getWorkoutDuration = (workout: WorkoutLog) => {
    if (!workout.end_time) return "—";
    const start = new Date(workout.start_time).getTime();
    const end = new Date(workout.end_time).getTime();
    const deltaMins = Math.max(1, Math.round((end - start) / 60000));
    return `${deltaMins} min${deltaMins === 1 ? "" : "s"}`;
  };

  const calculateWorkoutVolume = (workout: WorkoutLog) => {
    return workout.sets
      .filter((s) => s.completed)
      .reduce((acc, set) => acc + set.weight * set.reps, 0);
  };

  const getCompletedSetsCount = (workout: WorkoutLog) => {
    return workout.sets.filter((s) => s.completed).length;
  };

  const getExerciseSessionNote = (workout: WorkoutLog, exerciseId: string) => {
    return workout.exercise_notes?.find((n) => n.exercise_id === exerciseId)?.note || "";
  };

  const groupCompletedSetsByExercise = (sets: SetLog[]) => {
    const completedSets = sets.filter((s) => s.completed);
    const grouped: Record<string, { exerciseId: string; name: string; sets: SetLog[] }> = {};

    completedSets.forEach((set) => {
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
    <section className="space-y-6" aria-labelledby="history-heading">
      {/* Title */}
      <div className="flex items-center justify-between">
        <h1 id="history-heading" className="text-2xl font-black tracking-tight text-white uppercase">
          History
        </h1>
        {history.length > 0 && (
          <span className="text-xs font-semibold text-zinc-400">
            {history.length} {history.length === 1 ? "workout" : "workouts"}
          </span>
        )}
      </div>

      {history.length > 0 ? (
        <div className="history-accordion space-y-3 animate-in fade-in duration-300">
          {history.map((workout) => {
            const exerciseGroups = groupCompletedSetsByExercise(workout.sets);
            const completedSetsCount = getCompletedSetsCount(workout);
            const totalVolume = calculateWorkoutVolume(workout);

            return (
              <details
                key={workout.id}
                className="group rounded-2xl border border-zinc-800 bg-zinc-900/40 overflow-hidden transition-colors open:border-zinc-700 open:bg-zinc-900/60"
              >
                {/* Collapsed Header: Template Name + Date */}
                <summary className="flex cursor-pointer items-center justify-between gap-3 p-4 select-none transition-colors hover:bg-zinc-800/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-500">
                  <div className="min-w-0 space-y-1">
                    <div className="font-bold text-white text-base leading-snug truncate">
                      {getWorkoutTitle(workout)}
                    </div>
                    <div className="text-xs text-zinc-400 flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-blue-500" aria-hidden="true" />
                      <time dateTime={workout.start_time}>
                        {formatWorkoutDate(workout.start_time)}
                      </time>
                      <span className="text-zinc-600" aria-hidden="true">•</span>
                      <span className="text-zinc-500">{formatWorkoutTime(workout.start_time)}</span>
                    </div>
                  </div>
                  <ChevronDown
                    className="history-chevron h-5 w-5 shrink-0 text-zinc-400 group-hover:text-zinc-200"
                    aria-hidden="true"
                  />
                </summary>

                {/* Expanded Workout Detail */}
                <div className="border-t border-zinc-800/80 px-4 pt-4 pb-4 space-y-4">
                  {/* Workout Performance Summary Stats */}
                  <div className="flex flex-wrap gap-2">
                    <div className="flex items-center gap-1.5 rounded-lg bg-zinc-800/50 py-1.5 px-3 border border-zinc-800 text-xs font-bold text-zinc-300">
                      <Clock className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                      <span>{getWorkoutDuration(workout)}</span>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-lg bg-zinc-800/50 py-1.5 px-3 border border-zinc-800 text-xs font-bold text-zinc-300">
                      <Dumbbell className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
                      <span>
                        {totalVolume.toLocaleString()} {weightUnit}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-lg bg-zinc-800/50 py-1.5 px-3 border border-zinc-800 text-xs font-bold text-zinc-300">
                      <Star className="h-3.5 w-3.5 text-yellow-400" aria-hidden="true" />
                      <span>
                        {completedSetsCount} {completedSetsCount === 1 ? "set" : "sets"}
                      </span>
                    </div>
                  </div>

                  {/* Workout Master Note */}
                  {workout.notes && (
                    <div className="flex items-start gap-2 rounded-xl border border-blue-500/10 bg-blue-500/5 p-3.5 text-xs text-blue-300 italic">
                      <FileText className="h-4 w-4 shrink-0 mt-0.5 text-blue-400" aria-hidden="true" />
                      <p className="leading-relaxed">&ldquo;{workout.notes}&rdquo;</p>
                    </div>
                  )}

                  {/* Completed Exercises Breakdown */}
                  {exerciseGroups.length > 0 ? (
                    <div className="space-y-4">
                      {exerciseGroups.map((group) => (
                        <div key={group.exerciseId} className="space-y-2">
                          <div className="flex flex-col text-left">
                            <h2 className="font-bold text-white text-sm">{group.name}</h2>
                            {getExerciseSessionNote(workout, group.exerciseId) && (
                              <p className="text-[11px] text-yellow-500 font-semibold mt-0.5">
                                Note: {getExerciseSessionNote(workout, group.exerciseId)}
                              </p>
                            )}
                          </div>

                          <div className="grid gap-1.5">
                            {group.sets.map((set, index) => (
                              <div
                                key={set.id}
                                className={`flex items-center justify-between rounded-lg bg-zinc-950/60 py-2 px-3 text-xs border border-zinc-800/70 ${
                                  set.set_type === "warmup"
                                    ? "border-l-2 border-l-yellow-500"
                                    : set.set_type === "drop"
                                    ? "border-l-2 border-l-blue-500"
                                    : set.set_type === "failure"
                                    ? "border-l-2 border-l-red-500"
                                    : ""
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <span className="font-extrabold text-zinc-500 w-4 text-center">
                                    {index + 1}
                                  </span>
                                  {set.set_type !== "normal" && (
                                    <span
                                      className={`text-[9px] font-black tracking-wider py-0.5 px-1.5 rounded uppercase ${
                                        set.set_type === "warmup"
                                          ? "bg-yellow-500/10 text-yellow-500"
                                          : set.set_type === "drop"
                                          ? "bg-blue-500/10 text-blue-400"
                                          : "bg-red-500/10 text-red-400"
                                      }`}
                                    >
                                      {set.set_type}
                                    </span>
                                  )}
                                  <span className="text-zinc-300">
                                    <strong className="text-white text-sm">{set.weight}</strong>{" "}
                                    {weightUnit} &times;{" "}
                                    <strong className="text-white text-sm">{set.reps}</strong>{" "}
                                    {set.reps === 1 ? "rep" : "reps"}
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
                  ) : (
                    <p className="text-xs text-zinc-500 italic py-2">
                      No completed sets recorded for this workout.
                    </p>
                  )}

                  {/* Footer Actions */}
                  <div className="flex justify-end pt-2 border-t border-zinc-800/60">
                    <button
                      type="button"
                      onClick={() => handleDeleteWorkout(workout.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:bg-red-500/10 hover:text-red-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete Workout</span>
                    </button>
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      ) : (
        /* Empty State */
        <div className="rounded-2xl border border-dashed border-zinc-800 py-16 px-6 text-center space-y-4 animate-in fade-in duration-300">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-zinc-900 border border-zinc-800 text-zinc-500">
            <Award className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-white">Workouts Journal is Empty</h2>
            <p className="text-xs text-zinc-500 max-w-xs mx-auto leading-relaxed">
              Your logged routines and empty strength workouts will appear here with detailed stat trends. Grab those plates and lift!
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
