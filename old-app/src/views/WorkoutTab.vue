<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Workout</ion-title>
      </ion-toolbar>
    </ion-header>
    
    <ion-content :fullscreen="true" class="ion-padding">
      <ion-header collapse="condense">
        <ion-toolbar>
          <ion-title size="large">Workout</ion-title>
        </ion-toolbar>
      </ion-header>

      <div v-if="!workoutStore.activeWorkout">
        <div class="welcome-box ion-text-center">
          <ion-icon :icon="barbellOutline" class="welcome-icon"></ion-icon>
          <h2>Ready to destroy your workout?</h2>
          <p>Track your sets, weights, reps, rest times, and crush your goals.</p>
        </div>
        
        <ion-button expand="block" @click="startEmptyWorkout" class="ion-margin-top">Start Empty Workout</ion-button>

        <!-- Workout Templates Section -->
        <div class="templates-section">
          <div class="templates-header">
            <h3>My Templates</h3>
            <ion-button fill="clear" size="small" @click="openCreateTemplate">
              + New Template
            </ion-button>
          </div>

          <ion-list v-if="workoutStore.templates.length > 0" lines="full">
            <ion-item-sliding v-for="temp in workoutStore.templates" :key="temp.id">
              <ion-item class="template-item">
                <ion-label @click="workoutStore.startWorkoutFromTemplate(temp)">
                  <h2>{{ temp.name }}</h2>
                  <p v-if="temp.notes" class="template-notes">{{ temp.notes }}</p>
                  <p class="template-exercise-summary">
                    {{ temp.exercises.length }} exercises • {{ getTemplateExercisesSummary(temp) }}
                  </p>
                </ion-label>
                <ion-button fill="clear" size="small" slot="end" @click="openEditTemplate(temp.id)">
                  Edit
                </ion-button>
              </ion-item>

              <ion-item-options side="end">
                <ion-item-option color="danger" @click="workoutStore.deleteTemplate(temp.id)">
                  Delete
                </ion-item-option>
              </ion-item-options>
            </ion-item-sliding>
          </ion-list>
          <div v-else class="ion-padding ion-text-center">
            <p>No custom templates yet. Create one above to speed up your workouts!</p>
          </div>
        </div>
      </div>
      
      <div v-else>
        <div class="workout-header">
          <h2>Active Workout</h2>
          <ion-item lines="none">
            <ion-label position="stacked">Workout Note (General feeling)</ion-label>
            <ion-textarea 
              v-model="workoutNotes" 
              placeholder="e.g. Felt highly energetic, squats felt light"
              @ionInput="updateWorkoutNotes"
              :rows="2"
            ></ion-textarea>
          </ion-item>
        </div>

        <div v-for="exerciseGroup in activeExercisesGrouped" :key="exerciseGroup.exercise.id" class="exercise-section">
          <div class="exercise-header">
            <h3>{{ exerciseGroup.exercise.name }}</h3>
            <p class="exercise-sub">{{ capitalize(exerciseGroup.exercise.body_part) }} • {{ capitalize(exerciseGroup.exercise.category) }}</p>
            
            <div class="exercise-actions flex-row">
              <ion-button fill="clear" size="small" @click="openPinnedNoteModal(exerciseGroup.exercise.id)">
                <ion-icon :icon="pinOutline" slot="start" />
                Pin Note
              </ion-button>
              <ion-button fill="clear" size="small" @click="openExerciseNoteModal(exerciseGroup.exercise.id)">
                <ion-icon :icon="documentTextOutline" slot="start" />
                Session Note
              </ion-button>
            </div>

            <!-- Notes preview states -->
            <div v-if="workoutStore.pinnedNotes[exerciseGroup.exercise.id]" class="note-preview pinned-preview">
              <ion-icon :icon="pinOutline"></ion-icon>
              <span>{{ workoutStore.pinnedNotes[exerciseGroup.exercise.id] }}</span>
            </div>
            <div v-if="getExerciseSessionNote(exerciseGroup.exercise.id)" class="note-preview session-preview">
              <ion-icon :icon="documentTextOutline"></ion-icon>
              <span>{{ getExerciseSessionNote(exerciseGroup.exercise.id) }}</span>
            </div>
          </div>

          <table class="set-table">
            <thead>
              <tr>
                <th width="40">Set</th>
                <th width="70">Type</th>
                <th>Weight (lbs)</th>
                <th>Reps</th>
                <th width="50">RPE</th>
                <th width="60">Rest</th>
                <th width="50">✓</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="set in exerciseGroup.sets" :key="set.id" :class="{ 'completed-row': set.completed }">
                <td class="order-col">{{ set.order }}</td>
                <td>
                  <span class="set-type-badge" :style="{ background: getTypeColor(set.set_type) }" @click="cycleSetType(set)">
                    {{ getShortTypeLabel(set.set_type) }}
                  </span>
                </td>
                <td>
                  <div class="flex-center">
                    <input 
                      type="number" 
                      :value="set.weight" 
                      @input="e => updateSetField(set.id, 'weight', parseFloat((e.target as HTMLInputElement).value || '0'))"
                      class="set-input-box"
                    />
                    <ion-button fill="clear" size="small" class="calc-btn" @click="openCalculator(set.weight, set.id)">
                      <ion-icon :icon="calculatorOutline" />
                    </ion-button>
                  </div>
                </td>
                <td>
                  <input 
                    type="number" 
                    :value="set.reps" 
                    @input="e => updateSetField(set.id, 'reps', parseInt((e.target as HTMLInputElement).value || '0'))"
                    class="set-input-box"
                  />
                </td>
                <td>
                  <input 
                    type="number" 
                    :value="set.rpe || ''" 
                    placeholder="-"
                    @input="e => updateSetField(set.id, 'rpe', parseFloat((e.target as HTMLInputElement).value) || null)"
                    class="set-input-box text-center"
                    min="1"
                    max="10"
                    step="0.5"
                  />
                </td>
                <td>
                  <!-- Dynamic rest timer value editor per set row (defaults to Profile config value) -->
                  <div class="active-workout-rest-box">
                    <input 
                      type="number" 
                      :value="set.rest_time || ''" 
                      placeholder="Auto" 
                      @input="e => updateSetField(set.id, 'rest_time', parseInt((e.target as HTMLInputElement).value) || null)"
                      class="set-input-box text-center rest-input-small"
                    />
                    <span class="sec-lbl">s</span>
                  </div>
                </td>
                <td>
                  <ion-checkbox 
                    :checked="set.completed" 
                    @ionChange="workoutStore.toggleSetComplete(set.id)"
                  ></ion-checkbox>
                </td>
                <td>
                  <ion-button fill="clear" color="danger" size="small" class="no-padding" @click="workoutStore.removeSet(set.id)">
                    <ion-icon :icon="trashOutline" />
                  </ion-button>
                </td>
              </tr>
            </tbody>
          </table>

          <div class="add-set-row ion-text-center">
            <ion-button fill="outline" size="small" @click="addSetToExercise(exerciseGroup.exercise.id)" class="full-width">
              + Add Set
            </ion-button>
          </div>
        </div>

        <div class="workout-footer-actions">
          <ion-button expand="block" color="secondary" @click="showExerciseDb = true">
            Add Exercise
          </ion-button>
          <ion-button expand="block" color="success" class="ion-margin-top" @click="finishActiveWorkout">
            Finish Workout
          </ion-button>
          <ion-button expand="block" color="danger" fill="clear" class="ion-margin-top" @click="promptCancelWorkout">
            Cancel Workout
          </ion-button>
        </div>
      </div>

      <!-- Save Workout as Template Modal Prompt after completion -->
      <ion-modal :is-open="showSaveTemplatePrompt" @didDismiss="showSaveTemplatePrompt = false">
        <ion-header>
          <ion-toolbar>
            <ion-title>Save as Template?</ion-title>
            <ion-buttons slot="end">
              <ion-button @click="dismissSaveTemplatePrompt">No Thanks</ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <p class="intro-p">Would you like to save this completed workout session as a template so you can quickly start it again in the future?</p>
          <ion-item>
            <ion-label position="stacked">Template Name</ion-label>
            <ion-input v-model="newSavedTemplateName" placeholder="e.g. Legs Hypertrophy Day"></ion-input>
          </ion-item>
          <ion-button expand="block" class="ion-margin-top" @click="saveWorkoutAsTemplate">Save Template & Finish</ion-button>
        </ion-content>
      </ion-modal>

      <!-- Exercise DB selection Modal -->
      <ion-modal :is-open="showExerciseDb" @didDismiss="showExerciseDb = false">
        <ExerciseDbModal 
          :onSelect="handleSelectExercise" 
          :onDismiss="() => showExerciseDb = false" 
        />
      </ion-modal>

      <!-- Plate Calculator Modal -->
      <ion-modal :is-open="calcModalOpen" @didDismiss="calcModalOpen = false">
        <PlateCalculatorModal 
          :targetWeight="calcTargetWeight" 
          :onSelectWeight="handleSelectCalcedWeight"
          :onDismiss="() => calcModalOpen = false" 
        />
      </ion-modal>

      <!-- Exercise Pinned Note Modal -->
      <ion-modal :is-open="noteModalOpen" @didDismiss="noteModalOpen = false">
        <ion-header>
          <ion-toolbar>
            <ion-title>Edit Pinned Note</ion-title>
            <ion-buttons slot="end">
              <ion-button @click="noteModalOpen = false">Cancel</ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <p class="intro-p">Write variables or reminders that will stay pinned to this exercise permanently (e.g. "Seat height: 5, last PR: 190x7")</p>
          <ion-item>
            <ion-textarea v-model="selectedNoteText" placeholder="Notes to pin permanently..."></ion-textarea>
          </ion-item>
          <ion-button expand="block" class="ion-margin-top" @click="savePinnedNote">Save Pinned Note</ion-button>
        </ion-content>
      </ion-modal>

      <!-- Exercise Session Note Modal -->
      <ion-modal :is-open="sessionNoteModalOpen" @didDismiss="sessionNoteModalOpen = false">
        <ion-header>
          <ion-toolbar>
            <ion-title>Session Exercise Note</ion-title>
            <ion-buttons slot="end">
              <ion-button @click="sessionNoteModalOpen = false">Cancel</ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <p class="intro-p">Write comments for this specific exercise in this logging block. This won't stay pinned on future sessions.</p>
          <ion-item>
            <ion-textarea v-model="selectedSessionNoteText" placeholder="e.g. bench press bar felt slightly squeaky today"></ion-textarea>
          </ion-item>
          <ion-button expand="block" class="ion-margin-top" @click="saveSessionNote">Save Session Note</ion-button>
        </ion-content>
      </ion-modal>

      <!-- Float dynamic rest timer component -->
      <RestTimerOverlay />

      <!-- Workout Template Editor Modal -->
      <ion-modal :is-open="templateEditorOpen" @didDismiss="templateEditorOpen = false">
        <TemplateEditorModal 
          :templateId="editingTemplateId" 
          :onDismiss="() => { templateEditorOpen = false; workoutStore.loadTemplates(); }" 
        />
      </ion-modal>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { 
  IonPage, IonHeader, IonToolbar, IonTitle, IonContent, IonButton, 
  IonIcon, IonItem, IonLabel, IonTextarea, IonModal, IonCheckbox,
  IonList, IonItemSliding, IonItemOption, IonItemOptions
} from '@ionic/vue';
import { 
  barbellOutline, pinOutline, documentTextOutline, calculatorOutline, trashOutline 
} from 'ionicons/icons';
import { useWorkoutStore, SetType, WorkoutTemplate } from '@/store/workout';
import ExerciseDbModal from './ExerciseDbModal.vue';
import PlateCalculatorModal from './PlateCalculatorModal.vue';
import RestTimerOverlay from './RestTimerOverlay.vue';
import TemplateEditorModal from './TemplateEditorModal.vue';

