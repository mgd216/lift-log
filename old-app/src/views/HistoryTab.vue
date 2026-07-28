<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>History</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true" class="bg-dark">
      <ion-header collapse="condense">
        <ion-toolbar>
          <ion-title size="large">History</ion-title>
        </ion-toolbar>
      </ion-header>

      <div v-if="workoutStore.history.length > 0" class="history-list-wrapper ion-padding">
        <!-- Persistent slide layouts for logs -->
        <ion-list lines="none" class="transparent-list">
          <ion-item-sliding v-for="workout in workoutStore.history" :key="workout.id" class="history-sliding-item">
            <ion-item class="history-item-container">
              
              <!-- Core Journal Card structure -->
              <div class="history-journal-card">
                
                <!-- Card Header Info -->
                <div class="card-header-block">
                  <div class="header-main">
                    <h3>{{ getWorkoutTitle(workout) }}</h3>
                    <p class="workout-datetime-sub">
                      <ion-icon :icon="calendarOutline" class="datetime-icon"></ion-icon>
                      {{ formatWorkoutDateTime(workout.start_time) }}
                    </p>
                  </div>
                  <!-- Slide Hint Indicator -->
                  <span class="slide-hint-pill">Slide to Delete</span>
                </div>

                <!-- Performance Stat Summary Row -->
                <div class="summary-pills-row">
                  <div class="summary-pill">
                    <ion-icon :icon="timeOutline"></ion-icon>
                    <span>{{ getWorkoutDuration(workout) }}</span>
                  </div>
                  <div class="summary-pill">
                    <ion-icon :icon="barbellOutline"></ion-icon>
                    <span>{{ calculateWorkoutVolume(workout) }} lbs</span>
                  </div>
                  <div class="summary-pill">
                    <ion-icon :icon="starOutline"></ion-icon>
                    <span>{{ getSetsCount(workout) }} sets</span>
                  </div>
                </div>

                <!-- Master session notes bubble -->
                <div v-if="workout.notes" class="journal-user-notes">
                  <ion-icon :icon="documentTextOutline" class="bubble-notes-icon"></ion-icon>
                  <p>"{{ workout.notes }}"</p>
                </div>

                <!-- Nested Sets Details List -->
                <div class="journal-exercises-block">
                  <div v-for="group in groupSetsByExercise(workout.sets)" :key="group.exerciseId" class="journal-ex-group">
                    <div class="ex-heading">
                      <h4>{{ group.name }}</h4>
                      <p v-if="getExerciseSessionNote(workout, group.exerciseId)" class="ex-session-note">
                        Note: {{ getExerciseSessionNote(workout, group.exerciseId) }}
                      </p>
                    </div>
                    
                    <div class="sets-compact-list">
                      <div v-for="set in group.sets" :key="set.id" class="set-journal-row" :class="{ 'hl-warmup': set.set_type === 'warmup', 'hl-drop': set.set_type === 'drop', 'hl-failure': set.set_type === 'failure' }">
                        <span class="journal-set-index">{{ set.order }}</span>
                        <span v-if="set.set_type !== 'normal'" class="set-type-indicator" :class="'indicator-' + set.set_type">
                          {{ set.set_type.toUpperCase() }}
                        </span>
                        <span v-else class="set-type-indicator indicator-normal">NORMAL</span>
                        <span class="journal-set-metrics">
                          <strong>{{ set.weight }}</strong> lbs x <strong>{{ set.reps }}</strong> reps
                        </span>
                        <span v-if="set.rpe" class="journal-set-rpe">@RPE {{ set.rpe }}</span>
                      </div>
                    </div>
                  </div>
                </div>

              </div>

            </ion-item>

            <!-- Slide actions underneath -->
            <ion-item-options side="end">
              <ion-item-option color="danger" @click="deleteHistoryWorkout(workout.id)" class="delete-slide-opt">
                <ion-icon :icon="trashOutline" slot="icon-only"></ion-icon>
              </ion-item-option>
            </ion-item-options>
          </ion-item-sliding>
        </ion-list>
      </div>

      <!-- Plausible No Logs layout state -->
      <div v-else class="ion-padding ion-text-center welcome-empty-box">
        <ion-icon :icon="journalOutline" class="empty-icon"></ion-icon>
        <h2>Workouts Journal is Empty</h2>
        <p>Your logged routines and empty strength workouts will appear here with detailed stat trends. Grab those plates and lift!</p>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { 
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent, IonList, 
  IonItem, IonItemSliding, IonItemOption, IonItemOptions, IonIcon 
} from '@ionic/vue';
import { 
  calendarOutline, timeOutline, barbellOutline, starOutline, 
  documentTextOutline, trashOutline, journalOutline 
} from 'ionicons/icons';
import { useWorkoutStore } from '@/store/workout';

