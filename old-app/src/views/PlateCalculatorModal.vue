<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button @click="dismiss">Close</ion-button>
        </ion-buttons>
        <ion-title>Plate Calculator</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding ion-text-center">
      <h3>Target Weight: {{ targetWeight }} lbs</h3>
      <p class="ion-text-muted">Barbell weight: 45 lbs (Standard)</p>

      <div class="visual-barbell-container">
        <!-- Visual representation of the loaded barbell -->
        <div class="barbell-sleeve left-sleeve">
          <div 
            v-for="(plate, idx) in loadedPlates" 
            :key="'l-' + idx" 
            class="plate-visual" 
            :class="'plate-' + String(plate).replace('.', 'point')"
            :style="{ height: getPlateHeight(plate) + 'px', width: getPlateWidth(plate) + 'px' }"
          >
            <span>{{ plate }}</span>
          </div>
        </div>
        
        <div class="barbell-shaft"></div>
        
        <div class="barbell-sleeve right-sleeve">
          <div 
            v-for="(plate, idx) in [...loadedPlates].reverse()" 
            :key="'r-' + idx" 
            class="plate-visual" 
            :class="'plate-' + String(plate).replace('.', 'point')"
            :style="{ height: getPlateHeight(plate) + 'px', width: getPlateWidth(plate) + 'px' }"
          >
            <span>{{ plate }}</span>
          </div>
        </div>
      </div>

      <h2 class="ion-margin-top">Plates on EACH side:</h2>
      <ion-list v-if="loadedPlates.length > 0">
        <ion-item v-for="(count, plate) in groupedPlates" :key="plate">
          <ion-label>
            <strong>{{ plate }} lbs plate</strong>
          </ion-label>
          <ion-badge slot="end" color="primary">{{ count }}x</ion-badge>
        </ion-item>
      </ion-list>
      <p v-else class="ion-padding">Just lock the collar! No extra plates needed for 45 lbs.</p>

      <div class="quick-helpers">
        <p class="ion-text-start ion-padding-start"><strong>Common weights:</strong></p>
        <div class="chips-container">
          <ion-chip v-for="w in [135, 185, 225, 275, 315]" :key="w" @click="setWeight(w)">
            {{ w }} lbs
          </ion-chip>
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { 
  IonPage, IonHeader, IonToolbar, IonButtons, IonButton, IonTitle, 
  IonContent, IonList, IonItem, IonLabel, IonBadge, IonChip 
} from '@ionic/vue';

const props = defineProps<{
  targetWeight: number;
  onDismiss: () => void;
  onSelectWeight?: (w: number) => void;
}>();

const availablePlates = [45, 35, 25, 10, 5, 2.5];

// Calculate plates on each side
const loadedPlates = computed(() => {
  let weightPerSide = (props.targetWeight - 45) / 2;
  const result: number[] = [];

  if (weightPerSide <= 0) return [];

  for (const plate of availablePlates) {
    while (weightPerSide >= plate) {
      result.push(plate);
      weightPerSide -= plate;
    }
  }
  return result;
});

const groupedPlates = computed(() => {
  const counts: Record<number, number> = {};
  loadedPlates.value.forEach(plate => {
    counts[plate] = (counts[plate] || 0) + 1;
  });
  return counts;
});

const getPlateHeight = (plate: number) => {
  if (plate === 45) return 150;
  if (plate === 35) return 135;
  if (plate === 25) return 120;
  if (plate === 10) return 90;
  if (plate === 5) return 70;
  return 55;
};

const getPlateWidth = (plate: number) => {
  if (plate === 45) return 24;
  if (plate === 35) return 22;
  if (plate === 25) return 20;
  if (plate === 10) return 16;
  if (plate === 5) return 14;
  return 12;
};

const dismiss = () => {
  props.onDismiss();
};

const setWeight = (w: number) => {
  if (props.onSelectWeight) {
    props.onSelectWeight(w);
  }
};
</script>

<style scoped>
.visual-barbell-container {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 200px;
  background: var(--ion-color-step-50, #f4f5f8);
  border-radius: 8px;
  margin: 16px 0;
  position: relative;
  overflow: hidden;
}

.barbell-shaft {
  width: 120px;
  height: 12px;
  background: #a0a0a0;
  border-radius: 4px;
}

.barbell-sleeve {
  display: flex;
  align-items: center;
  gap: 2px;
  background: #dbdbdb;
  height: 20px;
  width: 100px;
  border-radius: 4px;
  padding: 0 4px;
  box-sizing: border-box;
}

.left-sleeve {
  flex-direction: row-reverse;
}

.right-sleeve {
  flex-direction: row;
}

.plate-visual {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  color: white;
  font-weight: 700;
  font-size: 0.7rem;
  box-shadow: 1px 1px 4px rgba(0,0,0,0.2);
}

.plate-45 { background: #c62828; } /* Red */
.plate-35 { background: #1565c0; } /* Blue */
.plate-25 { background: #2e7d32; } /* Green */
.plate-10 { background: #f9a825; } /* Yellow */
.plate-5 { background: #424242; }  /* Black */
.plate-2point5 { background: #e0e0e0; color: #333; } /* Grey */

.chips-container {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
</style>