const workoutStore = useWorkoutStore();
const showExerciseDb = ref(false);
const workoutNotes = ref('');

// Template edit modal triggers
const templateEditorOpen = ref(false);
const editingTemplateId = ref<string | undefined>(undefined);

// Save workout as template helper states
const showSaveTemplatePrompt = ref(false);
const newSavedTemplateName = ref('');
let completedWorkoutCache: any = null;

// Mount loads
onMounted(() => {
  workoutStore.loadExercises();
  workoutStore.loadPinnedNotes();
  workoutStore.loadTemplates();
});

const openCreateTemplate = () => {
  editingTemplateId.value = undefined;
  templateEditorOpen.value = true;
};

const openEditTemplate = (id: string) => {
  editingTemplateId.value = id;
  templateEditorOpen.value = true;
};

const getTemplateExercisesSummary = (template: WorkoutTemplate) => {
  return template.exercises
    .map(ex => {
      const exerciseName = workoutStore.exercises.find(e => e.id === ex.exercise_id)?.name;
      return exerciseName || 'Exercise';
    })
    .join(', ');
};

// Sync local notes
watch(() => workoutStore.activeWorkout, (newVal) => {
  if (newVal) {
    workoutNotes.value = newVal.notes;
  } else {
    workoutNotes.value = '';
  }
});

