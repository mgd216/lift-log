"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useWorkout, SetType, WorkoutTemplate, WorkoutLog, Exercise, SetLog, TemplateSet, TemplateExercise } from "@/context/WorkoutContext";
import {
  Dumbbell, Pin, FileText, Calculator, Trash2, CheckSquare, Square,
  X, Plus, Edit3, Trash
} from "lucide-react";
import ExerciseDbModal from "@/components/ExerciseDbModal";
import PlateCalculatorModal from "@/components/PlateCalculatorModal";
import TemplateEditorModal from "@/components/TemplateEditorModal";

const checkIfTemplateChanged = (template: WorkoutTemplate, active: WorkoutLog): boolean => {
  // Group active sets by exercise in order of occurrence
  const activeGroups: { exercise_id: string; sets: SetLog[] }[] = [];
  active.sets.forEach((set) => {
    let grp = activeGroups.find((g) => g.exercise_id === set.exercise_id);
    if (!grp) {
      grp = { exercise_id: set.exercise_id, sets: [] };
      activeGroups.push(grp);
    }
    grp.sets.push(set);
  });

  if (activeGroups.length !== template.exercises.length) return true;

  for (let i = 0; i < template.exercises.length; i++) {
    const tEx = template.exercises[i];
    const aEx = activeGroups[i];

    if (tEx.exercise_id !== aEx.exercise_id) return true;
    if (tEx.sets.length !== aEx.sets.length) return true;

    for (let j = 0; j < tEx.sets.length; j++) {
      const tSet = tEx.sets[j];
      const aSet = aEx.sets[j];

      if (
        tSet.set_type !== aSet.set_type ||
        tSet.weight !== aSet.weight ||
        tSet.reps !== aSet.reps
      ) {
        return true;
      }
    }
  }
  return false;
};

