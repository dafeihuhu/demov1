// Serialized, Race-Free State Persistence & Foreground Delta Merger
// Eliminates D1 (cold-start RNAppState 'active' race clobbering hydrated state & silent catch reset)

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppState,
  createDefaultState,
  isTaskCompletedOnDate,
  mergeHydratedState,
  toggleTaskCompleteInState,
} from './engine';

export const STATE_STORAGE_KEY = '@demov1_final_mobile_state_v1';

let persistQueue: Promise<void> = Promise.resolve();

export interface HydrationResult {
  state: AppState;
  fromStorage: boolean;
  readFailed: boolean;
}

export async function loadPersistedAppState(todayKey: string): Promise<HydrationResult> {
  try {
    const raw = await AsyncStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) {
      return { state: createDefaultState(todayKey), fromStorage: false, readFailed: false };
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return { state: mergeHydratedState(parsed, todayKey), fromStorage: true, readFailed: false };
  } catch (err) {
    console.warn('[demov1] Failed to hydrate state from AsyncStorage:', err);
    return { state: createDefaultState(todayKey), fromStorage: false, readFailed: true };
  }
}

export function enqueuePersistAppState(next: AppState): Promise<void> {
  const serialized = JSON.stringify(next);
  persistQueue = persistQueue
    .catch(() => {})
    .then(async () => {
      try {
        await AsyncStorage.setItem(STATE_STORAGE_KEY, serialized);
      } catch (err) {
        console.warn('[demov1] Failed to persist state to AsyncStorage:', err);
      }
    });
  return persistQueue;
}

export function applyWidgetToggleDeltas(
  baseState: AppState,
  toggles: Array<{ taskId: string; dateKey: string; done: boolean }>,
  todayKey: string,
): { nextState: AppState; changed: boolean } {
  if (!toggles.length) return { nextState: baseState, changed: false };
  let cur = baseState;
  let changed = false;
  for (const tg of toggles) {
    const target = cur.tasks.find((tk) => tk.id === tg.taskId);
    if (!target) continue;
    const dk = tg.dateKey || todayKey;
    const alreadyDone = isTaskCompletedOnDate(cur, target, dk);
    if (alreadyDone !== tg.done) {
      const res = toggleTaskCompleteInState(cur, tg.taskId, dk, todayKey);
      if (!res.blockedByQuota) {
        cur = res.nextState;
        changed = true;
      }
    }
  }
  return { nextState: cur, changed };
}
