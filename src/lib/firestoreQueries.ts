"use client";

import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { processSyncQueue } from "@/lib/syncQueue";
import {
  BodyMeasurement,
  Exercise,
  FitnessAssessment,
  UserProfile,
  WorkoutLog,
  WorkoutTemplate,
} from "@/types/workout";

export const GLOBAL_DEFAULT_EXERCISES: Exercise[] = [
  { id: "1", user_id: null, name: "Bench Press", category: "barbell", body_part: "chest" },
  { id: "2", user_id: null, name: "Squat", category: "barbell", body_part: "legs" },
  { id: "3", user_id: null, name: "Deadlift", category: "barbell", body_part: "legs" },
  { id: "4", user_id: null, name: "Overhead Press", category: "barbell", body_part: "shoulders" },
  { id: "5", user_id: null, name: "Bicep Curl", category: "dumbbell", body_part: "arms" },
  { id: "6", user_id: null, name: "Lat Pulldown", category: "machine", body_part: "back" },
  { id: "7", user_id: null, name: "Tricep Pushdown", category: "machine", body_part: "arms" },
];

export const GLOBAL_DEFAULT_TEMPLATES: WorkoutTemplate[] = [];

export const LAST_UID_STORAGE_KEY = "liftlog_last_uid";

export const deduplicateTemplates = (templatesList: WorkoutTemplate[]): WorkoutTemplate[] => {
  const seen = new Set<string>();
  return templatesList.filter((temp) => {
    if (!temp.id) return false;
    if (seen.has(temp.id)) return false;
    seen.add(temp.id);
    return true;
  });
};

export const workoutKeys = {
  all: ["liftlog"] as const,
  scope: (uid: string) => [...workoutKeys.all, uid] as const,
  exercises: (uid: string) => [...workoutKeys.scope(uid), "exercises"] as const,
  templates: (uid: string) => [...workoutKeys.scope(uid), "templates"] as const,
  history: (uid: string) => [...workoutKeys.scope(uid), "history"] as const,
  measurements: (uid: string) => [...workoutKeys.scope(uid), "measurements"] as const,
  pinnedNotes: (uid: string) => [...workoutKeys.scope(uid), "pinnedNotes"] as const,
  profile: (uid: string) => [...workoutKeys.scope(uid), "profile"] as const,
  assessments: (uid: string) => [...workoutKeys.scope(uid), "assessments"] as const,
};

