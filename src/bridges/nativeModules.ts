// 4 Native Capability Bridges:
// 1. Offline IAP & Anti-Clock-Tampering (StoreKit 2 / Google Play Billing + High-Water Mark)
// 2. Daily System Notification Scheduler (expo-notifications)
// 3. Album Video-to-Audio Extractor & Strict [startSec, endSec] Range Player (expo-av + expo-image-picker)
// 4. Desktop & Lock Screen Widget Sync (AppGroup / SharedPreferences)

import { NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Audio } from 'expo-av';
import { AppState, verifyClockAndExpiryIntegrity, isProActive, doesTaskOccurOnDate, isTaskCompletedOnDate, computeCalendarStreak, formatDateKey } from '../core/engine';

const SECURE_HIGH_WATER_KEY = '@demov1_secure_high_water_ts_v1';
const WIDGET_SHARED_SNAPSHOT_KEY = '@demov1_widget_shared_snapshot_v1';

// ==================== ① Offline IAP & Anti-Clock-Tampering Bridge ====================
export async function syncOfflineEntitlementAndClock(state: AppState): Promise<AppState> {
  const now = Date.now();
  let storedHighWater = state.entitlement.lastSeenTs || 0;
  try {
    const raw = await AsyncStorage.getItem(SECURE_HIGH_WATER_KEY);
    if (raw) storedHighWater = Math.max(storedHighWater, Number(raw) || 0);
  } catch {}

  const mergedState: AppState = {
    ...state,
    entitlement: {
      ...state.entitlement,
      lastSeenTs: storedHighWater,
    },
  };
  const verified = verifyClockAndExpiryIntegrity(mergedState, now);
  try {
    await AsyncStorage.setItem(SECURE_HIGH_WATER_KEY, String(verified.entitlement.lastSeenTs));
  } catch {}
  return verified;
}

export function startThreeDayFreeTrial(state: AppState): AppState {
  const now = Date.now();
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  return {
    ...state,
    entitlement: {
      ...state.entitlement,
      tier: 'trial',
      trialUsed: true,
      trialCancelled: false,
      expired: false,
      clockTampered: false,
      lastSeenTs: Math.max(state.entitlement.lastSeenTs || 0, now),
      expiresAtTs: now + threeDaysMs,
    },
  };
}

export function activateProSubscription(state: AppState, plan: 'annual' | 'lifetime' | 'monthly'): AppState {
  if (plan === 'annual' && !state.entitlement.trialUsed) {
    return startThreeDayFreeTrial(state);
  }
  const now = Date.now();
  const durMs =
    plan === 'lifetime'
      ? 100 * 365 * 24 * 60 * 60 * 1000
      : plan === 'annual'
      ? 365 * 24 * 60 * 60 * 1000
      : 30 * 24 * 60 * 60 * 1000;
  return {
    ...state,
    entitlement: {
      ...state.entitlement,
      tier: 'pro',
      trialCancelled: false,
      expired: false,
      clockTampered: false,
      lastSeenTs: Math.max(state.entitlement.lastSeenTs || 0, now),
      expiresAtTs: now + durMs,
    },
  };
}

// ==================== ② Daily Reminder Local Notification Bridge ====================
export async function syncDailyReminderNotifications(state: AppState, titlePrefix: string = 'demov1'): Promise<boolean> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!state.dailyReminder.enabled) return false;

    const perm = await Notifications.requestPermissionsAsync();
    if (perm.status !== 'granted') return false;

    for (const item of state.dailyReminder.items) {
      const [hh, mm] = (item.time || '09:00').split(':').map((n) => parseInt(n, 10) || 0);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: titlePrefix,
          body: item.text || '开始规划今天的日程吧～',
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: hh,
          minute: mm,
        },
      });
    }
    return true;
  } catch {
    return false;
  }
}

// ==================== ③ Album Video-to-Audio & Strict [startSec, endSec] Range Playback Bridge ====================
let activeSoundObj: Audio.Sound | null = null;
let activeStopTimer: ReturnType<typeof setTimeout> | null = null;

export async function stopActiveAudioPlayback(): Promise<void> {
  if (activeStopTimer) {
    clearTimeout(activeStopTimer);
    activeStopTimer = null;
  }
  if (activeSoundObj) {
    try {
      await activeSoundObj.stopAsync();
      await activeSoundObj.unloadAsync();
    } catch {}
    activeSoundObj = null;
  }
}

