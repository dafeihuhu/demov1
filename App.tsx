import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState as RNAppState,
  BackHandler,
  Dimensions,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppState,
  canCreateOpenTask,
  computeCalendarStreak,
  computeFocusElapsedSeconds,
  computeImageTransform,
  createDefaultState,
  doesTaskOccurOnDate,
  formatDateKey,
  formatRepeatTag,
  getFocusTotalSeconds,
  isDayAllCompleted,
  isProActive,
  isTaskCompletedOnDate,
  isValidDateKey,
  offsetDateKey,
  reconcileFocusTimer,
  resolveTaskSound,
  TaskItem,
  toggleTaskCompleteInState,
  verifyClockAndExpiryIntegrity,
} from './src/core/engine';
import {
  applyWidgetToggleDeltas,
  enqueuePersistAppState,
  loadPersistedAppState,
} from './src/core/persistence';
import { formatLocaleDate, LANGUAGE_OPTIONS, t } from './src/i18n';
import {
  consumePendingWidgetToggles,
  persistLocalMediaFile,
  playBuiltinSound,
  playTrimmedAudioRange,
  readStoredHighWaterTs,
  syncDailyReminderNotifications,
  syncOfflineEntitlementAndClock,
  syncWidgetCustomSoundToNative,
  syncWidgetSnapshot,
  writeStoredHighWaterTs,
} from './src/bridges/nativeModules';
import { HeartIcon } from './src/components/HeartIcon';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  GearIcon,
  MoreIcon,
  MusicIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
  StopIcon,
} from './src/components/Icons';
import { SpringBottomSheet } from './src/components/SpringBottomSheet';
import { WheelDateModal } from './src/components/WheelDateModal';
import { WheelDurationModal } from './src/components/WheelDurationModal';
import { WheelTimeModal } from './src/components/WheelTimeModal';
import {
  ActiveSheetType,
  BgDraft,
  getListDisplayName,
  getSheetTitle,
  SheetCommonProps,
  TaskDraft,
  TrimDraft,
} from './src/sheets/types';
import {
  BatchImportSheet,
  HabitPresetsSheet,
  HeartColorSheet,
  ListSelectorSheet,
  TaskEditorSheet,
  TodoMoreSheet,
} from './src/sheets/TodoSheets';
import { FocusMusicSheet, FocusSettingsSheet, FocusTagsSheet } from './src/sheets/FocusSheets';
import { BgAdjustSheet, SoundMgrSheet, SoundTrimSheet, ThemeBgSheet } from './src/sheets/MediaSheets';
import {
  AboutSheet,
  AuthSheet,
  DailyReminderSheet,
  FeedbackSheet,
  LanguageSheet,
  LocalBackupSheet,
  NicknameSheet,
  PaywallSheet,
  TextDocSheet,
  WidgetsSheet,
} from './src/sheets/SettingsSheets';

const INITIAL_TODAY_KEY = formatDateKey();
const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
const TAB_ORDER: Array<AppState['tab']> = ['todo', 'focus', 'calendar', 'settings'];

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function sanitizeSoundName(raw: string): string {
  const noQuery = (raw || '').split('?')[0].split('/').pop() || '';
  const base = noQuery.replace(/\.[^/.]+$/, '').trim();
  if (!base || /^[0-9a-f_-]{16,}$/i.test(base)) {
    return 'Audio';
  }
  return base.length > 20 ? base.slice(0, 20) : base;
}