const startEmptyWorkout = () => {
  workoutStore.startWorkout();
  workoutNotes.value = '';
};

// Finish workout prompts template creation
const finishActiveWorkout = () => {
  // Store a snapshot of current active workout before we clear it
  if (workoutStore.activeWorkout) {
    completedWorkoutCache = JSON.parse(JSON.stringify(workoutStore.activeWorkout));
    newSavedTemplateName.value = '';
    showSaveTemplatePrompt.value = true;
  }
};

const saveWorkoutAsTemplate = async () => {
  if (completedWorkoutCache && newSavedTemplateName.value.trim()) {
    // Structure into correct WorkoutTemplate interface
    const grouped: Record<string, any[]> = {};
    completedWorkoutCache.sets.forEach((set: any) => {
      if (!grouped[set.exercise_id]) grouped[set.exercise_id] = [];
      grouped[set.exercise_id].push({
        id: crypto.randomUUID(),
        set_type: set.set_type,
        weight: set.weight,
        reps: set.reps,
        rpe: set.rpe
      });
    });

    const exercises = Object.entries(grouped).map(([exId, sets]) => ({
      id: crypto.randomUUID(),
      exercise_id: exId,
      sets
    }));

    await workoutStore.createOrUpdateTemplate({
      id: crypto.randomUUID(),
      name: newSavedTemplateName.value.trim(),
      notes: completedWorkoutCache.notes || 'Saved from logger',
      exercises
    });
  }

  showSaveTemplatePrompt.value = false;
  await workoutStore.finishWorkout();
  completedWorkoutCache = null;
};

