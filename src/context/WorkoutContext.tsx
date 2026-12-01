"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, setDoc, deleteDoc } from "firebase/firestore";
import {
  useQuery,
  useMutation,
  useQueryClient,
  useIsRestoring,
  useIsFetching,
  useIsMutating,
} from "@tanstack/react-query";
import { auth, db } from "@/lib/firebase";
import {
  SyncStatus,
  addToSyncQueue,
  getPendingSyncCount,
} from "@/lib/syncQueue";
import {
  GLOBAL_DEFAULT_EXERCISES,
  GLOBAL_DEFAULT_TEMPLATES,
  LAST_UID_STORAGE_KEY,
  deduplicateTemplates,
  workoutKeys,
  readLocalExercises,
  readLocalTemplates,
  readLocalHistory,
  readLocalMeasurements,
  readLocalPinnedNotes,
  readLocalProfile,
  readLocalAssessments,
  ensureSyncQueueDrained,
  fetchGlobalExercisesFromFirestore,
  fetchExercisesFromFirestore,
  fetchTemplatesFromFirestore,
  fetchHistoryFromFirestore,
  fetchMeasurementsFromFirestore,
  fetchPinnedNotesFromFirestore,
  fetchProfileFromFirestore,
  fetchAssessmentsFromFirestore,
} from "@/lib/firestoreQueries";
import type {
  SetType,
  SetLog,
  WorkoutExerciseNote,
  WorkoutLog,
  Exercise,
  TemplateSet,
  TemplateExercise,
  WorkoutTemplate,
  BodyMeasurement,
  UserProfile,
  FitnessAssessment,
  RestTimerState,
} from "@/types/workout";

export type {
  SetType,
  SetLog,
  WorkoutExerciseNote,
  WorkoutLog,
  Exercise,
  TemplateSet,
  TemplateExercise,
  WorkoutTemplate,
  BodyMeasurement,
  UserProfile,
  FitnessAssessment,
};

interface WorkoutContextType {
  user: User | null;
  loadingAuth: boolean;
  activeWorkout: WorkoutLog | null;
  history: WorkoutLog[];
  measurements: BodyMeasurement[];
  exercises: Exercise[];
  templates: WorkoutTemplate[];
  pinnedNotes: Record<string, string>;
  restTimer: RestTimerState;
  weightUnit: "lbs" | "kg";
  defaultRestDuration: number;
  hapticsEnabled: boolean;
  measurementTypes: string[];
  profile: UserProfile | null;
  assessments: FitnessAssessment[];

  // Actions
  startWorkout: (routineId?: string | null) => void;
  startWorkoutFromTemplate: (template: WorkoutTemplate) => void;
  addSet: (exerciseId: string, weight?: number, reps?: number, setType?: SetType) => void;
  removeSet: (setId: string) => void;
  toggleSetComplete: (setId: string) => void;
  updateSet: (
    setId: string,
    fields: Partial<Pick<SetLog, "weight" | "reps" | "set_type" | "rest_time" | "rpe">>
  ) => void;
  cancelActiveWorkout: () => void;
  finishWorkout: () => Promise<void>;
  deleteHistoryWorkout: (workoutId: string) => Promise<void>;

  // Notes
  setWorkoutNote: (note: string) => void;
  setExerciseNote: (exerciseId: string, note: string) => void;
  savePinnedNote: (exerciseId: string, note: string) => Promise<void>;

  // Exercises
  createCustomExercise: (name: string, category: string, bodyPart: string) => Promise<void>;

  // Templates
  createOrUpdateTemplate: (template: Omit<WorkoutTemplate, "user_id">) => Promise<void>;
  deleteTemplate: (templateId: string) => Promise<void>;

  // Measurements
  addMeasurement: (type: string, value: number) => Promise<void>;
  deleteMeasurement: (id: string) => Promise<void>;

  // Settings
  setWeightUnit: (unit: "lbs" | "kg") => void;
  setDefaultRestDuration: (duration: number) => void;
  setHapticsEnabled: (enabled: boolean) => void;

  // Rest Timer controls
  startRestTimer: (customDuration?: number) => void;
  stopRestTimer: () => void;
  adjustTimer: (seconds: number) => void;

  // Profiles & Assessments
  updateProfile: (profile: UserProfile) => Promise<void>;
  saveAssessment: (
    assessment: Omit<FitnessAssessment, "id" | "user_id"> & { id?: string }
  ) => Promise<void>;
  deleteAssessment: (assessmentId: string) => Promise<void>;