function AppInner() {
  const insets = useSafeAreaInsets();
  const [todayKey, setTodayKey] = useState(INITIAL_TODAY_KEY);
  const yesterdayKey = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    return offsetDateKey(-1, new Date(y, m - 1, d));
  }, [todayKey]);
  const [state, setState] = useState<AppState>(() => createDefaultState(INITIAL_TODAY_KEY));
  const [activeSheet, setActiveSheet] = useState<ActiveSheetType>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const [taskDraft, setTaskDraft] = useState<TaskDraft>({
    editingTaskId: null,
    title: '',
    desc: '',
    listId: 'list-work',
    date: INITIAL_TODAY_KEY,
    time: '',
    sound: 'inherit',
    repeat: 'none',
    repeatCustom: { type: 'weekly', weekdays: [0], monthDay: 1 },
  });
  const [returnToTaskEditorAfterTrim, setReturnToTaskEditorAfterTrim] = useState(false);

  const [trimDraft, setTrimDraft] = useState<TrimDraft>({
    uri: '',
    fileName: '',
    totalDur: 30,
    sizeLabel: '1.2 MB',
    sourceType: 'video',
    startSec: 0,
    endSec: 15,
    name: '',
  });

  const [bgDraft, setBgDraft] = useState<BgDraft>({
    target: 'page',
    imageData: null,
    blur: 0,
    lightMask: 25,
    cardOpacity: 80,
    posX: 50,
    posY: 50,
    scale: 1.1,
  });

  const [wheelModal, setWheelModal] = useState<{
    visible: boolean;
    target: 'pomodoro' | 'shortBreak' | 'countdown';
    title: string;
    initial: number;
  }>({ visible: false, target: 'pomodoro', title: '', initial: 25 });

  const [dateModal, setDateModal] = useState<{
    visible: boolean;
    initialDate: string;
    onConfirm: ((dateKey: string) => void) | null;
  }>({ visible: false, initialDate: INITIAL_TODAY_KEY, onConfirm: null });

  const [timeModal, setTimeModal] = useState<{
    visible: boolean;
    initialTime: string;
    onConfirm: ((hhmm: string) => void) | null;
  }>({ visible: false, initialTime: '09:00', onConfirm: null });

  const [centerModal, setCenterModal] = useState<
    null | 'exitFocus' | 'timerEnded' | 'checkUpdate' | 'unsubscribe'
  >(null);

  const [nowTickTs, setNowTickTs] = useState(() => Date.now());
  const [tabbarWidth, setTabbarWidth] = useState(SCREEN_WIDTH - 46);
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;
  const isHydratedRef = useRef(false);
  const hydrationReadFailedRef = useRef(false);
  const lastTickSecRef = useRef(-1);
  const tabAnim = useRef(new Animated.Value(0)).current;
  const focusAudioRef = useRef<Audio.Sound | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const focusRunning = state.focus.running;
  const focusElapsedSec = useMemo(
    () => computeFocusElapsedSeconds(state.focus, nowTickTs),
    [state.focus, nowTickTs],
  );

  const tr = useCallback((key: string): string => String(t(key, state.lang)), [state.lang]);
  const proActive = useMemo(() => isProActive(state), [state]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2100);
  }, []);

  const updateState = useCallback((updater: (prev: AppState) => AppState) => {
    const next = updater(stateRef.current);
    stateRef.current = next;
    setState(next);
    if (isHydratedRef.current && !hydrationReadFailedRef.current) {
      enqueuePersistAppState(next);
      syncWidgetSnapshot(next).catch(() => {});
    }
  }, []);

  // Handle Android back button for centered overlay dialogs
  useEffect(() => {
    if (!centerModal) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setCenterModal(null);
      return true;
    });
    return () => sub.remove();
  }, [centerModal]);

  // Track keyboard visibility so Android/iOS hide floating TabBar & FAB cleanly
  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Race-Free Hydration & Foreground Delta Sync (Eliminates D1 cold-start overwrite & handles D3 background settlement)
  useEffect(() => {
    let mounted = true;
    (async () => {
      const liveToday = formatDateKey();
      setTodayKey(liveToday);
      const hydrated = await loadPersistedAppState(liveToday);
      if (!mounted) return;
      hydrationReadFailedRef.current = hydrated.readFailed;

      let cur = await syncOfflineEntitlementAndClock(hydrated.state);
      const pendingToggles = await consumePendingWidgetToggles();
      const widgetRes = applyWidgetToggleDeltas(cur, pendingToggles, liveToday);
      cur = widgetRes.nextState;

      const now = Date.now();
      const focusRes = reconcileFocusTimer(cur, now);
      cur = focusRes.nextState;

      if (!mounted) return;
      stateRef.current = cur;
      isHydratedRef.current = true;
      setNowTickTs(now);
      tabAnim.setValue(Math.max(0, TAB_ORDER.indexOf(cur.tab)));
      setState(cur);

      if (!hydrated.readFailed) {
        if (widgetRes.changed || focusRes.justCompleted) {
          enqueuePersistAppState(cur);
        }
        for (const cs of cur.customSounds) {
          syncWidgetCustomSoundToNative(cs.id, cs.dataUrl).catch(() => {});
        }
        // Always sync initial snapshot (even on fresh first install) so home screen widgets are never empty
        syncWidgetSnapshot(cur).catch(() => {});
      }
      if (focusRes.justCompleted) {
        if (cur.focus.vibrate) Vibration.vibrate([0, 250, 120, 250]);
        if (!cur.focus.silentRemind) {
          playBuiltinSound('chime').catch(() => {});
          setCenterModal('timerEnded');
        }
      }
    })();

    const sub = RNAppState.addEventListener('change', async (nextStatus) => {
      if (nextStatus !== 'active' || !isHydratedRef.current) return;
      const [storedHighWater, pendingToggles] = await Promise.all([
        readStoredHighWaterTs(),
        consumePendingWidgetToggles(),
      ]);
      if (!mounted) return;

      const now = Date.now();
      const liveToday = formatDateKey(new Date(now));
      setTodayKey((prev) => (prev === liveToday ? prev : liveToday));
      setNowTickTs(now);

      // Run entitlement integrity check synchronously against latest live stateRef (zero stale overwrite race)
      const latest = stateRef.current;
      const highWater = Math.max(latest.entitlement.lastSeenTs || 0, storedHighWater);
      const verified = verifyClockAndExpiryIntegrity(
        {
          ...latest,
          entitlement: { ...latest.entitlement, lastSeenTs: highWater },
        },
        now,
      );
      writeStoredHighWaterTs(verified.entitlement.lastSeenTs).catch(() => {});

      let merged = verified;
      let changed =
        merged.entitlement.tier !== latest.entitlement.tier ||
        merged.entitlement.expired !== latest.entitlement.expired ||
        merged.entitlement.clockTampered !== latest.entitlement.clockTampered ||
        merged.entitlement.lastSeenTs !== latest.entitlement.lastSeenTs;

      const widgetRes = applyWidgetToggleDeltas(merged, pendingToggles, liveToday);
      if (widgetRes.changed) {
        merged = widgetRes.nextState;
        changed = true;
      }

      const focusRes = reconcileFocusTimer(merged, now);
      if (focusRes.justCompleted) {
        merged = focusRes.nextState;
        changed = true;
        if (merged.focus.vibrate) Vibration.vibrate([0, 250, 120, 250]);
        if (!merged.focus.silentRemind) {
          playBuiltinSound('chime').catch(() => {});
          setCenterModal('timerEnded');
        }
      }

      if (changed) {
        stateRef.current = merged;
        setState(merged);
        if (!hydrationReadFailedRef.current) {
          enqueuePersistAppState(merged);
          syncWidgetSnapshot(merged).catch(() => {});
        }
      }
    });

    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  // Sync Daily Reminder local notifications (debounced 400ms to prevent rapid keystroke alarm races)
  useEffect(() => {
    const timer = setTimeout(() => {
      syncDailyReminderNotifications(state, 'demov1').catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [state.dailyReminder]);

  // Animate bottom TabBar slider (synced whenever tab, keyboard visibility, or width changes)
  useEffect(() => {
    const idx = Math.max(0, TAB_ORDER.indexOf(state.tab));
    Animated.spring(tabAnim, {
      toValue: idx,
      stiffness: 280,
      damping: 26,
      useNativeDriver: true,
    }).start();
  }, [state.tab, keyboardVisible, tabbarWidth]);

  // Focus background audio playback (custom looped audio or subtle tick)
  useEffect(() => {
    let cancelled = false;
    const stopAudio = async () => {
      if (focusAudioRef.current) {
        try {
          await focusAudioRef.current.stopAsync();
          await focusAudioRef.current.unloadAsync();
        } catch {}
        focusAudioRef.current = null;
      }
    };

    if (focusRunning && state.focus.musicMode === 'custom' && state.focus.customMusicUrl) {
      (async () => {
        await stopAudio();
        try {
          const { sound } = await Audio.Sound.createAsync(
            { uri: state.focus.customMusicUrl! },
            { shouldPlay: true, isLooping: true },
          );
          if (cancelled) {
            await sound.unloadAsync();
          } else {
            focusAudioRef.current = sound;
          }
        } catch {}
      })();
    } else {
      stopAudio();
    }

    return () => {
      cancelled = true;
      stopAudio();
    };
  }, [focusRunning, state.focus.musicMode, state.focus.customMusicUrl]);

  // Wall-clock Focus timer tick loop (zero background drift; settles automatically on completion)
  useEffect(() => {
    if (!focusRunning) {
      lastTickSecRef.current = -1;
      return;
    }
    const tick = () => {
      const now = Date.now();
      setNowTickTs(now);
      const curState = stateRef.current;
      if (!curState.focus.running) return;
      const elapsed = computeFocusElapsedSeconds(curState.focus, now);
      if (curState.focus.musicMode === 'tick' && elapsed !== lastTickSecRef.current) {
        lastTickSecRef.current = elapsed;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      const res = reconcileFocusTimer(curState, now);
      if (res.justCompleted) {
        if (curState.focus.vibrate) Vibration.vibrate([0, 250, 120, 250]);
        updateState(() => res.nextState);
        if (!curState.focus.silentRemind) {
          playBuiltinSound('chime').catch(() => {});
          setCenterModal('timerEnded');
        }
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [focusRunning, updateState]);

  const playSoundById = useCallback(
    (soundId: string) => {
      let resolvedId = soundId;
      if (resolvedId === 'inherit') {
        const listObj = state.lists.find((l) => l.id === taskDraft.listId) || state.lists[0];
        resolvedId = listObj?.sound || 'chime';
      }
      if (resolvedId === 'silent') return;

      const custom = state.customSounds.find((s) => s.id === resolvedId);
      if (custom && proActive) {
        playTrimmedAudioRange(custom.dataUrl, custom.startSec, custom.endSec);
        return;
      }
      playBuiltinSound(resolvedId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
    [state.customSounds, state.lists, taskDraft.listId, proActive],
  );

  const openTaskEditor = (task?: TaskItem, defaultDate?: string) => {
    if (!task && !canCreateOpenTask(state, 1)) {
      showToast(tr('limitReachedToast'));
      setActiveSheet('paywall');
      return;
    }
    if (task) {
      setTaskDraft({
        editingTaskId: task.id,
        title: task.title,
        desc: task.desc,
        listId: task.listId,
        date: task.dueDate || todayKey,
        time: task.dueTime || '',
        sound: task.sound || 'inherit',
        repeat: task.repeat || 'none',
        repeatCustom: task.repeatCustom || { type: 'weekly', weekdays: [0], monthDay: 1 },
      });
    } else {
      setTaskDraft({
        editingTaskId: null,
        title: '',
        desc: '',
        listId: state.selectedListId === 'all' ? state.lists[0]?.id || 'list-work' : state.selectedListId,
        date: defaultDate || todayKey,
        time: getCurrentTimeHHMM(),
        sound: 'inherit',
        repeat: 'none',
        repeatCustom: { type: 'weekly', weekdays: [0], monthDay: 1 },
      });
    }
    setActiveSheet('taskEditor');
  };

  const handleSaveTask = () => {
    const title = taskDraft.title.trim();
    if (!title) {
      showToast(tr('enterTaskTitle'));
      return;
    }
    const rawDate = (taskDraft.date || '').trim();
    if (rawDate && !isValidDateKey(rawDate)) {
      showToast(tr('invalidDateToast'));
      return;
    }
    if (!taskDraft.editingTaskId && !canCreateOpenTask(state, 1)) {
      showToast(tr('limitReachedToast'));
      setActiveSheet('paywall');
      return;
    }
    updateState((p) => {
      if (taskDraft.editingTaskId) {
        return {
          ...p,
          tasks: p.tasks.map((tk) =>
            tk.id === taskDraft.editingTaskId
              ? {
                  ...tk,
                  title,
                  desc: taskDraft.desc.trim(),
                  listId: taskDraft.listId,
                  dueDate: rawDate || null,
                  dueTime: taskDraft.time || null,
                  sound: taskDraft.sound,
                  repeat: taskDraft.repeat,
                  repeatCustom: taskDraft.repeat === 'custom' ? taskDraft.repeatCustom : null,
                }
              : tk,
          ),
        };
      }
      const newTask: TaskItem = {
        id: 't-' + Date.now(),
        listId: taskDraft.listId,
        title,
        desc: taskDraft.desc.trim(),
        dueDate: rawDate || todayKey,
        dueTime: taskDraft.time || null,
        repeat: taskDraft.repeat,
        repeatCustom: taskDraft.repeat === 'custom' ? taskDraft.repeatCustom : null,
        status: 'open',
        sound: taskDraft.sound,
        streak: 0,
        subtasks: [],
      };
      return { ...p, tasks: [newTask, ...p.tasks] };
    });
    setActiveSheet(null);
  };

  const handleToggleTask = (task: TaskItem, dateKey: string) => {
    const res = toggleTaskCompleteInState(state, task.id, dateKey);
    if (res.blockedByQuota) {
      showToast(tr('limitReachedToast'));
      setActiveSheet('paywall');
      return;
    }
    updateState(() => res.nextState);
    if (res.completedNow) {
      playSoundById(res.soundToPlay || resolveTaskSound(state, task));
      showToast('✓');
    }
  };

  const openBgAdjust = (uri: string, target: 'page' | 'porthole') => {
    const src = target === 'page' ? state.theme.page : state.focus.portholeTheme;
    const hasExisting = Boolean(src.imageData);
    setBgDraft({
      target,
      imageData: uri,
      blur: hasExisting ? src.blur : 0,
      lightMask: hasExisting ? src.lightMask : 15,
      cardOpacity: src.cardOpacity || 80,
      posX: src.posX ?? 50,
      posY: src.posY ?? 50,
      scale: src.scale || 1.1,
    });
    setActiveSheet('bgAdjust');
  };

  // Filtered Todo list
  const visibleTodoTasks = useMemo(() => {
    const q = state.searchQuery.trim().toLowerCase();
    const filtered = state.tasks.filter((tk) => {
      if (state.selectedListId !== 'all' && tk.listId !== state.selectedListId) return false;
      if (q && !tk.title.toLowerCase().includes(q) && !tk.desc.toLowerCase().includes(q)) return false;
      if (state.todoFilter === 'today') return doesTaskOccurOnDate(tk, todayKey, todayKey);
      return !isTaskCompletedOnDate(state, tk, todayKey);
    });
    if (state.prefs.completedToBottom) {
      return [...filtered].sort((a, b) => {
        const da = isTaskCompletedOnDate(state, a, todayKey) ? 1 : 0;
        const db = isTaskCompletedOnDate(state, b, todayKey) ? 1 : 0;
        return da - db;
      });
    }
    return filtered;
  }, [state, todayKey]);

  // Calendar grid
  const calendarMeta = useMemo(() => {
    const [ty, tm] = todayKey.split('-').map(Number);
    const target = new Date(ty, tm - 1 + state.calendarMonthOffset, 1);
    const year = target.getFullYear();
    const month = target.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = (target.getDay() + 6) % 7;
    const cells: Array<{ day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, dateKey: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateKey: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      });
    }
    return { year, month: month + 1, cells };
  }, [state.calendarMonthOffset, todayKey]);

  const calendarStreak = useMemo(() => computeCalendarStreak(state, todayKey), [state, todayKey]);
  const selectedDayTasks = useMemo(
    () => state.tasks.filter((tk) => doesTaskOccurOnDate(tk, state.selectedCalDate, todayKey)),
    [state.tasks, state.selectedCalDate, todayKey],
  );

  // Focus display clock
  const focusDisplayClock = useMemo(() => {
    const sec =
      state.focus.mode === 'countup'
        ? focusElapsedSec
        : Math.max(0, getFocusTotalSeconds(state.focus) - focusElapsedSec);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }, [state.focus, focusElapsedSec]);

  // Background & card opacity
  const pg = state.theme.page;
  const pageTransform = computeImageTransform(pg);
  const hasPhotoBg = pg.mode === 'image' && Boolean(pg.imageData) && proActive;
  const cardAlpha = Math.max(0.3, Math.min(1, (pg.cardOpacity || 80) / 100));
  const cardBgColor = `rgba(255,255,255,${cardAlpha})`;
  const headerBadgeStyle = hasPhotoBg
    ? { backgroundColor: `rgba(255,255,255,${Math.max(0.72, cardAlpha)})`, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 }
    : undefined;
  const pageBgSolid =
    pg.mode === 'solid' ? `rgb(${pg.solid.r}, ${pg.solid.g}, ${pg.solid.b})` : '#F8F8F8';
  const solidLum =
    pg.mode === 'solid' ? 0.299 * pg.solid.r + 0.587 * pg.solid.g + 0.114 * pg.solid.b : 248;
  const statusBarStyle: 'light-content' | 'dark-content' =
    (pg.mode === 'solid' && solidLum < 140) || (hasPhotoBg && (pg.lightMask ?? 25) < 25)
      ? 'light-content'
      : 'dark-content';

  const portholeBg = state.focus.portholeTheme;
  const portholeTf = computeImageTransform(portholeBg);

  const currentLangLabel =
    state.lang === 'system'
      ? tr('langSystem')
      : LANGUAGE_OPTIONS.find((o) => o.code === state.lang)?.label || tr('langSystem');

  const displayNickname =
    !state.nickname || state.nickname === '陪伴旅人' ? tr('defaultNickname') : state.nickname;

  const sheetCommon: SheetCommonProps = {
    state,
    proActive,
    todayKey,
    tr,
    updateState,
    setActiveSheet,
    showToast,
    openWheelModal: (target, title, initial) => {
      setActiveSheet(null);
      setWheelModal({ visible: true, target, title, initial });
    },
    openDateModal: (initialDate, onConfirm) => {
      setDateModal({ visible: true, initialDate: isValidDateKey(initialDate) ? initialDate : todayKey, onConfirm });
    },
    openTimeModal: (initialTime, onConfirm) => {
      setTimeModal({ visible: true, initialTime: initialTime || getCurrentTimeHHMM(), onConfirm });
    },
    openCenterModal: (type) => setCenterModal(type),
    playSoundById,
  };

  const renderSheetBody = () => {
    if (!activeSheet) return null;
    switch (activeSheet) {
      case 'taskEditor':
        return (
          <TaskEditorSheet
            {...sheetCommon}
            draft={taskDraft}
            setDraft={setTaskDraft}
            onSaveTask={handleSaveTask}
            onDeleteTask={(id) => {
              updateState((p) => ({ ...p, tasks: p.tasks.filter((tk) => tk.id !== id) }));
              setActiveSheet(null);
            }}
            onOpenSoundManager={() => {
              setReturnToTaskEditorAfterTrim(true);
              setActiveSheet('soundMgr');
            }}
          />
        );
      case 'listSelector':
        return <ListSelectorSheet {...sheetCommon} />;
      case 'todoMore':
        return <TodoMoreSheet {...sheetCommon} />;
      case 'batchImport':
        return <BatchImportSheet {...sheetCommon} />;
      case 'habitPresets':
        return <HabitPresetsSheet {...sheetCommon} />;
      case 'heartColor':
        return <HeartColorSheet {...sheetCommon} />;
      case 'focusSettings':
        return <FocusSettingsSheet {...sheetCommon} />;
      case 'focusTags':
        return <FocusTagsSheet {...sheetCommon} />;
      case 'focusMusic':
        return <FocusMusicSheet {...sheetCommon} />;
      case 'themeBg':
        return <ThemeBgSheet {...sheetCommon} onSelectImageForAdjust={openBgAdjust} />;
      case 'bgAdjust':
        return <BgAdjustSheet {...sheetCommon} draft={bgDraft} setDraft={setBgDraft} />;
      case 'soundMgr':
        return (
          <SoundMgrSheet
            {...sheetCommon}
            selectedSoundId={returnToTaskEditorAfterTrim ? taskDraft.sound : undefined}
            onSelectSound={
              returnToTaskEditorAfterTrim
                ? (sid) => {
                    setTaskDraft((p) => ({ ...p, sound: sid }));
                    setReturnToTaskEditorAfterTrim(false);
                    setActiveSheet('taskEditor');
                  }
                : undefined
            }
            onPickedForTrim={(meta) => {
              setTrimDraft({
                uri: meta.uri,
                fileName: meta.fileName,
                totalDur: Math.max(1, meta.durationSec),
                sizeLabel: meta.sizeLabel,
                sourceType: meta.sourceType,
                startSec: 0,
                endSec: Math.min(15, Math.max(1, meta.durationSec)),
                name: sanitizeSoundName(meta.fileName),
              });
              setActiveSheet('soundTrim');
            }}
          />
        );
      case 'soundTrim':
        return (
          <SoundTrimSheet
            {...sheetCommon}
            draft={trimDraft}
            setDraft={setTrimDraft}
            onSaveSound={(useNow) => {
              const newId = 'cs-' + Date.now();
              const item = {
                id: newId,
                name: trimDraft.name.trim() || trimDraft.fileName || 'Custom',
                startSec: trimDraft.startSec,
                endSec: trimDraft.endSec,
                durationSec: trimDraft.totalDur,
                sizeLabel: trimDraft.sizeLabel,
                sourceType: trimDraft.sourceType,
                dataUrl: trimDraft.uri,
              };
              updateState((p) => ({ ...p, customSounds: [item, ...p.customSounds] }));
              syncWidgetCustomSoundToNative(newId, trimDraft.uri)
                .then(() => syncWidgetSnapshot(stateRef.current))
                .catch(() => {});
              showToast(tr('soundSavedToast'));
              if (useNow && returnToTaskEditorAfterTrim) {
                setTaskDraft((p) => ({ ...p, sound: newId }));
                setReturnToTaskEditorAfterTrim(false);
                setActiveSheet('taskEditor');
              } else {
                setActiveSheet('soundMgr');
              }
            }}
          />
        );
      case 'widgets':
        return <WidgetsSheet {...sheetCommon} />;
      case 'dailyReminder':
        return <DailyReminderSheet {...sheetCommon} />;
      case 'language':
        return <LanguageSheet {...sheetCommon} />;
      case 'localBackup':
        return (
          <LocalBackupSheet
            {...sheetCommon}
            onResetStorageGuard={() => {
              hydrationReadFailedRef.current = false;
            }}
          />
        );
      case 'feedback':
        return <FeedbackSheet {...sheetCommon} />;
      case 'about':
        return <AboutSheet {...sheetCommon} />;
      case 'changelog':
        return <TextDocSheet content={tr('changelogContent')} />;
      case 'userAgreement':
        return <TextDocSheet content={tr('userAgreementContent')} />;
      case 'privacyPolicy':
        return <TextDocSheet content={tr('privacyPolicyContent')} />;
      case 'nickname':
        return <NicknameSheet {...sheetCommon} />;
      case 'auth':
        return <AuthSheet {...sheetCommon} />;
      case 'paywall':
        return <PaywallSheet {...sheetCommon} />;
      default: {
        const _exhaustive: never = activeSheet;
        return _exhaustive;
      }
    }
  };

  const renderTaskCard = (tk: TaskItem, dateKey: string) => {
    const done = isTaskCompletedOnDate(state, tk, dateKey);
    const listObj = state.lists.find((l) => l.id === tk.listId);
    const dateText = formatLocaleDate(dateKey, todayKey, yesterdayKey, state.lang);
    const repeatText = formatRepeatTag(tk, state.lang);

    return (
      <View key={`${tk.id}-${dateKey}`} style={[styles.taskCard, { backgroundColor: cardBgColor }]}>
        <TouchableOpacity
          style={[styles.checkbox, done && styles.checkboxDone]}
          onPress={() => handleToggleTask(tk, dateKey)}
          hitSlop={8}
        >
          {done && <CheckIcon size={12} color="#FFFFFF" />}
        </TouchableOpacity>

        <TouchableOpacity style={{ flexShrink: 1 }} onPress={() => openTaskEditor(tk)}>
          <Text style={[styles.taskTitle, done && styles.taskTitleDone]} numberOfLines={2}>
            {tk.title}
          </Text>
          <View style={styles.taskMetaRow}>
            {listObj && (
              <View style={styles.metaChip}>
                <View style={[styles.metaDot, { backgroundColor: listObj.color }]} />
                <Text style={styles.metaText}>{getListDisplayName(listObj, tr)}</Text>
              </View>
            )}
            <Text style={styles.metaText}>
              {dateText}
              {tk.dueTime ? ` ${tk.dueTime}` : ''}
              {repeatText ? ` ↻ ${repeatText}` : ''}
            </Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: pageBgSolid, paddingTop: insets.top }]}>
      <StatusBar barStyle={statusBarStyle} translucent backgroundColor="transparent" />

      {/* Global Background Layer across all 4 tabs */}
      {pg.mode === 'image' && pg.imageData && proActive && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image
            source={{ uri: pg.imageData }}
            style={[
              StyleSheet.absoluteFill,
              {
                transform: [
                  { scale: pageTransform.effScale },
                  { translateX: (pageTransform.translateX / 100) * SCREEN_WIDTH },
                  { translateY: (pageTransform.translateY / 100) * SCREEN_HEIGHT },
                ],
              },
            ]}
            blurRadius={pageTransform.blurPx}
            resizeMode="cover"
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: `rgba(255,255,255,${pageTransform.maskAlpha})` },
            ]}
          />
        </View>
      )}

      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={[styles.mainContent, { paddingBottom: insets.bottom + 140 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ==================== TAB 1: TODO ==================== */}
        {state.tab === 'todo' && (
          <View>
            <View style={styles.todoTopbar}>
              <View style={styles.todoLeft}>
                <TouchableOpacity style={styles.iconBtn} onPress={() => setActiveSheet('heartColor')}>
                  <HeartIcon heart={state.theme.heart} size={22} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pillCard, { backgroundColor: cardBgColor }]}
                  onPress={() => setActiveSheet('listSelector')}
                >
                  <Text style={styles.listTriggerText}>
                    {state.selectedListId === 'all'
                      ? tr('allLists')
                      : (() => {
                          const found = state.lists.find((l) => l.id === state.selectedListId);
                          return found ? getListDisplayName(found, tr) : tr('allLists');
                        })()}
                  </Text>
                  <ChevronDownIcon size={14} color="#5F5E5A" />
                </TouchableOpacity>
              </View>

              <View style={styles.todoActions}>
                <TouchableOpacity
                  style={[styles.pillCard, { backgroundColor: cardBgColor, paddingHorizontal: 10 }]}
                  onPress={() => updateState((p) => ({ ...p, showSearch: !p.showSearch }))}
                >
                  <SearchIcon size={17} color="#1A1A1A" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pillCard, { backgroundColor: cardBgColor, paddingHorizontal: 10 }]}
                  onPress={() => setActiveSheet('todoMore')}
                >
                  <MoreIcon size={17} color="#1A1A1A" />
                </TouchableOpacity>
              </View>
            </View>

            {state.showSearch && (
              <View style={[styles.searchBox, { backgroundColor: cardBgColor }]}>
                <TextInput
                  style={styles.searchInput}
                  placeholder={tr('searchPlaceholder')}
                  placeholderTextColor="#9CA3AF"
                  value={state.searchQuery}
                  onChangeText={(val) => updateState((p) => ({ ...p, searchQuery: val }))}
                  autoFocus
                />
                <TouchableOpacity
                  onPress={() => updateState((p) => ({ ...p, searchQuery: '', showSearch: false }))}
                  hitSlop={8}
                >
                  <CloseIcon size={15} color="#818B82" />
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.filterRow}>
              {(['today', 'open'] as const).map((fid) => {
                const active = state.todoFilter === fid;
                return (
                  <TouchableOpacity
                    key={fid}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => updateState((p) => ({ ...p, todoFilter: fid }))}
                  >
                    <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                      {fid === 'today' ? tr('today') : tr('incomplete')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ gap: 10 }}>
              {visibleTodoTasks.length === 0 ? (
                <View style={[styles.emptyPill, { backgroundColor: cardBgColor }]}>
                  <Text style={styles.metaText}>{tr('noTasks')}</Text>
                </View>
              ) : (
                visibleTodoTasks.map((tk) => {
                  const displayDateKey =
                    state.todoFilter === 'open' &&
                    (!tk.repeat || tk.repeat === 'none') &&
                    tk.dueDate &&
                    isValidDateKey(tk.dueDate)
                      ? tk.dueDate
                      : todayKey;
                  return renderTaskCard(tk, displayDateKey);
                })
              )}
            </View>
          </View>
        )}

        {/* ==================== TAB 2: FOCUS ==================== */}
        {state.tab === 'focus' && (
          <View style={{ alignItems: 'center', gap: 16 }}>
            <View style={[styles.todoTopbar, { width: '100%', gap: 6 }]}>
              <TouchableOpacity
                style={[styles.todoLeft, { flexShrink: 1 }, headerBadgeStyle]}
                onPress={() => setActiveSheet('focusTags')}
              >
                <Text style={[styles.pageTitle, { fontSize: 19 }]} numberOfLines={1}>
                  {tr('quickFocus')}
                </Text>
                <ChevronDownIcon size={15} color="#1A1A1A" />
              </TouchableOpacity>

              <View style={[styles.todoActions, { flexShrink: 0, gap: 6 }]}>
                <View style={[styles.pillCard, { backgroundColor: cardBgColor, paddingHorizontal: 10 }]}>
                  <HeartIcon heart={state.theme.heart} size={13} />
                  <Text
                    style={{ fontSize: 11.5, color: '#5F5E5A', fontWeight: '600' }}
                    numberOfLines={1}
                  >
                    {tr('todayShort')} {state.focus.todayFocusMin}
                    {tr('minUnit')} · {tr('weekShort')} {state.focus.weekFocusMin}
                    {tr('minUnit')}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.pillCard, { backgroundColor: cardBgColor, paddingHorizontal: 9 }]}
                  onPress={() => setActiveSheet('focusSettings')}
                >
                  <GearIcon size={17} color="#1A1A1A" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.modeBar, { backgroundColor: cardBgColor }]}>
              {(['pomodoro', 'countup', 'countdown'] as const).map((m) => {
                const active = state.focus.mode === m;
                const label =
                  m === 'pomodoro' ? tr('pomodoro') : m === 'countup' ? tr('countUp') : tr('countDown');
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.modePill, active && styles.modePillActive]}
                    onPress={() => {
                      updateState((p) => ({
                        ...p,
                        focus: {
                          ...p.focus,
                          mode: m,
                          phase: 'focus',
                          running: false,
                          startedAtTs: null,
                          accumulatedSec: 0,
                          elapsedSeconds: 0,
                        },
                      }));
                    }}
                  >
                    <Text style={[styles.modePillText, active && styles.modePillTextActive]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[styles.tagPill, { backgroundColor: cardBgColor }]}
              onPress={() => setActiveSheet('focusTags')}
            >
              <Text style={{ fontSize: 13, color: '#5F5E5A', fontWeight: '500' }}>
                {state.focus.tag || tr('selectTag')}
              </Text>
            </TouchableOpacity>

            {/* 273px Porthole Timer */}
            <TouchableOpacity
              activeOpacity={0.9}
              style={styles.porthole}
              onPress={async () => {
                if (!proActive) {
                  setActiveSheet('paywall');
                  return;
                }
                const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (!perm.granted) return;
                const res = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ['images'],
                  quality: 0.85,
                });
                if (!res.canceled && res.assets?.[0]?.uri) {
                  const persisted = await persistLocalMediaFile(
                    res.assets[0].uri,
                    'images',
                    'porthole',
                    res.assets[0].fileName || undefined,
                  );
                  openBgAdjust(persisted, 'porthole');
                }
              }}
            >
              {portholeBg.imageData && proActive && (
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Image
                    source={{ uri: portholeBg.imageData }}
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        transform: [
                          { scale: portholeTf.effScale },
                          { translateX: (portholeTf.translateX / 100) * 273 },
                          { translateY: (portholeTf.translateY / 100) * 273 },
                        ],
                      },
                    ]}
                    blurRadius={portholeTf.blurPx}
                    resizeMode="cover"
                  />
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: `rgba(255,255,255,${portholeTf.maskAlpha})` },
                    ]}
                  />
                </View>
              )}
              <Text style={styles.clockDigits}>{focusDisplayClock}</Text>
              {state.focus.mode === 'pomodoro' && state.focus.phase === 'shortBreak' && (
                <Text style={styles.phaseHint}>{tr('shortBreakPhase')}</Text>
              )}
            </TouchableOpacity>

            <View
              style={styles.countdownPillSlot}
              pointerEvents={state.focus.mode === 'countdown' && !focusRunning ? 'auto' : 'none'}
            >
              {state.focus.mode === 'countdown' && (
                <TouchableOpacity
                  style={[styles.filterPillActive, focusRunning && { opacity: 0 }]}
                  disabled={focusRunning}
                  onPress={() =>
                    setWheelModal({
                      visible: true,
                      target: 'countdown',
                      title: tr('customMinBtn'),
                      initial: state.focus.customCountdownMin,
                    })
                  }
                >
                  <Text style={[styles.filterPillText, styles.filterPillTextActive, { paddingHorizontal: 14, paddingVertical: 6 }]}>
                    {tr('customMinBtn')}: {state.focus.customCountdownMin} {tr('minUnit')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* 3 Circular Focus Controls (Pure SVG Icons) */}
            <View style={styles.focusControls}>
              <TouchableOpacity
                style={[styles.ctrlSm, { backgroundColor: cardBgColor }]}
                onPress={() => setActiveSheet('focusMusic')}
              >
                <MusicIcon size={20} color="#1A1A1A" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.ctrlMain}
                onPress={() => {
                  const now = Date.now();
                  setNowTickTs(now);
                  updateState((p) => {
                    if (p.focus.running) {
                      const acc = computeFocusElapsedSeconds(p.focus, now);
                      return {
                        ...p,
                        focus: {
                          ...p.focus,
                          running: false,
                          startedAtTs: null,
                          accumulatedSec: acc,
                          elapsedSeconds: acc,
                        },
                      };
                    }
                    return {
                      ...p,
                      focus: {
                        ...p.focus,
                        running: true,
                        startedAtTs: now,
                      },
                    };
                  });
                }}
              >
                {focusRunning ? <PauseIcon size={24} color="#FFFFFF" /> : <PlayIcon size={24} color="#FFFFFF" />}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.ctrlSm, { backgroundColor: cardBgColor }]}
                onPress={() => {
                  if (focusRunning || focusElapsedSec > 0) {
                    setCenterModal('exitFocus');
                  }
                }}
              >
                <StopIcon size={18} color={focusRunning || focusElapsedSec > 0 ? '#1A1A1A' : '#B5B8B2'} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ==================== TAB 3: CALENDAR ==================== */}
        {state.tab === 'calendar' && (
          <View style={{ gap: 14 }}>
            <View style={styles.todoTopbar}>
              <View style={headerBadgeStyle}>
                <Text style={styles.pageTitle}>{tr('calendarTitle')}</Text>
              </View>
              <TouchableOpacity
                style={styles.todayBtn}
                onPress={() =>
                  updateState((p) => ({ ...p, calendarMonthOffset: 0, selectedCalDate: todayKey }))
                }
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                  {tr('backToday')}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.streakCard, { backgroundColor: cardBgColor }]}>
              <HeartIcon heart={state.theme.heart} size={18} />
              <Text style={{ fontSize: 15, fontWeight: '700', color: '#1A1A1A' }}>
                {tr('streakPrefix')} {calendarStreak} {tr('daysUnit')}
              </Text>
            </View>

            <View style={[styles.calCard, { backgroundColor: cardBgColor }]}>
              <View style={styles.calHeader}>
                <TouchableOpacity
                  hitSlop={10}
                  onPress={() =>
                    updateState((p) => {
                      const nextOffset = p.calendarMonthOffset - 1;
                      const [ty, tm] = todayKey.split('-').map(Number);
                      const dt = new Date(ty, tm - 1 + nextOffset, 1);
                      const nextDate =
                        nextOffset === 0
                          ? todayKey
                          : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`;
                      return { ...p, calendarMonthOffset: nextOffset, selectedCalDate: nextDate };
                    })
                  }
                >
                  <Text style={styles.calArrow}>‹</Text>
                </TouchableOpacity>
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#1A1A1A' }}>
                  {calendarMeta.year} / {calendarMeta.month}
                </Text>
                <TouchableOpacity
                  hitSlop={10}
                  onPress={() =>
                    updateState((p) => {
                      const nextOffset = p.calendarMonthOffset + 1;
                      const [ty, tm] = todayKey.split('-').map(Number);
                      const dt = new Date(ty, tm - 1 + nextOffset, 1);
                      const nextDate =
                        nextOffset === 0
                          ? todayKey
                          : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`;
                      return { ...p, calendarMonthOffset: nextOffset, selectedCalDate: nextDate };
                    })
                  }
                >
                  <Text style={styles.calArrow}>›</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.calGrid}>
                {((t('weekdays', state.lang) as string[]) || ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']).map(
                  (wd, idx) => (
                    <View key={idx} style={styles.calCell}>
                      <Text style={{ fontSize: 12, color: '#818B82', fontWeight: '600' }}>{wd}</Text>
                    </View>
                  ),
                )}
                {calendarMeta.cells.map((cell, idx) => {
                  if (!cell.day || !cell.dateKey) return <View key={`e-${idx}`} style={styles.calCell} />;
                  const dk = cell.dateKey;
                  const selected = state.selectedCalDate === dk;
                  const isToday = dk === todayKey;
                  const allDone = isDayAllCompleted(state, dk, todayKey);
                  const hasOpen = state.tasks.some(
                    (tk) => doesTaskOccurOnDate(tk, dk, todayKey) && !isTaskCompletedOnDate(state, tk, dk),
                  );
                  return (
                    <TouchableOpacity
                      key={dk}
                      style={[
                        styles.calCell,
                        allDone && styles.calCellDone,
                        isToday && !selected && styles.calCellToday,
                        selected && styles.calCellSelected,
                      ]}
                      onPress={() => updateState((p) => ({ ...p, selectedCalDate: dk }))}
                    >
                      <Text style={[styles.calDayText, selected && { color: '#FFFFFF', fontWeight: '700' }]}>
                        {cell.day}
                      </Text>
                      {hasOpen && <View style={[styles.calDot, selected && { backgroundColor: '#FFF' }]} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A' }}>
              {state.selectedCalDate} ({selectedDayTasks.length})
            </Text>
            <View style={{ gap: 10 }}>
              {selectedDayTasks.length === 0 ? (
                <View style={[styles.emptyPill, { backgroundColor: cardBgColor }]}>
                  <Text style={styles.metaText}>{tr('noTasks')}</Text>
                </View>
              ) : (
                selectedDayTasks.map((tk) => renderTaskCard(tk, state.selectedCalDate))
              )}
            </View>
          </View>
        )}

        {/* ==================== TAB 4: SETTINGS ==================== */}
        {state.tab === 'settings' && (
          <View style={{ gap: 14 }}>
            <View style={styles.todoTopbar}>
              <View style={headerBadgeStyle}>
                <Text style={styles.pageTitle}>{tr('settingsTitle')}</Text>
              </View>
            </View>

            <View style={[styles.settingCard, { backgroundColor: cardBgColor }]}>
              <TouchableOpacity style={styles.settingRow} onPress={() => setActiveSheet('nickname')}>
                <Text style={styles.settingLabel}>{tr('nickname')}</Text>
                <View style={styles.settingRight}>
                  <Text style={styles.settingVal}>{displayNickname}</Text>
                  <ChevronRightIcon />
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() => setActiveSheet('auth')}
              >
                <Text style={styles.settingLabel}>{tr('accountMgmt')}</Text>
                <View style={styles.settingRight}>
                  <Text style={styles.settingVal}>
                    {state.auth.mode === 'authenticated' && state.auth.identifier
                      ? state.auth.identifier
                      : tr('notLoggedIn')}
                  </Text>
                  <ChevronRightIcon />
                </View>
              </TouchableOpacity>
            </View>

            <View style={[styles.settingCard, { backgroundColor: cardBgColor }]}>
              <TouchableOpacity style={styles.settingRow} onPress={() => setActiveSheet('paywall')}>
                <Text style={styles.settingLabel}>{tr('entitlements')}</Text>
                <View style={styles.settingRight}>
                  <Text style={styles.settingVal}>
                    {proActive
                      ? state.entitlement.tier === 'trial'
                        ? tr('trialActive')
                        : tr('proMember')
                      : `${tr('guestFree')} ${state.tasks.length}/10`}
                  </Text>
                  <ChevronRightIcon />
                </View>
              </TouchableOpacity>
              <TouchableOpacity style={styles.settingRow} onPress={() => setActiveSheet('themeBg')}>
                <Text style={styles.settingLabel}>{tr('themeBg')}</Text>
                <ChevronRightIcon />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => {
                  setReturnToTaskEditorAfterTrim(false);
                  setActiveSheet('soundMgr');
                }}
              >
                <Text style={styles.settingLabel}>
                  {tr('soundMgmt')}
                  {!proActive ? ' [Pro]' : ''}
                </Text>
                <View style={styles.settingRight}>
                  <Text style={styles.settingVal}>{state.customSounds.length}</Text>
                  <ChevronRightIcon />
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() => setActiveSheet('widgets')}
              >
                <Text style={styles.settingLabel}>
                  {tr('widgets')}
                  {!proActive ? ' [Pro]' : ''}
                </Text>
                <ChevronRightIcon />
              </TouchableOpacity>
            </View>

            <View style={[styles.settingCard, { backgroundColor: cardBgColor }]}>
              <View style={styles.settingRow}>
                <Text style={styles.settingLabel}>{tr('completedBottom')}</Text>
                <Switch
                  value={state.prefs.completedToBottom}
                  trackColor={{ false: '#D8DCD6', true: '#356A5C' }}
                  onValueChange={(v) =>
                    updateState((p) => ({ ...p, prefs: { ...p.prefs, completedToBottom: v } }))
                  }
                />
              </View>
              <TouchableOpacity style={styles.settingRow} onPress={() => setActiveSheet('dailyReminder')}>
                <Text style={styles.settingLabel}>{tr('dailyReminder')}</Text>
                <View style={styles.settingRight}>
                  {state.dailyReminder.enabled && <CheckIcon size={14} color="#356A5C" />}
                  <ChevronRightIcon />
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() => setActiveSheet('language')}
              >
                <Text style={styles.settingLabel}>{tr('language')}</Text>
                <View style={styles.settingRight}>
                  <Text style={styles.settingVal}>{currentLangLabel}</Text>
                  <ChevronRightIcon />
                </View>
              </TouchableOpacity>
            </View>

            <View style={[styles.settingCard, { backgroundColor: cardBgColor }]}>
              <TouchableOpacity style={styles.settingRow} onPress={() => setActiveSheet('localBackup')}>
                <Text style={styles.settingLabel}>{tr('localBackup')}</Text>
                <ChevronRightIcon />
              </TouchableOpacity>
              <TouchableOpacity style={styles.settingRow} onPress={() => setActiveSheet('feedback')}>
                <Text style={styles.settingLabel}>{tr('feedback')}</Text>
                <ChevronRightIcon />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() => setActiveSheet('about')}
              >
                <Text style={styles.settingLabel}>{tr('about')}</Text>
                <ChevronRightIcon />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Floating + New Task FAB (hidden when keyboard is open) */}
      {!keyboardVisible && (state.tab === 'todo' || state.tab === 'calendar') && (
        <TouchableOpacity
          style={[styles.fab, { bottom: Math.max(82, insets.bottom + 76) }]}
          onPress={() => openTaskEditor(undefined, state.tab === 'calendar' ? state.selectedCalDate : todayKey)}
        >
          <Text style={styles.fabText}>+ {tr('addTask')}</Text>
        </TouchableOpacity>
      )}

      {/* Bottom Floating Capsule TabBar (hidden when keyboard is open) */}
      {!keyboardVisible && (
        <View style={[styles.tabbarWrap, { bottom: Math.max(16, insets.bottom + 8) }]}>
          <View
            style={styles.tabbar}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0 && Math.abs(w - tabbarWidth) > 1) setTabbarWidth(w);
            }}
          >
            <Animated.View
              style={[
                styles.tabbarSlider,
                {
                  width: Math.max(0, (tabbarWidth - 8) / 4),
                  transform: [
                    {
                      translateX: tabAnim.interpolate({
                        inputRange: [0, 1, 2, 3],
                        outputRange: [
                          0,
                          (tabbarWidth - 8) / 4,
                          ((tabbarWidth - 8) / 4) * 2,
                          ((tabbarWidth - 8) / 4) * 3,
                        ],
                      }),
                    },
                  ],
                },
              ]}
            />
            {TAB_ORDER.map((tb) => {
              const active = state.tab === tb;
              const lbl =
                tb === 'todo'
                  ? tr('tabTodo')
                  : tb === 'focus'
                  ? tr('tabFocus')
                  : tb === 'calendar'
                  ? tr('tabCalendar')
                  : tr('tabSettings');
              return (
                <TouchableOpacity
                  key={tb}
                  style={styles.tabItem}
                  onPress={() => updateState((p) => ({ ...p, tab: tb }))}
                >
                  <Text
                    style={[styles.tabLabel, active && styles.tabLabelActive]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.76}
                  >
                    {lbl}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* Unified Spring Bottom Sheet */}
      <SpringBottomSheet
        visible={activeSheet !== null}
        title={activeSheet ? getSheetTitle(activeSheet, taskDraft.editingTaskId, tr) : ''}
        onClose={() => {
          if ((activeSheet === 'soundMgr' || activeSheet === 'soundTrim') && returnToTaskEditorAfterTrim) {
            setReturnToTaskEditorAfterTrim(false);
            setActiveSheet('taskEditor');
            return;
          }
          setActiveSheet(null);
        }}
      >
        {renderSheetBody()}
      </SpringBottomSheet>

      {/* Wheel Duration Picker Modal (1-200 min, White Card) */}
      <WheelDurationModal
        visible={wheelModal.visible}
        title={wheelModal.title}
        initialMinutes={wheelModal.initial}
        unitLabel={tr('minUnit')}
        cancelLabel={tr('cancel')}
        saveLabel={tr('save')}
        onCancel={() => setWheelModal((p) => ({ ...p, visible: false }))}
        onConfirm={(val) => {
          setWheelModal((p) => ({ ...p, visible: false }));
          updateState((p) => {
            const resetTimer = {
              running: false,
              startedAtTs: null,
              accumulatedSec: 0,
              elapsedSeconds: 0,
            };
            if (wheelModal.target === 'pomodoro') {
              return { ...p, focus: { ...p.focus, ...resetTimer, pomodoroMin: val } };
            }
            if (wheelModal.target === 'shortBreak') {
              return { ...p, focus: { ...p.focus, ...resetTimer, shortBreakMin: val } };
            }
            return { ...p, focus: { ...p.focus, ...resetTimer, customCountdownMin: val } };
          });
        }}
      />

      {/* Wheel Date Picker Modal (YYYY-MM-DD, White Card) */}
      <WheelDateModal
        visible={dateModal.visible}
        title={tr('pickDateTitle')}
        initialDate={dateModal.initialDate}
        cancelLabel={tr('cancel')}
        saveLabel={tr('save')}
        onCancel={() => setDateModal((p) => ({ ...p, visible: false, onConfirm: null }))}
        onConfirm={(dateKey) => {
          const cb = dateModal.onConfirm;
          setDateModal((p) => ({ ...p, visible: false, onConfirm: null }));
          if (cb) cb(dateKey);
        }}
      />

      {/* Wheel Time Picker Modal (HH:mm, White Card) */}
      <WheelTimeModal
        visible={timeModal.visible}
        title={tr('pickTimeTitle')}
        initialTime={timeModal.initialTime}
        cancelLabel={tr('cancel')}
        saveLabel={tr('save')}
        onCancel={() => setTimeModal((p) => ({ ...p, visible: false }))}
        onConfirm={(hhmm) => {
          const cb = timeModal.onConfirm;
          setTimeModal((p) => ({ ...p, visible: false, onConfirm: null }));
          if (cb) cb(hhmm);
        }}
      />

      {/* Centered Overlay Dialogs: Exit Focus / Timer Ended / Check Update / Unsubscribe (Zero iOS Modal deadlock) */}
      {centerModal !== null && (
        <View style={styles.centerOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCenterModal(null)} />
          <View style={styles.centerCard}>
            <Text style={styles.centerText}>
              {centerModal === 'exitFocus'
                ? tr('exitFocusConfirm')
                : centerModal === 'timerEnded'
                ? tr('timerEnded')
                : centerModal === 'checkUpdate'
                ? tr('updatePromptMsg')
                : tr('unsubscribeConfirmMsg')}
            </Text>

            {centerModal === 'exitFocus' ? (
              <View style={styles.centerBtnRow}>
                <TouchableOpacity style={styles.centerBtnLight} onPress={() => setCenterModal(null)}>
                  <Text style={{ color: '#1A1A1A', fontWeight: '600' }}>{tr('abandonBtn')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.centerBtnAccent}
                  onPress={() => {
                    const elapsed = computeFocusElapsedSeconds(stateRef.current.focus, Date.now());
                    const mins = Math.floor(elapsed / 60);
                    updateState((p) => ({
                      ...p,
                      focus: {
                        ...p.focus,
                        running: false,
                        startedAtTs: null,
                        accumulatedSec: 0,
                        elapsedSeconds: 0,
                        todayFocusMin: p.focus.todayFocusMin + mins,
                        weekFocusMin: p.focus.weekFocusMin + mins,
                      },
                    }));
                    setCenterModal(null);
                  }}
                >
                  <Text style={{ color: '#1A1A1A', fontWeight: '700' }}>{tr('finishedBtn')}</Text>
                </TouchableOpacity>
              </View>
            ) : centerModal === 'checkUpdate' ? (
              <View style={styles.centerBtnRow}>
                <TouchableOpacity style={styles.centerBtnLight} onPress={() => setCenterModal(null)}>
                  <Text style={{ color: '#1A1A1A', fontWeight: '600' }}>{tr('cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.centerBtnDark}
                  onPress={() => {
                    setCenterModal(null);
                    showToast(tr('updateDownloadingToast'));
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{tr('goUpdate')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.centerBtnSingle}
                onPress={() => setCenterModal(null)}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>{tr('okBtn')}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* SafeArea-aware Toast Overlay (never overlaps iPhone Dynamic Island or Android StatusBar) */}
      {toastMsg && (
        <View style={[styles.toast, { top: insets.top + 12 }]} pointerEvents="none">
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppInner />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  mainScroll: { flex: 1 },
  mainContent: { paddingHorizontal: 23, paddingTop: 10 },
  todoTopbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  todoLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  todoActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pageTitle: { fontSize: 22, fontWeight: '700', color: '#1A1A1A' },
  iconBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pillCard: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  listTriggerText: { fontSize: 16, fontWeight: '700', color: '#1A1A1A' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#1A1A1A' },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(235,235,235,0.85)',
  },
  filterPillActive: { backgroundColor: '#333333', borderRadius: 999 },
  filterPillText: { fontSize: 13, fontWeight: '600', color: '#5F5E5A' },
  filterPillTextActive: { color: '#FFFFFF' },
  taskCard: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
    borderColor: '#C4C8C1',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxDone: { backgroundColor: '#9CA39E', borderColor: '#9CA39E' },
  taskTitle: { fontSize: 15, fontWeight: '600', color: '#1A1A1A' },
  taskTitleDone: { color: '#818B82', textDecorationLine: 'line-through' },
  taskMetaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaDot: { width: 7, height: 7, borderRadius: 3.5 },
  metaText: { fontSize: 12, color: '#818B82' },
  emptyPill: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  modeBar: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  modePill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  modePillActive: { backgroundColor: '#FFFFFF' },
  modePillText: { fontSize: 13, color: '#818B82', fontWeight: '600' },
  modePillTextActive: { color: '#1A1A1A' },
  tagPill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  porthole: {
    width: 273,
    height: 273,
    borderRadius: 136.5,
    backgroundColor: '#DCE8F5',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  clockDigits: {
    fontSize: 56,
    fontWeight: '700',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.18)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
    fontVariant: ['tabular-nums'],
  },
  phaseHint: { fontSize: 13, color: '#FFFFFF', fontWeight: '600', marginTop: 4 },
  countdownPillSlot: { minHeight: 38, justifyContent: 'center', alignItems: 'center' },
  focusControls: { flexDirection: 'row', alignItems: 'center', gap: 22, marginTop: 6 },
  ctrlSm: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlMain: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBtn: {
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  streakCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
  },
  calCard: { borderRadius: 18, padding: 14 },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  calArrow: { fontSize: 20, color: '#5F5E5A', paddingHorizontal: 8 },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  calCellDone: { backgroundColor: '#D3E6DF' },
  calCellToday: { borderWidth: 1.5, borderColor: '#1A1A1A' },
  calCellSelected: { backgroundColor: '#1A1A1A' },
  calDayText: { fontSize: 13, color: '#1A1A1A', fontWeight: '500' },
  calDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#E24B4A', marginTop: 2 },
  settingCard: { borderRadius: 18, overflow: 'hidden' },
  settingRow: {
    minHeight: 50,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  settingLabel: { fontSize: 15, color: '#1A1A1A', fontWeight: '500' },
  settingRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  settingVal: { fontSize: 13, color: '#818B82' },
  fab: {
    position: 'absolute',
    right: 23,
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  tabbarWrap: { position: 'absolute', left: 23, right: 23 },
  tabbar: {
    height: 54,
    borderRadius: 999,
    backgroundColor: '#FDFDFD',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  tabbarSlider: {
    position: 'absolute',
    left: 4,
    top: 4,
    bottom: 4,
    width: (SCREEN_WIDTH - 46 - 8) / 4,
    borderRadius: 999,
    backgroundColor: '#EBEBEB',
  },
  tabItem: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontSize: 13, fontWeight: '600', color: '#818B82' },
  tabLabelActive: { color: '#1A1A1A', fontWeight: '700' },
  centerOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 130,
    elevation: 26,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  centerCard: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    gap: 16,
  },
  centerText: { fontSize: 14, color: '#1A1A1A', textAlign: 'center', lineHeight: 20 },
  centerBtnRow: { flexDirection: 'row', gap: 10, width: '100%' },
  centerBtnLight: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: '#F2F3F0',
    alignItems: 'center',
  },
  centerBtnAccent: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: '#FDF1B8',
    alignItems: 'center',
  },
  centerBtnDark: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
  },
  centerBtnSingle: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: {
    position: 'absolute',
    zIndex: 150,
    elevation: 30,
    alignSelf: 'center',
    backgroundColor: 'rgba(26,26,26,0.92)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    maxWidth: '88%',
  },
  toastText: { color: '#FFFFFF', fontSize: 12, fontWeight: '500' },
});