const dismissSaveTemplatePrompt = async () => {
  showSaveTemplatePrompt.value = false;
  await workoutStore.finishWorkout();
  completedWorkoutCache = null;
};

const promptCancelWorkout = () => {
  const confirmCancel = confirm("Are you sure you want to cancel this workout? This session active sets will be permanently deleted and not recorded in history.");
  if (confirmCancel) {
    workoutStore.cancelActiveWorkout();
  }
};

const updateWorkoutNotes = () => {
  workoutStore.setWorkoutNote(workoutNotes.value);
};

// Group sets by exercise
const activeExercisesGrouped = computed(() => {
  if (!workoutStore.activeWorkout) return [];
  
  const exerciseMap: Record<string, any> = {};
  
  // Collect raw exercises first
  workoutStore.activeWorkout.sets.forEach(set => {
    if (!exerciseMap[set.exercise_id]) {
      const exercise = workoutStore.exercises.find(ex => ex.id === set.exercise_id);
      if (exercise) {
        exerciseMap[set.exercise_id] = {
          exercise,
          sets: []
        };
      }
    }
    if (exerciseMap[set.exercise_id]) {
      exerciseMap[set.exercise_id].sets.push(set);
    }
  });

  return Object.values(exerciseMap);
});

// Exercises Modal select handler
const handleSelectExercise = (exercise: any) => {
  showExerciseDb.value = false;
  // Put a bootstrap set in right away
  workoutStore.addSet(exercise.id, 135, 10);
};

