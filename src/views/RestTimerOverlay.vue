<template>
  <div v-if="workoutStore.restTimer.isRunning" class="rest-timer-bar">
    <div class="timer-content">
      <ion-icon :icon="alarmOutline" class="timer-icon"></ion-icon>
      <span class="timer-text">Rest Time: {{ formatTime(workoutStore.restTimer.timeLeft) }}</span>
      <div class="timer-actions">
        <ion-button fill="clear" size="small" @click="workoutStore.adjustTimer(-15)">-15s</ion-button>
        <ion-button fill="clear" size="small" @click="workoutStore.adjustTimer(15)">+15s</ion-button>
        <ion-button fill="clear" size="small" color="danger" @click="workoutStore.stopRestTimer">Skip</ion-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { IonIcon, IonButton } from '@ionic/vue';
import { alarmOutline } from 'ionicons/icons';
import { useWorkoutStore } from '@/store/workout';

const workoutStore = useWorkoutStore();

const formatTime = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};
</script>

<style scoped>
.rest-timer-bar {
  position: fixed;
  bottom: 56px; /* Sits right above the IonTabBar */
  left: 0;
  right: 0;
  background: var(--ion-color-dark, #222428);
  color: #fff;
  z-index: 999;
  border-top: 2px solid var(--ion-color-primary, #3880ff);
  box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.3);
  padding: 8px 16px;
  animation: slideUp 0.3s ease-out;
}

.timer-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.timer-icon {
  font-size: 1.4rem;
  color: var(--ion-color-primary, #3880ff);
  margin-right: 8px;
}

.timer-text {
  font-size: 1rem;
  font-weight: 600;
  flex-grow: 1;
}

.timer-actions {
  display: flex;
  gap: 4px;
}

.timer-actions ion-button {
  --padding-start: 8px;
  --padding-end: 8px;
  margin: 0;
  font-weight: 600;
}

@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}
</style>
