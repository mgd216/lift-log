import { defineStore } from 'pinia';
import localforage from 'localforage';
import { supabase } from '@/services/supabase';

localforage.config({
  name: 'LiftLog',
  storeName: 'workouts'
});

export type SetType = 'normal' | 'warmup' | 'drop' | 'failure';

export interface SetLog {
  id: string;
  exercise_id: string;
  weight: number;
  reps: number;
  order: number;
  set_type: SetType;
  completed: boolean;
  rest_time: number | null; // rest duration in seconds after this set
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
  notes: string; // Master workout notes (how they felt)
  exercise_notes: WorkoutExerciseNote[]; // Notes per specific exercise in this workout
}

export interface Exercise {
  id: string;
  user_id: string | null;
  name: string;
  category: string; // equipment e.g. barbell, dumbbell
  body_part: string; // target e.g. chest, legs, arms
}

export interface TemplateSet {
  id: string;
  set_type: SetType;
  weight: number;
  reps: number;
  rest_time: number | null; // customizable rest time in seconds after this set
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

export const useWorkoutStore = defineStore('workout', {
  state: () => ({
    activeWorkout: null as WorkoutLog | null,
    history: [] as WorkoutLog[],
    measurements: [] as BodyMeasurement[],
    measurementTypes: [
      'Weight', 'Body Fat', 'Caloric Intake', 'Chest', 
      'Biceps (L)', 'Biceps (R)', 'Forearms (L)', 'Forearms (R)', 
      'Waist', 'Hips', 'Thighs (L)', 'Thighs (R)', 'Calves (L)', 'Calves (R)', 
      'Shoulders', 'Neck'
    ],
    exercises: [
      // Global Defaults
      { id: '1', user_id: null, name: 'Bench Press', category: 'barbell', body_part: 'chest' },
      { id: '2', user_id: null, name: 'Squat', category: 'barbell', body_part: 'legs' },
      { id: '3', user_id: null, name: 'Deadlift', category: 'barbell', body_part: 'legs' },
      { id: '4', user_id: null, name: 'Overhead Press', category: 'barbell', body_part: 'shoulders' },
      { id: '5', user_id: null, name: 'Bicep Curl', category: 'dumbbell', body_part: 'arms' },
      { id: '6', user_id: null, name: 'Lat Pulldown', category: 'machine', body_part: 'back' },
      { id: '7', user_id: null, name: 'Tricep Pushdown', category: 'machine', body_part: 'arms' }
    ] as Exercise[],
    templates: [
      // Seeding a simple global default template if empty
      {
        id: 'default-upper',
        user_id: null,
        name: 'Classic Upper Body',
        notes: 'Great quick workout for chest, shoulders and arms',
        exercises: [
          {
            id: 'tu1',
            exercise_id: '1', // Bench Press
            sets: [
              { id: 'tus1', set_type: 'warmup', weight: 135, reps: 10, rest_time: 90 },
              { id: 'tus2', set_type: 'normal', weight: 185, reps: 10, rest_time: 120 },
              { id: 'tus3', set_type: 'normal', weight: 185, reps: 8, rest_time: 120 }
            ]
          },
          {
            id: 'tu2',
            exercise_id: '5', // Bicep Curl
            sets: [
              { id: 'tus4', set_type: 'normal', weight: 30, reps: 12, rest_time: 60 },
              { id: 'tus5', set_type: 'normal', weight: 30, reps: 10, rest_time: 60 }
            ]
          }
        ]
      }
    ] as WorkoutTemplate[],
    pinnedNotes: {} as Record<string, string>, // keyed by exercise_id -> note text
    restTimer: {
      duration: 120, // default 2 mins in seconds
      timeLeft: 0,
      isRunning: false,
      intervalId: null as any
    }
  }),
  actions: {
    // Exercises Management
    async loadExercises() {
      // Fetch default/custom exercises from Supabase if authenticated
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session) {
        const { data, error } = await supabase
          .from('exercises')
          .select('*')
          .order('name');
        if (!error && data) {
          this.exercises = data;
        }
      }
    },
    async createCustomExercise(name: string, category: string, bodyPart: string) {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData?.session?.user?.id || null;

      const newExercise: Exercise = {
        id: crypto.randomUUID(),
        user_id: userId,
        name,
        category,
        body_part: bodyPart
      };

      this.exercises.push(newExercise);

      if (userId) {
        await supabase.from('exercises').insert({
          id: newExercise.id,
          user_id: userId,
          name: newExercise.name,
          category: newExercise.category,
          body_part: newExercise.body_part
        });
      }
    },

    // Workout Templates Management
    async createOrUpdateTemplate(template: Omit<WorkoutTemplate, 'user_id'>) {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData?.session?.user?.id || null;

      const existingIndex = this.templates.findIndex(t => t.id === template.id);
      const fullTemplate: WorkoutTemplate = {
        ...template,
        user_id: userId
      };

      if (existingIndex !== -1) {
        this.templates[existingIndex] = fullTemplate;
      } else {
        this.templates.push(fullTemplate);
      }

      // Sync custom template with Supabase if authenticated
      if (userId) {
        try {
          // Upsert routine/template master row
          await supabase.from('routines').upsert({
            id: fullTemplate.id,
            user_id: userId,
            name: fullTemplate.name,
            notes: fullTemplate.notes
          });

          // Delete pre-existing exercise templates for this routine to refresh cleanly
          await supabase.from('routine_exercises_template').delete().eq('routine_id', fullTemplate.id);

          for (const [exIdx, ex] of fullTemplate.exercises.entries()) {
            const routineExId = crypto.randomUUID();
            await supabase.from('routine_exercises_template').insert({
              id: routineExId,
              routine_id: fullTemplate.id,
              exercise_id: ex.exercise_id,
              set_order: exIdx + 1
            });

            const setsToInsert = ex.sets.map((set, setIdx) => ({
              id: set.id || crypto.randomUUID(),
              routine_exercise_id: routineExId,
              set_order: setIdx + 1,
              set_type: set.set_type,
              weight: set.weight,
              reps: set.reps,
              rest_time: set.rest_time
            }));

            if (setsToInsert.length > 0) {
              await supabase.from('routine_sets_template').insert(setsToInsert);
            }
          }
        } catch (err) {
          console.error('Failed to sync template to Supabase:', err);
        }
      }
    },
    async deleteTemplate(templateId: string) {
      this.templates = this.templates.filter(t => t.id !== templateId);
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user) {
        await supabase.from('routines').delete().eq('id', templateId);
      }
    },
    async loadTemplates() {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user) {
        // Fetch routines + joined exercises templates + sets
        const { data: routines, error } = await supabase
          .from('routines')
          .select(`
            id,
            name,
            notes,
            routine_exercises_template(
              id,
              exercise_id,
              set_order,
              routine_sets_template(id, set_order, set_type, weight, reps)
            )
          `)
          .order('name');

        if (!error && routines) {
          const fetchedTemplates: WorkoutTemplate[] = routines.map((r: any) => {
            const exercisesSorted = (r.routine_exercises_template || [])
              .sort((a: any, b: any) => a.set_order - b.set_order)
              .map((ex: any) => {
                const setsSorted = (ex.routine_sets_template || [])
                  .sort((a: any, b: any) => a.set_order - b.set_order)
                  .map((set: any) => ({
                    id: set.id,
                    set_type: set.set_type as SetType,
                    weight: parseFloat(set.weight || 0),
                    reps: parseInt(set.reps || 0),
                    rest_time: set.rest_time ? parseInt(set.rest_time) : null
                  }));
                return {
                  id: ex.id,
                  exercise_id: ex.exercise_id,
                  sets: setsSorted
                };
              });

            return {
              id: r.id,
              user_id: sessionData.session.user.id,
              name: r.name,
              notes: r.notes || '',
              exercises: exercisesSorted
            };
          });

          // Merge loaded templates with seeded defaults, filtering out custom ones deleted on server
          this.templates = [
            ...this.templates.filter(t => t.user_id === null), // Keep local default presets
            ...fetchedTemplates
          ];
        }
      }
    },

