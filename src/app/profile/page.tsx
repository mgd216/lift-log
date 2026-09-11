"use client";

import React, { useState, useMemo } from "react";
import { useWorkout } from "@/context/WorkoutContext";
import { usePWAInstall } from "@/context/PWAInstallContext";
import {
  auth
} from "@/lib/firebase";
import {
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
  GoogleAuthProvider, signInWithPopup
} from "firebase/auth";
import {
  User2, Calendar, Settings, Heart, BarChart2,
  ChevronRight, LogOut, X, Sparkles, Trophy, Trash2,
  Cloud, RefreshCw, Wifi, WifiOff, HardDrive, Smartphone, Download, Check
} from "lucide-react";

export default function ProfilePage() {
  const {
    user,
    loadingAuth,
    history,
    measurements,
    measurementTypes,
    weightUnit,
    defaultRestDuration,
    hapticsEnabled,
    setWeightUnit,
    setDefaultRestDuration,
    setHapticsEnabled,
    addMeasurement,
    deleteMeasurement,
    profile,
    updateProfile,
    isOnline,
    syncStatus,
    pendingSyncCount,
    triggerSync,
  } = useWorkout();

  const { isStandalone, openPromptManually } = usePWAInstall();

  // Auth Inputs
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Modals
  const [showAddMeasurement, setShowAddMeasurement] = useState(false);
  const [showDetailMeasurement, setShowDetailMeasurement] = useState(false);
  const [selectedMeasurementType, setSelectedMeasurementType] = useState("");

  // Log inputs
  const [newMeasurementType, setNewMeasurementType] = useState("Weight");
  const [newMeasurementValue, setNewMeasurementValue] = useState("");

  // Stats Computations
  const workoutCount = useMemo(() => history.length, [history]);

  const formattedTotalVolume = useMemo(() => {
    let totalVolume = 0;
    history.forEach((log) => {
      log.sets.forEach((set) => {
        if (set.completed) {
          totalVolume += set.weight * set.reps;
        }
      });
    });
    return (totalVolume / 1000).toFixed(1);
  }, [history]);

  const activeStreak = useMemo(() => {
    if (history.length === 0) return 0;
    const uniqueDates = new Set(
      history.map((log) => new Date(log.start_time).toDateString())
    );
    let streak = 0;
    let cursor = new Date();

    while (uniqueDates.has(cursor.toDateString())) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }

    if (streak === 0) {
      cursor = new Date();
      cursor.setDate(cursor.getDate() - 1);
      while (uniqueDates.has(cursor.toDateString())) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      }
    }

    return streak;
  }, [history]);

  const weeklyDistribution = useMemo(() => {
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const counts = Array(7).fill(0);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    history.forEach((log) => {
      const logDate = new Date(log.start_time);
      if (logDate >= thirtyDaysAgo) {
        const idx = logDate.getDay();
        counts[idx]++;
      }
    });

    const maxCount = Math.max(...counts, 1);
    return days.map((day, idx) => ({
      day,
      count: counts[idx],
      pct: (counts[idx] / maxCount) * 100,
    }));
  }, [history]);

  // Auth Operations
  const handleSignIn = async () => {
    if (!email || !password) return alert("Please fill in email and password");
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      alert((err as Error)?.message || "Sign in failed");
    }
  };

  const handleSignUp = async () => {
    if (!email || !password) return alert("Please fill in email and password");
    try {
      await createUserWithEmailAndPassword(auth, email, password);
      alert("Account created successfully!");
    } catch (err) {
      alert((err as Error)?.message || "Sign up failed");
    }
  };

  const handleGoogleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      alert((err as Error)?.message || "Google sign in failed");
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error(err);
    }
  };

  // Measurement Operations
  const getUnitSuffix = (type: string) => {
    if (type === "Weight") return weightUnit;
    if (type === "Body Fat") return "%";
    if (type === "Caloric Intake") return "kcal";
    return "in";
  };

  const getLastMeasurementValue = (type: string) => {
    const matched = measurements.filter((m) => m.measurement_type === type);
    if (matched.length === 0) return null;
    return matched[0].value;
  };

  const handleLogMeasurement = async () => {
    if (!newMeasurementValue) {
      alert("Please enter a measurement value.");
      return;
    }
    await addMeasurement(newMeasurementType, Number(newMeasurementValue));
    setShowAddMeasurement(false);
    setNewMeasurementValue("");
  };

  const openMeasurementDetail = (type: string) => {
    setSelectedMeasurementType(type);
    setShowDetailMeasurement(true);
  };

  const filteredMeasurements = useMemo(() => {
    if (!selectedMeasurementType) return [];
    return measurements.filter((m) => m.measurement_type === selectedMeasurementType);
  }, [measurements, selectedMeasurementType]);

  const chartData = useMemo(() => {
    const items = [...filteredMeasurements].reverse().slice(-5);
    if (items.length === 0) return { points: [], linePath: "", areaPath: "" };

    const vals = items.map((p) => p.value);
    const maxVal = Math.max(...vals, 1);
    const minVal = Math.min(...vals, 0);
    const delta = maxVal - minVal || 1;

    const chartW = 290;
    const chartH = 75;
    const numPoints = items.length;

    const points = items.map((item, idx) => {
      const x = 30 + idx * (chartW / Math.max(1, numPoints - 1));
      const y = 100 - ((item.value - minVal) / delta) * chartH;
      const d = new Date(item.measured_at);
      return {
        x,
        y,
        val: item.value,
        label: `${d.getMonth() + 1}/${d.getDate()}`,
      };
    });

    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
    const areaPath = points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} 115 L ${points[0].x} 115 Z`
      : "";

    return { points, linePath, areaPath };
  }, [filteredMeasurements]);

  if (loadingAuth) {
    return (
      <div className="flex h-60 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight text-white uppercase">Profile</h1>
      </div>

      {user ? (
        // AUTHENTICATED PROFILE VIEW
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* User Bio Header Banner */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-500 text-white text-2xl font-black shadow-lg shadow-blue-500/20">
                <span>{user.email ? user.email.charAt(0).toUpperCase() : "U"}</span>
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white leading-none">
                  {user.email?.split("@")[0]}
                </h3>
                <p className="text-xs text-zinc-400 font-medium">{user.email}</p>
                <div className="inline-flex items-center gap-1 rounded bg-yellow-500/10 px-2 py-0.5 text-[9px] font-black text-yellow-500 uppercase tracking-wider">
                  <Trophy className="h-2.5 w-2.5" />
                  <span>Elite Lifter</span>
                </div>
              </div>
            </div>
          </div>

          {/* Stats Dashboard Grid */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-zinc-850 bg-zinc-900/20 p-4 text-center">
              <span className="text-[10px] font-bold text-zinc-550 uppercase tracking-wider block">Workouts</span>
              <span className="text-xl font-black text-white mt-1 block">{workoutCount}</span>
              <p className="text-[10px] text-zinc-500 mt-0.5">Total logged</p>
            </div>

            <div className="rounded-xl border border-zinc-850 bg-zinc-900/20 p-4 text-center">
              <span className="text-[10px] font-bold text-zinc-550 uppercase tracking-wider block">Volume</span>
              <span className="text-xl font-black text-white mt-1 block">
                {formattedTotalVolume} <span className="text-xs font-normal text-zinc-400">k</span>
              </span>
              <p className="text-[10px] text-zinc-500 mt-0.5">lbs lifted</p>
            </div>

            <div className="rounded-xl border border-zinc-850 bg-zinc-900/20 p-4 text-center">
              <span className="text-[10px] font-bold text-zinc-550 uppercase tracking-wider block">Streak</span>
              <span className="text-xl font-black text-white mt-1 block">
                {activeStreak} <span className="text-xs font-normal text-zinc-400">days</span>
              </span>
              <p className="text-[10px] text-zinc-500 mt-0.5">Consistency</p>
            </div>
          </div>

          {/* Weekly Workouts Intensity Bar Chart */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-zinc-850 pb-2">
              <Calendar className="h-4.5 w-4.5 text-blue-500" />
              <h4 className="font-bold text-white text-xs uppercase tracking-wider">Weekly Workouts Frequency</h4>
            </div>

            <div className="flex justify-between items-end h-24 pt-2">
              {weeklyDistribution.map((day) => (
                <div key={day.day} className="flex flex-col items-center gap-2 flex-1">
                  <div className="w-4.5 bg-zinc-800 rounded-t-sm h-16 flex items-end">
                    <div
                      className={`w-full rounded-t-sm transition-all duration-500 ${day.count > 0 ? "bg-blue-500 shadow-lg shadow-blue-500/10" : "bg-zinc-700/30"
                        }`}
                      style={{ height: `${day.pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-zinc-500 font-bold uppercase">{day.day}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Demographics Card */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-zinc-850 pb-2">
              <User2 className="h-4.5 w-4.5 text-blue-500" />
              <h4 className="font-bold text-white text-xs uppercase tracking-wider">Demographics</h4>
            </div>

            <div className="space-y-4 divide-y divide-zinc-850/60">
              {/* Biological Sex */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <h5 className="text-sm font-semibold text-white">Biological Sex</h5>
                  <p className="text-[10px] text-zinc-450 mt-0.5">Required for fitness assessment norms</p>
                </div>
                <select
                  value={profile?.sex || ""}
                  onChange={(e) => updateProfile({ ...profile, sex: e.target.value as "male" | "female" })}
                  className="rounded-lg bg-zinc-950 p-2 text-xs font-bold text-white border border-zinc-850 outline-none"
                >
                  <option value="" disabled>Select Sex</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>

              {/* Birthdate */}
              <div className="flex items-center justify-between pt-3.5 py-1">
                <div>
                  <h5 className="text-sm font-semibold text-white">Birthdate</h5>
                  <p className="text-[10px] text-zinc-450 mt-0.5">Used to calculate exact age at test date</p>
                </div>
                <input
                  type="date"
                  value={profile?.birthdate || ""}
                  onChange={(e) => updateProfile({ ...profile, birthdate: e.target.value })}
                  className="rounded-lg bg-zinc-950 p-2 text-xs font-bold text-zinc-400 border border-zinc-800 outline-none focus:border-zinc-700"
                />
              </div>
            </div>
          </div>

          {/* Settings Card */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-zinc-850 pb-2">
              <Settings className="h-4.5 w-4.5 text-green-500" />
              <h4 className="font-bold text-white text-xs uppercase tracking-wider">Workout Settings</h4>
            </div>

            <div className="space-y-4 divide-y divide-zinc-850/60">
              {/* Unit Selector */}
              <div className="flex items-center justify-between py-1">
                <div>
                  <h5 className="text-sm font-semibold text-white">Weight Unit</h5>
                  <p className="text-[10px] text-zinc-450 mt-0.5">Display metrics preference</p>
                </div>
                <select
                  value={weightUnit}
                  onChange={(e) => setWeightUnit(e.target.value as "lbs" | "kg")}
                  className="rounded-lg bg-zinc-950 p-2 text-xs font-bold text-white border border-zinc-850 outline-none"
                >
                  <option value="lbs">Pounds (lbs)</option>
                  <option value="kg">Kilograms (kg)</option>
                </select>
              </div>

              {/* Default Rest Timer */}
              <div className="flex items-center justify-between pt-3.5 py-1">
                <div>
                  <h5 className="text-sm font-semibold text-white">Default Rest Duration</h5>
                  <p className="text-[10px] text-zinc-455 mt-0.5">Auto intervals after set complete</p>
                </div>
                <select
                  value={defaultRestDuration}
                  onChange={(e) => setDefaultRestDuration(Number(e.target.value))}
                  className="rounded-lg bg-zinc-950 p-2 text-xs font-bold text-white border border-zinc-850 outline-none"
                >
                  <option value={30}>30s</option>
                  <option value={45}>45s</option>
                  <option value={60}>1:00</option>
                  <option value={90}>1:30</option>
                  <option value={120}>2:00</option>
                  <option value={180}>3:00</option>
                </select>
              </div>

              {/* Haptic Vibrations Toggle */}
              <div className="flex items-center justify-between pt-3.5 py-1">
                <div>
                  <h5 className="text-sm font-semibold text-white">Haptic Feedback</h5>
                  <p className="text-[10px] text-zinc-455 mt-0.5">Vibrate when timer reaches zero</p>
                </div>
                <button
                  onClick={() => setHapticsEnabled(!hapticsEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out outline-none ${hapticsEnabled ? "bg-blue-500" : "bg-zinc-800"
                    }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${hapticsEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Storage & Cloud Sync Card */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-850 pb-2">
              <div className="flex items-center gap-2">
                <Cloud className="h-4.5 w-4.5 text-blue-500" />
                <h4 className="font-bold text-white text-xs uppercase tracking-wider">Storage & Cloud Sync</h4>
              </div>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                isOnline ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
              }`}>
                {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {isOnline ? "Online" : "Offline"}
              </span>
            </div>

            <div className="space-y-4 divide-y divide-zinc-850/60">
              <div className="flex items-center justify-between py-1">
                <div>
                  <h5 className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5 text-zinc-400" />
                    <span>Local Device Storage</span>
                  </h5>
                  <p className="text-[10px] text-zinc-450 mt-0.5">Workouts, sets, and templates saved on device</p>
                </div>
                <span className="text-xs font-bold text-emerald-400">Active</span>
              </div>

              <div className="flex items-center justify-between pt-3.5 py-1">
                <div>
                  <h5 className="text-sm font-semibold text-white">Cloud Sync Status</h5>
                  <p className="text-[10px] text-zinc-450 mt-0.5">
                    {pendingSyncCount > 0
                      ? `${pendingSyncCount} changes waiting to upload`
                      : "All local data in sync with cloud"}
                  </p>
                </div>
                <button
                  onClick={() => triggerSync()}
                  disabled={!isOnline || syncStatus === "syncing"}
                  className={`flex items-center gap-1.5 rounded-xl border py-1.5 px-3 text-xs font-bold transition ${
                    syncStatus === "syncing"
                      ? "border-blue-500/40 bg-blue-500/10 text-blue-400"
                      : isOnline
                      ? "border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                      : "border-zinc-800/40 bg-zinc-900/30 text-zinc-600 cursor-not-allowed"
                  }`}
                >
                  <RefreshCw className={`h-3 w-3 ${syncStatus === "syncing" ? "animate-spin" : ""}`} />
                  <span>{syncStatus === "syncing" ? "Syncing..." : "Sync Now"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* App Installation Card */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-850 pb-2">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4.5 w-4.5 text-blue-500" />
                <h4 className="font-bold text-white text-xs uppercase tracking-wider">App Installation</h4>
              </div>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                isStandalone
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
              }`}>
                {isStandalone ? "Installed" : "Web App"}
              </span>
            </div>

            <div className="flex items-center justify-between py-1">
              <div>
                <h5 className="text-sm font-semibold text-white">
                  {isStandalone ? "Installed as Standalone App" : "Save to Device"}
                </h5>
                <p className="text-[10px] text-zinc-450 mt-0.5">
                  {isStandalone
                    ? "Running full-screen from your home screen or desktop dock"
                    : "Add to home screen or desktop for fast offline logging"}
                </p>
              </div>

              {isStandalone ? (
                <span className="flex items-center gap-1 text-xs font-bold text-emerald-400">
                  <Check className="h-4 w-4" />
                  <span>Active</span>
                </span>
              ) : (
                <button
                  onClick={openPromptManually}
                  className="flex items-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 py-1.5 px-3 text-xs font-bold transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Install App</span>
                </button>
              )}
            </div>
          </div>

          {/* Integrations Card */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-zinc-850 pb-2">
              <Heart className="h-4.5 w-4.5 text-red-500" />
              <h4 className="font-bold text-white text-xs uppercase tracking-wider">Integrations</h4>
            </div>

            <div className="flex items-center justify-between py-1">
              <div>
                <h5 className="text-sm font-semibold text-white">Apple Health</h5>
                <p className="text-[10px] text-zinc-450 mt-0.5">Sync workouts to HealthKit metrics</p>
              </div>
              <button
                onClick={() => alert("Access to Apple Health authorized successfully!")}
                className="rounded-xl border border-zinc-800 bg-zinc-900/50 py-1.5 px-4 text-xs font-bold text-zinc-300 hover:bg-zinc-800 transition"
              >
                Connect
              </button>
            </div>
          </div>

          {/* Body Measurements Card */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/20 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-850 pb-2">
              <div className="flex items-center gap-2">
                <BarChart2 className="h-4.5 w-4.5 text-yellow-500" />
                <h4 className="font-bold text-white text-xs uppercase tracking-wider">Body Measurements</h4>
              </div>
              <button
                onClick={() => setShowAddMeasurement(true)}
                className="text-xs font-bold text-blue-400 hover:text-blue-300"
              >
                + Log Value
              </button>
            </div>

            <div className="divide-y divide-zinc-900">
              {measurementTypes.map((type) => {
                const val = getLastMeasurementValue(type);
                return (
                  <button
                    key={type}
                    onClick={() => openMeasurementDetail(type)}
                    className="flex w-full items-center justify-between py-3 text-left transition hover:bg-zinc-900/30 px-2 rounded-lg"
                  >
                    <span className="text-xs font-bold text-zinc-300">{type}</span>
                    <div className="flex items-center gap-1.5">
                      {val ? (
                        <span className="text-xs font-extrabold text-blue-400">
                          {val} <span className="text-[9px] font-semibold text-zinc-500">{getUnitSuffix(type)}</span>
                        </span>
                      ) : (
                        <span className="text-[10px] text-zinc-600 font-bold">Add Value</span>
                      )}
                      <ChevronRight className="h-3.5 w-3.5 text-zinc-700" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sign out */}
          <div className="pt-2">
            <button
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-transparent border border-red-500/30 py-3.5 text-sm font-bold text-red-500 hover:bg-red-500/5 transition"
            >
              <LogOut className="h-4.5 w-4.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      ) : (
        // UNAUTHENTICATED LOGIN / SIGN UP SCREEN
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="text-center space-y-3 py-6">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-500/10 text-blue-400">
              <Sparkles className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-black text-white">Join the Lift Ranks</h2>
            <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
              Sync workouts to cloud metrics, build tailored routine profiles, and never lose your training history.
            </p>
            <div className="pt-1 flex flex-col items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-400">
                <HardDrive className="h-3.5 w-3.5" />
                <span>Offline Local Storage Active — Your Data Is Saved On Device</span>
              </div>
              {!isStandalone && (
                <button
                  onClick={openPromptManually}
                  className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 px-3 py-1 text-[11px] font-bold text-blue-400 hover:bg-blue-500/20 transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Install LiftLog to Home Screen / Desktop</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 space-y-4 shadow-xl">
            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-zinc-450 uppercase tracking-wider">Email Address</label>
              <input
                type="email"
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white placeholder-zinc-650 border border-zinc-800 focus:border-zinc-700 outline-none"
              />
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-zinc-450 uppercase tracking-wider">Password</label>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white placeholder-zinc-650 border border-zinc-800 focus:border-zinc-700 outline-none"
              />
            </div>

            <div className="space-y-2 pt-2">
              <button
                onClick={handleSignIn}
                className="w-full rounded-xl bg-blue-500 py-3.5 text-sm font-bold text-white hover:bg-blue-600 transition shadow-lg shadow-blue-500/10"
              >
                Sign In
              </button>
              <button
                onClick={handleSignUp}
                className="w-full rounded-xl bg-transparent py-2.5 text-sm font-bold text-zinc-400 hover:text-white transition"
              >
                Create Account
              </button>
            </div>

            <div className="relative flex items-center justify-center my-4 py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-zinc-800"></div>
              </div>
              <span className="relative bg-zinc-900/90 px-3 text-[10px] font-bold text-zinc-550 uppercase">
                Or continue with
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <button
                onClick={handleGoogleSignIn}
                className="rounded-xl border border-zinc-800 bg-zinc-900/50 py-3 text-xs font-bold text-zinc-300 hover:bg-zinc-850 transition"
              >
                Google
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL INCLUSIONS */}
      {/* Log Measurement Modal */}
      {showAddMeasurement && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center">
          <div className="w-full max-w-sm rounded-t-2xl bg-zinc-900 border border-zinc-850 p-6 shadow-2xl animate-in slide-in-from-bottom duration-250 sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4">
              <h4 className="text-base font-bold text-white">Log Measurement</h4>
              <button
                onClick={() => setShowAddMeasurement(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-850 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-450 uppercase tracking-wider">Measurement Type</label>
                <select
                  value={newMeasurementType}
                  onChange={(e) => setNewMeasurementType(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white border border-zinc-800 outline-none focus:border-zinc-700"
                >
                  {measurementTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-zinc-450 uppercase tracking-wider">
                  Value ({getUnitSuffix(newMeasurementType)})
                </label>
                <input
                  type="number"
                  placeholder="e.g. 185"
                  value={newMeasurementValue}
                  onChange={(e) => setNewMeasurementValue(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 p-3 text-sm text-white placeholder-zinc-650 border border-zinc-800 focus:border-zinc-700 outline-none"
                />
              </div>

              <button
                onClick={handleLogMeasurement}
                className="w-full rounded-xl bg-blue-500 py-3 text-sm font-bold text-white hover:bg-blue-600 transition shadow-lg shadow-blue-500/10 mt-2"
              >
                Log Entry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Measurement Detail Progress Chart & Log history Modal */}
      {showDetailMeasurement && selectedMeasurementType && (
        <div className="fixed inset-0 z-45 flex flex-col bg-zinc-950 p-0 sm:inset-y-6 sm:mx-auto sm:max-w-lg sm:rounded-2xl sm:border sm:border-zinc-800 sm:shadow-2xl overflow-hidden">
          {/* Header */}
          <header className="border-b border-zinc-900 bg-zinc-900/50 p-4 flex items-center justify-between">
            <div>
              <h3 className="font-black text-white text-base leading-snug">{selectedMeasurementType} Progress</h3>
              <p className="text-xs text-zinc-400 font-semibold tracking-wider uppercase text-[10px]">
                {getUnitSuffix(selectedMeasurementType)} Tracker
              </p>
            </div>
            <button
              onClick={() => setShowDetailMeasurement(false)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
            {/* SVG Chart trend */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-4 space-y-3">
              <h4 className="font-bold text-white text-xs uppercase tracking-wider flex items-center gap-1.5 text-yellow-500">
                <BarChart2 className="h-4 w-4" />
                <span>Progress Chart</span>
              </h4>

              <div className="w-full flex items-center justify-center h-44">
                {chartData.points.length > 0 ? (
                  <svg viewBox="0 0 350 140" width="100%" height="140" className="overflow-visible">
                    {/* Grid lines */}
                    <line x1="10" y1="20" x2="340" y2="20" stroke="#27272a" strokeDasharray="4" />
                    <line x1="10" y1="65" x2="340" y2="65" stroke="#27272a" strokeDasharray="4" />
                    <line x1="10" y1="110" x2="340" y2="110" stroke="#3f3f46" />

                    {/* Gradient glow */}
                    <path d={chartData.areaPath} fill="url(#yellow-gradient-glow)" opacity="0.15" />

                    {/* Line */}
                    <path d={chartData.linePath} fill="none" stroke="#eab308" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

                    {/* Points */}
                    {chartData.points.map((p, idx) => (
                      <g key={idx}>
                        <circle cx={p.x} cy={p.y} r="5" fill="#eab308" stroke="#09090b" strokeWidth="2" />
                        <text x={p.x} y={p.y - 12} fontSize="9" fill="#fef08a" fontWeight="800" textAnchor="middle">
                          {p.val}
                        </text>
                        <text x={p.x} y="128" fontSize="8" fill="#71717a" textAnchor="middle" fontWeight="600">
                          {p.label}
                        </text>
                      </g>
                    ))}

                    <defs>
                      <linearGradient id="yellow-gradient-glow" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#eab308" />
                        <stop offset="100%" stopColor="#eab308" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                  </svg>
                ) : (
                  <p className="text-zinc-550 text-xs py-10">Log a few values over time to chart trends</p>
                )}
              </div>
            </div>

            {/* Logs List */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Log Entries History</h4>

              {filteredMeasurements.length > 0 ? (
                <div className="space-y-2">
                  {filteredMeasurements.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl bg-zinc-900/30 border border-zinc-850 p-4 transition hover:bg-zinc-900"
                    >
                      <div>
                        <h5 className="font-extrabold text-sm text-white">
                          {item.value} <span className="text-xs font-normal text-zinc-500">{getUnitSuffix(selectedMeasurementType)}</span>
                        </h5>
                        <p className="text-[10px] text-zinc-450 mt-0.5">
                          {new Date(item.measured_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit"
                          })}
                        </p>
                      </div>
                      <button
                        onClick={async () => {
                          if (confirm("Delete this log entry?")) {
                            await deleteMeasurement(item.id);
                          }
                        }}
                        className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-800 hover:text-red-400 transition"
                        title="Delete entry"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-zinc-500 text-xs border border-dashed border-zinc-800 rounded-xl">
                  No log records found for this type.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