export default function WorkoutPage() {
  const {
    activeWorkout,
    exercises,
    templates,
    pinnedNotes,
    startWorkout,
    startWorkoutFromTemplate,
    addSet,
    removeSet,
    toggleSetComplete,
    updateSet,
    cancelActiveWorkout,
    finishWorkout,
    deleteTemplate,
    setWorkoutNote,
    setExerciseNote,
    savePinnedNote,
    createOrUpdateTemplate,
  } = useWorkout();

  // Dialog toggles
  const [showExerciseDb, setShowExerciseDb] = useState(false);
  const [showPlateCalc, setShowPlateCalc] = useState(false);
  const [showTemplateEditor, setShowTemplateEditor] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | undefined>(undefined);

  // Active workout notes states
  const [showSaveTemplatePrompt, setShowSaveTemplatePrompt] = useState(false);
  const [newSavedTemplateName, setNewSavedTemplateName] = useState("");
  const [completedWorkoutCache, setCompletedWorkoutCache] = useState<WorkoutLog | null>(null);
  const [showTemplateChangedPrompt, setShowTemplateChangedPrompt] = useState(false);
  const [startingTemplateCache, setStartingTemplateCache] = useState<WorkoutTemplate | null>(null);

  // Pinned / Session note editors
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteModalType, setNoteModalType] = useState<"pinned" | "session">("pinned");
  const [selectedExerciseId, setSelectedExerciseId] = useState("");
  const [noteText, setNoteText] = useState("");

  // Target weight & set reference for Calculator
  const [calcTargetWeight, setCalcTargetWeight] = useState(135);
  const [calcTargetSetId, setCalcTargetSetId] = useState("");

  // Form value for workout general notes
  const [generalNotes, setGeneralNotes] = useState("");

  useEffect(() => {
    const updateNotes = () => {
      if (activeWorkout) {
        setGeneralNotes(activeWorkout.notes || "");
      } else {
        setGeneralNotes("");
      }
    };
    Promise.resolve().then(updateNotes);
  }, [activeWorkout]);

  // Group sets by exercise for rendering
  const activeExercisesGrouped = useMemo(() => {
    if (!activeWorkout) return [];

    const exerciseMap: Record<string, { exercise: Exercise; sets: SetLog[] }> = {};

    activeWorkout.sets.forEach((set) => {
      if (!exerciseMap[set.exercise_id]) {
        const exercise = exercises.find((ex) => ex.id === set.exercise_id);
        if (exercise) {
          exerciseMap[set.exercise_id] = {
            exercise,
            sets: [],
          };
        }
      }
      if (exerciseMap[set.exercise_id]) {
        exerciseMap[set.exercise_id].sets.push(set);
      }
    });

    return Object.values(exerciseMap);
  }, [activeWorkout, exercises]);

  const getTemplateExercisesSummary = (template: WorkoutTemplate) => {
    return template.exercises
      .map((ex) => {
        const exerciseName = exercises.find((e) => e.id === ex.exercise_id)?.name;
        return exerciseName || "Exercise";
      })
      .join(", ");
  };

  const handleSelectExercise = (exercise: Exercise) => {
    setShowExerciseDb(false);
    addSet(exercise.id, 135, 10);
  };

  const addSetToExercise = (exerciseId: string) => {
    const existingSets = activeWorkout?.sets.filter((s) => s.exercise_id === exerciseId) || [];
    let weight = 135;
    let reps = 10;
    if (existingSets.length > 0) {
      const lastSet = existingSets[existingSets.length - 1];
      weight = lastSet.weight;
      reps = lastSet.reps;
    }
    addSet(exerciseId, weight, reps);
  };

  // Open note dialog
  const openNoteDialog = (type: "pinned" | "session", exerciseId: string) => {
    setNoteModalType(type);
    setSelectedExerciseId(exerciseId);
    if (type === "pinned") {
      setNoteText(pinnedNotes[exerciseId] || "");
    } else {
      const sessionNote = activeWorkout?.exercise_notes.find((n) => n.exercise_id === exerciseId)?.note || "";
      setNoteText(sessionNote);
    }
    setNoteModalOpen(true);
  };

  const handleSaveNote = async () => {
    if (noteModalType === "pinned") {
      await savePinnedNote(selectedExerciseId, noteText);
    } else {
      setExerciseNote(selectedExerciseId, noteText);
    }
    setNoteModalOpen(false);
  };

  const getExerciseSessionNote = (exerciseId: string) => {
    return activeWorkout?.exercise_notes.find((n) => n.exercise_id === exerciseId)?.note || "";
  };

  // Open Calculator
  const openCalculator = (currentWeight: number, setId: string) => {
    setCalcTargetWeight(currentWeight || 135);
    setCalcTargetSetId(setId);
    setShowPlateCalc(true);
  };

  const handleSelectCalcedWeight = (w: number) => {
    updateSet(calcTargetSetId, { weight: w });
    setShowPlateCalc(false);
  };

  // Cycle set type
  const handleCycleSetType = (set: SetLog) => {
    const types: SetType[] = ["normal", "warmup", "drop", "failure"];
    const currentIndex = types.indexOf(set.set_type);
    const nextType = types[(currentIndex + 1) % types.length];
    updateSet(set.id, { set_type: nextType });
  };

  const getShortTypeLabel = (type: SetType) => {
    if (type === "warmup") return "W";
    if (type === "drop") return "D";
    if (type === "failure") return "F";
    return "N";
  };

  const getTypeColorClass = (type: SetType) => {
    if (type === "warmup") return "bg-yellow-500 text-black";
    if (type === "drop") return "bg-blue-500 text-white";
    if (type === "failure") return "bg-red-500 text-white";
    return "bg-zinc-800 text-zinc-300";
  };

  // Cancel workout dialog
  const promptCancelWorkout = () => {
    const confirmCancel = confirm(
      "Are you sure you want to cancel this workout? Active sets will be permanently deleted."
    );
    if (confirmCancel) {
      cancelActiveWorkout();
    }
  };

  // Finish active workout
  const handleFinishWorkout = () => {
    if (activeWorkout) {
      setCompletedWorkoutCache(JSON.parse(JSON.stringify(activeWorkout)));
      
      const startingTemp = activeWorkout.routine_id
        ? templates.find(t => t.id === activeWorkout.routine_id)
        : null;

      if (startingTemp) {
        const changed = checkIfTemplateChanged(startingTemp, activeWorkout);
        if (changed) {
          setStartingTemplateCache(startingTemp);
          setShowTemplateChangedPrompt(true);
        } else {
          // If starting template didn't change, just finish workout directly
          finishWorkout();
        }
      } else {
        // No starting template, show default save-as-template dialog
        setNewSavedTemplateName("");
        setShowSaveTemplatePrompt(true);
      }
    }
  };

  const handleUpdateExistingTemplate = async () => {
    if (completedWorkoutCache && startingTemplateCache) {
      const exercisesList: TemplateExercise[] = [];
      completedWorkoutCache.sets.forEach((set) => {
        let ex = exercisesList.find((e) => e.exercise_id === set.exercise_id);
        if (!ex) {
          ex = {
            id: crypto.randomUUID(),
            exercise_id: set.exercise_id,
            sets: [],
          };
          exercisesList.push(ex);
        }
        ex.sets.push({
          id: crypto.randomUUID(),
          set_type: set.set_type,
          weight: set.weight,
          reps: set.reps,
          rest_time: set.rest_time,
        });
      });

      await createOrUpdateTemplate({
        id: startingTemplateCache.id,
        name: startingTemplateCache.name,
        notes: startingTemplateCache.notes || "Updated from logger",
        exercises: exercisesList,
      });
    }

    setShowTemplateChangedPrompt(false);
    setStartingTemplateCache(null);
    await finishWorkout();
    setCompletedWorkoutCache(null);
  };

  const handleTransitionToSaveNew = () => {
    setShowTemplateChangedPrompt(false);
    setNewSavedTemplateName(startingTemplateCache ? `${startingTemplateCache.name} (Copy)` : "");
    setShowSaveTemplatePrompt(true);
  };

  const handleFinishWithoutSave = async () => {
    setShowTemplateChangedPrompt(false);
    setStartingTemplateCache(null);
    await finishWorkout();
    setCompletedWorkoutCache(null);
  };

  const saveWorkoutAsTemplate = async () => {
    if (completedWorkoutCache && newSavedTemplateName.trim()) {
      const exercisesList: TemplateExercise[] = [];
      completedWorkoutCache.sets.forEach((set) => {
        let ex = exercisesList.find((e) => e.exercise_id === set.exercise_id);
        if (!ex) {
          ex = {
            id: crypto.randomUUID(),
            exercise_id: set.exercise_id,
            sets: [],
          };
          exercisesList.push(ex);
        }
        ex.sets.push({
          id: crypto.randomUUID(),
          set_type: set.set_type,
          weight: set.weight,
          reps: set.reps,
          rest_time: set.rest_time,
        });
      });

      await createOrUpdateTemplate({
        id: crypto.randomUUID(),
        name: newSavedTemplateName.trim(),
        notes: completedWorkoutCache.notes || "Saved from logger",
        exercises: exercisesList,
      });
    }

    setShowSaveTemplatePrompt(false);
    setStartingTemplateCache(null);
    await finishWorkout();
    setCompletedWorkoutCache(null);
  };

  const dismissSaveTemplatePrompt = async () => {
    setShowSaveTemplatePrompt(false);
    setStartingTemplateCache(null);
    await finishWorkout();
    setCompletedWorkoutCache(null);
  };

  const capitalize = (val: string) => {
    if (!val) return "";
    return val.charAt(0).toUpperCase() + val.slice(1);
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight text-white uppercase">Workout</h1>
      </div>

      {!activeWorkout ? (
        // NOT IN WORKOUT - WELCOME & TEMPLATES LIST
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Templates Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-850 pb-2">
              <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-wider">My Templates</h3>
              <button
                onClick={() => {
                  setEditingTemplateId(undefined);
                  setShowTemplateEditor(true);
                }}
                className="text-xs font-bold text-blue-400 hover:text-blue-300"
              >
                + New Template
              </button>
            </div>

            {templates.length > 0 ? (
              <div className="grid gap-3">
                {templates.map((temp, index) => (
                  <div
                    key={temp.id || index}
                    className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 transition hover:bg-zinc-900 hover:border-zinc-750"
                  >
                    <div
                      className="cursor-pointer space-y-1.5 flex-1"
                      onClick={() => startWorkoutFromTemplate(temp)}
                    >
                      <h4 className="font-bold text-white text-base">{temp.name}</h4>
                      {temp.notes && <p className="text-xs text-zinc-400 line-clamp-1 italic">&ldquo;{temp.notes}&rdquo;</p>}
                      <p className="text-xs text-zinc-500 font-medium">
                        {temp.exercises.length} exercises • {getTemplateExercisesSummary(temp)}
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 border-t border-zinc-800/60 mt-3 pt-2">
                      <button
                        onClick={() => {
                          setEditingTemplateId(temp.id);
                          setShowTemplateEditor(true);
                        }}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition"
                        title="Edit Template"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      {temp.user_id !== null && (
                        <button
                          onClick={() => {
                            if (confirm("Delete this template?")) {
                              deleteTemplate(temp.id);
                            }
                          }}
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-850 hover:text-red-400 transition"
                          title="Delete Template"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-500 text-center py-6">
                No custom templates yet. Create one to kickstart your lifting routine!
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-6 text-center space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-500/10 text-blue-400">
              <Dumbbell className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-white">Ready to destroy your workout?</h2>
            <p className="text-sm text-zinc-400 max-w-xs mx-auto leading-relaxed">
              Track your sets, weights, reps, rest times, and crush your fitness goals.
            </p>
            <button
              onClick={() => startWorkout()}
              className="w-full rounded-xl bg-blue-500 hover:bg-blue-600 active:scale-98 py-3 text-sm font-bold text-white transition shadow-lg shadow-blue-500/10 mt-2"
            >
              Start Empty Workout
            </button>
          </div>
        </div>
      ) : (
        // IN ACTIVE WORKOUT - LOGGER
        <div className="space-y-6 animate-in fade-in duration-300 pb-20">
          {/* Active Workout Header */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3">
            <h2 className="text-sm font-bold text-zinc-400 uppercase tracking-wider">Active Workout</h2>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-zinc-500">Workout Notes (General Feeling)</label>
              <textarea
                placeholder="Felt highly energetic, squats felt light today..."
                value={generalNotes}
                onChange={(e) => {
                  setGeneralNotes(e.target.value);
                  setWorkoutNote(e.target.value);
                }}
                className="w-full rounded-lg bg-zinc-950 p-2.5 text-sm text-white placeholder-zinc-600 border border-zinc-800/80 outline-none focus:border-zinc-700 resize-none h-16"
              />
            </div>
          </div>

          {/* Exercise Groups list */}
          <div className="space-y-5">
            {activeExercisesGrouped.map((group) => (
              <div
                key={group.exercise.id}
                className="rounded-xl border border-zinc-800 bg-zinc-900/20 p-4 space-y-3.5"
              >
                {/* Header */}
                <div className="border-b border-zinc-850 pb-2">
                  <h3 className="font-bold text-white text-base leading-snug">
                    {group.exercise.name}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {capitalize(group.exercise.body_part)} • {capitalize(group.exercise.category)}
                  </p>

                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => openNoteDialog("pinned", group.exercise.id)}
                      className="flex items-center gap-1 rounded bg-zinc-900 py-1 px-2.5 text-[10px] font-bold text-zinc-400 hover:text-white transition"
                    >
                      <Pin className="h-3 w-3" />
                      <span>Pin Note</span>
                    </button>
                    <button
                      onClick={() => openNoteDialog("session", group.exercise.id)}
                      className="flex items-center gap-1 rounded bg-zinc-900 py-1 px-2.5 text-[10px] font-bold text-zinc-400 hover:text-white transition"
                    >
                      <FileText className="h-3 w-3" />
                      <span>Session Note</span>
                    </button>
                  </div>

                  {/* Notes previews */}
                  {pinnedNotes[group.exercise.id] && (
                    <div className="flex items-start gap-1.5 rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-2.5 text-xs text-yellow-400 mt-2">
                      <Pin className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                      <span>{pinnedNotes[group.exercise.id]}</span>
                    </div>
                  )}

                  {getExerciseSessionNote(group.exercise.id) && (
                    <div className="flex items-start gap-1.5 rounded-lg border border-green-500/20 bg-green-500/5 p-2.5 text-xs text-green-400 mt-2">
                      <FileText className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                      <span>{getExerciseSessionNote(group.exercise.id)}</span>
                    </div>
                  )}
                </div>

                {/* Table list of sets */}
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-zinc-500 border-b border-zinc-850 pb-2">
                      <th className="pb-2 w-8 text-center font-bold">SET</th>
                      <th className="pb-2 w-12 text-center font-bold">TYPE</th>
                      <th className="pb-2 pl-2 font-bold">WEIGHT</th>
                      <th className="pb-2 pl-2 font-bold">REPS</th>
                      <th className="pb-2 w-12 text-center font-bold">RPE</th>
                      <th className="pb-2 w-12 text-center font-bold">REST</th>
                      <th className="pb-2 w-8 text-center font-bold">✓</th>
                      <th className="pb-2 w-6"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-850">
                    {group.sets.map((set: SetLog) => (
                      <tr
                        key={set.id}
                        className={`align-middle transition ${set.completed ? "bg-green-500/5" : ""
                          }`}
                      >
                        <td className="py-2 text-center font-bold text-zinc-500">
                          {set.order}
                        </td>
                        <td className="py-2 text-center">
                          <button
                            onClick={() => handleCycleSetType(set)}
                            className={`inline-block h-6.5 w-6.5 rounded-full text-[10px] font-black leading-6.5 text-center transition cursor-pointer ${getTypeColorClass(
                              set.set_type
                            )}`}
                          >
                            {getShortTypeLabel(set.set_type)}
                          </button>
                        </td>
                        <td className="py-2 pl-2">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              value={set.weight === 0 ? "" : set.weight}
                              onChange={(e) =>
                                updateSet(set.id, { weight: parseFloat(e.target.value) || 0 })
                              }
                              className={`w-14 rounded bg-zinc-950 py-1.5 px-1 border border-zinc-800 text-white font-bold outline-none text-center text-xs focus:border-zinc-700 ${set.completed ? "line-through text-zinc-500" : ""
                                }`}
                            />
                            <button
                              onClick={() => openCalculator(set.weight, set.id)}
                              className="text-zinc-500 hover:text-zinc-300"
                              title="Barbell Plate Calculator"
                            >
                              <Calculator className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="py-2 pl-2">
                          <input
                            type="number"
                            value={set.reps === 0 ? "" : set.reps}
                            onChange={(e) =>
                              updateSet(set.id, { reps: parseInt(e.target.value) || 0 })
                            }
                            className={`w-11 rounded bg-zinc-950 py-1.5 px-1 border border-zinc-800 text-white font-bold outline-none text-center text-xs focus:border-zinc-700 ${set.completed ? "line-through text-zinc-500" : ""
                              }`}
                          />
                        </td>
                        <td className="py-2">
                          <input
                            type="number"
                            placeholder="-"
                            min="1"
                            max="10"
                            step="0.5"
                            value={set.rpe || ""}
                            onChange={(e) =>
                              updateSet(set.id, { rpe: parseFloat(e.target.value) || null })
                            }
                            className="w-10 rounded bg-zinc-950 py-1.5 px-1 border border-zinc-800 text-yellow-500 font-bold outline-none text-center text-xs focus:border-zinc-700"
                          />
                        </td>
                        <td className="py-2">
                          <div className="flex items-center gap-0.5 justify-center">
                            <input
                              type="number"
                              value={set.rest_time || ""}
                              placeholder="Auto"
                              onChange={(e) =>
                                updateSet(set.id, { rest_time: parseInt(e.target.value) || null })
                              }
                              className="w-10 rounded bg-zinc-950 py-1 px-0.5 border border-zinc-800 text-white outline-none text-center text-[10px] focus:border-zinc-700"
                            />
                            <span className="text-[9px] text-zinc-500 font-bold">s</span>
                          </div>
                        </td>
                        <td className="py-2 text-center">
                          <button
                            onClick={() => toggleSetComplete(set.id)}
                            className={`flex h-6 w-6 mx-auto items-center justify-center rounded transition border ${set.completed
                                ? "bg-green-500 border-green-400 text-zinc-950"
                                : "border-zinc-700 text-zinc-650 hover:border-zinc-600"
                              }`}
                          >
                            {set.completed && (
                              <svg className="h-4 w-4 stroke-[3px] fill-none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </button>
                        </td>
                        <td className="py-2 text-right">
                          <button
                            onClick={() => removeSet(set.id)}
                            className="text-zinc-600 hover:text-red-400 transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Add set button */}
                <button
                  onClick={() => addSetToExercise(group.exercise.id)}
                  className="w-full rounded-lg border border-dashed border-zinc-800 py-2 text-xs font-semibold text-zinc-400 hover:text-white hover:border-zinc-700 transition"
                >
                  + Add Set
                </button>
              </div>
            ))}
          </div>

          {/* Active Workout Footer actions */}
          <div className="space-y-3 pt-4 border-t border-zinc-900">
            <button
              onClick={() => setShowExerciseDb(true)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-3.5 text-sm font-bold text-zinc-350 hover:bg-zinc-800 hover:border-zinc-750 transition"
            >
              Add Exercise
            </button>
            <button
              onClick={handleFinishWorkout}
              className="w-full rounded-xl bg-green-600 py-3.5 text-sm font-bold text-white hover:bg-green-500 transition shadow-lg shadow-green-500/10"
            >
              Finish Workout
            </button>
            <button
              onClick={promptCancelWorkout}
              className="w-full rounded-xl bg-transparent py-2 text-sm font-bold text-red-500 hover:text-red-400 hover:bg-red-500/5 transition"
            >
              Cancel Workout
            </button>
          </div>
        </div>
      )}

      {/* MODAL INCLUSIONS */}
      {/* Exercise DB Selection Modal */}
      <ExerciseDbModal
        isOpen={showExerciseDb}
        onSelect={handleSelectExercise}
        onDismiss={() => setShowExerciseDb(false)}
      />

      {/* Plate Calculator Modal */}
      <PlateCalculatorModal
        isOpen={showPlateCalc}
        targetWeight={calcTargetWeight}
        onSelectWeight={handleSelectCalcedWeight}
        onDismiss={() => setShowPlateCalc(false)}
      />

      {/* Template Editor Modal */}
      <TemplateEditorModal
        isOpen={showTemplateEditor}
        templateId={editingTemplateId}
        onDismiss={() => setShowTemplateEditor(false)}
      />

      {/* Save Workout as Template Prompt Dialog */}
      {showSaveTemplatePrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-white">Save as Template?</h3>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Save this completed workout as a routine template so you can start it again quickly in the future.
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Template Name</label>
              <input
                type="text"
                placeholder="e.g. Legs Hypertrophy Day"
                value={newSavedTemplateName}
                onChange={(e) => setNewSavedTemplateName(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white placeholder-zinc-650 border border-zinc-800 focus:border-zinc-700 outline-none"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={dismissSaveTemplatePrompt}
                className="flex-1 rounded-xl bg-zinc-800 py-3 text-xs font-bold text-zinc-300 hover:bg-zinc-750 transition"
              >
                No Thanks
              </button>
              <button
                onClick={saveWorkoutAsTemplate}
                className="flex-1 rounded-xl bg-blue-500 py-3 text-xs font-bold text-white hover:bg-blue-600 transition"
              >
                Save Template & Finish
              </button>
            </div>

            <div className="border-t border-zinc-850 pt-2 text-center">
              <button
                onClick={() => {
                  setShowSaveTemplatePrompt(false);
                  setCompletedWorkoutCache(null);
                }}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-400"
              >
                Cancel & Go Back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Template Changed Prompt Dialog */}
      {showTemplateChangedPrompt && startingTemplateCache && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-white">Template Changed</h3>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                You made changes to your weight amounts, reps, or exercises for <span className="text-zinc-200 font-semibold">"{startingTemplateCache.name}"</span>.
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={handleUpdateExistingTemplate}
                className="w-full rounded-xl bg-blue-500 py-3 text-xs font-bold text-white hover:bg-blue-600 transition cursor-pointer"
              >
                Update Existing Template
              </button>
              <button
                onClick={handleTransitionToSaveNew}
                className="w-full rounded-xl bg-zinc-800 py-3 text-xs font-bold text-zinc-200 hover:bg-zinc-750 transition cursor-pointer"
              >
                Save as New Template...
              </button>
              <button
                onClick={handleFinishWithoutSave}
                className="w-full rounded-xl bg-transparent border border-zinc-800 py-3 text-xs font-bold text-zinc-400 hover:text-white hover:bg-zinc-800/20 transition cursor-pointer"
              >
                Just Finish (Don't Save)
              </button>
            </div>

            <div className="border-t border-zinc-850 pt-2 text-center">
              <button
                onClick={() => {
                  setShowTemplateChangedPrompt(false);
                  setCompletedWorkoutCache(null);
                  setStartingTemplateCache(null);
                }}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-400 cursor-pointer"
              >
                Cancel & Go Back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exercise Notes Modal Dialog */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-white">
                {noteModalType === "pinned" ? "Edit Pinned Setup Note" : "Edit Session Exercise Note"}
              </h3>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                {noteModalType === "pinned"
                  ? "Write reminders that stay pinned permanently to this exercise (e.g. Seat level: 5)."
                  : "Write comments for this specific exercise in this logging session."}
              </p>
            </div>

            <textarea
              placeholder={
                noteModalType === "pinned"
                  ? "Permanent setup reminders..."
                  : "Comments for this set session..."
              }
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white placeholder-zinc-650 border border-zinc-800 focus:border-zinc-700 outline-none resize-none h-24"
            />

            <div className="flex gap-2">
              <button
                onClick={() => setNoteModalOpen(false)}
                className="flex-1 rounded-xl bg-zinc-800 py-3 text-xs font-bold text-zinc-300 hover:bg-zinc-750 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveNote}
                className="flex-1 rounded-xl bg-blue-500 py-3 text-xs font-bold text-white hover:bg-blue-600 transition"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
