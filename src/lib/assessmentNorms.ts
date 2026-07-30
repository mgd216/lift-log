// Fitness Assessment Normative Tables and Scoring Engine

export type BiologicalSex = "male" | "female";

export interface NormBand {
  label: string;
  min: number;
  max: number;
  color: string; // e.g. "red", "orange", "yellow", "blue", "emerald"
}

// -------------------------------------------------------------
// Unit Conversion Helpers
// -------------------------------------------------------------
export const KG_TO_LBS = 2.20462;
export const INCH_TO_CM = 2.54;

export const convertWeight = (val: number, from: "lbs" | "kg", to: "lbs" | "kg"): number => {
  if (from === to) return val;
  return to === "lbs" ? val * KG_TO_LBS : val / KG_TO_LBS;
};

export const convertLength = (val: number, from: "in" | "cm", to: "in" | "cm"): number => {
  if (from === to) return val;
  return to === "in" ? val / INCH_TO_CM : val * INCH_TO_CM;
};

// Calculate age at the date of the assessment
export const calculateAge = (birthdate: string, assessmentDate: string): number => {
  const birth = new Date(birthdate);
  const test = new Date(assessmentDate);
  let age = test.getFullYear() - birth.getFullYear();
  const m = test.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && test.getDate() < birth.getDate())) {
    age--;
  }
  return Math.max(0, age);
};

// Calculate BMI
export const calculateBMI = (weightLbs: number, heightInches: number): number => {
  if (heightInches <= 0) return 0;
  return (weightLbs / (heightInches * heightInches)) * 703;
};

// -------------------------------------------------------------
// Body Fat % Rating Norms
// -------------------------------------------------------------
// Columns represent UPPER bound of body fat % for:
// [Risky, Excellent, Good, Fair, Poor, Very Poor]
const BODY_FAT_NORMS_MALE = [
  { maxAge: 24, bounds: [6.0, 10.8, 14.9, 19.0, 23.3] },
  { maxAge: 29, bounds: [6.0, 12.8, 16.5, 20.3, 24.5] },
  { maxAge: 34, bounds: [6.0, 14.5, 18.0, 21.5, 25.2] },
  { maxAge: 39, bounds: [6.0, 16.1, 19.4, 22.6, 26.1] },
  { maxAge: 44, bounds: [6.0, 17.5, 20.5, 23.6, 28.9] },
  { maxAge: 49, bounds: [6.0, 18.6, 21.5, 24.5, 27.6] },
  { maxAge: 54, bounds: [6.0, 19.8, 22.7, 25.6, 28.7] },
  { maxAge: 59, bounds: [6.0, 20.2, 23.2, 26.2, 29.3] },
  { maxAge: 999, bounds: [6.0, 20.3, 23.5, 26.7, 29.8] },
];

const BODY_FAT_NORMS_FEMALE = [
  { maxAge: 24, bounds: [11.0, 18.9, 22.1, 25.0, 29.6] },
  { maxAge: 29, bounds: [11.0, 18.9, 22.0, 25.4, 29.8] },
  { maxAge: 34, bounds: [11.0, 19.7, 22.7, 26.4, 30.5] },
  { maxAge: 39, bounds: [11.0, 21.0, 24.0, 27.7, 31.5] },
  { maxAge: 44, bounds: [11.0, 22.6, 25.8, 29.3, 32.8] },
  { maxAge: 49, bounds: [11.0, 24.3, 27.3, 30.9, 34.1] },
  { maxAge: 54, bounds: [11.0, 26.6, 29.7, 33.1, 36.2] },
  { maxAge: 59, bounds: [11.0, 27.4, 30.7, 34.0, 37.3] },
  { maxAge: 999, bounds: [11.0, 27.6, 31.0, 34.4, 38.0] },
];

export const getBodyFatBands = (sex: BiologicalSex, age: number): NormBand[] => {
  const normSet = sex === "male" ? BODY_FAT_NORMS_MALE : BODY_FAT_NORMS_FEMALE;
  const target = normSet.find((row) => age <= row.maxAge) || normSet[normSet.length - 1];
  const [riskyVal, excVal, gdVal, frVal, prVal] = target.bounds;

  // Body Fat % goes from Left (Risky/Low) to Right (Obese/Very Poor)
  return [
    { label: "Risky (Underfat)", min: 0, max: riskyVal, color: "red" },
    { label: "Excellent", min: riskyVal, max: excVal, color: "emerald" },
    { label: "Good", min: excVal, max: gdVal, color: "green" },
    { label: "Fair / Average", min: gdVal, max: frVal, color: "yellow" },
    { label: "Poor", min: frVal, max: prVal, color: "orange" },
    { label: "Very Poor", min: prVal, max: 60, color: "red" },
  ];
};

