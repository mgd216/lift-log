"use client";

import React, { useState, useMemo } from "react";
import { useWorkout } from "@/context/WorkoutContext";
import {
  Activity, Calendar, ChevronRight, Plus, Trash2, User2, X, Sparkles,
  Trophy, ChevronDown, Dumbbell, TrendingUp, ClipboardList, Award, Info,
  HelpCircle, CheckCircle, AlertCircle, Bell
} from "lucide-react";
import {
  calculateAge,
  calculateBMI,
  getBodyFatBands,
  getBodyFatRating,
  getBMIBands,
  getBMIRating,
  getPushupBands,
  getPushupRating,
  getWallSitBands,
  getWallSitRating,
  getPlankBands,
  getPlankRating,
  getSitupBands,
  getSitupRating,
  getStepTestBands,
  getStepTestRating,
  getShoulderFlexibilityRating,
  getMuscleImbalances,
  convertWeight,
  convertLength
} from "@/lib/assessmentNorms";
import NormDistributionChart from "@/components/NormDistributionChart";

interface InstructionModal {
  title: string;
  content: string[];
}

export default function AssessmentsPage() {
  const {
    user,
    profile,
    updateProfile,
    assessments,
    saveAssessment,
    deleteAssessment,
    weightUnit,
    measurements,
    addMeasurement,
  } = useWorkout();

  const [activeTab, setActiveTab] = useState<"dashboard" | "history">("dashboard");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(null);

  // Expanded cards state
  const [expandedCard, setExpandedCard] = useState<string | null>(null);

  // Instruction Modal state
  const [activeInstruction, setActiveInstruction] = useState<InstructionModal | null>(null);

  // Unlock demographics state
  const [unlockSex, setUnlockSex] = useState<"male" | "female" | "">("");
  const [unlockBirthdate, setUnlockBirthdate] = useState("");

  // Sub-form dates
  const [formDates, setFormDates] = useState<Record<string, string>>(() => {
    const today = new Date().toISOString().split("T")[0];
    return {
      bodyComp: today,
      circumference: today,
      overheadSquat: today,
      shoulderFlexibility: today,
      strength: today,
      stepTest: today,
      fitTest: today,
    };
  });

  const setFormDate = (type: string, date: string) => {
    setFormDates((prev) => ({ ...prev, [type]: date }));
  };

  // Sub-form input states
  // 1. Body Comp
  const [weightInput, setWeightInput] = useState("");
  const [bodyFatInput, setBodyFatInput] = useState("");
  const [heightInput, setHeightInput] = useState(""); // Demographics height fallback

  // 2. Circumferences
  const [neck, setNeck] = useState("");
  const [chest, setChest] = useState("");
  const [shoulders, setShoulders] = useState("");
  const [waist, setWaist] = useState("");
  const [hips, setHips] = useState("");
  const [bicepL, setBicepL] = useState("");
  const [bicepR, setBicepR] = useState("");
  const [thighL, setThighL] = useState("");
  const [thighR, setThighR] = useState("");
  const [calfL, setCalfL] = useState("");
  const [calfR, setCalfR] = useState("");

  // 3. Overhead Squat
  const [feetTurnOut, setFeetTurnOut] = useState(false);
  const [kneesMoveInward, setKneesMoveInward] = useState(false);
  const [lphcForwardLean, setLphcForwardLean] = useState(false);
  const [lphcLowBackArches, setLphcLowBackArches] = useState(false);
  const [armsFallForward, setArmsFallForward] = useState(false);

  // 4. Shoulder Flexibility
  const [shoulderLeftOverlap, setShoulderLeftOverlap] = useState(true);
  const [shoulderLeftInches, setShoulderLeftInches] = useState("");
  const [shoulderRightOverlap, setShoulderRightOverlap] = useState(true);
  const [shoulderRightInches, setShoulderRightInches] = useState("");

  // 5. Strength Group
  const [pushUps, setPushUps] = useState("");
  const [wallSit, setWallSit] = useState("");
  const [plank, setPlank] = useState("");
  const [sitUps, setSitUps] = useState("");

  // 6. Step Test
  const [stepTestPulse, setStepTestPulse] = useState("");

  // 7. Fit Test Notes
  const [fitTestNotes, setFitTestNotes] = useState("");

  // Labels and conversions
  const weightLabel = weightUnit === "lbs" ? "lbs" : "kg";
  const lengthLabel = weightUnit === "lbs" ? "in" : "cm";

  // Check if profile details are configured
  const isProfileComplete = profile && profile.birthdate && profile.sex;
  const userSex = (profile?.sex || "male") as "male" | "female";

  const currentAge = useMemo(() => {
    if (!profile?.birthdate) return 0;
    return calculateAge(profile.birthdate, new Date().toISOString().split("T")[0]);
  }, [profile?.birthdate]);

  // -------------------------------------------------------------
  // Latest values & completion dates from history & Profile measurements
  // -------------------------------------------------------------
  const getLatestMeasurement = (type: string) => {
    const list = measurements.filter((m) => m.measurement_type === type);
    return list.length > 0 ? list[0] : null;
  };

  const getLatestAssessment = (type: "overheadSquat" | "shoulderFlexibility" | "strength" | "stepTest" | "fitTest") => {
    const list = assessments.filter((a) => a.testType === type);
    return list.length > 0 ? list[0] : null;
  };

  const bodyCompData = useMemo(() => {
    const wt = getLatestMeasurement("Weight");
    const bf = getLatestMeasurement("Body Fat");
    
    // Last completed is the latest of either weight or body fat
    const dates = [wt?.measured_at, bf?.measured_at].filter(Boolean) as string[];
    const lastCompleted = dates.length > 0 ? new Date(Math.max(...dates.map(d => new Date(d).getTime()))) : null;

    return { weight: wt, bodyFat: bf, lastCompleted };
  }, [measurements]);

  const circumData = useMemo(() => {
    const types = ["Neck", "Chest", "Shoulders", "Waist", "Hips", "Biceps (L)", "Biceps (R)", "Thighs (L)", "Thighs (R)", "Calves (L)", "Calves (R)"];
    const list = measurements.filter(m => types.includes(m.measurement_type));
    const lastCompleted = list.length > 0 ? new Date(Math.max(...list.map(m => new Date(m.measured_at).getTime()))) : null;
    
    return { list, lastCompleted };
  }, [measurements]);

  const ohsData = useMemo(() => {
    const latest = getLatestAssessment("overheadSquat");
    return { latest, lastCompleted: latest ? new Date(latest.date) : null };
  }, [assessments]);

  const flexData = useMemo(() => {
    const latest = getLatestAssessment("shoulderFlexibility");
    return { latest, lastCompleted: latest ? new Date(latest.date) : null };
  }, [assessments]);

  const strengthData = useMemo(() => {
    const latest = getLatestAssessment("strength");
    return { latest, lastCompleted: latest ? new Date(latest.date) : null };
  }, [assessments]);

  const stepData = useMemo(() => {
    const latest = getLatestAssessment("stepTest");
    return { latest, lastCompleted: latest ? new Date(latest.date) : null };
  }, [assessments]);

  const fitData = useMemo(() => {
    const latest = getLatestAssessment("fitTest");
    return { latest, lastCompleted: latest ? new Date(latest.date) : null };
  }, [assessments]);

  // -------------------------------------------------------------
  // 30-Day Reminder Notification Logic
  // -------------------------------------------------------------
  const getNextTestInfo = (lastCompleted: Date | null, intervalDays = 30) => {
    if (!lastCompleted) {
      return { nextDate: null, status: "Due", daysLeft: 0, badgeColor: "text-rose-400 bg-rose-500/10 border-rose-500/20" };
    }

    const nextDate = new Date(lastCompleted.getTime() + 30 * 24 * 60 * 60 * 1000);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    nextDate.setHours(0, 0, 0, 0);

    const diffTime = nextDate.getTime() - today.getTime();
    const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    let status = "Up to Date";
    let badgeColor = "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";

    if (daysLeft < 0) {
      status = "Overdue";
      badgeColor = "text-rose-500 bg-rose-500/10 border-rose-500/20 animate-pulse";
    } else if (daysLeft <= 3) {
      status = "Due Soon";
      badgeColor = "text-amber-400 bg-amber-500/10 border-amber-500/20";
    }

    return { nextDate, status, daysLeft, badgeColor };
  };

  // Compile modules status details
  const modules = useMemo(() => {
    return [
      {
        id: "bodyComp",
        name: "Body Composition",
        rec: "Every 2 weeks",
        lastCompleted: bodyCompData.lastCompleted,
        ...getNextTestInfo(bodyCompData.lastCompleted),
      },
      {
        id: "circumference",
        name: "Circumference Measurements",
        rec: "Every 30 days",
        lastCompleted: circumData.lastCompleted,
        ...getNextTestInfo(circumData.lastCompleted),
      },
      {
        id: "overheadSquat",
        name: "Overhead Squat (Posture)",
        rec: "Every 2 weeks",
        lastCompleted: ohsData.lastCompleted,
        ...getNextTestInfo(ohsData.lastCompleted),
      },
      {
        id: "shoulderFlexibility",
        name: "Shoulder Flexibility Test",
        rec: "Every 30 days",
        lastCompleted: flexData.lastCompleted,
        ...getNextTestInfo(flexData.lastCompleted),
      },
      {
        id: "strength",
        name: "Strength Test Group",
        rec: "Weekly",
        lastCompleted: strengthData.lastCompleted,
        ...getNextTestInfo(strengthData.lastCompleted),
      },
      {
        id: "stepTest",
        name: "3-Minute Step Test",
        rec: "Every 30 days",
        lastCompleted: stepData.lastCompleted,
        ...getNextTestInfo(stepData.lastCompleted),
      },
      {
        id: "fitTest",
        name: "Treadmill Fit Test",
        rec: "Every 2 weeks",
        lastCompleted: fitData.lastCompleted,
        ...getNextTestInfo(fitData.lastCompleted),
      },
    ];
  }, [bodyCompData, circumData, ohsData, flexData, strengthData, stepData, fitData]);

  // Overdue notification banner data
  const notificationsList = useMemo(() => {
    return modules.filter((m) => m.status === "Overdue" || m.status === "Due");
  }, [modules]);

  // -------------------------------------------------------------
  // Real-time Calculation previews
  // -------------------------------------------------------------
  const realTimeBMI = useMemo(() => {
    const w = parseFloat(weightInput) || 0;
    const h = parseFloat(heightInput) || 70; // fallback to average
    if (w <= 0 || h <= 0) return 0;
    const wLbs = weightUnit === "lbs" ? w : w * 2.20462;
    const hIn = weightUnit === "lbs" ? h : h / 2.54;
    return calculateBMI(wLbs, hIn);
  }, [weightInput, heightInput, weightUnit]);

  const realTimeImbalances = useMemo(() => {
    return getMuscleImbalances({
      feetTurnOut,
      kneesMoveInward,
      lphcForwardLean,
      lphcLowBackArches,
      armsFallForward,
    });
  }, [feetTurnOut, kneesMoveInward, lphcForwardLean, lphcLowBackArches, armsFallForward]);

  // -------------------------------------------------------------
  // Intake Submissions Handlers
  // -------------------------------------------------------------
  const handleDemographicsUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockSex || !unlockBirthdate) return;
    await updateProfile({ sex: unlockSex as "male" | "female", birthdate: unlockBirthdate });
  };

  const handleSaveBodyComp = async (e: React.FormEvent) => {
    e.preventDefault();
    const wt = parseFloat(weightInput);
    const bf = parseFloat(bodyFatInput);
    if (!isNaN(wt) && wt > 0) {
      await addMeasurement("Weight", wt);
    }
    if (!isNaN(bf) && bf > 0) {
      await addMeasurement("Body Fat", bf);
    }
    setWeightInput("");
    setBodyFatInput("");
    setHeightInput("");
    setExpandedCard(null);
  };

  const handleSaveCircumference = async (e: React.FormEvent) => {
    e.preventDefault();
    const items = [
      { type: "Neck", val: neck },
      { type: "Chest", val: chest },
      { type: "Shoulders", val: shoulders },
      { type: "Waist", val: waist },
      { type: "Hips", val: hips },
      { type: "Biceps (L)", val: bicepL },
      { type: "Biceps (R)", val: bicepR },
      { type: "Thighs (L)", val: thighL },
      { type: "Thighs (R)", val: thighR },
      { type: "Calves (L)", val: calfL },
      { type: "Calves (R)", val: calfR },
    ];

    for (const item of items) {
      const num = parseFloat(item.val);
      if (!isNaN(num) && num > 0) {
        await addMeasurement(item.type, num);
      }
    }

    setNeck("");
    setChest("");
    setShoulders("");
    setWaist("");
    setHips("");
    setBicepL("");
    setBicepR("");
    setThighL("");
    setThighR("");
    setCalfL("");
    setCalfR("");
    setExpandedCard(null);
  };

  const handleSaveOHS = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.sex) return;

    await saveAssessment({
      date: formDates.overheadSquat,
      calculatedAge: currentAge,
      sex: userSex,
      testType: "overheadSquat",
      overheadSquat: {
        feetTurnOut,
        kneesMoveInward,
        lphcForwardLean,
        lphcLowBackArches,
        armsFallForward,
      },
    });

    setFeetTurnOut(false);
    setKneesMoveInward(false);
    setLphcForwardLean(false);
    setLphcLowBackArches(false);
    setArmsFallForward(false);
    setExpandedCard(null);
  };

  const handleSaveFlexibility = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.sex) return;

    const leftInVal = parseFloat(shoulderLeftInches) || 0;
    const rightInVal = parseFloat(shoulderRightInches) || 0;

    await saveAssessment({
      date: formDates.shoulderFlexibility,
      calculatedAge: currentAge,
      sex: userSex,
      testType: "shoulderFlexibility",
      shoulderFlexibility: {
        leftOverlap: shoulderLeftOverlap,
        leftInches: weightUnit === "lbs" ? leftInVal : leftInVal / 2.54,
        rightOverlap: shoulderRightOverlap,
        rightInches: weightUnit === "lbs" ? rightInVal : rightInVal / 2.54,
      },
    });

    setShoulderLeftInches("");
    setShoulderRightInches("");
    setExpandedCard(null);
  };

  const handleSaveStrength = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.sex) return;

    await saveAssessment({
      date: formDates.strength,
      calculatedAge: currentAge,
      sex: userSex,
      testType: "strength",
      strength: {
        pushUps: parseInt(pushUps) || 0,
        wallSit: parseInt(wallSit) || 0,
        plank: parseInt(plank) || 0,
        sitUps: parseInt(sitUps) || 0,
      },
    });

    setPushUps("");
    setWallSit("");
    setPlank("");
    setSitUps("");
    setExpandedCard(null);
  };

  const handleSaveStepTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.sex) return;

    await saveAssessment({
      date: formDates.stepTest,
      calculatedAge: currentAge,
      sex: userSex,
      testType: "stepTest",
      stepTestPulse: parseInt(stepTestPulse) || 0,
    });

    setStepTestPulse("");
    setExpandedCard(null);
  };

  const handleSaveFitTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.sex) return;

    await saveAssessment({
      date: formDates.fitTest,
      calculatedAge: currentAge,
      sex: userSex,
      testType: "fitTest",
      fitTestNotes,
    });

    setFitTestNotes("");
    setExpandedCard(null);
  };

  // PDF Instructions Lookup
  const getInstructions = (type: string): InstructionModal => {
    switch (type) {
      case "bodyComp":
        return {
          title: "Body Composition Instructions",
          content: [
            "1. Track your Body Weight on a scale, preferably in the morning before eating.",
            "2. Enter your Body Fat % using a bioelectrical impedance analyzer or skinfold calipers.",
            "3. BMI is calculated automatically based on your height and weight. Ratings represent Guidelines proposed by the World Health Organization (WHO)."
          ]
        };
      case "circumference":
        return {
          title: "Circumference Measurements Instructions",
          content: [
            "1. Use a flexible measuring tape to measure the circumference of each designated body site.",
            "2. Keep the tape parallel to the floor (for torso sites) and pull snug without compressing the skin.",
            "3. Measurement sites include: Neck (below larynx), Chest (across nipples), Shoulders (widest point), Waist (narrowest point or navel), Hips (widest gluteal point), Biceps (mid-arm flexed), Thighs (mid-thigh), Calves (widest point).",
            "4. Total inches/cm lost is calculated automatically relative to your baseline."
          ]
        };
      case "overheadSquat":
        return {
          title: "Overhead Squat Assessment Solutions",
          content: [
            "1. Stand with feet shoulder-width apart, pointed straight forward. Raise arms straight overhead.",
            "2. Squat down to the height of a chair seat (about 5-10 reps) and observe posture from the front and side.",
            "3. Look for compensations:",
            "   - Feet Turn Out: Overactive soleus/lateral gastrocnemius. Underactive medial gastrocnemius/hamstrings.",
            "   - Knees Move Inward: Overactive adductor complex/TFL. Underactive gluteus medius/maximus.",
            "   - LPHC Excessive Forward Lean: Overactive gastrocnemius/hip flexor/abdominals. Underactive anterior tibialis/gluteus maximus/erector spinae.",
            "   - LPHC Low Back Arches: Overactive hip flexors/erector spinae/lats. Underactive gluteus maximus/core stabilizers.",
            "   - Upper Body Arms Fall Forward: Overactive lats/teres major/pectoralis. Underactive mid/lower traps/rhomboids."
          ]
        };
      case "shoulderFlexibility":
        return {
          title: "Shoulder Flexibility Test Instructions",
          content: [
            "1. Raise your right arm straight up overhead, bend your right elbow, and slide your palm down your back between your shoulder blades.",
            "2. Reach behind your back with your left hand (back of hand on your back) and slide it up to try to touch your fingers.",
            "3. Measure the distance between fingertips. Touch (0 overlap) is Good, overlap is Excellent, <2\" apart is Average, and >2\" apart is Poor.",
            "4. Switch hands to perform the test on the opposite shoulder."
          ]
        };
      case "strength":
        return {
          title: "Strength & Endurance Test Instructions",
          content: [
            "• Push-up Test: Begin in push-up position (toes or knees). Lower upper body to bend elbows to 90 degrees and push up. Keep body flat. Complete as many reps as possible without breaking form.",
            "• Wall Sit Test: Place back against the wall, feet 3ft out. Slide down to a 90-degree knee/hip angle. Hold position as long as possible. Note: Standards are adjusted by -5s per decade above age 35.",
            "• Plank Test: Hold a forearm-and-toes plank position with neutral spine. Stop when hips sag or lift.",
            "• Amended 1-Min Sit-ups: Lie flat, knees bent, feet flat. Slide hands along thighs to touch the tops of knees without pulling neck. Count total reps in 1 minute."
          ]
        };
      case "stepTest":
        return {
          title: "3-Minute Step Test Instructions",
          content: [
            "1. Step up and down on a 12-inch bench or step at a steady pace of 24 steps per minute for exactly 3 minutes.",
            "2. Immediately when 3 minutes are up, sit down on the step.",
            "3. Count your heart rate pulse at the wrist or neck for one full minute.",
            "4. Record the BPM pulse rate. A lower pulse rate indicates better cardiovascular endurance."
          ]
        };
      case "fitTest":
        return {
          title: "Fit Test Instructions",
          content: [
            "1. Cardiovascular fitness treadmill or cycle fitness test.",
            "2. Note details like speed, incline, duration, and post-exercise heart rate.",
            "3. Used to log custom VO2 max estimates, heart rate recovery details, or aerobic thresholds."
          ]
        };
      default:
        return { title: "Instructions", content: [] };
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-850 pb-2">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white uppercase flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-blue-500" />
            <span>Assessments</span>
          </h1>
          <p className="text-[10px] text-zinc-550 font-bold uppercase mt-0.5">Demographics & Evaluations</p>
        </div>
        <div className="flex bg-zinc-900 border border-zinc-800 p-0.5 rounded-xl text-xs font-black uppercase">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`py-1.5 px-3 rounded-lg transition-all ${
              activeTab === "dashboard" ? "bg-zinc-800 text-white shadow-sm" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`py-1.5 px-3 rounded-lg transition-all ${
              activeTab === "history" ? "bg-zinc-800 text-white shadow-sm" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            History
          </button>
        </div>
      </div>

      {/* Profile Demographics Guardrail check */}
      {!isProfileComplete && (
        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-6 space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-500/10 text-rose-400">
              <User2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm">Demographics Required</h3>
              <p className="text-xs text-zinc-450 leading-relaxed mt-0.5">
                Biological sex and birthdate are mandatory to look up correct evaluation scoring norm tables.
              </p>
            </div>
          </div>

          <form onSubmit={handleDemographicsUpdate} className="space-y-4 border-t border-zinc-800/80 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] font-bold text-zinc-450 uppercase tracking-wider">Biological Sex</label>
                <select
                  value={unlockSex}
                  onChange={(e) => setUnlockSex(e.target.value as "male" | "female")}
                  className="w-full rounded-xl bg-zinc-950 p-3 text-xs font-bold text-white border border-zinc-800 outline-none focus:border-zinc-700"
                  required
                >
                  <option value="" disabled>Select...</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[9px] font-bold text-zinc-450 uppercase tracking-wider">Birthdate</label>
                <input
                  type="date"
                  value={unlockBirthdate}
                  onChange={(e) => setUnlockBirthdate(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 p-2.5 text-xs font-bold text-zinc-450 border border-zinc-800 outline-none focus:border-zinc-700"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-blue-500 py-3 text-xs font-bold text-white hover:bg-blue-600 transition shadow-lg shadow-blue-500/10"
            >
              Update Demographics & Unlock Assessments
            </button>
          </form>
        </div>
      )}

      {/* DASHBOARD TAB (Split modules cards list) */}
      {activeTab === "dashboard" && isProfileComplete && (
        <div className="space-y-6 animate-in fade-in duration-300">
          
          {/* Notifications / Overdue Reminders Banner */}
          {notificationsList.length > 0 && (
            <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 space-y-3 shadow-lg">
              <div className="flex items-center gap-2 text-rose-400">
                <Bell className="h-4 w-4 text-rose-500" />
                <h4 className="text-xs font-black uppercase tracking-wider">Test Reminders</h4>
              </div>
              <div className="divide-y divide-zinc-900/60 space-y-2">
                {notificationsList.map((item) => (
                  <div key={item.id} className="flex justify-between items-center text-xs pt-2 first:pt-0">
                    <span className="text-zinc-350">{item.name} is due for evaluation.</span>
                    <button
                      onClick={() => setExpandedCard(expandedCard === item.id ? null : item.id)}
                      className="text-[10px] font-black text-rose-400 hover:text-rose-300 uppercase tracking-wider"
                    >
                      Log Test
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Demographics Summary */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/30 p-4 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-yellow-500" />
              <span className="font-medium text-zinc-350">
                Logged in as <strong className="text-white capitalize">{profile?.sex}</strong>, age{" "}
                <strong className="text-white">{currentAge}</strong>
              </span>
            </div>
            <span className="text-[9px] font-bold bg-zinc-800 text-zinc-400 py-1 px-2.5 rounded-lg border border-zinc-700">
              Active: {weightLabel}/{lengthLabel}
            </span>
          </div>

          {/* Assessments Modules Lists */}
          <div className="space-y-4">
            
            {/* 1. Body Composition */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Dumbbell className="h-5 w-5 text-blue-500" />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-white text-sm">Body Composition</h3>
                      <button
                        type="button"
                        onClick={() => setActiveInstruction(getInstructions("bodyComp"))}
                        className="text-zinc-500 hover:text-zinc-300"
                        title="Instructions"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[9px] text-zinc-550 font-bold uppercase mt-0.5">Rec: Every 2 weeks</p>
                  </div>
                </div>
                {/* Status Badge */}
                <div className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${modules[0].badgeColor}`}>
                  {modules[0].status}
                </div>
              </div>

              {/* Status & Next date preview */}
              <div className="flex justify-between items-center text-[10px] text-zinc-500">
                <span>
                  Last: {bodyCompData.lastCompleted
                    ? bodyCompData.lastCompleted.toLocaleDateString()
                    : "Never"}
                </span>
                {modules[0].nextDate && (
                  <span>Next test: {modules[0].nextDate.toLocaleDateString()}</span>
                )}
              </div>

              {/* Quick Results Preview */}
              {bodyCompData.weight && (
                <div className="bg-zinc-950/40 p-2.5 rounded-xl border border-zinc-900 flex justify-between text-xs font-semibold">
                  <span className="text-zinc-400">Weight: <strong className="text-white">{bodyCompData.weight.value} {weightLabel}</strong></span>
                  {bodyCompData.bodyFat && (
                    <span className="text-zinc-400">Body Fat: <strong className="text-white">{bodyCompData.bodyFat.value}%</strong></span>
                  )}
                </div>
              )}

              {/* Expand Trigger */}
              {expandedCard !== "bodyComp" ? (
                <button
                  onClick={() => setExpandedCard("bodyComp")}
                  className="w-full text-center py-2 border border-zinc-800 hover:bg-zinc-900/30 rounded-xl text-xs font-bold text-blue-400"
                >
                  Log Entry
                </button>
              ) : (
                <form onSubmit={handleSaveBodyComp} className="space-y-4 border-t border-zinc-900 pt-3 animate-in slide-in-from-top duration-200">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Weight ({weightLabel})</label>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="e.g. 185"
                        value={weightInput}
                        onChange={(e) => setWeightInput(e.target.value)}
                        className="rounded-lg bg-zinc-950 p-2 text-xs text-white border border-zinc-850 outline-none"
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Body Fat %</label>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="e.g. 15.2"
                        value={bodyFatInput}
                        onChange={(e) => setBodyFatInput(e.target.value)}
                        className="rounded-lg bg-zinc-950 p-2 text-xs text-white border border-zinc-850 outline-none"
                      />
                    </div>
                  </div>

                  {/* Real-time rating displays */}
                  {parseFloat(weightInput) > 0 && parseFloat(bodyFatInput) > 0 && (
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-900 space-y-2">
                      <span className="text-[9px] font-black text-zinc-550 uppercase block tracking-wide">Body Fat Percentile</span>
                      <NormDistributionChart
                        value={parseFloat(bodyFatInput)}
                        bands={getBodyFatBands((profile?.sex || "male") as "male" | "female", currentAge)}
                        unit="%"
                      />
                    </div>
                  )}

                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setExpandedCard(null)}
                      className="px-3 py-1.5 text-xs font-bold text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 transition text-xs font-bold text-white shadow-md shadow-blue-500/10"
                    >
                      Save Results
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 2. Circumference Measurements */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-indigo-400" />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-white text-sm">Circumferences</h3>
                      <button
                        type="button"
                        onClick={() => setActiveInstruction(getInstructions("circumference"))}
                        className="text-zinc-500 hover:text-zinc-300"
                        title="Instructions"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[9px] text-zinc-550 font-bold uppercase mt-0.5">Rec: Every 30 days</p>
                  </div>
                </div>
                <div className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${modules[1].badgeColor}`}>
                  {modules[1].status}
                </div>
              </div>

              <div className="flex justify-between items-center text-[10px] text-zinc-500">
                <span>
                  Last: {circumData.lastCompleted
                    ? circumData.lastCompleted.toLocaleDateString()
                    : "Never"}
                </span>
                {modules[1].nextDate && (
                  <span>Next test: {modules[1].nextDate.toLocaleDateString()}</span>
                )}
              </div>

              {/* Expand Trigger */}
              {expandedCard !== "circumference" ? (
                <button
                  onClick={() => setExpandedCard("circumference")}
                  className="w-full text-center py-2 border border-zinc-800 hover:bg-zinc-900/30 rounded-xl text-xs font-bold text-blue-400"
                >
                  Log Entry
                </button>
              ) : (
                <form onSubmit={handleSaveCircumference} className="space-y-4 border-t border-zinc-900 pt-3 animate-in slide-in-from-top duration-200">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Neck", val: neck, set: setNeck },
                      { label: "Chest", val: chest, set: setChest },
                      { label: "Shoulders", val: shoulders, set: setShoulders },
                      { label: "Waist", val: waist, set: setWaist },
                      { label: "Hips", val: hips, set: setHips },
                      { label: "Bicep (L)", val: bicepL, set: setBicepL },
                      { label: "Bicep (R)", val: bicepR, set: setBicepR },
                      { label: "Thigh (L)", val: thighL, set: setThighL },
                      { label: "Thigh (R)", val: thighR, set: setThighR },
                      { label: "Calf (L)", val: calfL, set: setCalfL },
                      { label: "Calf (R)", val: calfR, set: setCalfR },
                    ].map((c) => (
                      <div key={c.label} className="flex flex-col gap-0.5">
                        <label className="text-[8px] font-extrabold text-zinc-550 uppercase tracking-wider">{c.label} ({lengthLabel})</label>
                        <input
                          type="number"
                          step="0.1"
                          placeholder="0.0"
                          value={c.val}
                          onChange={(e) => c.set(e.target.value)}
                          className="rounded-lg bg-zinc-950 p-2 text-xs text-white border border-zinc-850 outline-none text-center"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setExpandedCard(null)}
                      className="px-3 py-1.5 text-xs font-bold text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 transition text-xs font-bold text-white"
                    >
                      Save Measurements
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 3. Overhead Squat */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-rose-400" />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-white text-sm">Overhead Squat</h3>
                      <button
                        type="button"
                        onClick={() => setActiveInstruction(getInstructions("overheadSquat"))}
                        className="text-zinc-500 hover:text-zinc-300"
                        title="Instructions"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[9px] text-zinc-550 font-bold uppercase mt-0.5">Rec: Every 2 weeks</p>
                  </div>
                </div>
                <div className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${modules[2].badgeColor}`}>
                  {modules[2].status}
                </div>
              </div>

              <div className="flex justify-between items-center text-[10px] text-zinc-500">
                <span>
                  Last: {ohsData.lastCompleted
                    ? ohsData.lastCompleted.toLocaleDateString()
                    : "Never"}
                </span>
                {modules[2].nextDate && (
                  <span>Next test: {modules[2].nextDate.toLocaleDateString()}</span>
                )}
              </div>

              {/* Preview last compensations */}
              {ohsData.latest?.overheadSquat && (
                <div className="bg-zinc-950/40 p-2.5 rounded-xl border border-zinc-900 text-xs text-zinc-450 leading-relaxed">
                  <span className="block font-black text-white text-[9px] uppercase tracking-wide">Last Compensations:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {Object.entries(ohsData.latest.overheadSquat).map(([k, v]) => v && (
                      <span key={k} className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[8px] text-rose-300 uppercase">
                        {k.replace(/([A-Z])/g, " $1")}
                      </span>
                    ))}
                    {!Object.values(ohsData.latest.overheadSquat).some(v => v) && (
                      <span className="text-emerald-400 italic font-semibold">None (Optimal posture!)</span>
                    )}
                  </div>
                </div>
              )}

              {/* Expand Trigger */}
              {expandedCard !== "overheadSquat" ? (
                <button
                  onClick={() => setExpandedCard("overheadSquat")}
                  className="w-full text-center py-2 border border-zinc-800 hover:bg-zinc-900/30 rounded-xl text-xs font-bold text-blue-400"
                >
                  Log Entry
                </button>
              ) : (
                <form onSubmit={handleSaveOHS} className="space-y-4 border-t border-zinc-900 pt-3 animate-in slide-in-from-top duration-200">
                  <div className="flex items-center gap-2 mb-2">
                    <Calendar className="h-3.5 w-3.5 text-zinc-550" />
                    <input
                      type="date"
                      value={formDates.overheadSquat}
                      onChange={(e) => setFormDate("overheadSquat", e.target.value)}
                      className="rounded bg-zinc-950 p-1 text-[10px] text-white border border-zinc-850"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {[
                      { label: "Feet: Turn Out", checked: feetTurnOut, set: setFeetTurnOut },
                      { label: "Knees: Move Inward", checked: kneesMoveInward, set: setKneesMoveInward },
                      { label: "LPHC: Excessive Forward Lean", checked: lphcForwardLean, set: setLphcForwardLean },
                      { label: "LPHC: Low Back Arches", checked: lphcLowBackArches, set: setLphcLowBackArches },
                      { label: "Upper Body: Arms Fall Forward", checked: armsFallForward, set: setArmsFallForward },
                    ].map((item) => (
                      <label
                        key={item.label}
                        className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer select-none transition ${
                          item.checked
                            ? "bg-rose-500/5 border-rose-500/30 text-rose-300"
                            : "bg-zinc-950/20 border-zinc-850 text-zinc-450 hover:bg-zinc-900/30"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={(e) => item.set(e.target.checked)}
                          className="rounded border-zinc-800 text-rose-500 focus:ring-rose-500 bg-zinc-950 h-4 w-4"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>

                  {/* Muscle Imbalance readout */}
                  {realTimeImbalances.overactive.length > 0 && (
                    <div className="rounded-xl border border-zinc-850 bg-zinc-950 p-3 space-y-2 text-[10px]">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className="font-extrabold text-rose-400 block uppercase">Overactive</span>
                          <ul className="list-disc list-inside text-zinc-400 mt-0.5">
                            {realTimeImbalances.overactive.slice(0, 4).map(m => <li key={m}>{m}</li>)}
                          </ul>
                        </div>
                        <div>
                          <span className="font-extrabold text-blue-400 block uppercase">Underactive</span>
                          <ul className="list-disc list-inside text-zinc-400 mt-0.5">
                            {realTimeImbalances.underactive.slice(0, 4).map(m => <li key={m}>{m}</li>)}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setExpandedCard(null)}
                      className="px-3 py-1.5 text-xs font-bold text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 transition text-xs font-bold text-white"
                    >
                      Save Results
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 4. Shoulder Flexibility */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-emerald-400" />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-white text-sm">Shoulder Flexibility</h3>
                      <button
                        type="button"
                        onClick={() => setActiveInstruction(getInstructions("shoulderFlexibility"))}
                        className="text-zinc-500 hover:text-zinc-300"
                        title="Instructions"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[9px] text-zinc-550 font-bold uppercase mt-0.5">Rec: Every 30 days</p>
                  </div>
                </div>
                <div className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${modules[3].badgeColor}`}>
                  {modules[3].status}
                </div>
              </div>

              <div className="flex justify-between items-center text-[10px] text-zinc-500">
                <span>
                  Last: {flexData.lastCompleted
                    ? flexData.lastCompleted.toLocaleDateString()
                    : "Never"}
                </span>
                {modules[3].nextDate && (
                  <span>Next test: {modules[3].nextDate.toLocaleDateString()}</span>
                )}
              </div>

              {/* Last results preview */}
              {flexData.latest?.shoulderFlexibility && (
                <div className="bg-zinc-950/40 p-2.5 rounded-xl border border-zinc-900 text-xs font-semibold flex justify-between text-zinc-400">
                  <span>Left: <strong className="text-white">{flexData.latest.shoulderFlexibility.leftInches} {lengthLabel} ({getShoulderFlexibilityRating(flexData.latest.shoulderFlexibility.leftInches, flexData.latest.shoulderFlexibility.leftOverlap)})</strong></span>
                  <span>Right: <strong className="text-white">{flexData.latest.shoulderFlexibility.rightInches} {lengthLabel} ({getShoulderFlexibilityRating(flexData.latest.shoulderFlexibility.rightInches, flexData.latest.shoulderFlexibility.rightOverlap)})</strong></span>
                </div>
              )}

              {/* Expand Trigger */}
              {expandedCard !== "shoulderFlexibility" ? (
                <button
                  onClick={() => setExpandedCard("shoulderFlexibility")}
                  className="w-full text-center py-2 border border-zinc-800 hover:bg-zinc-900/30 rounded-xl text-xs font-bold text-blue-400"
                >
                  Log Entry
                </button>
              ) : (
                <form onSubmit={handleSaveFlexibility} className="space-y-4 border-t border-zinc-900 pt-3 animate-in slide-in-from-top duration-200">
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar className="h-3.5 w-3.5 text-zinc-550" />
                    <input
                      type="date"
                      value={formDates.shoulderFlexibility}
                      onChange={(e) => setFormDate("shoulderFlexibility", e.target.value)}
                      className="rounded bg-zinc-950 p-1 text-[10px] text-white border border-zinc-850"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Left */}
                    <div className="space-y-2 bg-zinc-950/30 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[10px] font-black text-white uppercase block">Left Shoulder</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShoulderLeftOverlap(true)}
                          className={`flex-1 py-1 text-[9px] font-bold uppercase rounded border transition ${
                            shoulderLeftOverlap ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "border-zinc-850 text-zinc-450"
                          }`}
                        >
                          Overlap
                        </button>
                        <button
                          type="button"
                          onClick={() => setShoulderLeftOverlap(false)}
                          className={`flex-1 py-1 text-[9px] font-bold uppercase rounded border transition ${
                            !shoulderLeftOverlap ? "bg-rose-500/10 text-rose-400 border-rose-500/30" : "border-zinc-850 text-zinc-450"
                          }`}
                        >
                          Gap
                        </button>
                      </div>
                      <input
                        type="number"
                        step="0.1"
                        placeholder={`Distance (${lengthLabel})`}
                        value={shoulderLeftInches}
                        onChange={(e) => setShoulderLeftInches(e.target.value)}
                        className="w-full rounded bg-zinc-950 p-2 text-xs text-white border border-zinc-850 text-center outline-none"
                      />
                    </div>

                    {/* Right */}
                    <div className="space-y-2 bg-zinc-950/30 p-3 rounded-xl border border-zinc-850">
                      <span className="text-[10px] font-black text-white uppercase block">Right Shoulder</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShoulderRightOverlap(true)}
                          className={`flex-1 py-1 text-[9px] font-bold uppercase rounded border transition ${
                            shoulderRightOverlap ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "border-zinc-850 text-zinc-450"
                          }`}
                        >
                          Overlap
                        </button>
                        <button
                          type="button"
                          onClick={() => setShoulderRightOverlap(false)}
                          className={`flex-1 py-1 text-[9px] font-bold uppercase rounded border transition ${
                            !shoulderRightOverlap ? "bg-rose-500/10 text-rose-400 border-rose-500/30" : "border-zinc-850 text-zinc-450"
                          }`}
                        >
                          Gap
                        </button>
                      </div>
                      <input
                        type="number"
                        step="0.1"
                        placeholder={`Distance (${lengthLabel})`}
                        value={shoulderRightInches}
                        onChange={(e) => setShoulderRightInches(e.target.value)}
                        className="w-full rounded bg-zinc-950 p-2 text-xs text-white border border-zinc-850 text-center outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setExpandedCard(null)}
                      className="px-3 py-1.5 text-xs font-bold text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 transition text-xs font-bold text-white"
                    >
                      Save Results
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 5. Strength Test Group */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ClipboardList className="h-5 w-5 text-yellow-400" />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-white text-sm">Strength Test Group</h3>
                      <button
                        type="button"
                        onClick={() => setActiveInstruction(getInstructions("strength"))}
                        className="text-zinc-500 hover:text-zinc-300"
                        title="Instructions"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[9px] text-zinc-550 font-bold uppercase mt-0.5">Rec: Weekly</p>
                  </div>
                </div>
                <div className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${modules[4].badgeColor}`}>
                  {modules[4].status}
                </div>
              </div>

              <div className="flex justify-between items-center text-[10px] text-zinc-500">
                <span>
                  Last: {strengthData.lastCompleted
                    ? strengthData.lastCompleted.toLocaleDateString()
                    : "Never"}
                </span>
                {modules[4].nextDate && (
                  <span>Next test: {modules[4].nextDate.toLocaleDateString()}</span>
                )}
              </div>

              {/* Quick results preview */}
              {strengthData.latest?.strength && (
                <div className="bg-zinc-950/40 p-2.5 rounded-xl border border-zinc-900 text-[10px] text-zinc-450 grid grid-cols-4 gap-1 text-center font-bold">
                  <div>Push: <span className="text-white block text-xs">{strengthData.latest.strength.pushUps}</span></div>
                  <div>Wall Sit: <span className="text-white block text-xs">{strengthData.latest.strength.wallSit}s</span></div>
                  <div>Plank: <span className="text-white block text-xs">{strengthData.latest.strength.plank}s</span></div>
                  <div>Sit-ups: <span className="text-white block text-xs">{strengthData.latest.strength.sitUps}</span></div>
                </div>
              )}

              {/* Expand Trigger */}
              {expandedCard !== "strength" ? (
                <button
                  onClick={() => setExpandedCard("strength")}
                  className="w-full text-center py-2 border border-zinc-800 hover:bg-zinc-900/30 rounded-xl text-xs font-bold text-blue-400"
                >
                  Log Entry
                </button>
              ) : (
                <form onSubmit={handleSaveStrength} className="space-y-4 border-t border-zinc-900 pt-3 animate-in slide-in-from-top duration-200">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-zinc-550" />
                    <input
                      type="date"
                      value={formDates.strength}
                      onChange={(e) => setFormDate("strength", e.target.value)}
                      className="rounded bg-zinc-950 p-1 text-[10px] text-white border border-zinc-850"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Push-ups (reps)</label>
                      <input
                        type="number"
                        placeholder="Reps"
                        value={pushUps}
                        onChange={(e) => setPushUps(e.target.value)}
                        className="rounded bg-zinc-950 p-2 text-xs text-white border border-zinc-850 outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Wall Sit (seconds)</label>
                      <input
                        type="number"
                        placeholder="Seconds"
                        value={wallSit}
                        onChange={(e) => setWallSit(e.target.value)}
                        className="rounded bg-zinc-950 p-2 text-xs text-white border border-zinc-850 outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Plank (seconds)</label>
                      <input
                        type="number"
                        placeholder="Seconds"
                        value={plank}
                        onChange={(e) => setPlank(e.target.value)}
                        className="rounded bg-zinc-950 p-2 text-xs text-white border border-zinc-850 outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Amended Sit-ups</label>
                      <input
                        type="number"
                        placeholder="Reps"
                        value={sitUps}
                        onChange={(e) => setSitUps(e.target.value)}
                        className="rounded bg-zinc-950 p-2 text-xs text-white border border-zinc-850 outline-none"
                      />
                    </div>
                  </div>

                  {/* Real-time scoring display */}
                  {parseInt(pushUps) > 0 && profile?.sex && (
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-900 space-y-1">
                      <span className="text-[9px] font-black text-zinc-550 uppercase block tracking-wide">Pushups Percentile</span>
                      <NormDistributionChart
                        value={parseInt(pushUps)}
                        bands={getPushupBands(userSex, currentAge)}
                        unit=" reps"
                      />
                    </div>
                  )}

                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setExpandedCard(null)}
                      className="px-3 py-1.5 text-xs font-bold text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 transition text-xs font-bold text-white"
                    >
                      Save Results
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 6. 3-Minute Step Test */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-emerald-400" />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-white text-sm">3-Minute Step Test</h3>
                      <button
                        type="button"
                        onClick={() => setActiveInstruction(getInstructions("stepTest"))}
                        className="text-zinc-500 hover:text-zinc-300"
                        title="Instructions"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[9px] text-zinc-550 font-bold uppercase mt-0.5">Rec: Every 30 days</p>
                  </div>
                </div>
                <div className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${modules[5].badgeColor}`}>
                  {modules[5].status}
                </div>
              </div>

              <div className="flex justify-between items-center text-[10px] text-zinc-500">
                <span>
                  Last: {stepData.lastCompleted
                    ? stepData.lastCompleted.toLocaleDateString()
                    : "Never"}
                </span>
                {modules[5].nextDate && (
                  <span>Next test: {modules[5].nextDate.toLocaleDateString()}</span>
                )}
              </div>

              {stepData.latest?.stepTestPulse && (
                <div className="bg-zinc-950/40 p-2.5 rounded-xl border border-zinc-900 text-xs font-semibold text-zinc-400">
                  Pulse rate: <strong className="text-white">{stepData.latest.stepTestPulse} bpm ({getStepTestRating(stepData.latest.stepTestPulse, userSex, stepData.latest.calculatedAge)})</strong>
                </div>
              )}

              {/* Expand Trigger */}
              {expandedCard !== "stepTest" ? (
                <button
                  onClick={() => setExpandedCard("stepTest")}
                  className="w-full text-center py-2 border border-zinc-800 hover:bg-zinc-900/30 rounded-xl text-xs font-bold text-blue-400"
                >
                  Log Entry
                </button>
              ) : (
                <form onSubmit={handleSaveStepTest} className="space-y-4 border-t border-zinc-900 pt-3 animate-in slide-in-from-top duration-200">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-zinc-550" />
                    <input
                      type="date"
                      value={formDates.stepTest}
                      onChange={(e) => setFormDate("stepTest", e.target.value)}
                      className="rounded bg-zinc-950 p-1 text-[10px] text-white border border-zinc-850"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Pulse Rate (1-min post-exercise BPM)</label>
                    <input
                      type="number"
                      placeholder="Pulse Rate"
                      value={stepTestPulse}
                      onChange={(e) => setStepTestPulse(e.target.value)}
                      className="rounded bg-zinc-950 p-2 text-xs text-white border border-zinc-850 outline-none"
                      required
                    />
                  </div>

                  {parseInt(stepTestPulse) > 0 && profile?.sex && (
                    <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-900 space-y-1">
                      <span className="text-[9px] font-black text-zinc-550 uppercase block tracking-wide">Cardiovascular Percentile</span>
                      <NormDistributionChart
                        value={parseInt(stepTestPulse)}
                        bands={getStepTestBands(userSex, currentAge)}
                        unit=" bpm"
                      />
                    </div>
                  )}

                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setExpandedCard(null)}
                      className="px-3 py-1.5 text-xs font-bold text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 transition text-xs font-bold text-white"
                    >
                      Save Results
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* 7. Fit Test (Treadmill/Bike) */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ClipboardList className="h-5 w-5 text-indigo-400" />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-white text-sm">Treadmill Fit Test</h3>
                      <button
                        type="button"
                        onClick={() => setActiveInstruction(getInstructions("fitTest"))}
                        className="text-zinc-500 hover:text-zinc-300"
                        title="Instructions"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[9px] text-zinc-550 font-bold uppercase mt-0.5">Rec: Every 2 weeks</p>
                  </div>
                </div>
                <div className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${modules[6].badgeColor}`}>
                  {modules[6].status}
                </div>
              </div>

              <div className="flex justify-between items-center text-[10px] text-zinc-500">
                <span>
                  Last: {fitData.lastCompleted
                    ? fitData.lastCompleted.toLocaleDateString()
                    : "Never"}
                </span>
                {modules[6].nextDate && (
                  <span>Next test: {modules[6].nextDate.toLocaleDateString()}</span>
                )}
              </div>

              {fitData.latest?.fitTestNotes && (
                <div className="bg-zinc-950/40 p-3 rounded-xl border border-zinc-900 text-xs text-zinc-300 italic leading-relaxed">
                  "{fitData.latest.fitTestNotes}"
                </div>
              )}

              {/* Expand Trigger */}
              {expandedCard !== "fitTest" ? (
                <button
                  onClick={() => setExpandedCard("fitTest")}
                  className="w-full text-center py-2 border border-zinc-800 hover:bg-zinc-900/30 rounded-xl text-xs font-bold text-blue-400"
                >
                  Log Entry
                </button>
              ) : (
                <form onSubmit={handleSaveFitTest} className="space-y-4 border-t border-zinc-900 pt-3 animate-in slide-in-from-top duration-200">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-zinc-550" />
                    <input
                      type="date"
                      value={formDates.fitTest}
                      onChange={(e) => setFormDate("fitTest", e.target.value)}
                      className="rounded bg-zinc-950 p-1 text-[10px] text-white border border-zinc-850"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Fit Test Notes (Protocols / Recovery Details)</label>
                    <textarea
                      placeholder="e.g. Completed 1.5 miles on treadmill at 6.0 mph, 1.5% incline. Post-exercise pulse 142 bpm."
                      value={fitTestNotes}
                      onChange={(e) => setFitTestNotes(e.target.value)}
                      rows={3}
                      className="w-full rounded bg-zinc-950 p-3 text-xs text-white placeholder-zinc-700 border border-zinc-850 outline-none resize-none focus:border-zinc-750"
                      required
                    />
                  </div>

                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setExpandedCard(null)}
                      className="px-3 py-1.5 text-xs font-bold text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 transition text-xs font-bold text-white"
                    >
                      Save Notes
                    </button>
                  </div>
                </form>
              )}
            </div>

          </div>
        </div>
      )}

      {/* HISTORY & COMPARISONS TAB */}
      {activeTab === "history" && isProfileComplete && (
        <div className="space-y-6 animate-in fade-in duration-300 animate-in slide-in-from-bottom duration-300">
          
          {assessments.length === 0 ? (
            <div className="text-center py-16 rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/10 space-y-2 text-xs">
              <span className="text-zinc-500 italic block">No evaluation history records logged yet.</span>
            </div>
          ) : (
            <div className="space-y-4">
              <h4 className="text-xs font-black text-zinc-400 uppercase tracking-wider">Evaluation History logs</h4>
              
              <div className="space-y-2.5">
                {assessments.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-zinc-850 bg-zinc-900/20 p-4 transition hover:bg-zinc-900/30 overflow-hidden"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <span className="text-xs font-black text-white">
                          {new Date(a.date).toLocaleDateString(undefined, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            year: "numeric"
                          })}
                        </span>
                        <span className="block text-[9px] font-black uppercase text-blue-400 tracking-wider mt-0.5">
                          {a.testType.replace(/([A-Z])/g, " $1")}
                        </span>
                      </div>
                      <button
                        onClick={async () => {
                          if (confirm("Delete this assessment log?")) {
                            await deleteAssessment(a.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-zinc-550 hover:bg-zinc-800 hover:text-red-400 transition"
                        title="Delete log"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Result Content details */}
                    <div className="mt-3.5 bg-zinc-950/60 p-3 rounded-xl border border-zinc-900 text-[11px] leading-relaxed text-zinc-400">
                      {a.testType === "overheadSquat" && a.overheadSquat && (
                        <div className="space-y-2">
                          <span className="font-extrabold text-white block uppercase text-[9px] tracking-wide">Compensations</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {Object.entries(a.overheadSquat).map(([k, v]) => v && (
                              <span key={k} className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[8px] text-rose-400 uppercase">
                                {k.replace(/([A-Z])/g, " $1")}
                              </span>
                            ))}
                            {!Object.values(a.overheadSquat).some(v => v) && (
                              <span className="text-emerald-400 italic">None (Optimal posture!)</span>
                            )}
                          </div>
                        </div>
                      )}

                      {a.testType === "shoulderFlexibility" && a.shoulderFlexibility && (
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <span className="text-[9px] font-black text-zinc-500 uppercase tracking-wide block">Left Shoulder</span>
                            <span className="font-bold text-white">
                              {a.shoulderFlexibility.leftInches} {lengthLabel} ({getShoulderFlexibilityRating(a.shoulderFlexibility.leftInches, a.shoulderFlexibility.leftOverlap)})
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] font-black text-zinc-500 uppercase tracking-wide block">Right Shoulder</span>
                            <span className="font-bold text-white">
                              {a.shoulderFlexibility.rightInches} {lengthLabel} ({getShoulderFlexibilityRating(a.shoulderFlexibility.rightInches, a.shoulderFlexibility.rightOverlap)})
                            </span>
                          </div>
                        </div>
                      )}

                      {a.testType === "strength" && a.strength && (
                        <div className="grid grid-cols-4 gap-2 text-center">
                          <div>Push-ups <span className="text-white block font-bold text-xs">{a.strength.pushUps}</span></div>
                          <div>Wall Sit <span className="text-white block font-bold text-xs">{a.strength.wallSit}s</span></div>
                          <div>Plank <span className="text-white block font-bold text-xs">{a.strength.plank}s</span></div>
                          <div>Situps <span className="text-white block font-bold text-xs">{a.strength.sitUps}</span></div>
                        </div>
                      )}

                      {a.testType === "stepTest" && a.stepTestPulse && (
                        <div>
                          Pulse Rate: <strong className="text-white">{a.stepTestPulse} bpm</strong> ({getStepTestRating(a.stepTestPulse, a.sex, a.calculatedAge)})
                        </div>
                      )}

                      {a.testType === "fitTest" && a.fitTestNotes && (
                        <div className="italic text-zinc-300">
                          "{a.fitTestNotes}"
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* PDF INSTRUCTIONS POPUP MODAL */}
      {activeInstruction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-800 p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                <Info className="h-4.5 w-4.5 text-blue-500" />
                <span>{activeInstruction.title}</span>
              </h3>
              <button
                onClick={() => setActiveInstruction(null)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-zinc-300 leading-relaxed custom-scrollbar max-h-72 overflow-y-auto pr-1">
              {activeInstruction.content.map((paragraph, idx) => (
                <p key={idx} className="bg-zinc-950/45 p-2 rounded-lg border border-zinc-900/50">
                  {paragraph}
                </p>
              ))}
            </div>

            <button
              onClick={() => setActiveInstruction(null)}
              className="w-full rounded-xl bg-blue-500 py-3 text-xs font-bold text-white uppercase tracking-wider"
            >
              Close instructions
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
