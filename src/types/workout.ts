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
  routine_name?: string;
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

export interface RestTimerState {
  duration: number;
  timeLeft: number;
  isRunning: boolean;
}