const workoutStore = useWorkoutStore();

// UI Mapping Helpers
const getWorkoutTitle = (workout: any) => {
  if (workout.routine_id) {
    const template = workoutStore.templates.find(t => t.id === workout.routine_id);
    if (template) return template.name;
  }
  return "Morning Empty Workout";
};

const formatWorkoutDateTime = (timestamp: string) => {
  const d = new Date(timestamp);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  const dayName = days[d.getDay()];
  const monthName = months[d.getMonth()];
  const date = d.getDate();
  
  // Format hours beautifully
  let hours = d.getHours();
  const minutes = d.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // 0 should be 12
  const minStr = minutes < 10 ? '0' + minutes : minutes;

  return `${dayName}, ${monthName} ${date} at ${hours}:${minStr} ${ampm}`;
};

const getWorkoutDuration = (workout: any) => {
  if (!workout.end_time) return "10m";
  const start = new Date(workout.start_time).getTime();
  const end = new Date(workout.end_time).getTime();
  const deltaMins = Math.round((end - start) / 60000);
  return `${deltaMins} mins`;
};

const calculateWorkoutVolume = (workout: any) => {
  return workout.sets
    .filter((s: any) => s.completed)
    .reduce((acc: number, set: any) => acc + (set.weight * set.reps), 0);
};

const getSetsCount = (workout: any) => {
  return workout.sets.filter((s: any) => s.completed).length;
};

const getExerciseSessionNote = (workout: any, exerciseId: string) => {
  const noteObj = workout.exercise_notes.find((n: any) => n.exercise_id === exerciseId);
  return noteObj?.note || '';
};

// Custom group sets mapper
const groupSetsByExercise = (sets: any[]) => {
  const grouped: Record<string, { exerciseId: string; name: string; sets: any[] }> = {};
  
  sets.forEach(set => {
    if (!grouped[set.exercise_id]) {
      const exercise = workoutStore.exercises.find(e => e.id === set.exercise_id);
      grouped[set.exercise_id] = {
        exerciseId: set.exercise_id,
        name: exercise ? exercise.name : 'Exercise',
        sets: []
      };
    }
    grouped[set.exercise_id].sets.push(set);
  });

  return Object.values(grouped);
};

const deleteHistoryWorkout = (id: string) => {
  const confirmDelete = confirm("Are you sure you want to permanently delete this session from your history journal?");
  if (confirmDelete) {
    workoutStore.history = workoutStore.history.filter(w => w.id !== id);
  }
};
</script>

<style scoped>
.bg-dark {
  --background: #121212;
  background-color: #121212;
}

.transparent-list {
  background: transparent !important;
  padding: 0;
  margin: 0;
}

.history-sliding-item {
  background: transparent !important;
  margin-bottom: 16px;
  border-radius: 12px;
  overflow: hidden;
}

.history-item-container {
  --background: transparent;
  --inner-padding-end: 0;
  --padding-start: 0;
  --min-height: auto;
  border-radius: 12px;
  width: 100%;
}

/* THE PREMIUM JOURNAL CARD */
.history-journal-card {
  background: #1e1e1e;
  border: 1px solid #2e2e2e;
  border-radius: 12px;
  padding: 16px;
  width: 100%;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  box-sizing: border-box;
}

.card-header-block {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  border-bottom: 1px solid #2e2e2e;
  padding-bottom: 10px;
  margin-bottom: 12px;
}

