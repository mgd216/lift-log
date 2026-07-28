<template>
  <ion-page>
    <ion-tabs>
      <ion-router-outlet></ion-router-outlet>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="history" href="/tabs/history">
          <ion-icon aria-hidden="true" :icon="timeOutline" />
          <ion-label>History</ion-label>
        </ion-tab-button>

        <ion-tab-button tab="exercises" href="/tabs/exercises">
          <ion-icon aria-hidden="true" :icon="listOutline" />
          <ion-label>Exercises</ion-label>
        </ion-tab-button>

        <ion-tab-button tab="workout" href="/tabs/workout">
          <ion-icon aria-hidden="true" :icon="barbellOutline" />
          <ion-label>Workout</ion-label>
        </ion-tab-button>

        <ion-tab-button tab="profile" href="/tabs/profile">
          <ion-icon aria-hidden="true" :icon="personOutline" />
          <ion-label>Profile</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  </ion-page>
</template>

<script setup lang="ts">
import { IonTabBar, IonTabButton, IonTabs, IonLabel, IonIcon, IonPage, IonRouterOutlet } from '@ionic/vue';
import { timeOutline, listOutline, barbellOutline, personOutline } from 'ionicons/icons';
</script>
