<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Profile</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true" class="ion-padding bg-dark">
      <ion-header collapse="condense">
        <ion-toolbar>
          <ion-title size="large">Profile</ion-title>
        </ion-toolbar>
      </ion-header>

      <!-- Authenticated Profile view -->
      <div v-if="user">
        
        <!-- User Bio Header Banner -->
        <div class="user-banner-card">
          <div class="avatar-row">
            <div class="user-avatar">
              <span>{{ user.email ? user.email.charAt(0).toUpperCase() : 'U' }}</span>
            </div>
            <div class="user-meta">
              <h3>{{ user.email?.split('@')[0] }}</h3>
              <p class="email-sub">{{ user.email }}</p>
              <span class="user-level-badge">Elite Lifter</span>
            </div>
          </div>
        </div>

        <!-- Strong Profile stats grids -->
        <div class="profile-stats-grid">
          <div class="profile-metric-card">
            <h4>Workouts</h4>
            <h2>{{ workoutCount }}</h2>
            <p class="stat-trend">Total logged</p>
          </div>

          <div class="profile-metric-card">
            <h4>Volume</h4>
            <h2>{{ formattedTotalVolume }} <span class="sub-unit">k</span></h2>
            <p class="stat-trend">lbs lifted</p>
          </div>

          <div class="profile-metric-card">
            <h4>Active Streak</h4>
            <h2>{{ activeStreak }} <span class="sub-unit">days</span></h2>
            <p class="stat-trend">Consistency</p>
          </div>
        </div>

        <!-- Training activity frequency bars -->
        <div class="settings-group-card">
          <div class="group-header">
            <ion-icon :icon="calendarOutline" class="group-icon color-blue"></ion-icon>
            <h4>Weekly Workouts Intensity</h4>
          </div>
          <div class="weekly-bar-chart">
            <div v-for="day in weeklyDistribution" :key="day.day" class="bar-column">
              <div class="bar-pct" :style="{ height: day.pct + '%' }" :class="{ active: day.count > 0 }"></div>
              <span class="day-label">{{ day.day }}</span>
            </div>
          </div>
        </div>

        <!-- App Settings details list -->
        <div class="settings-group-card">
          <div class="group-header">
            <ion-icon :icon="settingsOutline" class="group-icon color-green"></ion-icon>
            <h4>Workout Settings</h4>
          </div>

          <ion-item class="setting-item" lines="full">
            <ion-label>
              <h2>Weight Unit</h2>
              <p>Preferred display metrics</p>
            </ion-label>
            <ion-select v-model="weightUnit" @ionChange="saveSettings" label-placement="fixed" slot="end" aria-label="Weight Unit">
              <ion-select-option value="lbs">Pounds (lbs)</ion-select-option>
              <ion-select-option value="kg">Kilograms (kg)</ion-select-option>
            </ion-select>
          </ion-item>

          <ion-item class="setting-item" lines="full">
            <ion-label>
              <h2>Default Rest Duration</h2>
              <p>Interval value between completed sets</p>
            </ion-label>
            <ion-select v-model="defaultRestDuration" @ionChange="saveTimerSettings" label-placement="fixed" slot="end" aria-label="Default Rest Duration">
              <ion-select-option :value="30">30 Secs</ion-select-option>
              <ion-select-option :value="45">45 Secs</ion-select-option>
              <ion-select-option :value="60">1 Min (60s)</ion-select-option>
              <ion-select-option :value="90">1:30 Mins (90s)</ion-select-option>
              <ion-select-option :value="120">2 Mins (120s)</ion-select-option>
              <ion-select-option :value="180">3 Mins (180s)</ion-select-option>
            </ion-select>
          </ion-item>

          <ion-item class="setting-item" lines="none">
            <ion-label>
              <h2>Haptic Vibrations</h2>
              <p>Vibrate when rest timer finishes</p>
            </ion-label>
            <ion-checkbox v-model="hapticsEnabled" slot="end" aria-label="Haptic Vibrations"></ion-checkbox>
          </ion-item>
        </div>

        <!-- Health integrations block -->
        <div class="settings-group-card">
          <div class="group-header">
            <ion-icon :icon="heartOutline" class="group-icon color-red"></ion-icon>
            <h4>Integrations</h4>
          </div>
          
          <ion-item class="setting-item" lines="none">
            <ion-label>
              <h2>Apple Health</h2>
              <p>Sync strength training workouts & active calories</p>
            </ion-label>
            <ion-button fill="outline" size="small" slot="end" @click="requestHealthAccess">
              Connect
            </ion-button>
          </ion-item>
        </div>

        <!-- Body Measurements Group (Strong style - moved to bottom just above sign-out) -->
        <div class="settings-group-card">
          <div class="group-header flex-between">
            <div class="title-with-icon">
              <ion-icon :icon="analyticsOutline" class="group-icon color-yellow"></ion-icon>
              <h4>Body Measurements</h4>
            </div>
            <ion-button fill="clear" size="small" @click="showAddMeasurementModal = true" class="no-padding">
              + Log Value
            </ion-button>
          </div>

          <ion-list lines="full" class="clear-bg-list">
            <ion-item 
              v-for="type in workoutStore.measurementTypes" 
              :key="type" 
              button 
              @click="openMeasurementDetail(type)"
              class="setting-item"
            >
              <ion-label>
                <h2>{{ type }}</h2>
                <p v-if="getLastMeasurementValue(type)">{{ getUnitSuffix(type) }}</p>
              </ion-label>
              <span v-if="getLastMeasurementValue(type)" slot="end" class="measurement-latest-val">
                {{ getLastMeasurementValue(type) }} <span class="unit-s">{{ getUnitSuffix(type) }}</span>
              </span>
              <span v-else slot="end" class="measurement-latest-blank">
                Add Value
              </span>
              <ion-icon :icon="chevronForwardOutline" slot="end" class="m-forward-arr" />
            </ion-item>
          </ion-list>
        </div>

        <!-- Sign out trigger -->
        <div class="profile-actions-bottom ion-padding-top">
          <ion-button expand="block" color="danger" fill="outline" @click="handleSignOut">
            <ion-icon :icon="logOutOutline" slot="start" />
            Sign Out
          </ion-button>
        </div>

      </div>

      <!-- Unauthorized Auth page view (Direct sibling of v-if="user") -->
      <div v-else class="auth-wrapper">
        <div class="auth-banner ion-text-center">
          <div class="app-icon-ring">
            <ion-icon :icon="barbellOutline"></ion-icon>
          </div>
          <h2>Join the Lift Ranks</h2>
          <p>Sync workouts to cloud metrics, build tailored routine profiles, and never lose your training history.</p>
        </div>

        <div class="auth-card">
          <ion-item lines="full" class="auth-input-item">
            <ion-label position="stacked">Email</ion-label>
            <ion-input type="email" v-model="email" placeholder="email@example.com"></ion-input>
          </ion-item>

          <ion-item lines="none" class="auth-input-item">
            <ion-label position="stacked">Password</ion-label>
            <ion-input type="password" v-model="password" placeholder="••••••••"></ion-input>
          </ion-item>
          
          <div class="auth-btns ion-padding-top">
            <ion-button expand="block" color="primary" @click="handleSignIn">Sign In</ion-button>
            <ion-button expand="block" fill="clear" color="secondary" @click="handleSignUp">Or Create Account</ion-button>
          </div>

          <div class="oauth-divider">
            <span class="divider-line"></span>
            <span class="divider-txt">Or continue with</span>
            <span class="divider-line"></span>
          </div>

          <div class="oauth-grid">
            <ion-button fill="outline" color="light" @click="handleGoogleSignIn" class="oauth-btn">
              <ion-icon :icon="logoGoogle" slot="start" />
              Google
            </ion-button>
            
            <ion-button fill="outline" color="light" @click="handleAppleSignIn" class="oauth-btn">
              <ion-icon :icon="logoApple" slot="start" />
              Apple
            </ion-button>
          </div>
        </div>
      </div>

      <!-- Modals declared outside both v-if & v-else conditional blocks to maintain adjacent pairing rules -->
      <!-- Add Measurement Dialog Modal -->
      <ion-modal :is-open="showAddMeasurementModal" @didDismiss="showAddMeasurementModal = false">
        <ion-header>
          <ion-toolbar>
            <ion-title>Log Measurement</ion-title>
            <ion-buttons slot="end">
              <ion-button @click="showAddMeasurementModal = false">Cancel</ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding bg-dark">
          <ion-item class="auth-input-item">
            <ion-label label-placement="stacked">Measurement Type</ion-label>
            <ion-select v-model="newMeasurementType">
              <ion-select-option v-for="type in workoutStore.measurementTypes" :key="type" :value="type">
                {{ type }}
              </ion-select-option>
            </ion-select>
          </ion-item>

          <ion-item class="auth-input-item">
            <ion-label position="stacked">Value ({{ getUnitSuffix(newMeasurementType) }})</ion-label>
            <ion-input type="number" v-model="newMeasurementValue" placeholder="e.g. 185"></ion-input>
          </ion-item>

          <ion-button expand="block" class="ion-margin-top" @click="logMeasurementAndClose">Log Entry</ion-button>
        </ion-content>
      </ion-modal>

      <!-- Measurement Trend & History Modal -->
      <ion-modal :is-open="measurementDetailOpen" @didDismiss="measurementDetailOpen = false">
        <ion-header>
          <ion-toolbar>
            <ion-title>{{ selectedMeasurementType }}</ion-title>
            <ion-buttons slot="end">
              <ion-button @click="measurementDetailOpen = false">Close</ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content v-if="selectedMeasurementType" class="ion-padding bg-dark">
          
          <div class="ex-detail-header-block">
            <h2>{{ selectedMeasurementType }} Progress Chart</h2>
            <span class="ex-tag tag-primary">{{ getUnitSuffix(selectedMeasurementType) }} Tracker</span>
          </div>

          <!-- Pure-SVG Progress Trend Chart (Strong style) -->
          <div class="settings-group-card">
            <div class="group-header flex-between">
              <div class="title-with-icon">
                <ion-icon :icon="statsChartOutline" class="group-icon color-blue"></ion-icon>
                <h4>Progress Chart</h4>
              </div>
            </div>

            <div class="svg-chart-wrapper" style="margin-top: 14px;">
              <svg v-if="measurementChartPoints.length > 0" viewBox="0 0 350 140" width="100%" height="140">
                <!-- Grid Lines -->
                <line x1="10" y1="20" x2="340" y2="20" stroke="#3333" stroke-dasharray="4" />
                <line x1="10" y1="65" x2="340" y2="65" stroke="#3333" stroke-dasharray="4" />
                <line x1="10" y1="110" x2="340" y2="110" stroke="#3333" />

                <!-- Glow/Area Under Path -->
                <path :d="svgMeasurementArea" fill="url(#yellow-gradient)" opacity="0.15" />

                <!-- Main Trend Line -->
                <path :d="svgMeasurementLine" fill="none" stroke="#ffbc34" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />

                <!-- Interactive Point Markers -->
                <g v-for="(p, idx) in measurementChartPoints" :key="idx">
                  <circle :cx="p.x" :cy="p.y" r="5" fill="#ffbc34" stroke="#ffffff" stroke-width="2" />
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
                  <linearGradient id="yellow-gradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#ffbc34" />
                    <stop offset="100%" stop-color="#ffbc34" stop-opacity="0" />
                  </linearGradient>
                </defs>
              </svg>
              <div v-else class="ion-text-center padding-box ion-text-muted">
                <p>Log a few values over time to chart your body composition trends</p>
              </div>
            </div>
          </div>

          <!-- Measurement Log History list -->
          <div class="history-section" style="margin-top: 20px;">
            <h3 class="history-header">Logs History</h3>
            <ion-list lines="full" v-if="filteredMeasurements.length > 0">
              <ion-item-sliding v-for="item in filteredMeasurements" :key="item.id">
                <ion-item class="setting-item" style="--background: #1e1e1e !important; margin-bottom: 8px; border-radius: 8px;">
                  <ion-label style="margin-left: 8px;">
                    <h2>{{ item.value }} {{ getUnitSuffix(selectedMeasurementType) }}</h2>
                    <p>{{ new Date(item.measured_at).toLocaleDateString() }}</p>
                  </ion-label>
                  <span slot="end" class="vol-badge" style="margin-right: 8px;">Slide to Delete</span>
                </ion-item>
                <ion-item-options side="end">
                  <ion-item-option color="danger" @click="workoutStore.deleteMeasurement(item.id)">
                    Delete
                  </ion-item-option>
                </ion-item-options>
              </ion-item-sliding>
            </ion-list>
            <div v-else class="ion-text-center detail-card padding-box ion-text-muted">
              <p>No logged metrics found for this type.</p>
            </div>
          </div>

        </ion-content>
      </ion-modal>

    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { 
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent, IonButton, 
  IonItem, IonLabel, IonInput, IonIcon, IonSelect, IonSelectOption, IonCheckbox,
  IonList, IonItemSliding, IonItemOption, IonItemOptions, IonModal
} from '@ionic/vue';
import { 
  calendarOutline, settingsOutline, heartOutline, logOutOutline, 
  barbellOutline, logoGoogle, logoApple, chevronForwardOutline, 
  analyticsOutline, statsChartOutline
} from 'ionicons/icons';
import { supabase } from '@/services/supabase';
import { useWorkoutStore } from '@/store/workout';
import { LiftLog } from '@/services/liftLogPlugin';