const addSetToExercise = (exerciseId: string) => {
  // Try to find the weight/reps of the last set for easier default entry
  const existingSets = workoutStore.activeWorkout?.sets.filter(s => s.exercise_id === exerciseId) || [];
  let weight = 135;
  let reps = 10;
  if (existingSets.length > 0) {
    const lastSet = existingSets[existingSets.length - 1];
    weight = lastSet.weight;
    reps = lastSet.reps;
  }
  workoutStore.addSet(exerciseId, weight, reps);
};

// Pinned / Permanent Notes Dialog
const noteModalOpen = ref(false);
const selectedExerciseId = ref('');
const selectedNoteText = ref('');

const openPinnedNoteModal = (exerciseId: string) => {
  selectedExerciseId.value = exerciseId;
  selectedNoteText.value = workoutStore.pinnedNotes[exerciseId] || '';
  noteModalOpen.value = true;
};

const savePinnedNote = async () => {
  await workoutStore.savePinnedNote(selectedExerciseId.value, selectedNoteText.value);
  noteModalOpen.value = false;
};

// Session Exercise-Specific Note Dialog
const sessionNoteModalOpen = ref(false);
const selectedSessionExerciseId = ref('');
const selectedSessionNoteText = ref('');

const openExerciseNoteModal = (exerciseId: string) => {
  selectedSessionExerciseId.value = exerciseId;
  selectedSessionNoteText.value = getExerciseSessionNote(exerciseId);
  sessionNoteModalOpen.value = true;
};

const saveSessionNote = () => {
  workoutStore.setExerciseNote(selectedSessionExerciseId.value, selectedSessionNoteText.value);
  sessionNoteModalOpen.value = false;
};

const getExerciseSessionNote = (exerciseId: string) => {
  const noteObj = workoutStore.activeWorkout?.exercise_notes.find(n => n.exercise_id === exerciseId);
  return noteObj?.note || '';
};

// Set updating field values helper
const updateSetField = (setId: string, field: string, value: any) => {
  workoutStore.updateSet(setId, { [field]: value });
};

// Calculator Modal Handlers
const calcModalOpen = ref(false);
const calcTargetWeight = ref(135);
const calcTargetSetId = ref('');

const openCalculator = (currentWeight: number, setId: string) => {
  calcTargetWeight.value = currentWeight || 135;
  calcTargetSetId.value = setId;
  calcModalOpen.value = true;
};

const handleSelectCalcedWeight = (w: number) => {
  updateSetField(calcTargetSetId.value, 'weight', w);
  calcModalOpen.value = false;
};

// Set types helpers
const cycleSetType = (set: any) => {
  const types: SetType[] = ['normal', 'warmup', 'drop', 'failure'];
  const currentIndex = types.indexOf(set.set_type);
  const nextType = types[(currentIndex + 1) % types.length];
  updateSetField(set.id, 'set_type', nextType);
};

const getShortTypeLabel = (type: SetType) => {
  if (type === 'warmup') return 'W';
  if (type === 'drop') return 'D';
  if (type === 'failure') return 'F';
  return '1'; // or any set number placeholder
};

const getTypeColor = (type: SetType) => {
  if (type === 'warmup') return 'var(--ion-color-warning, #ffc409)';
  if (type === 'drop') return 'var(--ion-color-secondary, #3dc2ff)';
  if (type === 'failure') return 'var(--ion-color-danger, #eb445a)';
  return 'var(--ion-color-medium, #92949c)';
};

