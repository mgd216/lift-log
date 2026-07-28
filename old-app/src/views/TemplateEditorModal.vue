<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button @click="dismiss">Cancel</ion-button>
        </ion-buttons>
        <ion-title>{{ templateId ? 'Edit Template' : 'Create Template' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="saveTemplate" strong>Save</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-item>
        <ion-label position="stacked">Template Name</ion-label>
        <ion-input v-model="name" placeholder="e.g. Chest & Triceps Push"></ion-input>
      </ion-item>

      <ion-item>
        <ion-label position="stacked">Routine Notes (Optional)</ion-label>
        <ion-textarea v-model="notes" placeholder="Warm up with 5 mis cardio, focus on negatives" :rows="2"></ion-textarea>
      </ion-item>

      <h3 class="section-title">Exercises</h3>

      <div v-for="(ex, exIdx) in exercises" :key="ex.id" class="exercise-card">
        <div class="exercise-card-header">
          <h4>{{ getExerciseName(ex.exercise_id) }}</h4>
          <ion-button fill="clear" color="danger" size="small" @click="removeExercise(exIdx)">
            <ion-icon :icon="trashOutline" />
          </ion-button>
        </div>

        <table class="template-sets-table">
          <thead>
            <tr>
              <th width="40">Set</th>
              <th width="70">Type</th>
              <th>Weight (lbs)</th>
              <th>Reps</th>
              <th width="60">Rest</th>
              <th width="40"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(set, setIdx) in ex.sets" :key="set.id">
              <td class="text-center">{{ setIdx + 1 }}</td>
              <td>
                <span class="set-type-badge" :style="{ background: getTypeColor(set.set_type) }" @click="cycleSetType(exIdx, setIdx)">
                  {{ getShortTypeLabel(set.set_type) }}
                </span>
              </td>
              <td>
                <input type="number" v-model.number="set.weight" class="compact-input" />
              </td>
              <td>
                <input type="number" v-model.number="set.reps" class="compact-input" />
              </td>
              <td>
                <!-- Customizable set rest timer settings matching Strong's input layout -->
                <div class="rest-timer-input-wrapper">
                  <input 
                    type="number" 
                    :value="set.rest_time || ''" 
                    placeholder="Auto" 
                    @input="e => set.rest_time = parseInt((e.target as HTMLInputElement).value) || null" 
                    class="compact-input text-center rest-input" 
                  />
                  <span class="secs-lbl">s</span>
                </div>
              </td>
              <td>
                <ion-button fill="clear" color="danger" size="small" class="no-padding" @click="removeSet(exIdx, setIdx)">
                  <ion-icon :icon="closeOutline" />
                </ion-button>
              </td>
            </tr>
          </tbody>
        </table>

        <div class="add-set-action">
          <ion-button fill="clear" size="small" @click="addSet(exIdx)">+ Add Set</ion-button>
        </div>
      </div>

      <div class="footer-add-btn">
        <ion-button expand="block" color="secondary" @click="showExerciseDb = true">
          Add Exercise
        </ion-button>
      </div>

      <!-- Exercise select DB modal inside -->
      <ion-modal :is-open="showExerciseDb" @didDismiss="showExerciseDb = false">
        <ExerciseDbModal 
          :onSelect="handleSelectExercise" 
          :onDismiss="() => showExerciseDb = false" 
        />
      </ion-modal>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { 
  IonPage, IonHeader, IonToolbar, IonButtons, IonButton, IonTitle, 
  IonContent, IonItem, IonLabel, IonInput, IonTextarea, IonIcon, IonModal 
} from '@ionic/vue';
import { trashOutline, closeOutline } from 'ionicons/icons';
import { useWorkoutStore, SetType, TemplateExercise } from '@/store/workout';
import ExerciseDbModal from './ExerciseDbModal.vue';

const props = defineProps<{
  templateId?: string; // If passed, we load and edit
  onDismiss: () => void;
}>();

const workoutStore = useWorkoutStore();

const name = ref('');
const notes = ref('');
const exercises = ref<TemplateExercise[]>([]);
const showExerciseDb = ref(false);

onMounted(() => {
  if (props.templateId) {
    const template = workoutStore.templates.find(t => t.id === props.templateId);
    if (template) {
      name.value = template.name;
      notes.value = template.notes;
      // Deep clone exercises to avoid editing store directly before saving
      exercises.value = JSON.parse(JSON.stringify(template.exercises));
    }
  }
});

const getExerciseName = (exerciseId: string) => {
  return workoutStore.exercises.find(e => e.id === exerciseId)?.name || 'Unknown Exercise';
};

const handleSelectExercise = (exercise: any) => {
  showExerciseDb.value = false;
  const defaultRest = parseInt(localStorage.getItem('defaultRestDuration') || '120');
  exercises.value.push({
    id: crypto.randomUUID(),
    exercise_id: exercise.id,
    sets: [
      { id: crypto.randomUUID(), set_type: 'normal', weight: 135, reps: 10, rest_time: defaultRest }
    ]
  });
};

const addSet = (exIdx: number) => {
  const ex = exercises.value[exIdx];
  const defaultRest = parseInt(localStorage.getItem('defaultRestDuration') || '120');
  let weight = 135;
  let reps = 10;
  let rest_time = defaultRest;
  if (ex.sets.length > 0) {
    const lastSet = ex.sets[ex.sets.length - 1];
    weight = lastSet.weight;
    reps = lastSet.reps;
    rest_time = lastSet.rest_time || defaultRest;
  }
  ex.sets.push({
    id: crypto.randomUUID(),
    set_type: 'normal',
    weight,
    reps,
    rest_time
  });
};

const removeSet = (exIdx: number, setIdx: number) => {
  exercises.value[exIdx].sets.splice(setIdx, 1);
};

const removeExercise = (exIdx: number) => {
  exercises.value.splice(exIdx, 1);
};

const cycleSetType = (exIdx: number, setIdx: number) => {
  const types: SetType[] = ['normal', 'warmup', 'drop', 'failure'];
  const set = exercises.value[exIdx].sets[setIdx];
  const nextIdx = (types.indexOf(set.set_type) + 1) % types.length;
  set.set_type = types[nextIdx];
};

const saveTemplate = async () => {
  if (!name.value.trim()) {
    alert('Please provide a template name.');
    return;
  }
  if (exercises.value.length === 0) {
    alert('Please add at least one exercise to your template.');
    return;
  }

  await workoutStore.createOrUpdateTemplate({
    id: props.templateId || crypto.randomUUID(),
    name: name.value.trim(),
    notes: notes.value.trim(),
    exercises: exercises.value
  });

  props.onDismiss();
};

const dismiss = () => {
  props.onDismiss();
};

// Aesthetics
const getShortTypeLabel = (type: SetType) => {
  if (type === 'warmup') return 'W';
  if (type === 'drop') return 'D';
  if (type === 'failure') return 'F';
  return 'N';
};

const getTypeColor = (type: SetType) => {
  if (type === 'warmup') return 'var(--ion-color-warning, #ffc409)';
  if (type === 'drop') return 'var(--ion-color-secondary, #3dc2ff)';
  if (type === 'failure') return 'var(--ion-color-danger, #eb445a)';
  return 'var(--ion-color-medium, #92949c)';
};
</script>

<style scoped>
.section-title {
  margin: 16px 0 8px 0;
  font-weight: 750;
  color: var(--ion-color-step-600, #666);
}
.exercise-card {
  background: var(--ion-color-step-50, #f4f5f8);
  border: 1px solid var(--ion-color-step-150, #e0e0e0);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 12px;
}
.exercise-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid var(--ion-color-step-100, #d7d8da);
  padding-bottom: 6px;
  margin-bottom: 10px;
}
.exercise-card-header h4 {
  margin: 0;
  font-weight: 700;
}
.template-sets-table {
  width: 100%;
  border-collapse: collapse;
}
.template-sets-table th {
  text-align: left;
  font-size: 0.75rem;
  color: var(--ion-color-medium, #92949c);
  padding: 4px;
}
.template-sets-table td {
  padding: 4px;
}
.compact-input {
  width: 100%;
  padding: 4px;
  border: 1px solid var(--ion-color-step-200, #c8c7cc);
  border-radius: 4px;
  box-sizing: border-box;
}
.set-type-badge {
  display: inline-block;
  color: #fff;
  border-radius: 50%;
  width: 22px;
  height: 22px;
  line-height: 22px;
  text-align: center;
  font-weight: 700;
  font-size: 0.75rem;
  cursor: pointer;
}
.add-set-action {
  text-align: left;
  margin-top: 4px;
}
.add-set-action ion-button {
  --padding-start: 0;
  margin: 0;
}
.rest-timer-input-wrapper {
  display: flex;
  align-items: center;
  gap: 2px;
}
.secs-lbl {
  font-size: 0.75rem;
  color: var(--ion-color-medium, #92949c);
  font-weight: 700;
}
.footer-add-btn {
  margin-top: 16px;
  margin-bottom: 32px;
}
.text-center { text-align: center; }
.no-padding {
  --padding-start: 0;
  --padding-end: 0;
  margin: 0;
}
</style>