// Local storage read helpers for instant local-first hydration
const safeReadJSON = <T,>(key: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

export const readLocalExercises = (): Exercise[] => {
  const savedGlobal = safeReadJSON<Exercise[] | null>("global_exercises", null);
  const baseExercises =
    savedGlobal && Array.isArray(savedGlobal) && savedGlobal.length > 0
      ? savedGlobal
      : GLOBAL_DEFAULT_EXERCISES;
  const savedCustom = safeReadJSON<Exercise[]>("custom_exercises", []);
  const customList = Array.isArray(savedCustom) ? savedCustom : [];
  const seen = new Set<string>();
  return [...baseExercises, ...customList].filter((ex) => {
    if (!ex?.id || seen.has(ex.id)) return false;
    seen.add(ex.id);
    return true;
  });
};

export const readLocalTemplates = (): WorkoutTemplate[] => {
  const saved = safeReadJSON<WorkoutTemplate[]>("custom_templates", []);
  return deduplicateTemplates([
    ...GLOBAL_DEFAULT_TEMPLATES,
    ...(Array.isArray(saved) ? saved : []),
  ]);
};

export const readLocalHistory = (): WorkoutLog[] => {
  const saved = safeReadJSON<WorkoutLog[]>("history", []);
  return Array.isArray(saved) ? saved : [];
};

export const readLocalMeasurements = (): BodyMeasurement[] => {
  const saved = safeReadJSON<BodyMeasurement[]>("measurements", []);
  return Array.isArray(saved) ? saved : [];
};

export const readLocalPinnedNotes = (): Record<string, string> => {
  const saved = safeReadJSON<Record<string, string>>("pinned_notes", {});
  return saved && typeof saved === "object" ? saved : {};
};

export const readLocalProfile = (): UserProfile => {
  const saved = safeReadJSON<UserProfile>("profile", {});
  return saved && typeof saved === "object" ? saved : {};
};

export const readLocalAssessments = (): FitnessAssessment[] => {
  const saved = safeReadJSON<FitnessAssessment[]>("assessments", []);
  return Array.isArray(saved) ? saved : [];
};

// Deduplicate concurrent sync-queue drains when all 7 queries fire in parallel
const inflightDrainByUid = new Map<string, Promise<{ success: number; failed: number }>>();

export const ensureSyncQueueDrained = (uid: string) => {
  const existing = inflightDrainByUid.get(uid);
  if (existing) return existing;

  const promise = processSyncQueue(uid).finally(() => {
    inflightDrainByUid.delete(uid);
  });
  inflightDrainByUid.set(uid, promise);
  return promise;
};

// Firestore fetchers (run in parallel via TanStack Query in the background)

export const fetchGlobalExercisesFromFirestore = async (): Promise<Exercise[]> => {
  const globalExSnap = await getDocs(collection(db, "exercises"));
  const globalExs: Exercise[] = [];
  globalExSnap.forEach((d) => globalExs.push(d.data() as Exercise));
  const baseExercises = globalExs.length > 0 ? globalExs : GLOBAL_DEFAULT_EXERCISES;

  const localCustom = safeReadJSON<Exercise[]>("custom_exercises", []);
  const customList = Array.isArray(localCustom) ? localCustom : [];

  if (typeof window !== "undefined") {
    localStorage.setItem("global_exercises", JSON.stringify(baseExercises));
  }

  const seen = new Set<string>();
  return [...baseExercises, ...customList].filter((ex) => {
    if (!ex?.id || seen.has(ex.id)) return false;
    seen.add(ex.id);
    return true;
  });
};

export const fetchExercisesFromFirestore = async (uid: string): Promise<Exercise[]> => {
  await ensureSyncQueueDrained(uid);

  const [globalExSnap, exSnap] = await Promise.all([
    getDocs(collection(db, "exercises")),
    getDocs(collection(db, "users", uid, "exercises")),
  ]);

  const globalExs: Exercise[] = [];
  globalExSnap.forEach((d) => globalExs.push(d.data() as Exercise));
  const baseExercises = globalExs.length > 0 ? globalExs : GLOBAL_DEFAULT_EXERCISES;

  const userExs: Exercise[] = [];
  exSnap.forEach((d) => userExs.push(d.data() as Exercise));

  // Merge any guest/offline custom exercises
  const localExs = safeReadJSON<Exercise[]>("custom_exercises", []);
  if (Array.isArray(localExs)) {
    for (const lex of localExs) {
      if (!userExs.some((ue) => ue.id === lex.id)) {
        const mergedEx = { ...lex, user_id: uid };
        userExs.push(mergedEx);
        await setDoc(doc(db, "users", uid, "exercises", lex.id), mergedEx);
      }
    }
  }

  if (typeof window !== "undefined") {
    localStorage.setItem("global_exercises", JSON.stringify(baseExercises));
    localStorage.setItem("custom_exercises", JSON.stringify(userExs));
  }

  const seen = new Set<string>();
  return [...baseExercises, ...userExs].filter((ex) => {
    if (!ex?.id || seen.has(ex.id)) return false;
    seen.add(ex.id);
    return true;
  });
};

export const fetchTemplatesFromFirestore = async (uid: string): Promise<WorkoutTemplate[]> => {
  await ensureSyncQueueDrained(uid);

  const tempSnap = await getDocs(collection(db, "users", uid, "templates"));
  const userTemps: WorkoutTemplate[] = [];
  tempSnap.forEach((d) => userTemps.push(d.data() as WorkoutTemplate));

  const localTemps = safeReadJSON<WorkoutTemplate[]>("custom_templates", []);
  if (Array.isArray(localTemps)) {
    for (const ltemp of localTemps) {
      if (!userTemps.some((ut) => ut.id === ltemp.id)) {
        const mergedTemp = { ...ltemp, user_id: uid };
        userTemps.push(mergedTemp);
        await setDoc(doc(db, "users", uid, "templates", ltemp.id), mergedTemp);
      }
    }
  }

  const dedupedTemps = deduplicateTemplates([...GLOBAL_DEFAULT_TEMPLATES, ...userTemps]);
  if (typeof window !== "undefined") {
    localStorage.setItem("custom_templates", JSON.stringify(userTemps));
  }
  return dedupedTemps;
};

export const fetchHistoryFromFirestore = async (uid: string): Promise<WorkoutLog[]> => {
  await ensureSyncQueueDrained(uid);

  const histSnap = await getDocs(collection(db, "users", uid, "workout_logs"));
  const userHist: WorkoutLog[] = [];
  histSnap.forEach((d) => userHist.push(d.data() as WorkoutLog));

  const localHist = safeReadJSON<WorkoutLog[]>("history", []);
  if (Array.isArray(localHist)) {
    for (const lhist of localHist) {
      if (!userHist.some((uh) => uh.id === lhist.id)) {
        userHist.push(lhist);
        await setDoc(doc(db, "users", uid, "workout_logs", lhist.id), lhist);
      }
    }
  }

  userHist.sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime());
  if (typeof window !== "undefined") {
    localStorage.setItem("history", JSON.stringify(userHist));
  }
  return userHist;
};