const workoutStore = useWorkoutStore();

const email = ref('');
const password = ref('');
const user = ref<any>(null);

// Preference states
const weightUnit = ref(localStorage.getItem('weightUnit') || 'lbs');
const defaultRestDuration = ref(parseInt(localStorage.getItem('defaultRestDuration') || '120'));
const hapticsEnabled = ref(localStorage.getItem('hapticsEnabled') !== 'false');

// Measurement dialog toggles
const showAddMeasurementModal = ref(false);
const newMeasurementType = ref('Weight');
const newMeasurementValue = ref<number | ''>('');

const measurementDetailOpen = ref(false);
const selectedMeasurementType = ref('');

onMounted(async () => {
  const { data } = await supabase.auth.getSession();
  user.value = data.session?.user || null;

  supabase.auth.onAuthStateChange((_, session) => {
    user.value = session?.user || null;
    if (user.value) {
      workoutStore.fetchHistory();
      workoutStore.loadTemplates();
      workoutStore.loadMeasurements();
    }
  });

  if (user.value) {
    workoutStore.fetchHistory();
    workoutStore.loadMeasurements();
  } else {
    // Local testing seeding
    workoutStore.loadMeasurements();
  }
});

// Measurements Helpers
const getUnitSuffix = (type: string) => {
  if (type === 'Weight') return weightUnit.value;
  if (type === 'Body Fat') return '%';
  if (type === 'Caloric Intake') return 'kcal';
  return 'in'; // standard inches for tape body parts
};

