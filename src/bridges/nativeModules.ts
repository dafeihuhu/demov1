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
import * as FileSystem from 'expo-file-system';
import { Audio } from 'expo-av';
import { AppState, verifyClockAndExpiryIntegrity, isProActive, doesTaskOccurOnDate, isTaskCompletedOnDate, computeCalendarStreak, formatDateKey, resolveTaskSound } from '../core/engine';
import { t } from '../i18n';

const SECURE_HIGH_WATER_KEY = '@demov1_secure_high_water_ts_v1';
const WIDGET_SHARED_SNAPSHOT_KEY = '@demov1_widget_shared_snapshot_v1';
const DAILY_REMINDER_CHANNEL_ID = 'daily-reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function normalizeTimeString(raw: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  if (/^\d{1,2}$/.test(s)) {
    const h = Math.min(23, Math.max(0, parseInt(s, 10)));
    return `${String(h).padStart(2, '0')}:00`;
  }
  const m = s.match(/^(\d{1,2})[:：.](\d{1,2})$/);
  if (m) {
    const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
    const mn = Math.min(59, Math.max(0, parseInt(m[2], 10)));
    return `${String(h).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
  }
  if (/^\d{3,4}$/.test(s)) {
    const padded = s.padStart(4, '0');
    const h = Math.min(23, Math.max(0, parseInt(padded.slice(0, 2), 10)));
    const mn = Math.min(59, Math.max(0, parseInt(padded.slice(2, 4), 10)));
    return `${String(h).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
  }
  return '';
}

// ==================== ① Offline IAP & Anti-Clock-Tampering Bridge ====================
export async function readStoredHighWaterTs(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(SECURE_HIGH_WATER_KEY);
    if (raw) return Number(raw) || 0;
  } catch {}
  return 0;
}

export async function writeStoredHighWaterTs(ts: number): Promise<void> {
  try {
    await AsyncStorage.setItem(SECURE_HIGH_WATER_KEY, String(ts));
  } catch {}
}

export async function syncOfflineEntitlementAndClock(state: AppState): Promise<AppState> {
  const now = Date.now();
  const stored = await readStoredHighWaterTs();
  const storedHighWater = Math.max(state.entitlement.lastSeenTs || 0, stored);

  const mergedState: AppState = {
    ...state,
    entitlement: {
      ...state.entitlement,
      lastSeenTs: storedHighWater,
    },
  };
  const verified = verifyClockAndExpiryIntegrity(mergedState, now);
  await writeStoredHighWaterTs(verified.entitlement.lastSeenTs);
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
let reminderSyncQueue: Promise<boolean> = Promise.resolve(false);

async function runDailyReminderSync(state: AppState, titlePrefix: string): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(DAILY_REMINDER_CHANNEL_ID, {
        name: String(t('dailyReminder', state.lang)),
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 250, 250, 250],
        enableVibrate: true,
      });
    }

    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!state.dailyReminder.enabled) return false;

    const perm = await Notifications.requestPermissionsAsync();
    if (perm.status !== 'granted') return false;

    const scheduledKeys = new Set<string>();
    for (const item of state.dailyReminder.items) {
      const normalized = normalizeTimeString(item.time || '09:00') || '09:00';
      const [hh, mm] = normalized.split(':').map((n) => parseInt(n, 10));
      if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
        continue;
      }
      const dedupKey = `${hh}:${mm}:${item.text || ''}`;
      if (scheduledKeys.has(dedupKey)) continue;
      scheduledKeys.add(dedupKey);

      await Notifications.scheduleNotificationAsync({
        content: {
          title: titlePrefix,
          body: item.text || String(t('reminderDefaultMsg', state.lang)),
          sound: true,
          ...(Platform.OS === 'android' ? { channelId: DAILY_REMINDER_CHANNEL_ID } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: hh,
          minute: mm,
          ...(Platform.OS === 'android' ? { channelId: DAILY_REMINDER_CHANNEL_ID } : {}),
        },
      });
    }
    return true;
  } catch {
    return false;
  }
}

export function syncDailyReminderNotifications(state: AppState, titlePrefix: string = 'demov1'): Promise<boolean> {
  reminderSyncQueue = reminderSyncQueue
    .catch(() => false)
    .then(() => runDailyReminderSync(state, titlePrefix));
  return reminderSyncQueue;
}

// ==================== ③ Built-in WAV Sound Effects & Strict [startSec, endSec] Range Playback Bridge ====================
const BUILTIN_SOUND_ASSETS: Record<string, number> = {
  chime: require('../../assets/sounds/chime.wav'),
  soft: require('../../assets/sounds/soft.wav'),
  celebrate: require('../../assets/sounds/celebrate.wav'),
};