export const getBodyFatRating = (bodyFat: number, sex: BiologicalSex, age: number): string => {
  const bands = getBodyFatBands(sex, age);
  const found = bands.find((b) => bodyFat >= b.min && bodyFat <= b.max);
  if (bodyFat > 60) return "Very Poor";
  return found ? found.label : "Very Poor";
};

// -------------------------------------------------------------
// BMI Rating Norms
// -------------------------------------------------------------
export const getBMIBands = (): NormBand[] => {
  return [
    { label: "Low (Underweight)", min: 0, max: 18.5, color: "yellow" },
    { label: "Normal", min: 18.5, max: 24.9, color: "emerald" },
    { label: "High (Overweight)", min: 25.0, max: 29.9, color: "orange" },
    { label: "Very High (Obese)", min: 29.9, max: 60, color: "red" },
  ];
};

export const getBMIRating = (bmi: number): string => {
  const bands = getBMIBands();
  const found = bands.find((b) => bmi >= b.min && bmi < b.max);
  if (bmi >= 60) return "Very High (Obese)";
  return found ? found.label : "Normal";
};

// -------------------------------------------------------------
// Push-up Test Rating Norms (reps)
// -------------------------------------------------------------
// Table values represent LOWER bounds for: [Excellent, Good, Average, Poor, Very Poor]
const PUSHUP_NORMS_MALE = [
  { maxAge: 29, bounds: [54, 45, 35, 20] },
  { maxAge: 39, bounds: [44, 35, 24, 15] },
  { maxAge: 49, bounds: [39, 30, 20, 12] },
  { maxAge: 59, bounds: [34, 25, 15, 8] },
  { maxAge: 999, bounds: [29, 20, 10, 5] },
];

const PUSHUP_NORMS_FEMALE = [
  { maxAge: 29, bounds: [48, 34, 17, 6] },
  { maxAge: 39, bounds: [39, 25, 12, 4] },
  { maxAge: 49, bounds: [34, 20, 8, 3] },
  { maxAge: 59, bounds: [29, 15, 6, 2] },
  { maxAge: 999, bounds: [19, 5, 3, 1] },
];

export const getPushupBands = (sex: BiologicalSex, age: number): NormBand[] => {
  const normSet = sex === "male" ? PUSHUP_NORMS_MALE : PUSHUP_NORMS_FEMALE;
  const target = normSet.find((row) => age <= row.maxAge) || normSet[normSet.length - 1];
  const [exc, gd, av, pr] = target.bounds;

  // Higher is better: Left is Very Poor, Right is Excellent
  return [
    { label: "Very Poor", min: 0, max: pr - 1, color: "red" },
    { label: "Poor", min: pr, max: av - 1, color: "orange" },
    { label: "Average", min: av, max: gd - 1, color: "yellow" },
    { label: "Good", min: gd, max: exc - 1, color: "blue" },
    { label: "Excellent", min: exc, max: 150, color: "emerald" },
  ];
};

export const getPushupRating = (reps: number, sex: BiologicalSex, age: number): string => {
  const bands = getPushupBands(sex, age);
  const found = bands.find((b) => reps >= b.min && reps <= b.max);
  if (reps > 150) return "Excellent";
  return found ? found.label : "Very Poor";
};