const getLastMeasurementValue = (type: string) => {
  const matched = workoutStore.measurements.filter(m => m.measurement_type === type);
  if (matched.length === 0) return null;
  // Assumes index 0 is latest (unshifted)
  return matched[0].value;
};

const openMeasurementDetail = (type: string) => {
  selectedMeasurementType.value = type;
  measurementDetailOpen.value = true;
};

const logMeasurementAndClose = async () => {
  if (newMeasurementValue.value === '') {
    alert('Please enter a measurement value.');
    return;
  }
  await workoutStore.addMeasurement(newMeasurementType.value, Number(newMeasurementValue.value));
  showAddMeasurementModal.value = false;
  newMeasurementValue.value = '';
};

// SVG Progress mapping
const filteredMeasurements = computed(() => {
  if (!selectedMeasurementType.value) return [];
  return workoutStore.measurements.filter(m => m.measurement_type === selectedMeasurementType.value);
});

const measurementChartPoints = computed(() => {
  const items = [...filteredMeasurements.value].reverse().slice(-5); // chronologically sorted (limit 5)
  if (items.length === 0) return [];

  const vals = items.map(p => p.value);
  const maxVal = Math.max(...vals, 1);
  const minVal = Math.min(...vals, 0);
  const delta = maxVal - minVal || 1;

  // Chart size: width 350, height 140
  const chartW = 290;
  const chartH = 75;
  const numPoints = items.length;

  return items.map((item, idx) => {
    const x = 30 + (idx * (chartW / Math.max(1, numPoints - 1)));
    const y = 100 - ((item.value - minVal) / delta * chartH);
    const d = new Date(item.measured_at);
    return {
      x,
      y,
      val: item.value,
      label: `${d.getMonth() + 1}/${d.getDate()}`
    };
  });
});