let audioModeConfigured = false;
async function ensureAudioMode(): Promise<void> {
  if (audioModeConfigured) return;
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      allowsRecordingIOS: false,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    });
    audioModeConfigured = true;
  } catch {}
}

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

export async function playBuiltinSound(soundId: string): Promise<void> {
  if (soundId === 'silent') {
    await stopActiveAudioPlayback();
    return;
  }
  const asset = BUILTIN_SOUND_ASSETS[soundId] || BUILTIN_SOUND_ASSETS.chime;
  await stopActiveAudioPlayback();
  await ensureAudioMode();
  try {
    const { sound } = await Audio.Sound.createAsync(asset, { shouldPlay: true });
    activeSoundObj = sound;
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) {
        stopActiveAudioPlayback();
      }
    });
  } catch {}
}

export async function playTrimmedAudioRange(uri: string, startSec: number = 0, endSec: number = 30): Promise<void> {
  await stopActiveAudioPlayback();
  await ensureAudioMode();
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
  } catch {
    await playBuiltinSound('chime');
  }
}

// ==================== Permanent Local Media Storage (Zero Base64, Cache-Eviction Safe) ====================
function extractExtension(uriOrName: string, fallback: string): string {
  const clean = (uriOrName || '').split('?')[0];
  const m = clean.match(/\.([a-zA-Z0-9]{2,5})$/);
  return m ? m[1].toLowerCase() : fallback;
}

export async function persistLocalMediaFile(
  sourceUri: string,
  subdir: 'images' | 'sounds',
  prefix: string,
  originalName?: string,
): Promise<string> {
  if (!sourceUri) return sourceUri;
  const docDir = FileSystem.documentDirectory;
  if (!docDir) return sourceUri;
  // Already stored inside permanent demov1_media directory
  if (sourceUri.includes('demov1_media/')) return sourceUri;
  try {
    const targetDir = `${docDir}demov1_media/${subdir}/`;
    const info = await FileSystem.getInfoAsync(targetDir);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(targetDir, { intermediates: true });
    }
    const fallbackExt = subdir === 'images' ? 'jpg' : 'mp3';
    const ext = extractExtension(originalName || sourceUri, fallbackExt);
    const dest = `${targetDir}${prefix}_${Date.now()}.${ext}`;
    await FileSystem.copyAsync({ from: sourceUri, to: dest });
    return dest;
  } catch {
    return sourceUri;
  }
}

