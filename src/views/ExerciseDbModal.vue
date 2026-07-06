<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button @click="dismiss">Cancel</ion-button>
        </ion-buttons>
        <ion-title>Exercises</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="showAddDialog = true">
            <ion-icon :icon="addOutline" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-searchbar v-model="searchQuery" placeholder="Search exercises..."></ion-searchbar>
      <div class="filter-chips">
        <!-- Body Part Picker Scroll -->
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
        <!-- Equipment Picker Scroll -->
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
          @click="selectExercise(ex)"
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

      <!-- Create custom exercise modal dialog -->
      <ion-modal :is-open="showAddDialog" @didDismiss="showAddDialog = false">
        <ion-header>
          <ion-toolbar>
            <ion-title>New Exercise</ion-title>
            <ion-buttons slot="end">
              <ion-button @click="showAddDialog = false">Cancel</ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding">
          <ion-item>
            <ion-label position="stacked">Name</ion-label>
            <ion-input v-model="newExName" placeholder="e.g. Incline DB Press"></ion-input>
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
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { 
  IonPage, IonHeader, IonToolbar, IonButtons, IonButton, IonTitle, 
  IonSearchbar, IonChip, IonContent, IonList, IonItem, IonLabel, 
  IonIcon, IonModal, IonInput, IonSelect, IonSelectOption 
} from '@ionic/vue';
import { addOutline, chevronForwardOutline } from 'ionicons/icons';
import { useWorkoutStore, Exercise } from '@/store/workout';

const props = defineProps<{
  onSelect: (exercise: Exercise) => void;
  onDismiss: () => void;
}>();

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

const filteredExercises = computed(() => {
  return workoutStore.exercises.filter(ex => {
    const matchesSearch = ex.name.toLowerCase().includes(searchQuery.value.toLowerCase());
    const matchesBodyPart = !selectedBodyPart.value || ex.body_part === selectedBodyPart.value;
    const matchesCategory = !selectedCategory.value || ex.category === selectedCategory.value;
    return matchesSearch && matchesBodyPart && matchesCategory;
  });
});

const selectExercise = (ex: Exercise) => {
  props.onSelect(ex);
};

const dismiss = () => {
  props.onDismiss();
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
</style>
