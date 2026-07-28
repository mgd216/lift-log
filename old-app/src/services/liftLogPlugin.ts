import { registerPlugin } from '@capacitor/core';

export interface LiftLogPluginType {
  requestHealthPermissions(): Promise<{ granted: boolean }>;
  saveWorkoutToHealthKit(options: { startTime: string; endTime: string }): Promise<{ success: boolean; workoutId: string }>;
  getLatestWatchWorkout(): Promise<any>;
}

export const LiftLog = registerPlugin<LiftLogPluginType>('LiftLogPlugin');