const svgMeasurementLine = computed(() => {
  if (measurementChartPoints.value.length === 0) return '';
  return measurementChartPoints.value.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
});

const svgMeasurementArea = computed(() => {
  if (measurementChartPoints.value.length === 0) return '';
  const line = svgMeasurementLine.value;
  const first = measurementChartPoints.value[0];
  const last = measurementChartPoints.value[measurementChartPoints.value.length - 1];
  return `${line} L ${last.x} 115 L ${first.x} 115 Z`;
});

// Stats computations
const workoutCount = computed(() => workoutStore.history.length);

const formattedTotalVolume = computed(() => {
  let totalVolume = 0;
  workoutStore.history.forEach(log => {
    log.sets.forEach(set => {
      if (set.completed) {
        totalVolume += (set.weight * set.reps);
      }
    });
  });
  // Return in thousands for visual cleanliness e.g. "12.4 k"
  return (totalVolume / 1000).toFixed(1);
});

const activeStreak = computed(() => {
  if (workoutStore.history.length === 0) return 0;
  // Calculate unique consecutive logging days
  const uniqueDates = new Set(
    workoutStore.history.map(log => new Date(log.start_time).toDateString())
  );
  let streak = 0;
  let cursor = new Date();
  
  while (uniqueDates.has(cursor.toDateString())) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  
  // If streak was 0 check if they worked out yesterday instead of today to maintain chain
  if (streak === 0) {
    cursor = new Date();
    cursor.setDate(cursor.getDate() - 1);
    while (uniqueDates.has(cursor.toDateString())) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  return streak;
});

const weeklyDistribution = computed(() => {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const counts = Array(7).fill(0);

  // Filter logs for the last 30 days
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  workoutStore.history.forEach(log => {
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
    pct: (counts[idx] / maxCount) * 100
  }));
});

