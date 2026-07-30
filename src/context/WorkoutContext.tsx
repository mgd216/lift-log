"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  collection, doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc,
  query, orderBy, limit
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

export type SetType = "normal" | "warmup" | "drop" | "failure";

export interface SetLog {
  id: string;
  exercise_id: string;
  weight: number;
  reps: number;
  order: number;
  set_type: SetType;
  completed: boolean;
  rest_time: number | null;
  rpe?: number | null;
}

export interface WorkoutExerciseNote {
  exercise_id: string;
  note: string;
}

export interface WorkoutLog {
  id: string;
  routine_id: string | null;
  start_time: string;
  end_time: string | null;
  sets: SetLog[];
  notes: string;
  exercise_notes: WorkoutExerciseNote[];
}

export interface Exercise {
  id: string;
  user_id: string | null;
  name: string;
  category: string;
  body_part: string;
  icon_url?: string;
}

export interface TemplateSet {
  id: string;
  set_type: SetType;
  weight: number;
  reps: number;
  rest_time: number | null;
}

export interface TemplateExercise {
  id: string;
  exercise_id: string;
  sets: TemplateSet[];
}

export interface WorkoutTemplate {
  id: string;
  user_id: string | null;
  name: string;
  notes: string;
  exercises: TemplateExercise[];
}

export interface BodyMeasurement {
  id: string;
  user_id: string | null;
  measurement_type: string;
  value: number;
  measured_at: string;
}

export interface UserProfile {
  birthdate?: string; // YYYY-MM-DD
  sex?: "male" | "female";
}

export interface FitnessAssessment {
  id: string;
  user_id: string | null;
  date: string; // ISO date YYYY-MM-DD
  calculatedAge: number;
  sex: "male" | "female";
  testType: "overheadSquat" | "shoulderFlexibility" | "strength" | "stepTest" | "fitTest";
  
  // Optional Body Composition (kept for general historical tracking compatibility)
  weight?: number; // Stored in lbs
  height?: number; // Stored in inches
  bodyFat?: number; // percentage
  bmi?: number;
  
  // Circumferences (stored in inches, optional)
  circumferences?: {
    neck?: number;
    chest?: number;
    shoulders?: number;
    waist?: number;
    hips?: number;
    bicep?: number;
    thigh?: number;
    calf?: number;
  };
  
  // Functional Movement
  overheadSquat?: {
    feetTurnOut: boolean;
    kneesMoveInward: boolean;
    lphcForwardLean: boolean;
    lphcLowBackArches: boolean;
    armsFallForward: boolean;
  };
  
  shoulderFlexibility?: {
    leftOverlap: boolean;
    leftInches: number;
    rightOverlap: boolean;
    rightInches: number;
  };
  
  // Strength & Endurance
  strength?: {
    pushUps: number;
    wallSit: number; // seconds
    plank: number; // seconds
    sitUps: number;
  };
  
  // Cardiovascular
  stepTestPulse?: number;
  fitTestNotes?: string;
}

interface RestTimerState {
  duration: number;
  timeLeft: number;
  isRunning: boolean;
}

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
  updateSet: (setId: string, fields: Partial<Pick<SetLog, "weight" | "reps" | "set_type" | "rest_time" | "rpe">>) => void;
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
  saveAssessment: (assessment: Omit<FitnessAssessment, "id" | "user_id"> & { id?: string }) => Promise<void>;
  deleteAssessment: (assessmentId: string) => Promise<void>;
}

const WorkoutContext = createContext<WorkoutContextType | undefined>(undefined);

const GLOBAL_DEFAULT_EXERCISES: Exercise[] = [
  { id: "1", user_id: null, name: "Bench Press", category: "barbell", body_part: "chest" },
  { id: "2", user_id: null, name: "Squat", category: "barbell", body_part: "legs" },
  { id: "3", user_id: null, name: "Deadlift", category: "barbell", body_part: "legs" },
  { id: "4", user_id: null, name: "Overhead Press", category: "barbell", body_part: "shoulders" },
  { id: "5", user_id: null, name: "Bicep Curl", category: "dumbbell", body_part: "arms" },
  { id: "6", user_id: null, name: "Lat Pulldown", category: "machine", body_part: "back" },
  { id: "7", user_id: null, name: "Tricep Pushdown", category: "machine", body_part: "arms" }
];

const GLOBAL_DEFAULT_TEMPLATES: WorkoutTemplate[] = [];

const MEASUREMENT_TYPES = [
  "Weight", "Body Fat", "Caloric Intake", "Chest",
  "Biceps (L)", "Biceps (R)", "Forearms (L)", "Forearms (R)",
  "Waist", "Hips", "Thighs (L)", "Thighs (R)", "Calves (L)", "Calves (R)",
  "Shoulders", "Neck"
];

