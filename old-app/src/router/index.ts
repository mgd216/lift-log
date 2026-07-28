import { createRouter, createWebHistory } from '@ionic/vue-router';
import { RouteRecordRaw } from 'vue-router';
import TabsPage from '../views/TabsPage.vue'

const routes: Array<RouteRecordRaw> = [
  {
    path: '/',
    redirect: '/tabs/workout'
  },
  {
    path: '/tabs/',
    component: TabsPage,
    children: [
      {
        path: '',
        redirect: '/tabs/workout'
      },
      {
        path: 'history',
        component: () => import('../views/HistoryTab.vue')
      },
      {
        path: 'exercises',
        component: () => import('../views/ExercisesTab.vue')
      },
      {
        path: 'workout',
        component: () => import('../views/WorkoutTab.vue')
      },
      {
        path: 'profile',
        component: () => import('../views/ProfileTab.vue')
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

export default router