// App settings
const saveSettings = () => {
  localStorage.setItem('weightUnit', weightUnit.value);
};

const saveTimerSettings = () => {
  localStorage.setItem('defaultRestDuration', String(defaultRestDuration.value));
  workoutStore.restTimer.duration = defaultRestDuration.value;
};

// Health permission requests
const requestHealthAccess = async () => {
  try {
    const perm = await LiftLog.requestHealthPermissions();
    if (perm.granted) {
      alert('Access to Apple Health authorized successfully!');
    }
  } catch (err: any) {
    alert(err?.message || 'Failed to request permissions. On desktop, check native settings.');
  }
};

const handleSignIn = async () => {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.value,
    password: password.value,
  });
  if (error) alert(error.message);
};

const handleSignUp = async () => {
  const { error } = await supabase.auth.signUp({
    email: email.value,
    password: password.value,
  });
  if (error) alert(error.message);
  else alert('Check your email for the login link!');
};

const handleGoogleSignIn = async () => {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
  });
  if (error) alert(error.message);
};

const handleAppleSignIn = async () => {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'apple',
  });
  if (error) alert(error.message);
};

const handleSignOut = async () => {
  await supabase.auth.signOut();
};
</script>

<style scoped>
.bg-dark {
  --background: #121212;
  background-color: #121212;
}

/* AUTHENTICATED STATE */
.user-banner-card {
  background: #1e1e1e;
  border: 1px solid #2e2e2e;
  border-radius: 12px;
  padding: 16px;
  margin-top: 10px;
  margin-bottom: 16px;
}

