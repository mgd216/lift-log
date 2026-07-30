import { 
  calculateAge, 
  calculateBMI, 
  getBodyFatRating, 
  getBMIRating, 
  getPushupRating, 
  getWallSitRating, 
  getPlankRating, 
  getSitupRating, 
  getStepTestRating,
  getMuscleImbalances,
  convertWeight,
  convertLength
} from "../src/lib/assessmentNorms";

function runTests() {
  console.log("=== RUNNING ASSESSMENT NORMS TESTS ===");

  // 1. Age Calculation
  const age1 = calculateAge("1990-01-15", "2026-07-29");
  console.assert(age1 === 36, `Expected age 36, got ${age1}`);

  const age2 = calculateAge("1990-09-15", "2026-07-29");
  console.assert(age2 === 35, `Expected age 35, got ${age2}`);
  console.log("✓ Age calculation tests passed.");

  // 2. Unit Conversions
  const w1 = convertWeight(100, "kg", "lbs");
  console.assert(Math.abs(w1 - 220.462) < 0.01, `Weight conversion failed: ${w1}`);
  const w2 = convertWeight(220.462, "lbs", "kg");
  console.assert(Math.abs(w2 - 100) < 0.01, `Weight conversion failed: ${w2}`);

  const l1 = convertLength(10, "in", "cm");
  console.assert(Math.abs(l1 - 25.4) < 0.01, `Length conversion failed: ${l1}`);
  const l2 = convertLength(25.4, "cm", "in");
  console.assert(Math.abs(l2 - 10) < 0.01, `Length conversion failed: ${l2}`);
  console.log("✓ Unit conversion tests passed.");

  // 3. BMI Calculation
  const bmi = calculateBMI(180, 70); // 180 lbs, 70 inches
  console.assert(Math.abs(bmi - 25.82) < 0.05, `Expected BMI ~25.8, got ${bmi}`);
  const bmiRating = getBMIRating(bmi);
  console.assert(bmiRating === "High (Overweight)", `Expected High, got ${bmiRating}`);
  console.log("✓ BMI calculation and rating tests passed.");

  // 4. Body Fat Ratings
  // Male age 25
  const bfMale25_1 = getBodyFatRating(5, "male", 25);
  console.assert(bfMale25_1 === "Risky (Underfat)", `Expected Risky, got ${bfMale25_1}`);
  const bfMale25_2 = getBodyFatRating(10, "male", 25);
  console.assert(bfMale25_2 === "Excellent", `Expected Excellent, got ${bfMale25_2}`);
  const bfMale25_3 = getBodyFatRating(15, "male", 25);
  console.assert(bfMale25_3 === "Good", `Expected Good, got ${bfMale25_3}`);
  const bfMale25_4 = getBodyFatRating(19, "male", 25);
  console.assert(bfMale25_4 === "Fair / Average", `Expected Fair / Average, got ${bfMale25_4}`);
  const bfMale25_5 = getBodyFatRating(23, "male", 25);
  console.assert(bfMale25_5 === "Poor", `Expected Poor, got ${bfMale25_5}`);
  const bfMale25_6 = getBodyFatRating(26, "male", 25);
  console.assert(bfMale25_6 === "Very Poor", `Expected Very Poor, got ${bfMale25_6}`);

  // Female age 42
  const bfFem42_1 = getBodyFatRating(20, "female", 42);
  console.assert(bfFem42_1 === "Excellent", `Expected Excellent, got ${bfFem42_1}`);
  console.assert(getBodyFatRating(30, "female", 42) === "Poor", "Expected Poor");
  console.log("✓ Body Fat rating tests passed.");

  // 5. Push-ups Ratings
  // Male age 25
  console.assert(getPushupRating(60, "male", 25) === "Excellent", "Male 25 Push-up Excellent failed");
  console.assert(getPushupRating(45, "male", 25) === "Good", "Male 25 Push-up Good failed");
  console.assert(getPushupRating(35, "male", 25) === "Average", "Male 25 Push-up Average failed");
  console.assert(getPushupRating(20, "male", 25) === "Poor", "Male 25 Push-up Poor failed");
  console.assert(getPushupRating(15, "male", 25) === "Very Poor", "Male 25 Push-up Very Poor failed");

  // Female age 52
  console.assert(getPushupRating(30, "female", 52) === "Excellent", "Female 52 Push-up Excellent failed");
  console.assert(getPushupRating(10, "female", 52) === "Average", "Female 52 Push-up Average failed");
  console.log("✓ Push-up rating tests passed.");

  // 6. Wall Sit Test (Age Adjusted)
  // Male age 25 (no penalty)
  console.assert(getWallSitRating(50, "male", 25) === "Excellent", "Male 25 Wall sit Excellent failed");
  console.assert(getWallSitRating(32, "male", 25) === "Average", "Male 25 Wall sit Average failed");
  console.assert(getWallSitRating(18, "male", 25) === "Very Poor", "Male 25 Wall sit Very Poor failed");

  // Male age 45 (1 decade block above 35, penalty = 5s)
  // Excellent threshold is normally >45, now becomes >40
  console.assert(getWallSitRating(42, "male", 45) === "Excellent", "Male 45 Wall sit (adj) Excellent failed");
  // Average was 31-34, now is 26-29. So 28 is Average.
  console.assert(getWallSitRating(28, "male", 45) === "Average", "Male 45 Wall sit (adj) Average failed");
  console.log("✓ Wall Sit rating tests passed.");

  // 7. Plank Test
  console.assert(getPlankRating(110) === "Excellent", "Plank Excellent failed");
  console.assert(getPlankRating(50) === "Average", "Plank Average failed");
  console.assert(getPlankRating(15) === "Poor", "Plank Poor failed");
  console.log("✓ Plank rating tests passed.");

  // 8. Sit-ups Test
  console.assert(getSitupRating(55, "male", 20) === "Excellent", "Male 20 Situp Excellent failed");
  console.assert(getSitupRating(37, "male", 20) === "Average", "Male 20 Situp Average failed");
  console.assert(getSitupRating(15, "male", 20) === "Very Poor", "Male 20 Situp Very Poor failed");
  console.log("✓ Sit-up rating tests passed.");

  // 9. 3-Min Step Test (Heart Rate)
  // Male age 22. Excellent is <= 76, Good is <= 84
  console.assert(getStepTestRating(70, "male", 22) === "Excellent", "Step test Excellent failed");
  console.assert(getStepTestRating(80, "male", 22) === "Good", "Step test Good failed");
  console.assert(getStepTestRating(105, "male", 22) === "Below Average", "Step test Below Average failed");
  console.assert(getStepTestRating(140, "male", 22) === "Very Poor", "Step test Very Poor failed");
  console.log("✓ Step test rating tests passed.");

  // 10. Posture Imbalances mapping
  const imbalances = getMuscleImbalances({
    feetTurnOut: true,
    kneesMoveInward: false,
    lphcForwardLean: true,
    lphcLowBackArches: false,
    armsFallForward: false
  });

  console.assert(imbalances.overactive.includes("Soleus"), "Imbalance overactive check failed");
  console.assert(imbalances.underactive.includes("Anterior tibialis"), "Imbalance underactive check failed");
  console.assert(imbalances.techniques.includes("SMR: Gastrocnemius/soleus"), "Imbalance technique check failed");
  console.assert(imbalances.exercises.includes("Single-leg balance reach"), "Imbalance exercise check failed");
  console.log("✓ Posture imbalance mapping tests passed.");

  console.log("=== ALL TESTS PASSED SUCCESSFULLY ===");
}

runTests();