const deduplicateTemplates = (templatesList: WorkoutTemplate[]): WorkoutTemplate[] => {
  const seen = new Set<string>();
  return templatesList.filter((temp) => {
    if (!temp.id) return false;
    if (seen.has(temp.id)) return false;
    seen.add(temp.id);
    return true;
  });
};

export const WorkoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  // App settings state
  const [weightUnit, setWeightUnitState] = useState<"lbs" | "kg">("lbs");
  const [defaultRestDuration, setDefaultRestDurationState] = useState(120);
  const [hapticsEnabled, setHapticsEnabledState] = useState(true);

  // App core state
  const [activeWorkout, setActiveWorkout] = useState<WorkoutLog | null>(null);
  const [history, setHistory] = useState<WorkoutLog[]>([]);
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>(GLOBAL_DEFAULT_EXERCISES);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>(GLOBAL_DEFAULT_TEMPLATES);
  const [pinnedNotes, setPinnedNotes] = useState<Record<string, string>>({});
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [assessments, setAssessments] = useState<FitnessAssessment[]>([]);

  // Timer State
  const [restTimer, setRestTimer] = useState<RestTimerState>({
    duration: 120,
    timeLeft: 0,
    isRunning: false
  });
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Save settings helpers
  const setWeightUnit = (unit: "lbs" | "kg") => {
    setWeightUnitState(unit);
    localStorage.setItem("weightUnit", unit);
  };

  const setDefaultRestDuration = (duration: number) => {
    setDefaultRestDurationState(duration);
    localStorage.setItem("defaultRestDuration", String(duration));
    setRestTimer(prev => ({ ...prev, duration }));
  };

  const setHapticsEnabled = (enabled: boolean) => {
    setHapticsEnabledState(enabled);
    localStorage.setItem("hapticsEnabled", String(enabled));
  };

  // Load settings on client mount
  useEffect(() => {
    const loadSettings = () => {
      const savedUnit = localStorage.getItem("weightUnit") as "lbs" | "kg" | null;
      if (savedUnit) setWeightUnitState(savedUnit);

      const savedRest = localStorage.getItem("defaultRestDuration");
      if (savedRest) {
        const restVal = parseInt(savedRest);
        setDefaultRestDurationState(restVal);
        setRestTimer(prev => ({ ...prev, duration: restVal }));
      }

      const savedHaptics = localStorage.getItem("hapticsEnabled");
      if (savedHaptics !== null) setHapticsEnabledState(savedHaptics !== "false");

      const savedActive = localStorage.getItem("activeWorkout");
      if (savedActive) {
        try {
          setActiveWorkout(JSON.parse(savedActive));
        } catch (e) {
          localStorage.removeItem("activeWorkout");
        }
      }
    };
    Promise.resolve().then(loadSettings);
  }, []);

  // Persist active workout to localStorage
  useEffect(() => {
    if (activeWorkout) {
      localStorage.setItem("activeWorkout", JSON.stringify(activeWorkout));
    } else {
      localStorage.removeItem("activeWorkout");
    }
  }, [activeWorkout]);

  const loadLocalFallbackData = useCallback(() => {
    const savedMeasures = localStorage.getItem("measurements");
    if (savedMeasures) {
      setMeasurements(JSON.parse(savedMeasures));
    } else {
      setMeasurements([]);
    }

    const savedHistory = localStorage.getItem("history");
    if (savedHistory) setHistory(JSON.parse(savedHistory));

    const savedCustomEx = localStorage.getItem("custom_exercises");
    if (savedCustomEx) {
      setExercises([...GLOBAL_DEFAULT_EXERCISES, ...JSON.parse(savedCustomEx)]);
    }

    const savedCustomTemplates = localStorage.getItem("custom_templates");
    if (savedCustomTemplates) {
      try {
        const parsed = JSON.parse(savedCustomTemplates);
        if (Array.isArray(parsed)) {
          setTemplates(deduplicateTemplates([...GLOBAL_DEFAULT_TEMPLATES, ...parsed]));
        }
      } catch (e) {
        console.error("Failed to parse custom templates:", e);
        setTemplates(deduplicateTemplates(GLOBAL_DEFAULT_TEMPLATES));
      }
    }

    const savedNotes = localStorage.getItem("pinned_notes");
    if (savedNotes) setPinnedNotes(JSON.parse(savedNotes));

    const savedProfile = localStorage.getItem("profile");
    if (savedProfile) {
      setProfile(JSON.parse(savedProfile));
    } else {
      setProfile({});
    }

    const savedAssessments = localStorage.getItem("assessments");
    if (savedAssessments) {
      setAssessments(JSON.parse(savedAssessments));
    } else {
      setAssessments([]);
    }
  }, []);

  const syncUserData = useCallback(async (uid: string) => {
    try {
      // 1. Fetch global exercises from Firestore
      const globalExSnap = await getDocs(collection(db, "exercises"));
      const globalExs: Exercise[] = [];
      globalExSnap.forEach((doc) => {
        globalExs.push(doc.data() as Exercise);
      });
      const baseExercises = globalExs.length > 0 ? globalExs : GLOBAL_DEFAULT_EXERCISES;

      // 2. Fetch custom exercises
      const exSnap = await getDocs(collection(db, "users", uid, "exercises"));
      const userExs: Exercise[] = [];
      exSnap.forEach((doc) => {
        userExs.push(doc.data() as Exercise);
      });
      setExercises([...baseExercises, ...userExs]);

      // 3. Fetch templates
      const tempSnap = await getDocs(collection(db, "users", uid, "templates"));
      const userTemps: WorkoutTemplate[] = [];
      tempSnap.forEach((doc) => {
        userTemps.push(doc.data() as WorkoutTemplate);
      });
      setTemplates(deduplicateTemplates([...GLOBAL_DEFAULT_TEMPLATES, ...userTemps]));

      // 4. Fetch workout logs (history) ordered by start_time desc
      const histSnap = await getDocs(collection(db, "users", uid, "workout_logs"));
      const userHist: WorkoutLog[] = [];
      histSnap.forEach((doc) => {
        userHist.push(doc.data() as WorkoutLog);
      });
      // Sort in JS to ensure clean ordering if timestamp is ISO string
      userHist.sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime());
      setHistory(userHist);

      // 4. Fetch body measurements
      const measureSnap = await getDocs(collection(db, "users", uid, "body_measurements"));
      const userMeasures: BodyMeasurement[] = [];
      measureSnap.forEach((doc) => {
        userMeasures.push(doc.data() as BodyMeasurement);
      });
      userMeasures.sort((a, b) => new Date(b.measured_at).getTime() - new Date(a.measured_at).getTime());
      setMeasurements(userMeasures);

      // 5. Fetch pinned notes
      const notesDoc = await getDoc(doc(db, "users", uid, "pinned_notes", "main"));
      if (notesDoc.exists()) {
        setPinnedNotes(notesDoc.data() as Record<string, string>);
      } else {
        setPinnedNotes({});
      }

      // 6. Fetch user profile
      const userDoc = await getDoc(doc(db, "users", uid));
      if (userDoc.exists()) {
        const profileData = userDoc.data() as UserProfile;
        setProfile(profileData);
        localStorage.setItem("profile", JSON.stringify(profileData));
      } else {
        setProfile({});
        localStorage.setItem("profile", JSON.stringify({}));
      }

      // 7. Fetch fitness assessments
      const assessSnap = await getDocs(collection(db, "users", uid, "assessments"));
      const userAssessments: FitnessAssessment[] = [];
      assessSnap.forEach((doc) => {
        userAssessments.push(doc.data() as FitnessAssessment);
      });
      userAssessments.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setAssessments(userAssessments);
      localStorage.setItem("assessments", JSON.stringify(userAssessments));
    } catch (error) {
      console.error("Firestore loading error, falling back to local cache:", error);
      loadLocalFallbackData();
    }
  }, [loadLocalFallbackData]);

  // Auth State Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setLoadingAuth(false);

      if (currentUser) {
        // Fetch user data from Firebase Firestore
        await syncUserData(currentUser.uid);
      } else {
        // Reset to defaults/offline local data
        setExercises(GLOBAL_DEFAULT_EXERCISES);
        setTemplates(GLOBAL_DEFAULT_TEMPLATES);
        setHistory([]);
        setPinnedNotes({});
        setProfile(null);
        setAssessments([]);
        loadLocalFallbackData();
      }
    });

    return () => unsubscribe();
  }, [syncUserData, loadLocalFallbackData]);

  // Timer Handlers
  const startRestTimer = (customDuration?: number) => {
    stopRestTimer();
    const durationVal = customDuration !== undefined ? customDuration : defaultRestDuration;

    setRestTimer(prev => ({
      ...prev,
      timeLeft: durationVal,
      isRunning: true
    }));

    timerIntervalRef.current = setInterval(() => {
      setRestTimer((prev) => {
        if (prev.timeLeft > 1) {
          return { ...prev, timeLeft: prev.timeLeft - 1 };
        } else {
          stopRestTimer();
          // Trigger Haptic feedback/Sound
          if (hapticsEnabled) {
            try {
              navigator.vibrate?.([200, 100, 200]);
            } catch (e) { }
          }
          return { ...prev, timeLeft: 0, isRunning: false };
        }
      });
    }, 1000);
  };

  const stopRestTimer = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setRestTimer(prev => ({ ...prev, timeLeft: 0, isRunning: false }));
  };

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
      exercise_notes: []
    });
    stopRestTimer();
  };

  const startWorkoutFromTemplate = (template: WorkoutTemplate) => {
    const newWorkout: WorkoutLog = {
      id: crypto.randomUUID(),
      routine_id: template.id,
      start_time: new Date().toISOString(),
      end_time: null,
      sets: [],
      notes: template.notes || "",
      exercise_notes: []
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
          rest_time: set.rest_time || defaultRestDuration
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
      rest_time: defaultRestDuration
    };

    setActiveWorkout(prev => {
      if (!prev) return null;
      return {
        ...prev,
        sets: [...prev.sets, newSet]
      };
    });
  };

  const removeSet = (setId: string) => {
    if (!activeWorkout) return;

    setActiveWorkout((prev) => {
      if (!prev) return null;
      const targetIndex = prev.sets.findIndex(s => s.id === setId);
      if (targetIndex === -1) return prev;

      const removedSet = prev.sets[targetIndex];
      const updatedSets = prev.sets.filter(s => s.id !== setId);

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
            // Trigger rest timer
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

  const updateSet = (setId: string, fields: Partial<Pick<SetLog, "weight" | "reps" | "set_type" | "rest_time" | "rpe">>) => {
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

  const finishWorkout = async () => {
    if (!activeWorkout) return;

    const endTimeVal = new Date().toISOString();
    const completedWorkout: WorkoutLog = {
      ...activeWorkout,
      end_time: endTimeVal
    };

    // Update state locally
    setHistory(prev => [completedWorkout, ...prev]);
    setActiveWorkout(null);
    stopRestTimer();

    if (user) {
      try {
        // Sync to cloud Firestore
        await setDoc(doc(db, "users", user.uid, "workout_logs", completedWorkout.id), completedWorkout);
      } catch (err) {
        console.error("Failed to sync finished workout to cloud:", err);
      }
    } else {
      // Sync locally
      const savedHistory = localStorage.getItem("history");
      const currentHist = savedHistory ? JSON.parse(savedHistory) : [];
      localStorage.setItem("history", JSON.stringify([completedWorkout, ...currentHist]));
    }
  };

  const deleteHistoryWorkout = async (workoutId: string) => {
    setHistory(prev => prev.filter(w => w.id !== workoutId));

    if (user) {
      try {
        await deleteDoc(doc(db, "users", user.uid, "workout_logs", workoutId));
      } catch (err) {
        console.error("Failed to delete workout log from cloud:", err);
      }
    } else {
      const savedHistory = localStorage.getItem("history");
      if (savedHistory) {
        const list = JSON.parse(savedHistory) as WorkoutLog[];
        localStorage.setItem("history", JSON.stringify(list.filter(w => w.id !== workoutId)));
      }
    }
  };

  // Notes
  const setWorkoutNote = (note: string) => {
    if (!activeWorkout) return;
    setActiveWorkout(prev => prev ? { ...prev, notes: note } : null);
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

  const savePinnedNote = async (exerciseId: string, note: string) => {
    const updated = { ...pinnedNotes, [exerciseId]: note };
    setPinnedNotes(updated);

    if (user) {
      try {
        await setDoc(doc(db, "users", user.uid, "pinned_notes", "main"), updated);
      } catch (err) {
        console.error("Failed to sync pinned note:", err);
      }
    } else {
      localStorage.setItem("pinned_notes", JSON.stringify(updated));
    }
  };

  // Custom Exercise Creation
  const createCustomExercise = async (name: string, category: string, bodyPart: string) => {
    const newEx: Exercise = {
      id: crypto.randomUUID(),
      user_id: user ? user.uid : null,
      name,
      category,
      body_part: bodyPart
    };

    setExercises(prev => [...prev, newEx]);

    if (user) {
      try {
        await setDoc(doc(db, "users", user.uid, "exercises", newEx.id), newEx);
      } catch (err) {
        console.error("Failed to sync custom exercise:", err);
      }
    } else {
      const savedEx = localStorage.getItem("custom_exercises");
      const list = savedEx ? JSON.parse(savedEx) : [];
      localStorage.setItem("custom_exercises", JSON.stringify([...list, newEx]));
    }
  };

  // Custom Templates Creation
  const createOrUpdateTemplate = async (template: Omit<WorkoutTemplate, "user_id">) => {
    const fullTemplate: WorkoutTemplate = {
      ...template,
      user_id: user ? user.uid : null
    };

    setTemplates((prev) => {
      const filtered = prev.filter(t => t.id !== fullTemplate.id);
      return deduplicateTemplates([...filtered, fullTemplate]);
    });

    if (user) {
      try {
        await setDoc(doc(db, "users", user.uid, "templates", fullTemplate.id), fullTemplate);
      } catch (err) {
        console.error("Failed to sync template:", err);
      }
    } else {
      const savedTemps = localStorage.getItem("custom_templates");
      const list = savedTemps ? JSON.parse(savedTemps) : [];
      const filtered = list.filter((t: WorkoutTemplate) => t.id !== fullTemplate.id);
      filtered.push(fullTemplate);
      localStorage.setItem("custom_templates", JSON.stringify(deduplicateTemplates(filtered)));
    }
  };

  const deleteTemplate = async (templateId: string) => {
    setTemplates(prev => prev.filter(t => t.id !== templateId));

    if (user) {
      try {
        await deleteDoc(doc(db, "users", user.uid, "templates", templateId));
      } catch (err) {
        console.error("Failed to delete template from cloud:", err);
      }
    } else {
      const savedTemps = localStorage.getItem("custom_templates");
      if (savedTemps) {
        const list = JSON.parse(savedTemps) as WorkoutTemplate[];
        localStorage.setItem("custom_templates", JSON.stringify(list.filter(t => t.id !== templateId)));
      }
    }
  };

  // Body Measurements Tracker
  const addMeasurement = async (type: string, value: number) => {
    const newMeasure: BodyMeasurement = {
      id: crypto.randomUUID(),
      user_id: user ? user.uid : null,
      measurement_type: type,
      value,
      measured_at: new Date().toISOString()
    };

    setMeasurements(prev => [newMeasure, ...prev]);

    if (user) {
      try {
        await setDoc(doc(db, "users", user.uid, "body_measurements", newMeasure.id), newMeasure);
      } catch (err) {
        console.error("Failed to sync measurement to cloud:", err);
      }
    } else {
      const savedMeasures = localStorage.getItem("measurements");
      const list = savedMeasures ? JSON.parse(savedMeasures) : [];
      localStorage.setItem("measurements", JSON.stringify([newMeasure, ...list]));
    }
  };

  const deleteMeasurement = async (id: string) => {
    if (user) {
      try {
        await deleteDoc(doc(db, "users", user.uid, "body_measurements", id));
        setMeasurements((prev) => prev.filter((m) => m.id !== id));
      } catch (error) {
        console.error("Failed to delete measurement:", error);
      }
    } else {
      const savedMeasures = localStorage.getItem("measurements");
      if (savedMeasures) {
        const list = JSON.parse(savedMeasures) as BodyMeasurement[];
        localStorage.setItem("measurements", JSON.stringify(list.filter(m => m.id !== id)));
      }
    }
  };

  const updateProfile = async (newProfile: UserProfile) => {
    setProfile(newProfile);
    localStorage.setItem("profile", JSON.stringify(newProfile));
    if (user) {
      try {
        await setDoc(doc(db, "users", user.uid), newProfile, { merge: true });
      } catch (error) {
        console.error("Failed to update profile in firestore:", error);
      }
    }
  };

  const saveAssessment = async (assessmentData: Omit<FitnessAssessment, "id" | "user_id"> & { id?: string }) => {
    const id = assessmentData.id || Math.random().toString(36).substring(2, 9);
    const newAssessment: FitnessAssessment = {
      ...assessmentData,
      id,
      user_id: user ? user.uid : null
    };

    setAssessments(prev => {
      const filtered = prev.filter(a => a.id !== id);
      const updated = [...filtered, newAssessment];
      updated.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      localStorage.setItem("assessments", JSON.stringify(updated));
      return updated;
    });

    if (user) {
      try {
        await setDoc(doc(db, "users", user.uid, "assessments", id), newAssessment);
      } catch (error) {
        console.error("Failed to save assessment to firestore:", error);
      }
    }
  };

  const deleteAssessment = async (id: string) => {
    setAssessments(prev => {
      const updated = prev.filter(a => a.id !== id);
      localStorage.setItem("assessments", JSON.stringify(updated));
      return updated;
    });

    if (user) {
      try {
        await deleteDoc(doc(db, "users", user.uid, "assessments", id));
      } catch (error) {
        console.error("Failed to delete assessment from firestore:", error);
      }
    }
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
        deleteAssessment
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