// -------------------------------------------------------------
// Wall Sit Test Rating Norms (seconds hold, age adjusted)
// -------------------------------------------------------------
// Base values for <= 35 years:
// Men: Very Poor [15,21], Poor [22,28], Below Average [29,30], Average [31,34], Above Average [35,39], Good [40,45], Excellent >45
// Women: Very Poor <13, Poor [13,20], Below Average [21,24], Average [25,28], Above Average [29,33], Good [34,39], Excellent >39
// For every 10 years above 35, reduce standard thresholds by 5 seconds.
export const getWallSitBands = (sex: BiologicalSex, age: number): NormBand[] => {
  const penalty = Math.max(0, Math.floor((age - 35) / 10)) * 5;

  if (sex === "male") {
    const excellentMin = Math.max(1, 46 - penalty);
    const goodMin = Math.max(1, 40 - penalty);
    const aboveAvgMin = Math.max(1, 35 - penalty);
    const avgMin = Math.max(1, 31 - penalty);
    const belowAvgMin = Math.max(1, 29 - penalty);
    const poorMin = Math.max(1, 22 - penalty);
    const veryPoorMin = Math.max(1, 15 - penalty);

    return [
      { label: "Very Poor", min: 0, max: poorMin - 1, color: "red" },
      { label: "Poor", min: poorMin, max: belowAvgMin - 1, color: "orange" },
      { label: "Below Average", min: belowAvgMin, max: avgMin - 1, color: "yellow" },
      { label: "Average", min: avgMin, max: aboveAvgMin - 1, color: "yellow" },
      { label: "Above Average", min: aboveAvgMin, max: goodMin - 1, color: "blue" },
      { label: "Good", min: goodMin, max: excellentMin - 1, color: "blue" },
      { label: "Excellent", min: excellentMin, max: 300, color: "emerald" },
    ];
  } else {
    const excellentMin = Math.max(1, 40 - penalty);
    const goodMin = Math.max(1, 34 - penalty);
    const aboveAvgMin = Math.max(1, 29 - penalty);
    const avgMin = Math.max(1, 25 - penalty);
    const belowAvgMin = Math.max(1, 21 - penalty);
    const poorMin = Math.max(1, 13 - penalty);

    return [
      { label: "Very Poor", min: 0, max: poorMin - 1, color: "red" },
      { label: "Poor", min: poorMin, max: belowAvgMin - 1, color: "orange" },
      { label: "Below Average", min: belowAvgMin, max: avgMin - 1, color: "yellow" },
      { label: "Average", min: avgMin, max: aboveAvgMin - 1, color: "yellow" },
      { label: "Above Average", min: aboveAvgMin, max: goodMin - 1, color: "blue" },
      { label: "Good", min: goodMin, max: excellentMin - 1, color: "blue" },
      { label: "Excellent", min: excellentMin, max: 300, color: "emerald" },
    ];
  }
};

export const getWallSitRating = (seconds: number, sex: BiologicalSex, age: number): string => {
  const bands = getWallSitBands(sex, age);
  const found = bands.find((b) => seconds >= b.min && seconds <= b.max);
  if (seconds > 300) return "Excellent";
  return found ? found.label : "Very Poor";
};

// -------------------------------------------------------------
// Plank Test Rating Norms (seconds hold)
// -------------------------------------------------------------
export const getPlankBands = (): NormBand[] => {
  return [
    { label: "Very Poor", min: 0, max: 0, color: "red" },
    { label: "Poor", min: 1, max: 19, color: "red" },
    { label: "Below Average", min: 20, max: 39, color: "orange" },
    { label: "Average", min: 40, max: 59, color: "yellow" },
    { label: "Above Average", min: 60, max: 79, color: "blue" },
    { label: "Good", min: 80, max: 99, color: "blue" },
    { label: "Excellent", min: 100, max: 480, color: "emerald" },
  ];
};

export const getPlankRating = (seconds: number): string => {
  const bands = getPlankBands();
  const found = bands.find((b) => seconds >= b.min && seconds <= b.max);
  if (seconds > 480) return "Excellent";
  return found ? found.label : "Very Poor";
};

// -------------------------------------------------------------
// Amended 1-Min Sit-up Test Rating Norms (reps)
// -------------------------------------------------------------
// Col limits represent LOWER bounds for: [Excellent, Good, Above Average, Average, Below Average, Poor]
// Any value lower than Poor is Very Poor.
const SITUP_NORMS_MALE = [
  { maxAge: 25, bounds: [50, 44, 39, 35, 31, 25] },
  { maxAge: 35, bounds: [46, 40, 35, 31, 29, 22] },
  { maxAge: 45, bounds: [42, 35, 30, 27, 23, 17] },
  { maxAge: 55, bounds: [36, 29, 25, 22, 18, 13] },
  { maxAge: 65, bounds: [32, 25, 21, 17, 13, 9] },
  { maxAge: 999, bounds: [29, 22, 19, 15, 11, 7] },
];

const SITUP_NORMS_FEMALE = [
  { maxAge: 25, bounds: [44, 37, 33, 29, 25, 18] },
  { maxAge: 35, bounds: [40, 33, 29, 25, 21, 13] },
  { maxAge: 45, bounds: [34, 27, 23, 19, 15, 7] },
  { maxAge: 55, bounds: [28, 22, 18, 14, 10, 5] },
  { maxAge: 65, bounds: [25, 18, 13, 10, 7, 3] },
  { maxAge: 999, bounds: [24, 17, 14, 11, 5, 2] },
];