    // Active Workout
    startWorkout(routineId: string | null = null) {
      this.activeWorkout = {
        id: crypto.randomUUID(),
        routine_id: routineId,
        start_time: new Date().toISOString(),
        end_time: null,
        sets: [],
        notes: '',
        exercise_notes: []
      };
    },
    startWorkoutFromTemplate(template: WorkoutTemplate) {
      this.activeWorkout = {
        id: crypto.randomUUID(),
        routine_id: template.id,
        start_time: new Date().toISOString(),
        end_time: null,
        sets: [],
        notes: template.notes,
        exercise_notes: []
      };

      // Extract template exercises list into active sets log
      template.exercises.forEach(ex => {
        ex.sets.forEach((set, idx) => {
          this.activeWorkout?.sets.push({
            id: crypto.randomUUID(),
            exercise_id: ex.exercise_id,
            weight: set.weight,
            reps: set.reps,
            order: idx + 1,
            set_type: set.set_type,
            completed: false,
            rest_time: set.rest_time || null
          });
        });
      });
    },
    addSet(exerciseId: string, weight = 135, reps = 10, setType: SetType = 'normal') {
      if (this.activeWorkout) {
        const exerciseSets = this.activeWorkout.sets.filter(s => s.exercise_id === exerciseId);
        const defaultRest = parseInt(localStorage.getItem('defaultRestDuration') || '120');

        this.activeWorkout.sets.push({
          id: crypto.randomUUID(),
          exercise_id: exerciseId,
          weight,
          reps,
          order: exerciseSets.length + 1,
          set_type: setType,
          completed: false,
          rest_time: defaultRest
        });
      }
    },
    removeSet(setId: string) {
      if (this.activeWorkout) {
        const setIndex = this.activeWorkout.sets.findIndex(s => s.id === setId);
        if (setIndex !== -1) {
          const removedSet = this.activeWorkout.sets[setIndex];
          this.activeWorkout.sets.splice(setIndex, 1);
          // Re-index remaining sets for that exercise
          const exerciseSets = this.activeWorkout.sets.filter(s => s.exercise_id === removedSet.exercise_id);
          exerciseSets.forEach((set, index) => {
            set.order = index + 1;
          });
        }
      }
    },
    toggleSetComplete(setId: string) {
      if (this.activeWorkout) {
        const set = this.activeWorkout.sets.find(s => s.id === setId);
        if (set) {
          set.completed = !set.completed;
          if (set.completed) {
            // Trigger dynamic set custom rest count down or default settings fallback
            const duration = set.rest_time || this.restTimer.duration;
            this.startRestTimer(duration);
          } else {
            this.stopRestTimer();
          }
        }
      }
    },
    cancelActiveWorkout() {
      this.activeWorkout = null;
      this.stopRestTimer();
    },
    updateSet(setId: string, fields: Partial<Pick<SetLog, 'weight' | 'reps' | 'set_type' | 'rest_time'>>) {
      if (this.activeWorkout) {
        const set = this.activeWorkout.sets.find(s => s.id === setId);
        if (set) {
          Object.assign(set, fields);
        }
      }
    },