  // Offline & Sync
  isOnline: boolean;
  syncStatus: SyncStatus;
  pendingSyncCount: number;
  triggerSync: () => Promise<void>;
}

const WorkoutContext = createContext<WorkoutContextType | undefined>(undefined);

const MEASUREMENT_TYPES = [
  "Weight",
  "Body Fat",
  "Caloric Intake",
  "Chest",
  "Biceps (L)",
  "Biceps (R)",
  "Forearms (L)",
  "Forearms (R)",
  "Waist",
  "Hips",
  "Thighs (L)",
  "Thighs (R)",
  "Calves (L)",
  "Calves (R)",
  "Shoulders",
  "Neck",
];

interface LocalSnapshot {
  exercises: Exercise[];
  templates: WorkoutTemplate[];
  history: WorkoutLog[];
  measurements: BodyMeasurement[];
  pinnedNotes: Record<string, string>;
  profile: UserProfile | null;
  assessments: FitnessAssessment[];
}

const EMPTY_LOCAL_SNAPSHOT: LocalSnapshot = {
  exercises: GLOBAL_DEFAULT_EXERCISES,
  templates: GLOBAL_DEFAULT_TEMPLATES,
  history: [],
  measurements: [],
  pinnedNotes: {},
  profile: null,
  assessments: [],
};