export const getSitupBands = (sex: BiologicalSex, age: number): NormBand[] => {
  const normSet = sex === "male" ? SITUP_NORMS_MALE : SITUP_NORMS_FEMALE;
  const target = normSet.find((row) => age <= row.maxAge) || normSet[normSet.length - 1];
  const [exc, gd, abv, av, blw, pr] = target.bounds;

  return [
    { label: "Very Poor", min: 0, max: pr - 1, color: "red" },
    { label: "Poor", min: pr, max: blw - 1, color: "orange" },
    { label: "Below Average", min: blw, max: av - 1, color: "yellow" },
    { label: "Average", min: av, max: abv - 1, color: "yellow" },
    { label: "Above Average", min: abv, max: gd - 1, color: "blue" },
    { label: "Good", min: gd, max: exc - 1, color: "blue" },
    { label: "Excellent", min: exc, max: 150, color: "emerald" },
  ];
};

export const getSitupRating = (reps: number, sex: BiologicalSex, age: number): string => {
  const bands = getSitupBands(sex, age);
  const found = bands.find((b) => reps >= b.min && reps <= b.max);
  if (reps > 150) return "Excellent";
  return found ? found.label : "Very Poor";
};

// -------------------------------------------------------------
// 3-Min Step Test Pulse Rating Norms (heart rate BPM)
// -------------------------------------------------------------
// Lower is better! Columns represent UPPER bounds for:
// [Excellent, Good, Above Average, Average, Below Average, Poor]
// Any pulse higher than Poor is Very Poor.
const STEPTEST_NORMS_MALE = [
  { maxAge: 25, bounds: [76, 84, 93, 100, 107, 119] },
  { maxAge: 35, bounds: [76, 85, 94, 102, 110, 121] },
  { maxAge: 45, bounds: [76, 88, 98, 105, 113, 124] },
  { maxAge: 55, bounds: [82, 93, 101, 111, 119, 126] },
  { maxAge: 65, bounds: [77, 94, 100, 109, 117, 128] },
  { maxAge: 999, bounds: [81, 92, 102, 110, 118, 126] },
];

const STEPTEST_NORMS_FEMALE = [
  { maxAge: 25, bounds: [81, 93, 102, 110, 120, 131] },
  { maxAge: 35, bounds: [80, 92, 101, 110, 119, 129] },
  { maxAge: 45, bounds: [84, 96, 104, 112, 120, 132] },
  { maxAge: 55, bounds: [91, 101, 110, 118, 124, 132] },
  { maxAge: 65, bounds: [92, 103, 111, 118, 127, 135] },
  { maxAge: 999, bounds: [92, 101, 111, 121, 126, 133] },
];

export const getStepTestBands = (sex: BiologicalSex, age: number): NormBand[] => {
  const normSet = sex === "male" ? STEPTEST_NORMS_MALE : STEPTEST_NORMS_FEMALE;
  const target = normSet.find((row) => age <= row.maxAge) || normSet[normSet.length - 1];
  const [exc, gd, abv, av, blw, pr] = target.bounds;

  // Pulse rate goes from Left (Excellent/Low pulse) to Right (Very Poor/High pulse)
  return [
    { label: "Excellent", min: 40, max: exc, color: "emerald" },
    { label: "Good", min: exc + 1, max: gd, color: "blue" },
    { label: "Above Average", min: gd + 1, max: abv, color: "blue" },
    { label: "Average", min: abv + 1, max: av, color: "yellow" },
    { label: "Below Average", min: av + 1, max: blw, color: "yellow" },
    { label: "Poor", min: blw + 1, max: pr, color: "orange" },
    { label: "Very Poor", min: pr + 1, max: 220, color: "red" },
  ];
};

export const getStepTestRating = (bpm: number, sex: BiologicalSex, age: number): string => {
  const bands = getStepTestBands(sex, age);
  const found = bands.find((b) => bpm >= b.min && bpm <= b.max);
  if (bpm < 40) return "Excellent";
  if (bpm > 220) return "Very Poor";
  return found ? found.label : "Very Poor";
};