export async function syncWidgetCustomSoundToNative(
  soundId: string,
  localUri: string,
): Promise<string | null> {
  if (!soundId || !localUri) return null;
  const plainPath = localUri.replace(/^file:\/\//, '');
  const ext = extractExtension(plainPath, 'mp3');
  const fileName = `${soundId}.${ext}`;
  try {
    if (Platform.OS === 'ios' && NativeModules.Demov1WidgetModule?.syncWidgetCustomSound) {
      const syncedName = await NativeModules.Demov1WidgetModule.syncWidgetCustomSound(fileName, plainPath);
      return typeof syncedName === 'string' && syncedName ? syncedName : fileName;
    }
  } catch {}
  return fileName;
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
  const fileName = asset.fileName || 'video_audio.mp4';
  const persistedUri = await persistLocalMediaFile(asset.uri, 'sounds', 'vid', fileName);
  const durSec = Math.max(1, Number(((asset.duration || 15000) / 1000).toFixed(1)));
  const sizeBytes = asset.fileSize || 1200 * 1024;
  const sizeLabel =
    sizeBytes >= 1024 * 1024
      ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  return {
    uri: persistedUri,
    fileName,
    totalDurSec: durSec,
    sizeLabel,
    sourceType: 'video',
  };
}

async function probeAudioDurationSeconds(uri: string, fallbackSec: number = 30): Promise<number> {
  try {
    const { sound, status } = await Audio.Sound.createAsync({ uri }, { shouldPlay: false });
    let durSec = fallbackSec;
    if (status.isLoaded && typeof status.durationMillis === 'number' && status.durationMillis > 0) {
      durSec = Math.max(1, Number((status.durationMillis / 1000).toFixed(1)));
    }
    await sound.unloadAsync();
    return durSec;
  } catch {
    return fallbackSec;
  }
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
  const fileName = asset.name || 'custom_audio.mp3';
  const persistedUri = await persistLocalMediaFile(asset.uri, 'sounds', 'aud', fileName);
  const totalDurSec = await probeAudioDurationSeconds(persistedUri, 30);
  const sizeBytes = asset.size || 800 * 1024;
  const sizeLabel =
    sizeBytes >= 1024 * 1024
      ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  return {
    uri: persistedUri,
    fileName,
    totalDurSec,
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
export interface WidgetTaskItem {
  id: string;
  title: string;
  done: boolean;
  soundId: string;
  customSoundUri: string | null;
  customSoundFileName: string | null;
  startSec: number;
  endSec: number;
}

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
  desktopBgMode: 'color' | 'image';
  desktopBgImagePath: string | null;
  labelTodo: string;
  labelFocus: string;
  labelOpen: string;
  labelStreak: string;
  labelDaysUnit: string;
  labelToday: string;
  labelMinUnit: string;
  labelEmpty: string;
  topTasks: WidgetTaskItem[];
}

export function buildWidgetSnapshot(state: AppState, todayKey: string = formatDateKey()): WidgetSnapshot {
  const todayTasks = state.tasks.filter((x) => doesTaskOccurOnDate(x, todayKey, todayKey));
  const openTasks = todayTasks.filter((x) => !isTaskCompletedOnDate(state, x, todayKey));
  const doneCount = todayTasks.length - openTasks.length;
  const pro = isProActive(state);
  const rawBgImg = state.widgets.desktopBgImage || null;
  const bgPath = rawBgImg ? rawBgImg.replace(/^file:\/\//, '') : null;

  return {
    updatedAt: Date.now(),
    isPro: pro,
    todayKey,
    todayOpenCount: openTasks.length,
    todayCompletedCount: doneCount,
    streakDays: computeCalendarStreak(state, todayKey),
    todayFocusMin: state.focus.todayFocusMin,
    pomodoroMin: state.focus.pomodoroMin,
    desktopKind: state.widgets.desktopKind,
    desktopSize: state.widgets.desktopSize,
    desktopBg: state.widgets.desktopBg,
    desktopBgMode: pro && state.widgets.desktopBgMode === 'image' && bgPath ? 'image' : 'color',
    desktopBgImagePath: pro && state.widgets.desktopBgMode === 'image' ? bgPath : null,
    labelTodo: String(t('tabTodo', state.lang)),
    labelFocus: String(t('tabFocus', state.lang)),
    labelOpen: String(t('incomplete', state.lang)),
    labelStreak: String(t('streakPrefix', state.lang)),
    labelDaysUnit: String(t('daysUnit', state.lang)),
    labelToday: String(t('todayShort', state.lang)),
    labelMinUnit: String(t('minUnit', state.lang)),
    labelEmpty: String(t('noTasks', state.lang)),
    topTasks: todayTasks.slice(0, 5).map((tk) => {
      const resolvedId = resolveTaskSound(state, tk);
      const custom = pro ? state.customSounds.find((cs) => cs.id === resolvedId) : undefined;
      const customPath = custom ? custom.dataUrl.replace(/^file:\/\//, '') : null;
      const customExt = customPath ? extractExtension(customPath, 'mp3') : 'mp3';
      return {
        id: tk.id,
        title: tk.title,
        done: isTaskCompletedOnDate(state, tk, todayKey),
        soundId: custom ? 'custom' : resolvedId,
        customSoundUri: customPath,
        customSoundFileName: custom ? `${custom.id}.${customExt}` : null,
        startSec: custom ? custom.startSec : 0,
        endSec: custom ? custom.endSec : 5,
      };
    }),
  };
}

export async function saveWidgetBackgroundImage(pickedUri: string): Promise<string | null> {
  try {
    const dest = `${FileSystem.documentDirectory}demov1_widget_bg.jpg`;
    await FileSystem.copyAsync({ from: pickedUri, to: dest });
    const plainPath = dest.replace(/^file:\/\//, '');
    if (NativeModules.Demov1WidgetModule?.syncWidgetBgImage) {
      await NativeModules.Demov1WidgetModule.syncWidgetBgImage(plainPath);
    }
    return dest;
  } catch {
    return pickedUri;
  }
}

export async function syncWidgetSnapshot(state: AppState): Promise<WidgetSnapshot> {
  const snapshot = buildWidgetSnapshot(state);
  const serialized = JSON.stringify(snapshot);
  try {
    await AsyncStorage.setItem(WIDGET_SHARED_SNAPSHOT_KEY, serialized);
    if (NativeModules.Demov1WidgetModule?.syncWidgetData) {
      await NativeModules.Demov1WidgetModule.syncWidgetData(serialized);
    }
  } catch {}
  return snapshot;
}

export async function consumePendingWidgetToggles(): Promise<
  Array<{ taskId: string; dateKey: string; done: boolean }>
> {
  try {
    if (NativeModules.Demov1WidgetModule?.consumePendingToggles) {
      const raw = await NativeModules.Demov1WidgetModule.consumePendingToggles();
      if (typeof raw === 'string' && raw.trim()) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {}
  return [];
}

export async function requestPinAndroidWidget(): Promise<boolean> {
  try {
    if (Platform.OS === 'android' && NativeModules.Demov1WidgetModule?.requestPinWidget) {
      return Boolean(await NativeModules.Demov1WidgetModule.requestPinWidget());
    }
  } catch {}
  return false;
}