const capitalize = (val: string) => {
  if (!val) return '';
  return val.charAt(0).toUpperCase() + val.slice(1);
};
</script>

<style scoped>
.welcome-box {
  padding: 40px 16px;
  background: var(--ion-color-step-50, #f4f5f8);
  border-radius: 12px;
  margin-top: 24px;
}
.welcome-icon {
  font-size: 4rem;
  color: var(--ion-color-primary, #3880ff);
}
.templates-section {
  margin-top: 24px;
}
.templates-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 2px solid var(--ion-color-step-150, #e0e0e0);
  padding-bottom: 4px;
  margin-bottom: 12px;
}
.templates-header h3 {
  margin: 0;
  font-weight: 750;
  font-size: 1.2rem;
}
.template-item h2 {
  margin: 0 0 4px 0;
  font-weight: 700;
  font-size: 1.15rem;
}
.template-notes {
  margin: 0 0 4px 0;
  font-size: 0.9rem;
  color: var(--ion-color-step-600, #666);
}
.template-exercise-summary {
  margin: 0;
  font-size: 0.85rem;
  color: var(--ion-color-medium, #92949c);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.workout-header {
  margin-bottom: 16px;
}
.exercise-section {
  background: var(--ion-color-step-50, #f4f5f8);
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 16px;
  border: 1px solid var(--ion-color-step-150, #e0e0e0);
}
.exercise-header {
  border-bottom: 1px solid var(--ion-color-step-100, #d7d8da);
  padding-bottom: 8px;
  margin-bottom: 12px;
}
.exercise-header h3 {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
}
.exercise-sub {
  margin: 4px 0 0 0;
  font-size: 0.85rem;
  color: var(--ion-color-medium, #92949c);
}
.flex-row {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}
.note-preview {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.85rem;
  padding: 4px 8px;
  border-radius: 4px;
  margin-top: 6px;
}
.pinned-preview {
  background: #fff8e1;
  color: #b78103;
  border-left: 3px solid #ffbc34;
}
.session-preview {
  background: #e8f5e9;
  color: #2e7d32;
  border-left: 3px solid #4caf50;
}

.set-table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 12px;
}
.set-table th {
  text-align: left;
  font-size: 0.8rem;
  color: var(--ion-color-medium, #92949c);
  padding: 4px;
}
.set-table td {
  padding: 6px 4px;
  vertical-align: middle;
}
.order-col {
  font-weight: 700;
  color: var(--ion-color-medium, #92949c);
  text-align: center;
}
.set-type-badge {
  display: inline-block;
  color: #fff;
  border-radius: 50%;
  width: 24px;
  height: 24px;
  line-height: 24px;
  text-align: center;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
}
.set-input-box {
  width: 100%;
  padding: 6px;
  border: 1px solid var(--ion-color-step-200, #c8c7cc);
  border-radius: 6px;
  font-size: 0.95rem;
  box-sizing: border-box;
}
.active-workout-rest-box {
  display: flex;
  align-items: center;
  gap: 2px;
}
.rest-input-small {
  max-width: 44px;
  padding: 4px;
  font-size: 0.85rem;
}
.sec-lbl {
  font-size: 0.75rem;
  color: var(--ion-color-medium, #92949c);
  font-weight: 700;
}
.flex-center {
  display: flex;
  align-items: center;
  gap: 2px;
}
.calc-btn {
  --padding-start: 2px;
  --padding-end: 2px;
  margin: 0;
  font-size: 1.2rem;
}
.completed-row {
  background: rgba(46, 125, 50, 0.08);
}
.completed-row .set-input-box {
  opacity: 0.6;
  text-decoration: line-through;
}
.no-padding {
  --padding-start: 0;
  --padding-end: 0;
  margin: 0;
}
.full-width {
  width: 100%;
}
.intro-p {
  font-size: 0.9rem;
  color: var(--ion-color-step-600, #666);
  margin-bottom: 12px;
}
</style>