// -------------------------------------------------------------
// Shoulder Flexibility Test scoring
// -------------------------------------------------------------
export const getShoulderFlexibilityRating = (inches: number, overlap: boolean): string => {
  if (overlap) {
    return inches > 0 ? "Excellent" : "Good"; // overlapping is excellent, touching (0 overlap) is good
  } else {
    // Gap:
    return inches < 2 ? "Average" : "Poor";
  }
};

// -------------------------------------------------------------
// Overhead Squat Posture Compensations Mapping
// -------------------------------------------------------------
export interface MuscleImbalance {
  overactive: string[];
  underactive: string[];
  techniques: string[];
  exercises: string[];
}

export const OHS_COMPENSATIONS_MAP: Record<string, MuscleImbalance> = {
  feetTurnOut: {
    overactive: ["Soleus", "Lateral gastrocnemius", "Biceps femoris (short head)"],
    underactive: ["Medial gastrocnemius", "Medial hamstring complex", "Gracilis", "Sartorius", "Popliteus"],
    techniques: ["SMR: Gastrocnemius/soleus", "SMR: Biceps femoris (short head)", "Static gastrocnemius stretch", "Static supine biceps femoris stretch"],
    exercises: ["Single-leg balance reach"],
  },
  kneesMoveInward: {
    overactive: ["Adductor complex", "Biceps femoris (short head)", "Tensor fascia latae", "Vastus lateralis"],
    underactive: ["Gluteus medius/maximus", "Vastus medialis oblique"],
    techniques: ["SMR: Adductors", "SMR: TFL/IT band", "Static supine biceps femoris stretch", "Static standing TFL stretch"],
    exercises: ["Tube walking: side to side"],
  },
  lphcForwardLean: {
    overactive: ["Soleus", "Gastrocnemius", "Hip flexor complex (TFL, rectus femoris, psoas)", "Abdominal complex (rectus abdominis, external obliques)"],
    underactive: ["Anterior tibialis", "Gluteus maximus", "Erector spinae"],
    techniques: ["SMR: Gastrocnemius/soleus", "SMR: Quadriceps", "Static kneeling hip flexor stretch"],
    exercises: ["Quadruped arm/opposite leg raise", "Ball wall squats"],
  },
  lphcLowBackArches: {
    overactive: ["Hip flexor complex (TFL, rectus femoris, psoas)", "Erector spinae", "Latissimus dorsi"],
    underactive: ["Gluteus maximus", "Hamstring complex", "Intrinsic core stabilizers (transverse abdominis, multifidus, transversospinalis, internal oblique, pelvic-floor muscles)"],
    techniques: ["SMR: Quadriceps", "SMR: Latissimus dorsi", "Static kneeling hip flexor stretch", "Static latissimus dorsi ball stretch"],
    exercises: ["Quadruped arm/opposite leg raise", "Ball wall squats"],
  },
  armsFallForward: {
    overactive: ["Latissimus dorsi", "Teres major", "Pectoralis major/minor"],
    underactive: ["Mid/lower trapezius", "Rhomboids", "Rotator cuff (supraspinatus, infraspinatus, teres minor, subscapularis)"],
    techniques: ["SMR: Thoracic spine", "SMR: Latissimus dorsi", "Static latissimus dorsi ball stretch", "Static pectoral wall stretch"],
    exercises: ["Squat to row"],
  },
};

export const getMuscleImbalances = (compensations: {
  feetTurnOut: boolean;
  kneesMoveInward: boolean;
  lphcForwardLean: boolean;
  lphcLowBackArches: boolean;
  armsFallForward: boolean;
}): {
  overactive: string[];
  underactive: string[];
  techniques: string[];
  exercises: string[];
} => {
  const overactiveSet = new Set<string>();
  const underactiveSet = new Set<string>();
  const techniquesSet = new Set<string>();
  const exercisesSet = new Set<string>();

  Object.entries(compensations).forEach(([key, checked]) => {
    if (checked && OHS_COMPENSATIONS_MAP[key]) {
      const map = OHS_COMPENSATIONS_MAP[key];
      map.overactive.forEach((m) => overactiveSet.add(m));
      map.underactive.forEach((m) => underactiveSet.add(m));
      map.techniques.forEach((t) => techniquesSet.add(t));
      map.exercises.forEach((e) => exercisesSet.add(e));
    }
  });

  return {
    overactive: Array.from(overactiveSet),
    underactive: Array.from(underactiveSet),
    techniques: Array.from(techniquesSet),
    exercises: Array.from(exercisesSet),
  };
};