    // Notes
    setWorkoutNote(note: string) {
      if (this.activeWorkout) {
        this.activeWorkout.notes = note;
      }
    },
    setExerciseNote(exerciseId: string, note: string) {
      if (this.activeWorkout) {
        const existingNote = this.activeWorkout.exercise_notes.find(n => n.exercise_id === exerciseId);
        if (existingNote) {
          existingNote.note = note;
        } else {
          this.activeWorkout.exercise_notes.push({ exercise_id: exerciseId, note });
        }
      }
    },
    async savePinnedNote(exerciseId: string, note: string) {
      this.pinnedNotes[exerciseId] = note;
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user) {
        await supabase.from('pinned_exercise_notes').upsert({
          user_id: sessionData.session.user.id,
          exercise_id: exerciseId,
          note: note
        }, { onConflict: 'user_id,exercise_id' });
      }
    },
    async loadPinnedNotes() {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user) {
        const { data, error } = await supabase
          .from('pinned_exercise_notes')
          .select('exercise_id, note');
        if (!error && data) {
          data.forEach(item => {
            this.pinnedNotes[item.exercise_id] = item.note;
          });
        }
      }
    },

    // Measurements Management
    async loadMeasurements() {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user) {
        const { data, error } = await supabase
          .from('body_measurements')
          .select('*')
          .order('measured_at', { ascending: false });
        if (!error && data) {
          this.measurements = data;
        }
      } else {
        // Fallback to local default seeding if empty for local testing
        if (this.measurements.length === 0) {
          const nowStr = (offsetDays: number) => {
            const d = new Date();
            d.setDate(d.getDate() - offsetDays);
            return d.toISOString();
          };
          this.measurements = [
            { id: '1', user_id: null, measurement_type: 'Weight', value: 185.4, measured_at: nowStr(15) },
            { id: '2', user_id: null, measurement_type: 'Weight', value: 184.2, measured_at: nowStr(10) },
            { id: '3', user_id: null, measurement_type: 'Weight', value: 183.1, measured_at: nowStr(5) },
            { id: '4', user_id: null, measurement_type: 'Weight', value: 182.5, measured_at: nowStr(0) },
            { id: '5', user_id: null, measurement_type: 'Body Fat', value: 16.5, measured_at: nowStr(15) },
            { id: '6', user_id: null, measurement_type: 'Body Fat', value: 16.2, measured_at: nowStr(10) },
            { id: '7', user_id: null, measurement_type: 'Body Fat', value: 15.9, measured_at: nowStr(5) },
            { id: '8', user_id: null, measurement_type: 'Body Fat', value: 15.6, measured_at: nowStr(0) },
            { id: '9', user_id: null, measurement_type: 'Biceps (L)', value: 14.5, measured_at: nowStr(15) },
            { id: '10', user_id: null, measurement_type: 'Biceps (L)', value: 14.7, measured_at: nowStr(0) }
          ];
        }
      }
    },
    async addMeasurement(type: string, value: number) {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData?.session?.user?.id || null;

      const newMeasure: BodyMeasurement = {
        id: crypto.randomUUID(),
        user_id: userId,
        measurement_type: type,
        value,
        measured_at: new Date().toISOString()
      };

      this.measurements.unshift(newMeasure);

      if (userId) {
        await supabase.from('body_measurements').insert({
          id: newMeasure.id,
          user_id: userId,
          measurement_type: newMeasure.measurement_type,
          value: newMeasure.value,
          measured_at: newMeasure.measured_at
        });
      }
    },
    async deleteMeasurement(id: string) {
      this.measurements = this.measurements.filter(m => m.id !== id);
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user) {
        await supabase.from('body_measurements').delete().eq('id', id);
      }
    },

    // Rest Timer
    startRestTimer(customDuration?: number) {
      this.stopRestTimer();
      this.restTimer.timeLeft = customDuration || this.restTimer.duration;
      this.restTimer.isRunning = true;
      this.restTimer.intervalId = setInterval(() => {
        if (this.restTimer.timeLeft > 0) {
          this.restTimer.timeLeft--;
        } else {
          this.stopRestTimer();
          // Haptic Feedback / play sound if running on native Capacitor app
          try {
            navigator.vibrate?.([200, 100, 200]);
          } catch (e) {}
        }
      }, 1000);
    },
    stopRestTimer() {
      if (this.restTimer.intervalId) {
        clearInterval(this.restTimer.intervalId);
        this.restTimer.intervalId = null;
      }
      this.restTimer.isRunning = false;
      this.restTimer.timeLeft = 0;
    },
    adjustTimer(seconds: number) {
      if (this.restTimer.isRunning) {
        this.restTimer.timeLeft = Math.max(0, this.restTimer.timeLeft + seconds);
      }
    },

    // Finish & Syncing Workouts
    async finishWorkout() {
      if (this.activeWorkout) {
        this.activeWorkout.end_time = new Date().toISOString();
        const completedWorkout = { ...this.activeWorkout };
        this.history.unshift(completedWorkout); // Add to local workout history
        this.activeWorkout = null;
        this.stopRestTimer();

        // Sync with Supabase if logged in
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.user) {
          try {
            const userId = sessionData.session.user.id;

            // 1. Insert Workout Log
            const { data: workoutLogData, error: workoutError } = await supabase
              .from('workout_logs')
              .insert({
                id: completedWorkout.id,
                user_id: userId,
                routine_id: completedWorkout.routine_id,
                start_time: completedWorkout.start_time,
                end_time: completedWorkout.end_time,
                notes: completedWorkout.notes
              })
              .select('id')
              .single();

            if (workoutError) throw workoutError;

            // 2. Insert Sets
            if (completedWorkout.sets.length > 0) {
              const setsToInsert = completedWorkout.sets.map(set => ({
                id: set.id,
                workout_log_id: completedWorkout.id,
                exercise_id: set.exercise_id,
                weight: set.weight,
                reps: set.reps,
                set_order: set.order,
                set_type: set.set_type,
                completed: set.completed,
                rest_time: set.rest_time
              }));

              const { error: setsError } = await supabase
                .from('set_logs')
                .insert(setsToInsert);

              if (setsError) throw setsError;
            }

            // 3. Insert Exercise Notes (if any)
            if (completedWorkout.exercise_notes.length > 0) {
              const notesToInsert = completedWorkout.exercise_notes.map(note => ({
                workout_log_id: completedWorkout.id,
                exercise_id: note.exercise_id,
                note: note.note
              }));

              await supabase.from('workout_exercise_notes').insert(notesToInsert);
            }
          } catch (err) {
            console.error('Failed to sync workout to Supabase:', err);
          }
        }
      }
    },

    async fetchHistory() {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user) {
        const { data: logs, error: logsError } = await supabase
          .from('workout_logs')
          .select(`
            id,
            routine_id,
            start_time,
            end_time,
            notes,
            set_logs(id, exercise_id, weight, reps, set_order, set_type, rpe, completed),
            workout_exercise_notes(exercise_id, note)
          `)
          .order('start_time', { ascending: false });

        if (!logsError && logs) {
          this.history = logs.map((log: any) => ({
            id: log.id,
            routine_id: log.routine_id,
            start_time: log.start_time,
            end_time: log.end_time,
            notes: log.notes || '',
            sets: (log.set_logs || []).map((set: any) => ({
              id: set.id,
              exercise_id: set.exercise_id,
              weight: parseFloat(set.weight || 0),
              reps: parseInt(set.reps || 0),
              order: set.set_order,
              set_type: set.set_type as SetType,
              rpe: set.rpe ? parseFloat(set.rpe) : null,
              completed: set.completed || false,
              rest_time: set.rest_time ? parseInt(set.rest_time) : null
            })),
            exercise_notes: (log.workout_exercise_notes || []).map((note: any) => ({
              exercise_id: note.exercise_id,
              note: note.note
            }))
          }));
        }
      }
    }
  },
  persist: true
});
