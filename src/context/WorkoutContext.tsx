"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  collection, doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc,
  query, orderBy, limit
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  SyncStatus,
  addToSyncQueue,
  processSyncQueue,
  getPendingSyncCount,
} from "@/lib/syncQueue";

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

  // Offline & Sync
  isOnline: boolean;
  syncStatus: SyncStatus;
  pendingSyncCount: number;
  triggerSync: () => Promise<void>;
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

  // Offline & Sync state
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("synced");
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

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

  // Load settings and offline queue on client mount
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

      if (typeof navigator !== "undefined") {
        const online = navigator.onLine;
        setIsOnline(online);
        const count = getPendingSyncCount();
        setPendingSyncCount(count);
        if (!online) {
          setSyncStatus("offline");
        } else if (count > 0) {
          setSyncStatus("pending");
        } else {
          setSyncStatus("synced");
        }
      }
    };
    Promise.resolve().then(loadSettings);
  }, []);

  // Persist active workout to localStorage immediately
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
      try {
        setMeasurements(JSON.parse(savedMeasures));
      } catch (e) {
        setMeasurements([]);
      }
    } else {
      setMeasurements([]);
    }

    const savedHistory = localStorage.getItem("history");
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        setHistory([]);
      }
    } else {
      setHistory([]);
    }

    const savedCustomEx = localStorage.getItem("custom_exercises");
    if (savedCustomEx) {
      try {
        setExercises([...GLOBAL_DEFAULT_EXERCISES, ...JSON.parse(savedCustomEx)]);
      } catch (e) {
        setExercises(GLOBAL_DEFAULT_EXERCISES);
      }
    } else {
      setExercises(GLOBAL_DEFAULT_EXERCISES);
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
    } else {
      setTemplates(deduplicateTemplates(GLOBAL_DEFAULT_TEMPLATES));
    }

    const savedNotes = localStorage.getItem("pinned_notes");
    if (savedNotes) {
      try {
        setPinnedNotes(JSON.parse(savedNotes));
      } catch (e) {
        setPinnedNotes({});
      }
    } else {
      setPinnedNotes({});
    }

    const savedProfile = localStorage.getItem("profile");
    if (savedProfile) {
      try {
        setProfile(JSON.parse(savedProfile));
      } catch (e) {
        setProfile({});
      }
    } else {
      setProfile({});
    }

    const savedAssessments = localStorage.getItem("assessments");
    if (savedAssessments) {
      try {
        setAssessments(JSON.parse(savedAssessments));
      } catch (e) {
        setAssessments([]);
      }
    } else {
      setAssessments([]);
    }
  }, []);

  const syncUserData = useCallback(async (uid: string) => {
    try {
      setSyncStatus("syncing");

      // 0. Drain any pending offline queue items first
      await processSyncQueue(uid);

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

      // Merge local custom exercises if any were created offline/guest
      const savedCustomEx = localStorage.getItem("custom_exercises");
      if (savedCustomEx) {
        try {
          const localExs: Exercise[] = JSON.parse(savedCustomEx);
          for (const lex of localExs) {
            if (!userExs.some(ue => ue.id === lex.id)) {
              const mergedEx = { ...lex, user_id: uid };
              userExs.push(mergedEx);
              await setDoc(doc(db, "users", uid, "exercises", lex.id), mergedEx);
            }
          }
        } catch (e) {
          console.error("Error migrating local custom exercises:", e);
        }
      }
      setExercises([...baseExercises, ...userExs]);
      localStorage.setItem("custom_exercises", JSON.stringify(userExs));

      // 3. Fetch templates
      const tempSnap = await getDocs(collection(db, "users", uid, "templates"));
      const userTemps: WorkoutTemplate[] = [];
      tempSnap.forEach((doc) => {
        userTemps.push(doc.data() as WorkoutTemplate);
      });

      // Merge local custom templates if any were created offline/guest
      const savedCustomTemplates = localStorage.getItem("custom_templates");
      if (savedCustomTemplates) {
        try {
          const localTemps: WorkoutTemplate[] = JSON.parse(savedCustomTemplates);
          for (const ltemp of localTemps) {
            if (!userTemps.some(ut => ut.id === ltemp.id)) {
              const mergedTemp = { ...ltemp, user_id: uid };
              userTemps.push(mergedTemp);
              await setDoc(doc(db, "users", uid, "templates", ltemp.id), mergedTemp);
            }
          }
        } catch (e) {
          console.error("Error migrating local templates:", e);
        }
      }
      const dedupedTemps = deduplicateTemplates([...GLOBAL_DEFAULT_TEMPLATES, ...userTemps]);
      setTemplates(dedupedTemps);
      localStorage.setItem("custom_templates", JSON.stringify(userTemps));

      // 4. Fetch workout logs (history) ordered by start_time desc
      const histSnap = await getDocs(collection(db, "users", uid, "workout_logs"));
      const userHist: WorkoutLog[] = [];
      histSnap.forEach((doc) => {
        userHist.push(doc.data() as WorkoutLog);
      });

      // Merge local history if any workouts were logged offline/guest
      const savedHistory = localStorage.getItem("history");
      if (savedHistory) {
        try {
          const localHist: WorkoutLog[] = JSON.parse(savedHistory);
          for (const lhist of localHist) {
            if (!userHist.some(uh => uh.id === lhist.id)) {
              userHist.push(lhist);
              await setDoc(doc(db, "users", uid, "workout_logs", lhist.id), lhist);
            }
          }
        } catch (e) {
          console.error("Error migrating local history:", e);
        }
      }
      userHist.sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime());
      setHistory(userHist);
      localStorage.setItem("history", JSON.stringify(userHist));

      // 5. Fetch body measurements
      const measureSnap = await getDocs(collection(db, "users", uid, "body_measurements"));
      const userMeasures: BodyMeasurement[] = [];
      measureSnap.forEach((doc) => {
        userMeasures.push(doc.data() as BodyMeasurement);
      });

      // Merge local measurements
      const savedMeasures = localStorage.getItem("measurements");
      if (savedMeasures) {
        try {
          const localMeasures: BodyMeasurement[] = JSON.parse(savedMeasures);
          for (const lm of localMeasures) {
            if (!userMeasures.some(um => um.id === lm.id)) {
              const mergedM = { ...lm, user_id: uid };
              userMeasures.push(mergedM);
              await setDoc(doc(db, "users", uid, "body_measurements", lm.id), mergedM);
            }
          }
        } catch (e) {
          console.error("Error migrating local measurements:", e);
        }
      }
      userMeasures.sort((a, b) => new Date(b.measured_at).getTime() - new Date(a.measured_at).getTime());
      setMeasurements(userMeasures);
      localStorage.setItem("measurements", JSON.stringify(userMeasures));

      // 6. Fetch pinned notes
      const notesDoc = await getDoc(doc(db, "users", uid, "pinned_notes", "main"));
      let mergedNotes: Record<string, string> = {};
      if (notesDoc.exists()) {
        mergedNotes = notesDoc.data() as Record<string, string>;
      }
      const savedNotes = localStorage.getItem("pinned_notes");
      if (savedNotes) {
        try {
          const localNotes = JSON.parse(savedNotes);
          mergedNotes = { ...localNotes, ...mergedNotes };
        } catch (e) {}
      }
      setPinnedNotes(mergedNotes);
      localStorage.setItem("pinned_notes", JSON.stringify(mergedNotes));

      // 7. Fetch user profile
      const userDoc = await getDoc(doc(db, "users", uid));
      let profileData: UserProfile = {};
      if (userDoc.exists()) {
        profileData = userDoc.data() as UserProfile;
      }
      const savedProfile = localStorage.getItem("profile");
      if (savedProfile) {
        try {
          const localProfile = JSON.parse(savedProfile);
          profileData = { ...localProfile, ...profileData };
        } catch (e) {}
      }
      setProfile(profileData);
      localStorage.setItem("profile", JSON.stringify(profileData));

      // 8. Fetch fitness assessments
      const assessSnap = await getDocs(collection(db, "users", uid, "assessments"));
      const userAssessments: FitnessAssessment[] = [];
      assessSnap.forEach((doc) => {
        userAssessments.push(doc.data() as FitnessAssessment);
      });

      const savedAssessments = localStorage.getItem("assessments");
      if (savedAssessments) {
        try {
          const localAssessments: FitnessAssessment[] = JSON.parse(savedAssessments);
          for (const la of localAssessments) {
            if (!userAssessments.some(ua => ua.id === la.id)) {
              const mergedA = { ...la, user_id: uid };
              userAssessments.push(mergedA);
              await setDoc(doc(db, "users", uid, "assessments", la.id), mergedA);
            }
          }
        } catch (e) {
          console.error("Error migrating local assessments:", e);
        }
      }
      userAssessments.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setAssessments(userAssessments);
      localStorage.setItem("assessments", JSON.stringify(userAssessments));

      const count = getPendingSyncCount();
      setPendingSyncCount(count);
      setSyncStatus(count === 0 ? "synced" : "pending");
    } catch (error) {
      console.warn("Firestore loading error, falling back to local cache:", error);
      loadLocalFallbackData();
      const count = getPendingSyncCount();
      setPendingSyncCount(count);
      setSyncStatus(navigator.onLine ? (count > 0 ? "pending" : "synced") : "offline");
    }
  }, [loadLocalFallbackData]);

  // Auth State Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setLoadingAuth(false);

      if (currentUser) {
        // Fetch and merge user data with local cache
        await syncUserData(currentUser.uid);
      } else {
        // Load local offline data
        loadLocalFallbackData();
        const count = getPendingSyncCount();
        setPendingSyncCount(count);
        setSyncStatus(navigator.onLine ? "synced" : "offline");
      }
    });

    return () => unsubscribe();
  }, [syncUserData, loadLocalFallbackData]);

  // Online / Offline Connectivity & Auto-Sync Listener
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      if (user) {
        setSyncStatus("syncing");
        await processSyncQueue(user.uid);
        await syncUserData(user.uid);
      } else {
        setSyncStatus("synced");
      }
      setPendingSyncCount(getPendingSyncCount());
    };

    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus("offline");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [user, syncUserData]);

  // Manual Trigger Sync
  const triggerSync = async () => {
    if (!navigator.onLine) {
      setSyncStatus("offline");
      return;
    }
    if (user) {
      setSyncStatus("syncing");
      await processSyncQueue(user.uid);
      await syncUserData(user.uid);
      const count = getPendingSyncCount();
      setPendingSyncCount(count);
      setSyncStatus(count === 0 ? "synced" : "pending");
    }
  };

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

    // 1. Update state locally
    const updatedHistory = [completedWorkout, ...history];
    setHistory(updatedHistory);
    setActiveWorkout(null);
    stopRestTimer();

    // 2. Persist locally to localStorage immediately
    localStorage.setItem("history", JSON.stringify(updatedHistory));

    // 3. Sync to cloud or queue offline
    if (user) {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          setSyncStatus("syncing");
          await setDoc(doc(db, "users", user.uid, "workout_logs", completedWorkout.id), completedWorkout);
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (err) {
          console.warn("Direct cloud sync failed, queueing workout for background sync:", err);
          addToSyncQueue({
            collection: "workout_logs",
            docId: completedWorkout.id,
            action: "set",
            data: completedWorkout,
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "workout_logs",
          docId: completedWorkout.id,
          action: "set",
          data: completedWorkout,
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
      }
    }
  };

  const deleteHistoryWorkout = async (workoutId: string) => {
    const updated = history.filter(w => w.id !== workoutId);
    setHistory(updated);
    localStorage.setItem("history", JSON.stringify(updated));

    if (user) {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await deleteDoc(doc(db, "users", user.uid, "workout_logs", workoutId));
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (err) {
          addToSyncQueue({
            collection: "workout_logs",
            docId: workoutId,
            action: "delete",
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "workout_logs",
          docId: workoutId,
          action: "delete",
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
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
    localStorage.setItem("pinned_notes", JSON.stringify(updated));

    if (user) {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid, "pinned_notes", "main"), updated);
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (err) {
          addToSyncQueue({
            collection: "pinned_notes",
            docId: "main",
            action: "set",
            data: updated,
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "pinned_notes",
          docId: "main",
          action: "set",
          data: updated,
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
      }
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

    const savedEx = localStorage.getItem("custom_exercises");
    const list = savedEx ? JSON.parse(savedEx) : [];
    localStorage.setItem("custom_exercises", JSON.stringify([...list, newEx]));

    if (user) {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid, "exercises", newEx.id), newEx);
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (err) {
          addToSyncQueue({
            collection: "exercises",
            docId: newEx.id,
            action: "set",
            data: newEx,
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "exercises",
          docId: newEx.id,
          action: "set",
          data: newEx,
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
      }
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

    const savedTemps = localStorage.getItem("custom_templates");
    const list = savedTemps ? JSON.parse(savedTemps) : [];
    const filtered = list.filter((t: WorkoutTemplate) => t.id !== fullTemplate.id);
    filtered.push(fullTemplate);
    localStorage.setItem("custom_templates", JSON.stringify(deduplicateTemplates(filtered)));

    if (user) {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid, "templates", fullTemplate.id), fullTemplate);
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (err) {
          addToSyncQueue({
            collection: "templates",
            docId: fullTemplate.id,
            action: "set",
            data: fullTemplate,
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "templates",
          docId: fullTemplate.id,
          action: "set",
          data: fullTemplate,
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
      }
    }
  };

  const deleteTemplate = async (templateId: string) => {
    setTemplates(prev => prev.filter(t => t.id !== templateId));

    const savedTemps = localStorage.getItem("custom_templates");
    if (savedTemps) {
      const list = JSON.parse(savedTemps) as WorkoutTemplate[];
      localStorage.setItem("custom_templates", JSON.stringify(list.filter(t => t.id !== templateId)));
    }

    if (user) {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await deleteDoc(doc(db, "users", user.uid, "templates", templateId));
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (err) {
          addToSyncQueue({
            collection: "templates",
            docId: templateId,
            action: "delete",
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "templates",
          docId: templateId,
          action: "delete",
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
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

    const savedMeasures = localStorage.getItem("measurements");
    const list = savedMeasures ? JSON.parse(savedMeasures) : [];
    localStorage.setItem("measurements", JSON.stringify([newMeasure, ...list]));

    if (user) {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid, "body_measurements", newMeasure.id), newMeasure);
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (err) {
          addToSyncQueue({
            collection: "body_measurements",
            docId: newMeasure.id,
            action: "set",
            data: newMeasure,
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "body_measurements",
          docId: newMeasure.id,
          action: "set",
          data: newMeasure,
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
      }
    }
  };

  const deleteMeasurement = async (id: string) => {
    setMeasurements((prev) => prev.filter((m) => m.id !== id));

    const savedMeasures = localStorage.getItem("measurements");
    if (savedMeasures) {
      const list = JSON.parse(savedMeasures) as BodyMeasurement[];
      localStorage.setItem("measurements", JSON.stringify(list.filter(m => m.id !== id)));
    }

    if (user) {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await deleteDoc(doc(db, "users", user.uid, "body_measurements", id));
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (error) {
          addToSyncQueue({
            collection: "body_measurements",
            docId: id,
            action: "delete",
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "body_measurements",
          docId: id,
          action: "delete",
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
      }
    }
  };

  const updateProfile = async (newProfile: UserProfile) => {
    setProfile(newProfile);
    localStorage.setItem("profile", JSON.stringify(newProfile));

    if (user) {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid), newProfile, { merge: true });
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (error) {
          addToSyncQueue({
            collection: "users",
            docId: user.uid,
            action: "set",
            data: newProfile,
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "users",
          docId: user.uid,
          action: "set",
          data: newProfile,
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
      }
    }
  };

  const saveAssessment = async (assessmentData: Omit<FitnessAssessment, "id" | "user_id"> & { id?: string }) => {
    const id = assessmentData.id || crypto.randomUUID();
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
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await setDoc(doc(db, "users", user.uid, "assessments", id), newAssessment);
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (error) {
          addToSyncQueue({
            collection: "assessments",
            docId: id,
            action: "set",
            data: newAssessment,
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "assessments",
          docId: id,
          action: "set",
          data: newAssessment,
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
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
      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await deleteDoc(doc(db, "users", user.uid, "assessments", id));
          const count = getPendingSyncCount();
          setPendingSyncCount(count);
          setSyncStatus(count === 0 ? "synced" : "pending");
        } catch (error) {
          addToSyncQueue({
            collection: "assessments",
            docId: id,
            action: "delete",
          });
          setPendingSyncCount(getPendingSyncCount());
          setSyncStatus("pending");
        }
      } else {
        addToSyncQueue({
          collection: "assessments",
          docId: id,
          action: "delete",
        });
        setPendingSyncCount(getPendingSyncCount());
        setSyncStatus("offline");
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
        deleteAssessment,
        isOnline,
        syncStatus,
        pendingSyncCount,
        triggerSync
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
