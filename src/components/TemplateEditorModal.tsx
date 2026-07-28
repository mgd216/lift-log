"use client";

import React, { useState, useEffect } from "react";
import { useWorkout, SetType, TemplateExercise, WorkoutTemplate, Exercise } from "@/context/WorkoutContext";
import { Trash2, X, Plus } from "lucide-react";
import ExerciseDbModal from "./ExerciseDbModal";

interface TemplateEditorModalProps {
  isOpen: boolean;
  templateId?: string;
  onDismiss: () => void;
}

export default function TemplateEditorModal({
  isOpen,
  templateId,
  onDismiss,
}: TemplateEditorModalProps) {
  const { templates, exercises: allExercises, createOrUpdateTemplate } = useWorkout();

  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [exercises, setExercises] = useState<TemplateExercise[]>([]);
  const [showExerciseDb, setShowExerciseDb] = useState(false);

  useEffect(() => {
    const initFields = () => {
      if (isOpen && templateId) {
        const template = templates.find((t) => t.id === templateId);
        if (template) {
          setName(template.name);
          setNotes(template.notes || "");
          // Deep copy
          setExercises(JSON.parse(JSON.stringify(template.exercises)));
        }
      } else if (isOpen) {
        setName("");
        setNotes("");
        setExercises([]);
      }
    };
    Promise.resolve().then(initFields);
  }, [isOpen, templateId, templates]);

  if (!isOpen) return null;

  const getExerciseName = (exerciseId: string) => {
    return allExercises.find((e) => e.id === exerciseId)?.name || "Unknown Exercise";
  };

  const handleSelectExercise = (exercise: Exercise) => {
    setShowExerciseDb(false);
    const defaultRest = parseInt(localStorage.getItem("defaultRestDuration") || "120");
    setExercises((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        exercise_id: exercise.id,
        sets: [
          {
            id: crypto.randomUUID(),
            set_type: "normal",
            weight: 135,
            reps: 10,
            rest_time: defaultRest,
          },
        ],
      },
    ]);
  };

  const addSet = (exIdx: number) => {
    const ex = exercises[exIdx];
    const defaultRest = parseInt(localStorage.getItem("defaultRestDuration") || "120");
    let weight = 135;
    let reps = 10;
    let rest_time = defaultRest;
    
    if (ex.sets.length > 0) {
      const lastSet = ex.sets[ex.sets.length - 1];
      weight = lastSet.weight;
      reps = lastSet.reps;
      rest_time = lastSet.rest_time || defaultRest;
    }

    const updated = [...exercises];
    updated[exIdx].sets.push({
      id: crypto.randomUUID(),
      set_type: "normal",
      weight,
      reps,
      rest_time,
    });
    setExercises(updated);
  };

  const removeSet = (exIdx: number, setIdx: number) => {
    const updated = [...exercises];
    updated[exIdx].sets.splice(setIdx, 1);
    setExercises(updated);
  };

  const removeExercise = (exIdx: number) => {
    const updated = [...exercises];
    updated.splice(exIdx, 1);
    setExercises(updated);
  };

  const cycleSetType = (exIdx: number, setIdx: number) => {
    const types: SetType[] = ["normal", "warmup", "drop", "failure"];
    const updated = [...exercises];
    const set = updated[exIdx].sets[setIdx];
    const nextIdx = (types.indexOf(set.set_type) + 1) % types.length;
    set.set_type = types[nextIdx];
    setExercises(updated);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      alert("Please provide a template name.");
      return;
    }
    if (exercises.length === 0) {
      alert("Please add at least one exercise to your template.");
      return;
    }

    await createOrUpdateTemplate({
      id: templateId || crypto.randomUUID(),
      name: name.trim(),
      notes: notes.trim(),
      exercises: exercises,
    });

    onDismiss();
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
    return "bg-zinc-700 text-zinc-300";
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-zinc-950 p-0 sm:inset-y-6 sm:mx-auto sm:max-w-lg sm:rounded-2xl sm:border sm:border-zinc-800 sm:shadow-2xl">
      {/* Header */}
      <header className="border-b border-zinc-900 bg-zinc-900/50 p-4">
        <div className="flex items-center justify-between">
          <button
            onClick={onDismiss}
            className="text-sm font-semibold text-zinc-400 hover:text-white"
          >
            Cancel
          </button>
          <h3 className="text-base font-bold text-white">
            {templateId ? "Edit Template" : "Create Template"}
          </h3>
          <button
            onClick={handleSave}
            className="text-sm font-semibold text-blue-400 hover:text-blue-300"
          >
            Save
          </button>
        </div>
      </header>

      {/* Form Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
        {/* Name input */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Template Name</label>
          <input
            type="text"
            placeholder="e.g. Chest & Triceps Push"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl bg-zinc-900 p-3 text-sm text-white placeholder-zinc-550 border border-zinc-800 focus:border-zinc-750 outline-none"
          />
        </div>

        {/* Notes input */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Routine Notes (Optional)</label>
          <textarea
            placeholder="e.g. Focus on control, warm up with 5 mins cardio..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl bg-zinc-900 p-3 text-sm text-white placeholder-zinc-550 border border-zinc-800 focus:border-zinc-750 outline-none resize-none h-20"
          />
        </div>

        {/* Exercises Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-zinc-400 uppercase tracking-wider">Exercises</h4>
          </div>

          {exercises.map((ex, exIdx) => (
            <div key={ex.id} className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-4">
              {/* Card Header */}
              <div className="flex items-center justify-between">
                <h5 className="font-semibold text-white">{getExerciseName(ex.exercise_id)}</h5>
                <button
                  onClick={() => removeExercise(exIdx)}
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-red-400 transition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Sets Table */}
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-zinc-500 border-b border-zinc-850 pb-2">
                    <th className="pb-2 w-10 text-center font-bold">SET</th>
                    <th className="pb-2 w-14 text-center font-bold">TYPE</th>
                    <th className="pb-2 pl-2 font-bold">WEIGHT (LBS)</th>
                    <th className="pb-2 pl-2 font-bold">REPS</th>
                    <th className="pb-2 w-16 text-center font-bold">REST</th>
                    <th className="pb-2 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-850">
                  {ex.sets.map((set, setIdx) => (
                    <tr key={set.id} className="align-middle">
                      <td className="py-2.5 text-center font-semibold text-zinc-400">{setIdx + 1}</td>
                      <td className="py-2.5 text-center">
                        <button
                          onClick={() => cycleSetType(exIdx, setIdx)}
                          className={`inline-block h-6 w-6 rounded-full text-[10px] font-bold text-center leading-6 cursor-pointer select-none transition active:scale-90 ${getTypeColorClass(
                            set.set_type
                          )}`}
                          title="Click to cycle type"
                        >
                          {getShortTypeLabel(set.set_type)}
                        </button>
                      </td>
                      <td className="py-2.5 pl-2">
                        <input
                          type="number"
                          value={set.weight === 0 ? "" : set.weight}
                          onChange={(e) => {
                            const updated = [...exercises];
                            updated[exIdx].sets[setIdx].weight = parseFloat(e.target.value) || 0;
                            setExercises(updated);
                          }}
                          className="w-16 rounded bg-zinc-950 py-1 px-1.5 border border-zinc-800 text-white font-semibold outline-none focus:border-zinc-700 text-center text-xs"
                        />
                      </td>
                      <td className="py-2.5 pl-2">
                        <input
                          type="number"
                          value={set.reps === 0 ? "" : set.reps}
                          onChange={(e) => {
                            const updated = [...exercises];
                            updated[exIdx].sets[setIdx].reps = parseInt(e.target.value) || 0;
                            setExercises(updated);
                          }}
                          className="w-12 rounded bg-zinc-950 py-1 px-1.5 border border-zinc-800 text-white font-semibold outline-none focus:border-zinc-700 text-center text-xs"
                        />
                      </td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-1 justify-center">
                          <input
                            type="number"
                            value={set.rest_time || ""}
                            placeholder="Auto"
                            onChange={(e) => {
                              const updated = [...exercises];
                              updated[exIdx].sets[setIdx].rest_time = parseInt(e.target.value) || null;
                              setExercises(updated);
                            }}
                            className="w-12 rounded bg-zinc-950 py-1 px-1 border border-zinc-800 text-white font-semibold outline-none focus:border-zinc-700 text-center text-[10px]"
                          />
                          <span className="text-[9px] text-zinc-500 font-bold">s</span>
                        </div>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => removeSet(exIdx, setIdx)}
                          className="text-zinc-600 hover:text-zinc-300"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Add Set Action */}
              <button
                onClick={() => addSet(exIdx)}
                className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Set</span>
              </button>
            </div>
          ))}

          {exercises.length === 0 && (
            <div className="rounded-xl border border-dashed border-zinc-800 py-10 px-4 text-center text-zinc-500 text-sm">
              No exercises added yet. Tap &ldquo;Add Exercise&rdquo; below.
            </div>
          )}
        </div>

        {/* Add Exercise Trigger Button */}
        <button
          onClick={() => setShowExerciseDb(true)}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-3.5 text-sm font-bold text-zinc-300 hover:bg-zinc-800 hover:border-zinc-750 transition"
        >
          Add Exercise
        </button>
      </div>

      {/* Embedded ExerciseDbModal */}
      <ExerciseDbModal
        isOpen={showExerciseDb}
        onSelect={handleSelectExercise}
        onDismiss={() => setShowExerciseDb(false)}
      />
    </div>
  );
}