.avatar-row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.measurement-latest-val {
  font-weight: 800;
  font-size: 0.95rem;
  color: var(--ion-color-secondary, #3dc2ff);
  margin-right: 4px;
}

.unit-s {
  font-size: 0.75rem;
  color: var(--ion-color-medium, #92949c);
  font-weight: 600;
}

.measurement-latest-blank {
  font-size: 0.8rem;
  color: #4e4e50;
  margin-right: 4px;
}

.m-forward-arr {
  color: #4e4e50;
  font-size: 1rem;
}

.title-with-icon {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--ion-color-primary, #3880ff);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 1.8rem;
  font-weight: 850;
  box-shadow: 0 4px 10px rgba(56, 128, 255, 0.3);
}

.user-meta h3 {
  margin: 0;
  font-size: 1.25rem;
  color: #fff;
  font-weight: 800;
}

.email-sub {
  margin: 2px 0 6px 0;
  font-size: 0.85rem;
  color: var(--ion-color-medium, #92949c);
}

.user-level-badge {
  background: rgba(255, 196, 9, 0.15);
  color: #ffc409;
  font-size: 0.65rem;
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 800;
  text-transform: uppercase;
  display: inline-block;
}

/* STATS GRID */
.profile-stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 16px;
}

.profile-metric-card {
  background: #1e1e1e;
  border: 1px solid #2e2e2e;
  border-radius: 12px;
  padding: 12px;
  text-align: center;
}

.profile-metric-card h4 {
  margin: 0;
  font-size: 0.72rem;
  font-weight: 800;
  color: var(--ion-color-medium, #92949c);
  text-transform: uppercase;
}

.profile-metric-card h2 {
  margin: 4px 0;
  font-weight: 850;
  font-size: 1.45rem;
  color: #fff;
}

.sub-unit {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--ion-color-medium, #92949c);
}

.stat-trend {
  margin: 0;
  font-size: 0.75rem;
  color: var(--ion-color-medium, #92949c);
}

/* SETTINGS GROUP CARDS */
.settings-group-card {
  background: #1e1e1e;
  border: 1px solid #2e2e2e;
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 16px;
  box-shadow: 0 4px 10px rgba(0,0,0,0.1);
}

.group-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.group-header h4 {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 800;
  color: #fff;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.group-icon {
  font-size: 1.2rem;
}

.color-blue { color: #3880ff; }
.color-green { color: #2dd36f; }
.color-red { color: #eb445a; }
.color-yellow { color: #ffbc34; }

.setting-item {
  --background: transparent;
  --color: #fff;
  --padding-start: 0;
  --inner-padding-end: 0;
  --border-color: #2e2e2e;
}

.clear-bg-list {
  background: transparent !important;
}

.setting-item h2 {
  font-size: 0.95rem;
  font-weight: 700;
  color: #fff;
}

.setting-item p {
  font-size: 0.8rem;
  color: var(--ion-color-medium, #92949c);
}

/* WEEKLY DISTRIBUTION BARS */
.weekly-bar-chart {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  height: 80px;
  padding-top: 10px;
}

.bar-column {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex-grow: 1;
  gap: 6px;
}

.bar-pct {
  width: 14px;
  background: #2e2e2e;
  border-radius: 4px;
  min-height: 4px;
  transition: height 0.3s ease;
}

.bar-pct.active {
  background: var(--ion-color-primary, #3880ff);
  box-shadow: 0 2px 6px rgba(56, 128, 255, 0.4);
}

.day-label {
  font-size: 0.75rem;
  color: var(--ion-color-medium, #92949c);
  font-weight: 700;
}

.profile-actions-bottom {
  margin-bottom: 24px;
}

/* UNAUTHORIZED STATE - AUTH FORMS */
.auth-wrapper {
  display: flex;
  flex-direction: column;
  gap: 20px;
  align-items: center;
  max-width: 400px;
  margin: 0 auto;
  padding-top: 20px;
}

.auth-banner {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.app-icon-ring {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--ion-color-primary, #3880ff);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 2.2rem;
  margin-bottom: 12px;
  box-shadow: 0 4px 14px rgba(56, 128, 255, 0.4);
}

.auth-banner h2 {
  font-size: 1.6rem;
  font-weight: 850;
  margin: 0 0 6px 0;
  color: #fff;
  letter-spacing: -0.5px;
}

.auth-banner p {
  font-size: 0.88rem;
  color: var(--ion-color-medium, #92949c);
  margin: 0;
  line-height: 1.4;
  padding: 0 8px;
}

.auth-card {
  background: #1e1e1e;
  border: 1px solid #2e2e2e;
  border-radius: 12px;
  padding: 16px;
  width: 100%;
  box-shadow: 0 6px 20px rgba(0,0,0,0.2);
}

.auth-input-item {
  --background: #282828;
  --border-radius: 8px;
  --border-color: #383838;
  --color: #fff;
  margin-bottom: 10px;
}

.oauth-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: 20px 0;
}

.divider-line {
  height: 1px;
  background: #383838;
  flex-grow: 1;
}

.divider-txt {
  font-size: 0.75rem;
  color: var(--ion-color-medium, #92949c);
  text-transform: uppercase;
  font-weight: 800;
}

.oauth-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.oauth-btn {
  margin: 0;
  --border-color: #383838;
  --color: #fff;
}

/* ENHANCED CHART DETAILS */
.svg-chart-wrapper {
  margin-top: 14px;
}

.ex-detail-header-block {
  margin-bottom: 16px;
}

.ex-detail-header-block h2 {
  font-size: 1.6rem;
  font-weight: 850;
  color: #fff;
  margin: 0 0 4px 0;
}

.ex-tag {
  font-size: 0.7rem;
  font-weight: 800;
  background: rgba(56, 128, 255, 0.15);
  color: #3880ff;
  padding: 3px 8px;
  border-radius: 999px;
  text-transform: uppercase;
}

.history-section {
  text-align: left;
}

.history-header {
  font-size: 1.1rem;
  font-weight: 800;
  color: #fff;
  margin-bottom: 10px;
}

.vol-badge {
  font-size: 0.72rem;
  color: var(--ion-color-medium, #92949c);
  background: #252525;
  padding: 2px 6px;
  border-radius: 4px;
}
</style>
