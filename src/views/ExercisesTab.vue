<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Exercises</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="showAddDialog = true">
            <ion-icon :icon="addOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>

      <ion-searchbar v-model="searchQuery" placeholder="Search exercises..."></ion-searchbar>
      
      <!-- Filter chips matching Strong's category layout -->
      <div class="filter-chips">
        <div class="scroll-wrapper">
          <ion-chip 
            v-for="part in bodyParts" 
            :key="part"
            :outline="selectedBodyPart !== part"
            @click="selectedBodyPart = selectedBodyPart === part ? null : part"
            color="primary"
          >
            {{ part }}
          </ion-chip>
        </div>
        <div class="scroll-wrapper">
          <ion-chip 
            v-for="cat in categories" 
            :key="cat"
            :outline="selectedCategory !== cat"
            @click="selectedCategory = selectedCategory === cat ? null : cat"
            color="secondary"
          >
            {{ cat }}
          </ion-chip>
        </div>
      </div>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-list>
        <ion-item 
          v-for="ex in filteredExercises" 
          :key="ex.id" 
          button 
          @click="openExerciseDetail(ex)"
        >
          <ion-label>
            <h2>{{ ex.name }}</h2>
            <p>{{ capitalize(ex.body_part) }} • {{ capitalize(ex.category) }}</p>
          </ion-label>
          <ion-icon :icon="chevronForwardOutline" slot="end" />
        </ion-item>
        <ion-item v-if="filteredExercises.length === 0" class="ion-text-center">
          <ion-label>No exercises found.</ion-label>
        </ion-item>
      </ion-list>

      <!-- Custom Exercise Creator Modal -->
      <ion-modal :is-open="showAddDialog" @didDismiss="showAddDialog = false">
        <ion-header>
          <ion-toolbar>
            <ion-title>New Custom Exercise</ion-title>
            <ion-buttons slot="end">
              <ion-button @click="showAddDialog = false">Cancel</ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <ion-item>
            <ion-label position="stacked">Name</ion-label>
            <ion-input v-model="newExName" placeholder="e.g. Hammer Strength Incline Press"></ion-input>
          </ion-item>

          <ion-item>
            <ion-label label-placement="stacked">Body Part</ion-label>
            <ion-select v-model="newExBodyPart" placeholder="Select target muscle group">
              <ion-select-option v-for="part in availableBodyParts" :key="part" :value="part">
                {{ capitalize(part) }}
              </ion-select-option>
            </ion-select>
          </ion-item>

          <ion-item>
            <ion-label label-placement="stacked">Equipment</ion-label>
            <ion-select v-model="newExCategory" placeholder="Select equipment category">
              <ion-select-option v-for="cat in availableCategories" :key="cat" :value="cat">
                {{ capitalize(cat) }}
              </ion-select-option>
            </ion-select>
          </ion-item>

          <ion-button expand="block" class="ion-margin-top" @click="addCustomExercise">Create Exercise</ion-button>
        </ion-content>
      </ion-modal>

      <!-- ENHANCED Exercise Stats, Chart, & History Details Modal -->
      <ion-modal :is-open="detailModalOpen" @didDismiss="detailModalOpen = false">
        <ion-header>
          <ion-toolbar>
            <ion-title>{{ selectedExercise?.name }}</ion-title>
            <ion-buttons slot="end">
              <ion-button @click="detailModalOpen = false">Close</ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content v-if="selectedExercise" class="ion-padding bg-dark">
          
          <!-- Exercise Header Block -->
          <div class="ex-detail-header-block">
            <h2>{{ selectedExercise.name }}</h2>
            <div class="badge-row">
              <span class="ex-tag tag-primary">{{ capitalize(selectedExercise.body_part) }}</span>
              <span class="ex-tag tag-secondary">{{ capitalize(selectedExercise.category) }}</span>
            </div>
          </div>

          <!-- Dynamic Pinned Setup Notes Card (Strong Style) -->
          <div class="detail-card note-card">
            <div class="card-header">
              <ion-icon :icon="pinOutline" class="header-icon pin-color"></ion-icon>
              <h4>Pinned Setup Notes</h4>
            </div>
            <p class="subtitle-p">Save barbell setups, seat adjustments, or form triggers.</p>
            <textarea 
              v-model="pinnedNoteText" 
              placeholder="e.g. Seat level: 4, grip width: ring fingers on marks"
              @input="savePinnedNoteDebounced"
              class="notes-textarea"
              rows="3"
            ></textarea>
          </div>

          <!-- PR Performance Dashboard Grid -->
          <div class="stats-dashboard-grid">
            <div class="dashboard-stat-card">
              <div class="stat-icon-wrapper w-bg">
                <ion-icon :icon="barbellOutline"></ion-icon>
              </div>
              <div class="stat-data">
                <span class="stat-meta">MAX WEIGHT</span>
                <h3>{{ stats.maxWeight }} <span class="unit">lbs</span></h3>
              </div>
            </div>
            
            <div class="dashboard-stat-card">
              <div class="stat-icon-wrapper rm-bg">
                <ion-icon :icon="trendingUpOutline"></ion-icon>
              </div>
              <div class="stat-data">
                <span class="stat-meta">EST. 1RM</span>
                <h3>{{ Math.round(stats.oneRepMax) }} <span class="unit">lbs</span></h3>
              </div>
            </div>

            <div class="dashboard-stat-card">
              <div class="stat-icon-wrapper v-bg">
                <ion-icon :icon="analyticsOutline"></ion-icon>
              </div>
              <div class="stat-data">
                <span class="stat-meta">MAX VOLUME</span>
                <h3>{{ stats.maxVolume }} <span class="unit">lbs</span></h3>
              </div>
            </div>
          </div>

          <!-- Pure-SVG Interactive Progress Trend Chart (Strong style) -->
          <div class="detail-card chart-card">
            <div class="card-header flex-between">
              <div class="header-title flex-row">
                <ion-icon :icon="statsChartOutline" class="header-icon trend-color"></ion-icon>
                <h4>Estimated 1RM Progress Tag</h4>
              </div>
              <span class="trend-badge" v-if="chartPoints.length > 1">
                +{{ Math.max(0, Math.round(stats.oneRepMax - chartPoints[0].val)) }} lbs overall
              </span>
            </div>

            <div class="svg-chart-wrapper" v-if="chartPoints.length > 0">
              <svg :viewBox="`0 0 350 140`" width="100%" height="140">
                <!-- Grid Lines -->
                <line x1="10" y1="20" x2="340" y2="20" stroke="var(--ion-color-step-100, #3333)" stroke-dasharray="4" />
                <line x1="10" y1="65" x2="340" y2="65" stroke="var(--ion-color-step-100, #3333)" stroke-dasharray="4" />
                <line x1="10" y1="110" x2="340" y2="110" stroke="var(--ion-color-step-100, #3333)" />

                <!-- Glow/Area Under Path -->
                <path :d="svgAreaPath" fill="url(#blue-gradient)" opacity="0.15" />

                <!-- Main Trend Line -->
                <path :d="svgLinePath" fill="none" stroke="var(--ion-color-primary, #3880ff)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />

                <!-- Interactive Point Markers -->
                <g v-for="(p, idx) in chartPoints" :key="idx">
                  <circle :cx="p.x" :cy="p.y" r="5" fill="var(--ion-color-primary, #3880ff)" stroke="#ffffff" stroke-width="2" />
                  <text :x="p.x" :y="p.y - 10" font-size="10" fill="var(--ion-color-primary, #3880ff)" font-weight="700" text-anchor="middle">
                    {{ Math.round(p.val) }}
                  </text>
                  <!-- Date text labels -->
                  <text :x="p.x" y="130" font-size="8" fill="var(--ion-color-medium, #92949c)" text-anchor="middle" font-weight="600">
                    {{ p.label }}
                  </text>
                </g>

                <!-- Gradients configuration -->
                <defs>
                  <linearGradient id="blue-gradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="var(--ion-color-primary, #3880ff)" />
                    <stop offset="100%" stop-color="var(--ion-color-primary, #3880ff)" stop-opacity="0" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div v-else class="ion-text-center padding-box ion-text-muted">
              <p>Add completed logs to trigger chart trend mapping</p>
            </div>
          </div>

          <!-- Workout History Logs list -->
          <div class="history-section">
            <h3 class="history-header">Personal Performance History</h3>
            
            <div v-if="historyLogs.length > 0">
              <div v-for="log in historyLogs" :key="log.date" class="history-card">
                <div class="history-card-header">
                  <div class="header-left">
                    <ion-icon :icon="calendarOutline" class="log-heading-icon"></ion-icon>
                    <strong>{{ log.date }}</strong>
                  </div>
                  <span class="vol-badge">Volume: {{ log.volume }} lbs</span>
                </div>
                
                <table class="history-logs-table">
                  <thead>
                    <tr>
                      <th width="50">SET</th>
                      <th width="80">TYPE</th>
                      <th>WEIGHT</th>
                      <th>REPS</th>
                      <th width="60">RPE</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="set in log.sets" :key="set.id" :class="{ 'hl-normal': set.set_type === 'normal', 'hl-warmup': set.set_type === 'warmup', 'hl-drop': set.set_type === 'drop', 'hl-failure': set.set_type === 'failure' }">
                      <td><span class="set-index-marker">{{ set.order }}</span></td>
                      <td>
                        <span class="set-type-pill" :class="'pill-' + set.set_type">
                          {{ set.set_type.toUpperCase() }}
                        </span>
                      </td>
                      <td><strong>{{ set.weight }}</strong> <span class="small-u">lbs</span></td>
                      <td><strong>{{ set.reps }}</strong> <span class="small-u">reps</span></td>
                      <td>
                        <span v-if="set.rpe" class="rpe-score">@{{ set.rpe }}</span>
                        <span v-else class="rpe-blank">-</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div v-else class="ion-text-center detail-card padding-box ion-text-muted">
              <p>No logged sets found. Go log some workouts in the Workout section!</p>
            </div>
          </div>

        </ion-content>
      </ion-modal>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { 
  IonPage, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, 
  IonIcon, IonSearchbar, IonChip, IonContent, IonList, IonItem, 
  IonLabel, IonModal, IonInput, IonSelect, IonSelectOption 
} from '@ionic/vue';
import { 
  addOutline, chevronForwardOutline, pinOutline, barbellOutline, 
  trendingUpOutline, analyticsOutline, statsChartOutline, calendarOutline 
} from 'ionicons/icons';
import { useWorkoutStore, Exercise } from '@/store/workout';

const workoutStore = useWorkoutStore();

const searchQuery = ref('');
const selectedBodyPart = ref<string | null>(null);
const selectedCategory = ref<string | null>(null);

const showAddDialog = ref(false);
const newExName = ref('');
const newExBodyPart = ref('chest');
const newExCategory = ref('barbell');

const bodyParts = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core'];
const categories = ['barbell', 'dumbbell', 'machine', 'cables', 'bodyweight'];

const availableBodyParts = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio'];
const availableCategories = ['barbell', 'dumbbell', 'machine', 'cables', 'bodyweight', 'cardio'];

// Detail Modal triggers
const detailModalOpen = ref(false);
const selectedExercise = ref<Exercise | null>(null);
const pinnedNoteText = ref('');

const filteredExercises = computed(() => {
  return workoutStore.exercises.filter(ex => {
    const matchesSearch = ex.name.toLowerCase().includes(searchQuery.value.toLowerCase());
    const matchesBodyPart = !selectedBodyPart.value || ex.body_part === selectedBodyPart.value;
    const matchesCategory = !selectedCategory.value || ex.category === selectedCategory.value;
    return matchesSearch && matchesBodyPart && matchesCategory;
  });
});

const openExerciseDetail = (ex: Exercise) => {
  selectedExercise.value = ex;
  pinnedNoteText.value = workoutStore.pinnedNotes[ex.id] || '';
  detailModalOpen.value = true;
};

const savePinnedNoteDebounced = async () => {
  if (selectedExercise.value) {
    await workoutStore.savePinnedNote(selectedExercise.value.id, pinnedNoteText.value);
  }
};

const addCustomExercise = async () => {
  if (!newExName.value.trim()) {
    alert('Please enter an exercise name');
    return;
  }
  await workoutStore.createCustomExercise(
    newExName.value.trim(),
    newExCategory.value,
    newExBodyPart.value
  );
  showAddDialog.value = false;
  newExName.value = '';
};

// Analytics calculations for exercise
const historyLogs = computed(() => {
  if (!selectedExercise.value) return [];
  const exerciseId = selectedExercise.value.id;
  const logs: Array<{ date: string; volume: number; sets: any[] }> = [];

  workoutStore.history.forEach(workout => {
    const setsMatched = workout.sets.filter(s => s.exercise_id === exerciseId && s.completed);
    if (setsMatched.length > 0) {
      const volume = setsMatched.reduce((acc, set) => acc + (set.weight * set.reps), 0);
      logs.push({
        date: new Date(workout.start_time).toLocaleDateString(),
        volume,
        sets: setsMatched
      });
    }
  });

  return logs;
});

const stats = computed(() => {
  if (!selectedExercise.value) return { maxWeight: 0, oneRepMax: 0, maxVolume: 0 };
  const exerciseId = selectedExercise.value.id;
  
  let maxWeight = 0;
  let oneRepMax = 0;
  let maxVolume = 0;

  workoutStore.history.forEach(workout => {
    const setsMatched = workout.sets.filter(s => s.exercise_id === exerciseId && s.completed);
    if (setsMatched.length > 0) {
      const workoutVolume = setsMatched.reduce((acc, set) => acc + (set.weight * set.reps), 0);
      if (workoutVolume > maxVolume) maxVolume = workoutVolume;

      setsMatched.forEach(set => {
        if (set.weight > maxWeight) maxWeight = set.weight;
        // Epley 1RM formula: w * (1 + r/30)
        const calc1RM = set.weight * (1 + set.reps / 30);
        if (calc1RM > oneRepMax) oneRepMax = calc1RM;
      });
    }
  });

  return { maxWeight, oneRepMax, maxVolume };
});

// Calculate SVG coordinate points for line mapping
const chartPoints = computed(() => {
  if (historyLogs.value.length === 0) return [];

  // Take up to last 5 logs chronologically (reverse to show chronological order left-to-right)
  const sortedLogs = [...historyLogs.value].reverse().slice(-5);
  if (sortedLogs.length === 0) return [];

  // Solve the max Est 1RM per that session
  const rawPoints = sortedLogs.map(log => {
    let maxSessionEst1RM = 0;
    log.sets.forEach(set => {
      const est = set.weight * (1 + set.reps / 30);
      if (est > maxSessionEst1RM) maxSessionEst1RM = est;
    });
    // Format date beautifully
    const parts = log.date.split('/');
    const shortDate = parts.length >= 2 ? `${parts[0]}/${parts[1]}` : log.date;
    return { label: shortDate, val: maxSessionEst1RM };
  });

  const vals = rawPoints.map(p => p.val);
  const maxVal = Math.max(...vals, 100);
  const minVal = Math.min(...vals, 0);
  const delta = maxVal - minVal || 1;

  // Chart boundaries: width 350, height 140
  // Left padding 30, right padding 30. Top padding 25, bottom padding 40
  const chartW = 290;
  const chartH = 75;
  const numPoints = rawPoints.length;

  return rawPoints.map((p, idx) => {
    const x = 30 + (idx * (chartW / Math.max(1, numPoints - 1)));
    const y = 100 - ((p.val - minVal) / delta * chartH); // normalise
    return { x, y, label: p.label, val: p.val };
  });
});

const svgLinePath = computed(() => {
  if (chartPoints.value.length === 0) return '';
  return chartPoints.value.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
});

const svgAreaPath = computed(() => {
  if (chartPoints.value.length === 0) return '';
  const line = svgLinePath.value;
  const firstPoint = chartPoints.value[0];
  const lastPoint = chartPoints.value[chartPoints.value.length - 1];
  return `${line} L ${lastPoint.x} 115 L ${firstPoint.x} 115 Z`;
});

const capitalize = (val: string) => {
  if (!val) return '';
  return val.charAt(0).toUpperCase() + val.slice(1);
};
</script>

<style scoped>
.filter-chips {
  padding: 4px 8px;
  background: var(--ion-color-step-50, #f4f5f8);
  border-bottom: 1px solid var(--ion-color-step-150, #e0e0e0);
}
.scroll-wrapper {
  display: flex;
  overflow-x: auto;
  white-space: nowrap;
  gap: 4px;
  margin-bottom: 4px;
}
.scroll-wrapper::-webkit-scrollbar {
  display: none;
}

/* ENHANCED DIALOG STYLE SHEETS */
.bg-dark {
  --background: #121212;
  background-color: #121212;
}

.ex-detail-header-block {
  margin-bottom: 16px;
  text-align: left;
}

.ex-detail-header-block h2 {
  font-size: 1.8rem;
  font-weight: 850;
  margin: 0 0 6px 0;
  color: #fff;
  letter-spacing: -0.5px;
}

.badge-row {
  display: flex;
  gap: 6px;
}

.ex-tag {
  font-size: 0.75rem;
  padding: 3px 8px;
  border-radius: 9999px;
  font-weight: 700;
  text-transform: uppercase;
}

.tag-primary {
  background: rgba(56, 128, 255, 0.15);
  color: #3880ff;
}

.tag-secondary {
  background: rgba(61, 194, 255, 0.15);
  color: #3dc2ff;
}

/* CARDS */
.detail-card {
  background: #1e1e1e !important;
  border: 1px solid #2e2e2e;
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.card-header h4 {
  margin: 0;
  font-size: 1rem;
  font-weight: 750;
  color: #fff;
}

.header-icon {
  font-size: 1.25rem;
}

.pin-color { color: #ffbc34; }
.trend-color { color: #3880ff; }

.subtitle-p {
  margin: 0 0 10px 0;
  font-size: 0.8rem;
  color: var(--ion-color-medium, #92949c);
}

.notes-textarea {
  width: 100%;
  background: #282828;
  color: #fff;
  font-size: 0.9rem;
  padding: 10px;
  border: 1px solid #383838;
  border-radius: 8px;
  box-sizing: border-box;
  resize: none;
  font-family: inherit;
}

.notes-textarea:focus {
  outline: none;
  border-color: #3880ff;
}

/* STATS DASHBOARD GRID */
.stats-dashboard-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 16px;
}

.dashboard-stat-card {
  background: #1e1e1e;
  border: 1px solid #2e2e2e;
  border-radius: 12px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stat-icon-wrapper {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.95rem;
}

.w-bg { background: rgba(56, 128, 255, 0.15); color: #3880ff; }
.rm-bg { background: rgba(235, 68, 90, 0.15); color: #eb445a; }
.v-bg { background: rgba(10, 207, 131, 0.15); color: #0acf83; }

.stat-data {
  text-align: left;
}

.stat-meta {
  font-size: 0.65rem;
  font-weight: 800;
  color: var(--ion-color-medium, #92949c);
  text-transform: uppercase;
}

.stat-data h3 {
  margin: 2px 0 0 0;
  font-size: 1.15rem;
  font-weight: 850;
  color: #fff;
}

.unit {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--ion-color-medium, #92949c);
  margin-left: 1px;
}

/* CHART CARD */
.flex-between {
  justify-content: space-between;
}

.trend-badge {
  font-size: 0.75rem;
  background: rgba(10, 207, 131, 0.15);
  color: #0acf83;
  padding: 2px 8px;
  border-radius: 9999px;
  font-weight: 700;
}

.svg-chart-wrapper {
  margin-top: 14px;
}

/* LOGS PERFORMANCE HISTORY */
.history-section {
  margin-top: 24px;
}

.history-header {
  font-size: 1.15rem;
  font-weight: 800;
  color: #fff;
  margin-bottom: 12px;
  text-align: left;
}

.history-card {
  background: #1e1e1e;
  border: 1px solid #2e2e2e;
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.history-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #2e2e2e;
  padding-bottom: 8px;
  margin-bottom: 10px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.95rem;
  color: #fff;
}

.log-heading-icon {
  color: var(--ion-color-primary, #3880ff);
  font-size: 1.1rem;
}

.vol-badge {
  font-size: 0.75rem;
  color: var(--ion-color-medium, #92949c);
  font-weight: 700;
  background: #282828;
  padding: 2px 8px;
  border-radius: 4px;
}

.history-logs-table {
  width: 100%;
  border-collapse: collapse;
}

.history-logs-table th {
  font-size: 0.65rem;
  font-weight: 850;
  color: var(--ion-color-medium, #92949c);
  text-align: left;
  padding-bottom: 6px;
}

.history-logs-table td {
  padding: 6px 4px;
  font-size: 0.85rem;
  color: #fff;
  vertical-align: middle;
}

.set-index-marker {
  font-weight: 800;
  color: var(--ion-color-medium, #92949c);
}

.set-type-pill {
  font-size: 0.62rem;
  font-weight: 850;
  color: #fff;
  padding: 2px 6px;
  border-radius: 4px;
  display: inline-block;
}

.pill-normal { background: rgba(146, 148, 156, 0.15); color: #92949c; }
.pill-warmup { background: rgba(255, 196, 9, 0.15); color: #ffc409; }
.pill-drop { background: rgba(61, 194, 255, 0.15); color: #3dc2ff; }
.pill-failure { background: rgba(235, 68, 90, 0.15); color: #eb445a; }

.small-u {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ion-color-medium, #92949c);
}

.rpe-score {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--ion-color-warning, #ffc409);
}

.rpe-blank {
  color: #444;
}

.padding-box {
  padding: 24px;
}
</style>