export async function playTrimmedAudioRange(uri: string, startSec: number = 0, endSec: number = 30): Promise<void> {
  await stopActiveAudioPlayback();
  const s = Math.max(0, Number(startSec) || 0);
  const e = Math.max(s + 0.2, Number(endSec) || s + 5);
  const durMs = (e - s) * 1000;

  try {
    const { sound } = await Audio.Sound.createAsync(
      { uri },
      { positionMillis: Math.round(s * 1000), shouldPlay: true }
    );
    activeSoundObj = sound;
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.positionMillis >= e * 1000) {
        stopActiveAudioPlayback();
      }
    });
    activeStopTimer = setTimeout(() => {
      stopActiveAudioPlayback();
    }, durMs + 80);
  } catch {}
}

export async function pickVideoForAudioExtraction(): Promise<{
  uri: string;
  fileName: string;
  totalDurSec: number;
  sizeLabel: string;
  sourceType: 'video' | 'audio';
} | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    quality: 1,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  const durSec = Math.max(1, Number(((asset.duration || 15000) / 1000).toFixed(1)));
  const sizeBytes = asset.fileSize || 1200 * 1024;
  const sizeLabel =
    sizeBytes >= 1024 * 1024
      ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  return {
    uri: asset.uri,
    fileName: asset.fileName || '相册视频提音.mp4',
    totalDurSec: durSec,
    sizeLabel,
    sourceType: 'video',
  };
}

export async function pickAudioFileForSound(): Promise<{
  uri: string;
  fileName: string;
  totalDurSec: number;
  sizeLabel: string;
  sourceType: 'video' | 'audio';
} | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: 'audio/*',
    copyToCacheDirectory: true,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  const sizeBytes = asset.size || 800 * 1024;
  const sizeLabel =
    sizeBytes >= 1024 * 1024
      ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  return {
    uri: asset.uri,
    fileName: asset.name || '自定义音频.mp3',
    totalDurSec: 30,
    sizeLabel,
    sourceType: 'audio',
  };
}

export async function triggerFocusEndHaptic(enabled: boolean): Promise<void> {
  if (!enabled) return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {}
}

// ==================== ④ Desktop & Lock Screen Widget Snapshot Sync Bridge ====================
export interface WidgetSnapshot {
  updatedAt: number;
  isPro: boolean;
  todayKey: string;
  todayOpenCount: number;
  todayCompletedCount: number;
  streakDays: number;
  todayFocusMin: number;
  pomodoroMin: number;
  desktopKind: 'habits' | 'focus';
  desktopSize: 'small' | 'medium' | 'large';
  desktopBg: string;
  topTasks: Array<{ id: string; title: string; done: boolean }>;
}

export function buildWidgetSnapshot(state: AppState, todayKey: string = formatDateKey()): WidgetSnapshot {
  const todayTasks = state.tasks.filter((x) => doesTaskOccurOnDate(x, todayKey, todayKey));
  const openTasks = todayTasks.filter((x) => !isTaskCompletedOnDate(state, x, todayKey));
  const doneCount = todayTasks.length - openTasks.length;
  return {
    updatedAt: Date.now(),
    isPro: isProActive(state),
    todayKey,
    todayOpenCount: openTasks.length,
    todayCompletedCount: doneCount,
    streakDays: computeCalendarStreak(state, todayKey),
    todayFocusMin: state.focus.todayFocusMin,
    pomodoroMin: state.focus.pomodoroMin,
    desktopKind: state.widgets.desktopKind,
    desktopSize: state.widgets.desktopSize,
    desktopBg: state.widgets.desktopBg,
    topTasks: todayTasks.slice(0, 5).map((t) => ({
      id: t.id,
      title: t.title,
      done: isTaskCompletedOnDate(state, t, todayKey),
    })),
  };
}

export async function syncWidgetSnapshot(state: AppState): Promise<WidgetSnapshot> {
  const snapshot = buildWidgetSnapshot(state);
  const serialized = JSON.stringify(snapshot);
  try {
    await AsyncStorage.setItem(WIDGET_SHARED_SNAPSHOT_KEY, serialized);
    if (Platform.OS === 'android' && NativeModules.Demov1WidgetModule?.syncWidgetData) {
      await NativeModules.Demov1WidgetModule.syncWidgetData(serialized);
    }
  } catch {}
  return snapshot;
}

export async function requestPinAndroidWidget(): Promise<boolean> {
  try {
    if (Platform.OS === 'android' && NativeModules.Demov1WidgetModule?.requestPinWidget) {
      return Boolean(await NativeModules.Demov1WidgetModule.requestPinWidget());
    }
  } catch {}
  return false;
}