export const fetchMeasurementsFromFirestore = async (uid: string): Promise<BodyMeasurement[]> => {
  await ensureSyncQueueDrained(uid);

  const measureSnap = await getDocs(collection(db, "users", uid, "body_measurements"));
  const userMeasures: BodyMeasurement[] = [];
  measureSnap.forEach((d) => userMeasures.push(d.data() as BodyMeasurement));

  const localMeasures = safeReadJSON<BodyMeasurement[]>("measurements", []);
  if (Array.isArray(localMeasures)) {
    for (const lm of localMeasures) {
      if (!userMeasures.some((um) => um.id === lm.id)) {
        const mergedM = { ...lm, user_id: uid };
        userMeasures.push(mergedM);
        await setDoc(doc(db, "users", uid, "body_measurements", lm.id), mergedM);
      }
    }
  }

  userMeasures.sort((a, b) => new Date(b.measured_at).getTime() - new Date(a.measured_at).getTime());
  if (typeof window !== "undefined") {
    localStorage.setItem("measurements", JSON.stringify(userMeasures));
  }
  return userMeasures;
};

export const fetchPinnedNotesFromFirestore = async (
  uid: string
): Promise<Record<string, string>> => {
  await ensureSyncQueueDrained(uid);

  const notesDoc = await getDoc(doc(db, "users", uid, "pinned_notes", "main"));
  let mergedNotes: Record<string, string> = {};
  if (notesDoc.exists()) {
    mergedNotes = notesDoc.data() as Record<string, string>;
  }

  const localNotes = safeReadJSON<Record<string, string>>("pinned_notes", {});
  mergedNotes = { ...localNotes, ...mergedNotes };

  if (typeof window !== "undefined") {
    localStorage.setItem("pinned_notes", JSON.stringify(mergedNotes));
  }
  return mergedNotes;
};

export const fetchProfileFromFirestore = async (uid: string): Promise<UserProfile> => {
  await ensureSyncQueueDrained(uid);

  const userDoc = await getDoc(doc(db, "users", uid));
  let profileData: UserProfile = {};
  if (userDoc.exists()) {
    profileData = userDoc.data() as UserProfile;
  }

  const localProfile = safeReadJSON<UserProfile>("profile", {});
  profileData = { ...localProfile, ...profileData };

  if (typeof window !== "undefined") {
    localStorage.setItem("profile", JSON.stringify(profileData));
  }
  return profileData;
};

export const fetchAssessmentsFromFirestore = async (uid: string): Promise<FitnessAssessment[]> => {
  await ensureSyncQueueDrained(uid);

  const assessSnap = await getDocs(collection(db, "users", uid, "assessments"));
  const userAssessments: FitnessAssessment[] = [];
  assessSnap.forEach((d) => userAssessments.push(d.data() as FitnessAssessment));

  const localAssessments = safeReadJSON<FitnessAssessment[]>("assessments", []);
  if (Array.isArray(localAssessments)) {
    for (const la of localAssessments) {
      if (!userAssessments.some((ua) => ua.id === la.id)) {
        const mergedA = { ...la, user_id: uid };
        userAssessments.push(mergedA);
        await setDoc(doc(db, "users", uid, "assessments", la.id), mergedA);
      }
    }
  }

  userAssessments.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  if (typeof window !== "undefined") {
    localStorage.setItem("assessments", JSON.stringify(userAssessments));
  }
  return userAssessments;
};