.header-main h3 {
  margin: 0 0 4px 0;
  font-size: 1.3rem;
  font-weight: 850;
  color: #fff;
  letter-spacing: -0.5px;
}

.workout-datetime-sub {
  margin: 0;
  font-size: 0.85rem;
  color: var(--ion-color-medium, #92949c);
  display: flex;
  align-items: center;
  gap: 4px;
}

.datetime-icon {
  font-size: 0.95rem;
  color: var(--ion-color-primary, #3880ff);
}

.slide-hint-pill {
  font-size: 0.65rem;
  background: rgba(255,255,255,0.05);
  color: var(--ion-color-medium, #92949c);
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 700;
  text-transform: uppercase;
}

/* PERFORMANCE SUMMARY ROW */
.summary-pills-row {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}

.summary-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  color: #fff;
  background: #282828;
  border: 1px solid #383838;
  padding: 4px 10px;
  border-radius: 6px;
  font-weight: 700;
}

.summary-pill ion-icon {
  font-size: 0.95rem;
  color: var(--ion-color-secondary, #3dc2ff);
}

/* USER NOTES BUBBLE */
.journal-user-notes {
  background: rgba(56, 128, 255, 0.08);
  border-left: 3px solid var(--ion-color-primary, #3880ff);
  padding: 8px 12px;
  border-radius: 0 8px 8px 0;
  margin-bottom: 16px;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.bubble-notes-icon {
  font-size: 1rem;
  color: var(--ion-color-primary, #3880ff);
  margin-top: 2px;
  flex-shrink: 0;
}

.journal-user-notes p {
  margin: 0;
  font-size: 0.88rem;
  color: #fff;
  line-height: 1.4;
  font-style: italic;
}

/* NESTED EXERCISES AND SETS LIST */
.journal-exercises-block {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.journal-ex-group {
  text-align: left;
}

.ex-heading h4 {
  margin: 0 0 2px 0;
  font-weight: 750;
  font-size: 1.05rem;
  color: #fff;
}

.ex-session-note {
  margin: 0 0 4px 0;
  font-size: 0.78rem;
  color: var(--ion-color-warning, #ffc409);
  font-weight: 600;
}

.sets-compact-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 4px;
}

.set-journal-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.85rem;
  background: #252525;
  padding: 4px 10px;
  border-radius: 4px;
}

.journal-set-index {
  font-weight: 800;
  color: var(--ion-color-medium, #92949c);
  width: 14px;
  text-align: center;
}

.set-type-indicator {
  font-size: 0.62rem;
  font-weight: 850;
  padding: 1px 4px;
  border-radius: 3px;
  letter-spacing: 0.5px;
}

.indicator-normal { background: rgba(255,255,255,0.05); color: var(--ion-color-medium, #92949c); }
.indicator-warmup { background: rgba(255, 196, 9, 0.15); color: #ffc409; }
.indicator-drop { background: rgba(61, 194, 255, 0.15); color: #3dc2ff; }
.indicator-failure { background: rgba(235, 68, 90, 0.15); color: #eb445a; }

.journal-set-metrics {
  color: #fff;
  flex-grow: 1;
}

.journal-set-metrics strong {
  font-size: 0.9rem;
}

.journal-set-rpe {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--ion-color-warning, #ffc409);
  background: rgba(255, 196, 9, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
}

.hl-warmup { border-left: 2.5px solid #ffc409; }
.hl-drop { border-left: 2.5px solid #3dc2ff; }
.hl-failure { border-left: 2.5px solid #eb445a; }

/* SLIDE OPTION */
.delete-slide-opt {
  --background: var(--ion-color-danger, #eb445a);
}

/* EMPTY STATE */
.welcome-empty-box {
  padding: 60px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-icon {
  font-size: 4.5rem;
  color: var(--ion-color-step-300, #4e4e50);
  margin-bottom: 16px;
}

.welcome-empty-box h2 {
  font-size: 1.4rem;
  font-weight: 800;
  color: #fff;
  margin: 0 0 8px 0;
}

.welcome-empty-box p {
  font-size: 0.9rem;
  color: var(--ion-color-medium, #92949c);
  margin: 0;
  line-height: 1.45;
  max-width: 300px;
}
</style>