export const WorkoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const isRestoring = useIsRestoring();
  const activeQueryFetches = useIsFetching({ queryKey: workoutKeys.all });
  const activeMutations = useIsMutating();

  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [lastKnownUid, setLastKnownUid] = useState<string>("local");

  // App settings state
  const [weightUnit, setWeightUnitState] = useState<"lbs" | "kg">("lbs");
  const [defaultRestDuration, setDefaultRestDurationState] = useState(120);
  const [hapticsEnabled, setHapticsEnabledState] = useState(true);

  // Offline & Sync state
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isManualSyncing, setIsManualSyncing] = useState<boolean>(false);

  // Active in-progress workout (local-only until finished)
  const [activeWorkout, setActiveWorkout] = useState<WorkoutLog | null>(null);

  // Immediate localStorage snapshot for instant first-frame paint before auth/Firestore resolves
  const [localSnapshot, setLocalSnapshot] = useState<LocalSnapshot>(EMPTY_LOCAL_SNAPSHOT);

  // Timer State
  const [restTimer, setRestTimer] = useState<RestTimerState>({
    duration: 120,
    timeLeft: 0,
    isRunning: false,
  });
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Effective cache scope: immediately targets the last authenticated user's persisted cache on mount
  const cacheUid = user?.uid ?? lastKnownUid;
  const canSyncFirestore = Boolean(user && isOnline && !isRestoring);

  // Save settings helpers
  const setWeightUnit = (unit: "lbs" | "kg") => {
    setWeightUnitState(unit);
    localStorage.setItem("weightUnit", unit);
  };

  const setDefaultRestDuration = (duration: number) => {
    setDefaultRestDurationState(duration);
    localStorage.setItem("defaultRestDuration", String(duration));
    setRestTimer((prev) => ({ ...prev, duration }));
  };

  const setHapticsEnabled = (enabled: boolean) => {
    setHapticsEnabledState(enabled);
    localStorage.setItem("hapticsEnabled", String(enabled));
  };

  // Load settings, local snapshot, and lastKnownUid immediately on client mount
  useEffect(() => {
    const loadLocalState = () => {
      const savedLastUid = localStorage.getItem(LAST_UID_STORAGE_KEY);
      if (savedLastUid) {
        setLastKnownUid(savedLastUid);
      }

      const savedUnit = localStorage.getItem("weightUnit") as "lbs" | "kg" | null;
      if (savedUnit) setWeightUnitState(savedUnit);

      const savedRest = localStorage.getItem("defaultRestDuration");
      if (savedRest) {
        const restVal = parseInt(savedRest);
        setDefaultRestDurationState(restVal);
        setRestTimer((prev) => ({ ...prev, duration: restVal }));
      }

      const savedHaptics = localStorage.getItem("hapticsEnabled");
      if (savedHaptics !== null) setHapticsEnabledState(savedHaptics !== "false");

      const savedActive = localStorage.getItem("activeWorkout");
      if (savedActive) {
        try {
          setActiveWorkout(JSON.parse(savedActive));
        } catch {
          localStorage.removeItem("activeWorkout");
        }
      }

      setLocalSnapshot({
        exercises: readLocalExercises(),
        templates: readLocalTemplates(),
        history: readLocalHistory(),
        measurements: readLocalMeasurements(),
        pinnedNotes: readLocalPinnedNotes(),
        profile: readLocalProfile(),
        assessments: readLocalAssessments(),
      });

      if (typeof navigator !== "undefined") {
        setIsOnline(navigator.onLine);
        setPendingSyncCount(getPendingSyncCount());
      }
    };
    Promise.resolve().then(loadLocalState);
  }, []);

  // Once TanStack Query finishes restoring persisted cache, seed any missing keys from localStorage
  // with updatedAt: 0 so local fallback data renders immediately but always revalidates from Firestore.
  useEffect(() => {
    if (isRestoring || typeof window === "undefined") return;

    const staleSeedOptions = { updatedAt: 0 };
    if (queryClient.getQueryData(workoutKeys.exercises(cacheUid)) === undefined) {
      queryClient.setQueryData(workoutKeys.exercises(cacheUid), readLocalExercises(), staleSeedOptions);
    }
    if (queryClient.getQueryData(workoutKeys.templates(cacheUid)) === undefined) {
      queryClient.setQueryData(workoutKeys.templates(cacheUid), readLocalTemplates(), staleSeedOptions);
    }
    if (queryClient.getQueryData(workoutKeys.history(cacheUid)) === undefined) {
      queryClient.setQueryData(workoutKeys.history(cacheUid), readLocalHistory(), staleSeedOptions);
    }
    if (queryClient.getQueryData(workoutKeys.measurements(cacheUid)) === undefined) {
      queryClient.setQueryData(workoutKeys.measurements(cacheUid), readLocalMeasurements(), staleSeedOptions);
    }
    if (queryClient.getQueryData(workoutKeys.pinnedNotes(cacheUid)) === undefined) {
      queryClient.setQueryData(workoutKeys.pinnedNotes(cacheUid), readLocalPinnedNotes(), staleSeedOptions);
    }
    if (queryClient.getQueryData(workoutKeys.profile(cacheUid)) === undefined) {
      queryClient.setQueryData(workoutKeys.profile(cacheUid), readLocalProfile(), staleSeedOptions);
    }
    if (queryClient.getQueryData(workoutKeys.assessments(cacheUid)) === undefined) {
      queryClient.setQueryData(workoutKeys.assessments(cacheUid), readLocalAssessments(), staleSeedOptions);
    }
  }, [isRestoring, cacheUid, queryClient]);

  // Persist active workout to localStorage immediately
  useEffect(() => {
    if (activeWorkout) {
      localStorage.setItem("activeWorkout", JSON.stringify(activeWorkout));
    } else {
      localStorage.removeItem("activeWorkout");
    }
  }, [activeWorkout]);

  // Parallel TanStack Query hooks:
  // - Serve persisted/local data immediately on app launch (0ms blocking)
  // - Sync global exercises even when signed out, and full user data once Firebase Auth resolves
  const canFetchGlobalExercises = Boolean(!loadingAuth && isOnline && !isRestoring);
  const exercisesQuery = useQuery({
    queryKey: workoutKeys.exercises(cacheUid),
    queryFn: () =>
      user ? fetchExercisesFromFirestore(user.uid) : fetchGlobalExercisesFromFirestore(),
    enabled: user ? canSyncFirestore : canFetchGlobalExercises,
    refetchOnMount: "always",
  });

  const templatesQuery = useQuery({
    queryKey: workoutKeys.templates(cacheUid),
    queryFn: () => fetchTemplatesFromFirestore(user!.uid),
    enabled: canSyncFirestore,
    refetchOnMount: "always",
  });

  const historyQuery = useQuery({
    queryKey: workoutKeys.history(cacheUid),
    queryFn: () => fetchHistoryFromFirestore(user!.uid),
    enabled: canSyncFirestore,
    refetchOnMount: "always",
  });

  const measurementsQuery = useQuery({
    queryKey: workoutKeys.measurements(cacheUid),
    queryFn: () => fetchMeasurementsFromFirestore(user!.uid),
    enabled: canSyncFirestore,
    refetchOnMount: "always",
  });

  const pinnedNotesQuery = useQuery({
    queryKey: workoutKeys.pinnedNotes(cacheUid),
    queryFn: () => fetchPinnedNotesFromFirestore(user!.uid),
    enabled: canSyncFirestore,
    refetchOnMount: "always",
  });

  const profileQuery = useQuery({
    queryKey: workoutKeys.profile(cacheUid),
    queryFn: () => fetchProfileFromFirestore(user!.uid),
    enabled: canSyncFirestore,
    refetchOnMount: "always",
  });

  const assessmentsQuery = useQuery({
    queryKey: workoutKeys.assessments(cacheUid),
    queryFn: () => fetchAssessmentsFromFirestore(user!.uid),
    enabled: canSyncFirestore,
    refetchOnMount: "always",
  });

  // Resolved data: persisted TanStack Query cache first, falling back to immediate local snapshot
  const exercises = exercisesQuery.data ?? localSnapshot.exercises;
  const templates = templatesQuery.data ?? localSnapshot.templates;
  const history = historyQuery.data ?? localSnapshot.history;
  const measurements = measurementsQuery.data ?? localSnapshot.measurements;
  const pinnedNotes = pinnedNotesQuery.data ?? localSnapshot.pinnedNotes;
  const profile = profileQuery.data ?? localSnapshot.profile;
  const assessments = assessmentsQuery.data ?? localSnapshot.assessments;

  // Refresh pending sync count whenever background fetches settle
  useEffect(() => {
    if (activeQueryFetches === 0 && activeMutations === 0 && typeof window !== "undefined") {
      Promise.resolve().then(() => {
        setPendingSyncCount(getPendingSyncCount());
      });
    }
  }, [activeQueryFetches, activeMutations]);

  // Derived syncStatus reflects live TanStack Query background sync & offline queue
  const syncStatus: SyncStatus = useMemo(() => {
    if (!isOnline) return "offline";
    if (isManualSyncing || activeQueryFetches > 0 || activeMutations > 0) return "syncing";
    if (pendingSyncCount > 0) return "pending";
    return "synced";
  }, [isOnline, isManualSyncing, activeQueryFetches, activeMutations, pendingSyncCount]);

  // Auth State Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoadingAuth(false);

      if (currentUser) {
        localStorage.setItem(LAST_UID_STORAGE_KEY, currentUser.uid);
        setLastKnownUid(currentUser.uid);
      } else {
        localStorage.removeItem(LAST_UID_STORAGE_KEY);
        setLastKnownUid("local");
        setPendingSyncCount(getPendingSyncCount());
      }
    });

    return () => unsubscribe();
  }, []);

  // Trigger a full background sync (drain offline queue + refetch all user queries in parallel)
  const triggerSync = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      return;
    }
    if (!user) return;

    setIsManualSyncing(true);
    try {
      await ensureSyncQueueDrained(user.uid);
      await queryClient.refetchQueries({ queryKey: workoutKeys.scope(user.uid) });
    } catch (err) {
      console.warn("Background sync encountered an error:", err);
    } finally {
      setPendingSyncCount(getPendingSyncCount());
      setIsManualSyncing(false);
    }
  }, [user, queryClient]);

  // Online / Offline Connectivity & Auto-Sync Listener
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      if (user) {
        await triggerSync();
      }
      setPendingSyncCount(getPendingSyncCount());
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [user, triggerSync]);

  // Timer Handlers
  const stopRestTimer = useCallback(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setRestTimer((prev) => ({ ...prev, timeLeft: 0, isRunning: false }));
  }, []);

  const startRestTimer = useCallback(
    (customDuration?: number) => {
      stopRestTimer();
      const durationVal = customDuration !== undefined ? customDuration : defaultRestDuration;

      setRestTimer((prev) => ({
        ...prev,
        timeLeft: durationVal,
        isRunning: true,
      }));

      timerIntervalRef.current = setInterval(() => {
        setRestTimer((prev) => {
          if (prev.timeLeft > 1) {
            return { ...prev, timeLeft: prev.timeLeft - 1 };
          } else {
            stopRestTimer();
            if (hapticsEnabled) {
              try {
                navigator.vibrate?.([200, 100, 200]);
              } catch {
                // Ignore vibration errors on unsupported browsers
              }
            }
            return { ...prev, timeLeft: 0, isRunning: false };
          }
        });
      }, 1000);
    },
    [defaultRestDuration, hapticsEnabled, stopRestTimer]
  );

  const adjustTimer = (seconds: number) => {
    setRestTimer((prev) => {
      if (!prev.isRunning) return prev;
      return { ...prev, timeLeft: Math.max(0, prev.timeLeft + seconds) };
    });
  };

  // Active Workout Log management
  const startWorkout = (routineId: string | null = null) => {
    setActiveWorkout({
      id: crypto.randomUUID(),
      routine_id: routineId,
      start_time: new Date().toISOString(),
      end_time: null,
      sets: [],
      notes: "",
      exercise_notes: [],
    });
    stopRestTimer();
  };

  const startWorkoutFromTemplate = (template: WorkoutTemplate) => {
    const newWorkout: WorkoutLog = {
      id: crypto.randomUUID(),
      routine_id: template.id,
      routine_name: template.name,
      start_time: new Date().toISOString(),
      end_time: null,
      sets: [],
      notes: template.notes || "",
      exercise_notes: [],
    };

    template.exercises.forEach((ex) => {
      ex.sets.forEach((set, idx) => {
        newWorkout.sets.push({
          id: crypto.randomUUID(),
          exercise_id: ex.exercise_id,
          weight: set.weight,
          reps: set.reps,
          order: idx + 1,
          set_type: set.set_type,
          completed: false,
          rest_time: set.rest_time || defaultRestDuration,
        });
      });
    });

    setActiveWorkout(newWorkout);
    stopRestTimer();
  };

  const addSet = (exerciseId: string, weight = 135, reps = 10, setType: SetType = "normal") => {
    if (!activeWorkout) return;

    const exerciseSets = activeWorkout.sets.filter((s) => s.exercise_id === exerciseId);

    const newSet: SetLog = {
      id: crypto.randomUUID(),
      exercise_id: exerciseId,
      weight,
      reps,
      order: exerciseSets.length + 1,
      set_type: setType,
      completed: false,
      rest_time: defaultRestDuration,
    };

    setActiveWorkout((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        sets: [...prev.sets, newSet],
      };
    });
  };

  const removeSet = (setId: string) => {
    if (!activeWorkout) return;

    setActiveWorkout((prev) => {
      if (!prev) return null;
      const targetIndex = prev.sets.findIndex((s) => s.id === setId);
      if (targetIndex === -1) return prev;

      const removedSet = prev.sets[targetIndex];
      const updatedSets = prev.sets.filter((s) => s.id !== setId);

      // Re-index remaining sets for that exercise
      let counter = 1;
      const reindexed = updatedSets.map((set) => {
        if (set.exercise_id === removedSet.exercise_id) {
          return { ...set, order: counter++ };
        }
        return set;
      });

      return { ...prev, sets: reindexed };
    });
  };

  const toggleSetComplete = (setId: string) => {
    if (!activeWorkout) return;

    setActiveWorkout((prev) => {
      if (!prev) return null;

      const updated = prev.sets.map((set) => {
        if (set.id === setId) {
          const completedVal = !set.completed;

          if (completedVal) {
            setTimeout(() => {
              const timerVal = set.rest_time || defaultRestDuration;
              startRestTimer(timerVal);
            }, 100);
          } else {
            stopRestTimer();
          }

          return { ...set, completed: completedVal };
        }
        return set;
      });

      return { ...prev, sets: updated };
    });
  };

  const updateSet = (
    setId: string,
    fields: Partial<Pick<SetLog, "weight" | "reps" | "set_type" | "rest_time" | "rpe">>
  ) => {
    if (!activeWorkout) return;

    setActiveWorkout((prev) => {
      if (!prev) return null;
      const updated = prev.sets.map((set) => {
        if (set.id === setId) {
          return { ...set, ...fields };
        }
        return set;
      });
      return { ...prev, sets: updated };
    });
  };

  const cancelActiveWorkout = () => {
    setActiveWorkout(null);
    stopRestTimer();
  };

  // --- TanStack Query Mutations with Optimistic Local Updates & Offline Queue Fallback ---

  const finishWorkoutMutation = useMutation({
    mutationFn: async (completedWorkout: WorkoutLog) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(
            doc(db, "users", user.uid, "workout_logs", completedWorkout.id),
            completedWorkout
          );
        } catch (err) {
          console.warn("Direct cloud sync failed, queueing workout for background sync:", err);
          addToSyncQueue({
            collection: "workout_logs",
            docId: completedWorkout.id,
            action: "set",
            data: completedWorkout,
          });
        }
      } else {
        addToSyncQueue({
          collection: "workout_logs",
          docId: completedWorkout.id,
          action: "set",
          data: completedWorkout,
        });
      }
    },
    onMutate: (completedWorkout) => {
      const updatedHistory = [completedWorkout, ...history];
      queryClient.setQueryData<WorkoutLog[]>(workoutKeys.history(cacheUid), updatedHistory);
      localStorage.setItem("history", JSON.stringify(updatedHistory));
      setActiveWorkout(null);
      stopRestTimer();
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const finishWorkout = async () => {
    if (!activeWorkout) return;

    const endTimeVal = new Date().toISOString();
    const matchedTemplate = activeWorkout.routine_id
      ? templates.find((t) => t.id === activeWorkout.routine_id)
      : undefined;
    const completedWorkout: WorkoutLog = {
      ...activeWorkout,
      ...(matchedTemplate && !activeWorkout.routine_name
        ? { routine_name: matchedTemplate.name }
        : {}),
      end_time: endTimeVal,
    };

    await finishWorkoutMutation.mutateAsync(completedWorkout);
  };

  const deleteHistoryWorkoutMutation = useMutation({
    mutationFn: async (workoutId: string) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await deleteDoc(doc(db, "users", user.uid, "workout_logs", workoutId));
        } catch {
          addToSyncQueue({
            collection: "workout_logs",
            docId: workoutId,
            action: "delete",
          });
        }
      } else {
        addToSyncQueue({
          collection: "workout_logs",
          docId: workoutId,
          action: "delete",
        });
      }
    },
    onMutate: (workoutId) => {
      const updated = history.filter((w) => w.id !== workoutId);
      queryClient.setQueryData<WorkoutLog[]>(workoutKeys.history(cacheUid), updated);
      localStorage.setItem("history", JSON.stringify(updated));
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const deleteHistoryWorkout = async (workoutId: string) => {
    await deleteHistoryWorkoutMutation.mutateAsync(workoutId);
  };

  // Notes
  const setWorkoutNote = (note: string) => {
    if (!activeWorkout) return;
    setActiveWorkout((prev) => (prev ? { ...prev, notes: note } : null));
  };

  const setExerciseNote = (exerciseId: string, note: string) => {
    if (!activeWorkout) return;

    setActiveWorkout((prev) => {
      if (!prev) return null;
      const noteIdx = prev.exercise_notes.findIndex((n) => n.exercise_id === exerciseId);

      const newNotes = [...prev.exercise_notes];
      if (noteIdx !== -1) {
        newNotes[noteIdx] = { exercise_id: exerciseId, note };
      } else {
        newNotes.push({ exercise_id: exerciseId, note });
      }

      return { ...prev, exercise_notes: newNotes };
    });
  };

  const savePinnedNoteMutation = useMutation({
    mutationFn: async (updated: Record<string, string>) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid, "pinned_notes", "main"), updated);
        } catch {
          addToSyncQueue({
            collection: "pinned_notes",
            docId: "main",
            action: "set",
            data: updated,
          });
        }
      } else {
        addToSyncQueue({
          collection: "pinned_notes",
          docId: "main",
          action: "set",
          data: updated,
        });
      }
    },
    onMutate: (updated) => {
      queryClient.setQueryData<Record<string, string>>(workoutKeys.pinnedNotes(cacheUid), updated);
      localStorage.setItem("pinned_notes", JSON.stringify(updated));
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const savePinnedNote = async (exerciseId: string, note: string) => {
    const updated = { ...pinnedNotes, [exerciseId]: note };
    await savePinnedNoteMutation.mutateAsync(updated);
  };

  // Custom Exercise Creation
  const createCustomExerciseMutation = useMutation({
    mutationFn: async (newEx: Exercise) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid, "exercises", newEx.id), newEx);
        } catch {
          addToSyncQueue({
            collection: "exercises",
            docId: newEx.id,
            action: "set",
            data: newEx,
          });
        }
      } else {
        addToSyncQueue({
          collection: "exercises",
          docId: newEx.id,
          action: "set",
          data: newEx,
        });
      }
    },
    onMutate: (newEx) => {
      queryClient.setQueryData<Exercise[]>(workoutKeys.exercises(cacheUid), (prev) => [
        ...(prev ?? exercises),
        newEx,
      ]);
      const savedEx = localStorage.getItem("custom_exercises");
      const list = savedEx ? JSON.parse(savedEx) : [];
      localStorage.setItem("custom_exercises", JSON.stringify([...list, newEx]));
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const createCustomExercise = async (name: string, category: string, bodyPart: string) => {
    const newEx: Exercise = {
      id: crypto.randomUUID(),
      user_id: user ? user.uid : null,
      name,
      category,
      body_part: bodyPart,
    };
    await createCustomExerciseMutation.mutateAsync(newEx);
  };

  // Custom Templates Creation
  const createOrUpdateTemplateMutation = useMutation({
    mutationFn: async (fullTemplate: WorkoutTemplate) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid, "templates", fullTemplate.id), fullTemplate);
        } catch {
          addToSyncQueue({
            collection: "templates",
            docId: fullTemplate.id,
            action: "set",
            data: fullTemplate,
          });
        }
      } else {
        addToSyncQueue({
          collection: "templates",
          docId: fullTemplate.id,
          action: "set",
          data: fullTemplate,
        });
      }
    },
    onMutate: (fullTemplate) => {
      queryClient.setQueryData<WorkoutTemplate[]>(workoutKeys.templates(cacheUid), (prev) => {
        const current = prev ?? templates;
        const filtered = current.filter((t) => t.id !== fullTemplate.id);
        return deduplicateTemplates([...filtered, fullTemplate]);
      });

      const savedTemps = localStorage.getItem("custom_templates");
      const list = savedTemps ? JSON.parse(savedTemps) : [];
      const filtered = list.filter((t: WorkoutTemplate) => t.id !== fullTemplate.id);
      filtered.push(fullTemplate);
      localStorage.setItem("custom_templates", JSON.stringify(deduplicateTemplates(filtered)));
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const createOrUpdateTemplate = async (template: Omit<WorkoutTemplate, "user_id">) => {
    const fullTemplate: WorkoutTemplate = {
      ...template,
      user_id: user ? user.uid : null,
    };
    await createOrUpdateTemplateMutation.mutateAsync(fullTemplate);
  };

  const deleteTemplateMutation = useMutation({
    mutationFn: async (templateId: string) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await deleteDoc(doc(db, "users", user.uid, "templates", templateId));
        } catch {
          addToSyncQueue({
            collection: "templates",
            docId: templateId,
            action: "delete",
          });
        }
      } else {
        addToSyncQueue({
          collection: "templates",
          docId: templateId,
          action: "delete",
        });
      }
    },
    onMutate: (templateId) => {
      queryClient.setQueryData<WorkoutTemplate[]>(workoutKeys.templates(cacheUid), (prev) =>
        (prev ?? templates).filter((t) => t.id !== templateId)
      );

      const savedTemps = localStorage.getItem("custom_templates");
      if (savedTemps) {
        const list = JSON.parse(savedTemps) as WorkoutTemplate[];
        localStorage.setItem(
          "custom_templates",
          JSON.stringify(list.filter((t) => t.id !== templateId))
        );
      }
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const deleteTemplate = async (templateId: string) => {
    await deleteTemplateMutation.mutateAsync(templateId);
  };

  // Body Measurements Tracker
  const addMeasurementMutation = useMutation({
    mutationFn: async (newMeasure: BodyMeasurement) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid, "body_measurements", newMeasure.id), newMeasure);
        } catch {
          addToSyncQueue({
            collection: "body_measurements",
            docId: newMeasure.id,
            action: "set",
            data: newMeasure,
          });
        }
      } else {
        addToSyncQueue({
          collection: "body_measurements",
          docId: newMeasure.id,
          action: "set",
          data: newMeasure,
        });
      }
    },
    onMutate: (newMeasure) => {
      queryClient.setQueryData<BodyMeasurement[]>(workoutKeys.measurements(cacheUid), (prev) => [
        newMeasure,
        ...(prev ?? measurements),
      ]);

      const savedMeasures = localStorage.getItem("measurements");
      const list = savedMeasures ? JSON.parse(savedMeasures) : [];
      localStorage.setItem("measurements", JSON.stringify([newMeasure, ...list]));
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const addMeasurement = async (type: string, value: number) => {
    const newMeasure: BodyMeasurement = {
      id: crypto.randomUUID(),
      user_id: user ? user.uid : null,
      measurement_type: type,
      value,
      measured_at: new Date().toISOString(),
    };
    await addMeasurementMutation.mutateAsync(newMeasure);
  };

  const deleteMeasurementMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await deleteDoc(doc(db, "users", user.uid, "body_measurements", id));
        } catch {
          addToSyncQueue({
            collection: "body_measurements",
            docId: id,
            action: "delete",
          });
        }
      } else {
        addToSyncQueue({
          collection: "body_measurements",
          docId: id,
          action: "delete",
        });
      }
    },
    onMutate: (id) => {
      queryClient.setQueryData<BodyMeasurement[]>(workoutKeys.measurements(cacheUid), (prev) =>
        (prev ?? measurements).filter((m) => m.id !== id)
      );

      const savedMeasures = localStorage.getItem("measurements");
      if (savedMeasures) {
        const list = JSON.parse(savedMeasures) as BodyMeasurement[];
        localStorage.setItem("measurements", JSON.stringify(list.filter((m) => m.id !== id)));
      }
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const deleteMeasurement = async (id: string) => {
    await deleteMeasurementMutation.mutateAsync(id);
  };

  // Profile
  const updateProfileMutation = useMutation({
    mutationFn: async (newProfile: UserProfile) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid), newProfile, { merge: true });
        } catch {
          addToSyncQueue({
            collection: "users",
            docId: user.uid,
            action: "set",
            data: newProfile,
          });
        }
      } else {
        addToSyncQueue({
          collection: "users",
          docId: user.uid,
          action: "set",
          data: newProfile,
        });
      }
    },
    onMutate: (newProfile) => {
      queryClient.setQueryData<UserProfile>(workoutKeys.profile(cacheUid), newProfile);
      localStorage.setItem("profile", JSON.stringify(newProfile));
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const updateProfile = async (newProfile: UserProfile) => {
    await updateProfileMutation.mutateAsync(newProfile);
  };

  // Assessments
  const saveAssessmentMutation = useMutation({
    mutationFn: async (newAssessment: FitnessAssessment) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(
            doc(db, "users", user.uid, "assessments", newAssessment.id),
            newAssessment
          );
        } catch {
          addToSyncQueue({
            collection: "assessments",
            docId: newAssessment.id,
            action: "set",
            data: newAssessment,
          });
        }
      } else {
        addToSyncQueue({
          collection: "assessments",
          docId: newAssessment.id,
          action: "set",
          data: newAssessment,
        });
      }
    },
    onMutate: (newAssessment) => {
      queryClient.setQueryData<FitnessAssessment[]>(workoutKeys.assessments(cacheUid), (prev) => {
        const current = prev ?? assessments;
        const filtered = current.filter((a) => a.id !== newAssessment.id);
        const updated = [...filtered, newAssessment];
        updated.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        localStorage.setItem("assessments", JSON.stringify(updated));
        return updated;
      });
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const saveAssessment = async (
    assessmentData: Omit<FitnessAssessment, "id" | "user_id"> & { id?: string }
  ) => {
    const id = assessmentData.id || crypto.randomUUID();
    const newAssessment: FitnessAssessment = {
      ...assessmentData,
      id,
      user_id: user ? user.uid : null,
    };
    await saveAssessmentMutation.mutateAsync(newAssessment);
  };

  const deleteAssessmentMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!user) return;
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await deleteDoc(doc(db, "users", user.uid, "assessments", id));
        } catch {
          addToSyncQueue({
            collection: "assessments",
            docId: id,
            action: "delete",
          });
        }
      } else {
        addToSyncQueue({
          collection: "assessments",
          docId: id,
          action: "delete",
        });
      }
    },
    onMutate: (id) => {
      queryClient.setQueryData<FitnessAssessment[]>(workoutKeys.assessments(cacheUid), (prev) => {
        const updated = (prev ?? assessments).filter((a) => a.id !== id);
        localStorage.setItem("assessments", JSON.stringify(updated));
        return updated;
      });
    },
    onSettled: () => {
      setPendingSyncCount(getPendingSyncCount());
    },
  });

  const deleteAssessment = async (id: string) => {
    await deleteAssessmentMutation.mutateAsync(id);
  };

  return (
    <WorkoutContext.Provider
      value={{
        user,
        loadingAuth,
        activeWorkout,
        history,
        measurements,
        exercises,
        templates,
        pinnedNotes,
        restTimer,
        weightUnit,
        defaultRestDuration,
        hapticsEnabled,
        measurementTypes: MEASUREMENT_TYPES,
        startWorkout,
        startWorkoutFromTemplate,
        addSet,
        removeSet,
        toggleSetComplete,
        updateSet,
        cancelActiveWorkout,
        finishWorkout,
        deleteHistoryWorkout,
        setWorkoutNote,
        setExerciseNote,
        savePinnedNote,
        createCustomExercise,
        createOrUpdateTemplate,
        deleteTemplate,
        addMeasurement,
        deleteMeasurement,
        setWeightUnit,
        setDefaultRestDuration,
        setHapticsEnabled,
        startRestTimer,
        stopRestTimer,
        adjustTimer,
        profile,
        assessments,
        updateProfile,
        saveAssessment,
        deleteAssessment,
        isOnline,
        syncStatus,
        pendingSyncCount,
        triggerSync,
      }}
    >
      {children}
    </WorkoutContext.Provider>
  );
};

export const useWorkout = () => {
  const context = useContext(WorkoutContext);
  if (context === undefined) {
    throw new Error("useWorkout must be used within a WorkoutProvider");
  }
  return context;
};
