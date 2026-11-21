import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  Linking,
  Modal,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import {
  AppState,
  BUILTIN_SOUNDS,
  createDefaultState,
  doesTaskOccurOnDate,
  formatDateKey,
  formatRepeatTag,
  getOpenTaskCount,
  isDayAllCompleted,
  isProActive,
  isTaskCompletedOnDate,
  offsetDateKey,
  PRESET_BG_COLORS,
  RepeatCustom,
  RepeatMode,
  STORE_PRICES,
  TaskItem,
  toggleTaskCompleteInState,
  WIDGET_COLORS,
  computeCalendarStreak,
  computeImageTransform,
  canCreateOpenTask,
} from './src/core/engine';
import { formatLocaleDate, LANGUAGE_OPTIONS, LangSetting, t } from './src/i18n';
import {
  activateProSubscription,
  pickAudioFileForSound,
  pickVideoForAudioExtraction,
  playTrimmedAudioRange,
  stopActiveAudioPlayback,
  syncDailyReminderNotifications,
  syncOfflineEntitlementAndClock,
  syncWidgetSnapshot,
  triggerFocusEndHaptic,
} from './src/bridges/nativeModules';
import { HeartIcon } from './src/components/HeartIcon';
import { SpringBottomSheet } from './src/components/SpringBottomSheet';
import { WheelDurationModal } from './src/components/WheelDurationModal';

const STORAGE_KEY = '@demov1_final_mobile_state_v1';
const TODAY_KEY = formatDateKey();
const YESTERDAY_KEY = offsetDateKey(-1);
const SCREEN_WIDTH = Dimensions.get('window').width;
const TAB_ORDER: Array<AppState['tab']> = ['todo', 'focus', 'calendar', 'settings'];

type ActiveSheetType =
  | null
  | 'taskEditor'
  | 'listSelector'
  | 'todoMore'
  | 'batchImport'
  | 'habitPresets'
  | 'heartColor'
  | 'focusSettings'
  | 'focusTags'
  | 'focusMusic'
  | 'themeBg'
  | 'bgAdjust'
  | 'soundMgr'
  | 'soundTrim'
  | 'widgets'
  | 'dailyReminder'
  | 'language'
  | 'localBackup'
  | 'feedback'
  | 'about'
  | 'changelog'
  | 'userAgreement'
  | 'privacyPolicy'
  | 'nickname'
  | 'auth'
  | 'paywall';

export default function App() {
  const [state, setState] = useState<AppState>(() => createDefaultState(TODAY_KEY));
  const [activeSheet, setActiveSheet] = useState<ActiveSheetType>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Task Editor Draft
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [edTitle, setEdTitle] = useState('');
  const [edDesc, setEdDesc] = useState('');
  const [edListId, setEdListId] = useState('list-work');
  const [edDate, setEdDate] = useState(TODAY_KEY);
  const [edTime, setEdTime] = useState('');
  const [edSound, setEdSound] = useState('inherit');
  const [edRepeat, setEdRepeat] = useState<RepeatMode>('none');
  const [edRepeatCustom, setEdRepeatCustom] = useState<RepeatCustom>({
    type: 'weekly',
    weekdays: [0],
    monthDay: 1,
  });
  const [returnToTaskEditorAfterTrim, setReturnToTaskEditorAfterTrim] = useState(false);

  // Sound Manager & Trim Draft
  const [soundTab, setSoundTab] = useState<'builtin' | 'my'>('my');
  const [trimMeta, setTrimMeta] = useState<{
    uri: string;
    fileName: string;
    totalDur: number;
    sizeLabel: string;
    sourceType: 'video' | 'audio';
  }>({ uri: '', fileName: '', totalDur: 30, sizeLabel: '1.2 MB', sourceType: 'video' });
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(15);
  const [trimName, setTrimName] = useState('');

  // Theme Background & Adjust Draft
  const [bgTab, setBgTab] = useState<'solid' | 'image'>('solid');
  const [bgAdjustTarget, setBgAdjustTarget] = useState<'page' | 'porthole'>('page');
  const [bgDraft, setBgDraft] = useState({
    imageData: '' as string | null,
    blur: 0,
    lightMask: 25,
    cardOpacity: 90,
    posX: 50,
    posY: 50,
    scale: 1.1,
  });

  // Custom Inputs
  const [customListName, setCustomListName] = useState('');
  const [customHabitName, setCustomHabitName] = useState('');
  const [batchText, setBatchText] = useState('');
  const [newFocusTag, setNewFocusTag] = useState('');
  const [nickInput, setNickInput] = useState('');
  const [authIdentifier, setAuthIdentifier] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<'annual' | 'lifetime' | 'monthly'>('annual');

  // Wheel & Center Modals
  const [wheelModal, setWheelModal] = useState<{
    visible: boolean;
    title: string;
    initial: number;
    target: 'pomodoro' | 'shortBreak' | 'countdown';
  }>({ visible: false, title: '', initial: 25, target: 'pomodoro' });
  const [centerAlert, setCenterAlert] = useState<{
    visible: boolean;
    type: 'exitFocus' | 'timerEnded' | 'checkUpdate' | 'unsubscribe';
  }>({ visible: false, type: 'timerEnded' });

  // Focus Timer Runtime
  const [focusHasStarted, setFocusHasStarted] = useState(false);
  const tabAnim = useRef(new Animated.Value(0)).current;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2200);
  };

  // Load persisted state + run offline entitlement & clock integrity check
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = Object.assign(createDefaultState(TODAY_KEY), JSON.parse(raw));
          const verified = await syncOfflineEntitlementAndClock(parsed);
          setState(verified);
        }
      } catch {}
    })();
  }, []);

  // Persist state & sync widget snapshot
  const updateState = (updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      syncWidgetSnapshot(next).catch(() => {});
      return next;
    });
  };

  // Sliding TabBar Pill Animation
  useEffect(() => {
    const idx = Math.max(0, TAB_ORDER.indexOf(state.tab));
    Animated.spring(tabAnim, {
      toValue: idx,
      stiffness: 260,
      damping: 24,
      useNativeDriver: true,
    }).start();
  }, [state.tab]);

  // Focus 1-second tick loop
  useEffect(() => {
    if (!state.focus.running) return;
    const timer = setInterval(() => {
      setState((prev) => {
        if (!prev.focus.running) return prev;
        if (prev.focus.mode === 'countup') {
          return {
            ...prev,
            focus: { ...prev.focus, elapsedSeconds: prev.focus.elapsedSeconds + 1 },
          };
        }
        if (prev.focus.secondsLeft > 0) {
          return {
            ...prev,
            focus: { ...prev.focus, secondsLeft: prev.focus.secondsLeft - 1 },
          };
        }
        // Reached 00:00 -> Auto-settle & cycle phase without auto-starting next phase
        triggerFocusEndHaptic(prev.focus.vibrate);
        setCenterAlert({ visible: true, type: 'timerEnded' });
        if (prev.focus.mode === 'pomodoro') {
          if (prev.focus.phase === 'focus') {
            const mins = prev.focus.pomodoroMin;
            return {
              ...prev,
              focus: {
                ...prev.focus,
                running: false,
                phase: 'shortBreak',
                secondsLeft: prev.focus.shortBreakMin * 60,
                todayFocusMin: prev.focus.todayFocusMin + mins,
                weekFocusMin: prev.focus.weekFocusMin + mins,
              },
            };
          }
          return {
            ...prev,
            focus: {
              ...prev.focus,
              running: false,
              phase: 'focus',
              secondsLeft: prev.focus.pomodoroMin * 60,
            },
          };
        }
        const cdMins = prev.focus.customCountdownMin;
        return {
          ...prev,
          focus: {
            ...prev.focus,
            running: false,
            secondsLeft: cdMins * 60,
            todayFocusMin: prev.focus.todayFocusMin + cdMins,
            weekFocusMin: prev.focus.weekFocusMin + cdMins,
          },
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [state.focus.running]);

  const tr = (key: string) => String(t(key, state.lang));
  const proActive = isProActive(state);
  const cardBgColor = `rgba(255, 255, 255, ${((state.theme.page.cardOpacity ?? 90) / 100).toFixed(2)})`;

  // Open Task Editor with 10-task quota check
  const openTaskEditor = (taskId: string | null = null) => {
    if (!taskId && !canCreateOpenTask(state, 1)) {
      showToast('免费/已到期状态最多记录 10 条待办，续费 Pro 解锁无限条数');
      setActiveSheet('paywall');
      return;
    }
    const existing = taskId ? state.tasks.find((x) => x.id === taskId) : null;
    setEditingTaskId(taskId);
    setEdTitle(existing?.title || '');
    setEdDesc(existing?.desc || '');
    setEdListId(existing?.listId || state.lists[0]?.id || 'list-work');
    setEdDate(existing ? existing.dueDate || '' : state.tab === 'calendar' ? state.selectedCalDate : TODAY_KEY);
    setEdTime(existing?.dueTime || '');
    setEdSound(existing?.sound || 'inherit');
    setEdRepeat(existing?.repeat || 'none');
    setEdRepeatCustom(
      existing?.repeatCustom || { type: 'weekly', weekdays: [0], monthDay: 1 }
    );
    setActiveSheet('taskEditor');
  };

  const saveTaskFromEditor = () => {
    if (!edTitle.trim()) {
      showToast(tr('enterTaskTitle'));
      return;
    }
    if (!editingTaskId && !canCreateOpenTask(state, 1)) {
      setActiveSheet('paywall');
      return;
    }
    updateState((prev) => {
      const payload: Partial<TaskItem> = {
        title: edTitle.trim(),
        desc: edDesc,
        listId: edListId,
        dueDate: edDate || null,
        dueTime: edTime || null,
        sound: edSound,
        repeat: edRepeat,
        repeatCustom: edRepeat === 'custom' ? edRepeatCustom : null,
      };
      if (editingTaskId) {
        return {
          ...prev,
          tasks: prev.tasks.map((x) => (x.id === editingTaskId ? { ...x, ...payload } : x)),
        };
      }
      const newTask: TaskItem = {
        id: 't-' + Date.now(),
        title: edTitle.trim(),
        desc: edDesc,
        listId: edListId,
        dueDate: edDate || null,
        dueTime: edTime || null,
        sound: edSound,
        repeat: edRepeat,
        repeatCustom: edRepeat === 'custom' ? edRepeatCustom : null,
        status: 'open',
        streak: 0,
        subtasks: [],
      };
      return { ...prev, tasks: [newTask, ...prev.tasks] };
    });
    setActiveSheet(null);
  };

  const handleToggleTask = (taskId: string, dateKey: string = TODAY_KEY) => {
    const res = toggleTaskCompleteInState(state, taskId, dateKey, TODAY_KEY);
    if (res.blockedByQuota) {
      setActiveSheet('paywall');
      return;
    }
    updateState(() => res.nextState);
    if (res.completedNow && res.soundToPlay) {
      const custom = res.nextState.customSounds.find((s) => s.id === res.soundToPlay);
      if (custom && custom.dataUrl) {
        playTrimmedAudioRange(custom.dataUrl, custom.startSec, custom.endSec);
      }
      showToast('✓');
    }
  };

  // Filtered Todo Tasks
  const filteredTasks = state.tasks
    .filter((task) => {
      if (state.selectedListId !== 'all' && task.listId !== state.selectedListId) return false;
      if (
        state.searchQuery.trim() &&
        !task.title.toLowerCase().includes(state.searchQuery.trim().toLowerCase())
      ) {
        return false;
      }
      if (state.todoFilter === 'today') return doesTaskOccurOnDate(task, TODAY_KEY, TODAY_KEY);
      if (state.todoFilter === 'open') return !isTaskCompletedOnDate(state, task, TODAY_KEY);
      return true;
    })
    .sort((a, b) => {
      if (!state.prefs.completedToBottom) return 0;
      const ad = isTaskCompletedOnDate(state, a, TODAY_KEY);
      const bd = isTaskCompletedOnDate(state, b, TODAY_KEY);
      return ad === bd ? 0 : ad ? 1 : -1;
    });

  // Render Single Task Card
  const renderTaskCard = (task: TaskItem, dateKey: string = TODAY_KEY) => {
    const list = state.lists.find((l) => l.id === task.listId);
    const isDone = isTaskCompletedOnDate(state, task, dateKey);
    const repLabel = formatRepeatTag(task, state.lang);
    return (
      <TouchableOpacity
        key={`${task.id}-${dateKey}`}
        style={[styles.taskCard, { backgroundColor: cardBgColor }, isDone && { opacity: 0.6 }]}
        onPress={() => openTaskEditor(task.id)}
        activeOpacity={0.85}
      >
        <TouchableOpacity
          style={[styles.checkbox, isDone && styles.checkboxDone]}
          onPress={() => handleToggleTask(task.id, dateKey)}
        >
          {isDone && <Text style={styles.checkboxMark}>✓</Text>}
        </TouchableOpacity>
        <View style={{ flexShrink: 1 }}>
          <Text style={[styles.taskTitle, isDone && styles.taskTitleDone]}>{task.title}</Text>
          <View style={styles.taskMetaRow}>
            {list && (
              <View style={styles.metaItem}>
                <View style={[styles.colorDot, { backgroundColor: list.color }]} />
                <Text style={styles.metaText}>{list.name}</Text>
              </View>
            )}
            {task.dueDate && (
              <Text style={styles.metaText}>
                {formatLocaleDate(dateKey, TODAY_KEY, YESTERDAY_KEY, state.lang)}
                {task.dueTime ? ` ${task.dueTime}` : ''}
              </Text>
            )}
            {repLabel ? <Text style={styles.metaText}>↻ {repLabel}</Text> : null}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Background Layer Computation (Soft-Locked when !proActive)
  const pg = state.theme.page;
  const pageTransform = computeImageTransform(pg);
  const pageBgSolid =
    pg.mode === 'solid' ? `rgb(${pg.solid.r}, ${pg.solid.g}, ${pg.solid.b})` : '#F8F8F8';

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: pageBgSolid }]}>
      <StatusBar barStyle="dark-content" />

      {/* Global Background Layer across ALL 4 Tabs */}
      {pg.mode === 'image' && pg.imageData && proActive && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image
            source={{ uri: pg.imageData }}
            style={[
              StyleSheet.absoluteFill,
              {
                transform: [
                  { scale: pageTransform.effScale },
                  { translateX: pageTransform.translateX },
                  { translateY: pageTransform.translateY },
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

      {/* Main Content Scroll Area */}
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.mainContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ==================== TAB 1: TODO PAGE ==================== */}
        {state.tab === 'todo' && (
          <View>
            <View style={styles.todoTopbar}>
              <View style={styles.todoLeft}>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => setActiveSheet('heartColor')}
                >
                  <HeartIcon heart={state.theme.heart} size={22} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pillCard, { backgroundColor: cardBgColor }]}
                  onPress={() => setActiveSheet('listSelector')}
                >
                  <Text style={styles.listTriggerText}>
                    {state.selectedListId === 'all'
                      ? tr('allLists')
                      : state.lists.find((l) => l.id === state.selectedListId)?.name || tr('allLists')}
                  </Text>
                  <Text style={{ fontSize: 12 }}>▾</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.todoActions}>
                <TouchableOpacity
                  style={[styles.pillCard, { backgroundColor: cardBgColor, paddingHorizontal: 10 }]}
                  onPress={() => updateState((p) => ({ ...p, showSearch: !p.showSearch }))}
                >
                  <Text style={{ fontSize: 14 }}>🔍</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pillCard, { backgroundColor: cardBgColor, paddingHorizontal: 10 }]}
                  onPress={() => setActiveSheet('todoMore')}
                >
                  <Text style={{ fontSize: 14, fontWeight: '700' }}>•••</Text>
                </TouchableOpacity>
              </View>
            </View>

            {state.showSearch && (
              <View style={[styles.searchBox, { backgroundColor: cardBgColor }]}>
                <TextInput
                  style={styles.searchInput}
                  placeholder={tr('searchPlaceholder')}
                  value={state.searchQuery}
                  onChangeText={(val) => updateState((p) => ({ ...p, searchQuery: val }))}
                  autoFocus
                />
                <TouchableOpacity
                  onPress={() => updateState((p) => ({ ...p, searchQuery: '', showSearch: false }))}
                >
                  <Text style={{ color: '#818B82', paddingHorizontal: 6 }}>✕</Text>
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
              {filteredTasks.length === 0 ? (
                <View style={[styles.taskCard, { backgroundColor: cardBgColor }]}>
                  <Text style={{ color: '#818B82', fontSize: 13 }}>{tr('noTasks')}</Text>
                </View>
              ) : (
                filteredTasks.map((tk) => renderTaskCard(tk, TODAY_KEY))
              )}
            </View>
          </View>
        )}

        {/* ==================== TAB 2: FOCUS PAGE ==================== */}
        {state.tab === 'focus' && (
          <View>
            <View style={styles.focusHeader}>
              <Text style={styles.pageH1}>{tr('quickFocus')} ▾</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={[styles.focusStatPill, { backgroundColor: cardBgColor }]}>
                  <HeartIcon heart={state.theme.heart} size={13} />
                  <Text style={styles.focusStatText}>
                    {tr('todayShort')} <Text style={{ fontWeight: '700' }}>{state.focus.todayFocusMin}</Text>
                    {tr('minUnit')} · {tr('weekShort')}{' '}
                    <Text style={{ fontWeight: '700' }}>{state.focus.weekFocusMin}</Text>
                    {tr('minUnit')}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.circleIconBtn, { backgroundColor: cardBgColor }]}
                  onPress={() => setActiveSheet('focusSettings')}
                >
                  <Text style={{ fontSize: 15 }}>⚙</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Compact Mode Capsule */}
            <View style={styles.compactSegmentWrap}>
              {(['pomodoro', 'countup', 'countdown'] as const).map((m) => {
                const active = state.focus.mode === m;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.compactSegmentBtn, active && styles.compactSegmentBtnActive]}
                    onPress={() => {
                      setFocusHasStarted(false);
                      updateState((p) => ({
                        ...p,
                        focus: {
                          ...p.focus,
                          running: false,
                          phase: 'focus',
                          mode: m,
                          secondsLeft:
                            m === 'pomodoro'
                              ? p.focus.pomodoroMin * 60
                              : m === 'countdown'
                              ? p.focus.customCountdownMin * 60
                              : p.focus.secondsLeft,
                          elapsedSeconds: 0,
                        },
                      }));
                    }}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {m === 'pomodoro' ? tr('pomodoro') : m === 'countup' ? tr('countUp') : tr('countDown')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.focusStage}>
              <TouchableOpacity
                style={styles.tagPill}
                onPress={() => setActiveSheet('focusTags')}
              >
                <Text style={{ fontSize: 12, color: '#5F5E5A' }}>
                  {state.focus.tag || tr('selectTag')}
                </Text>
              </TouchableOpacity>

              {state.focus.mode === 'pomodoro' && state.focus.phase === 'shortBreak' && (
                <View style={styles.phaseBadge}>
                  <Text style={styles.phaseBadgeText}>{tr('shortBreakPhase')}</Text>
                </View>
              )}

              {/* 273px Porthole Circle with 56px Digits */}
              <TouchableOpacity
                style={styles.portholeCircle}
                activeOpacity={0.9}
                onPress={async () => {
                  if (!proActive) {
                    setActiveSheet('paywall');
                    return;
                  }
                  const res = await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ['images'],
                    quality: 0.9,
                  });
                  if (!res.canceled && res.assets?.[0]) {
                    setBgAdjustTarget('porthole');
                    setBgDraft({
                      imageData: res.assets[0].uri,
                      blur: 0,
                      lightMask: 15,
                      cardOpacity: state.theme.page.cardOpacity,
                      posX: 50,
                      posY: 50,
                      scale: 1.1,
                    });
                    setActiveSheet('bgAdjust');
                  }
                }}
              >
                {proActive && (state.focus.portholeTheme?.imageData || state.theme.page.imageData) ? (
                  <Image
                    source={{
                      uri: (state.focus.portholeTheme?.imageData || state.theme.page.imageData)!,
                    }}
                    style={StyleSheet.absoluteFill}
                    blurRadius={computeImageTransform(state.focus.portholeTheme).blurPx}
                    resizeMode="cover"
                  />
                ) : null}
                <Text style={styles.portholeDigits}>
                  {(() => {
                    const secs =
                      state.focus.mode === 'countup'
                        ? state.focus.elapsedSeconds
                        : state.focus.secondsLeft;
                    return `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(
                      secs % 60
                    ).padStart(2, '0')}`;
                  })()}
                </Text>
              </TouchableOpacity>

              {state.focus.mode === 'countdown' && !state.focus.running && (
                <TouchableOpacity
                  style={[styles.filterPill, styles.filterPillActive]}
                  onPress={() =>
                    setWheelModal({
                      visible: true,
                      title: tr('customMinBtn'),
                      initial: state.focus.customCountdownMin,
                      target: 'countdown',
                    })
                  }
                >
                  <Text style={styles.filterPillTextActive}>
                    {tr('customMinBtn')}: {state.focus.customCountdownMin}
                    {tr('minUnit')}
                  </Text>
                </TouchableOpacity>
              )}

              {/* Left Music, Center Start/Pause, Right Stop */}
              <View style={styles.focusControlsRow}>
                <TouchableOpacity
                  style={styles.focusCircleSm}
                  onPress={() => setActiveSheet('focusMusic')}
                >
                  <Text style={{ fontSize: 18 }}>🎵</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.playCircleBtn}
                  onPress={() => {
                    setFocusHasStarted(true);
                    updateState((p) => ({
                      ...p,
                      focus: { ...p.focus, running: !p.focus.running },
                    }));
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 20 }}>
                    {state.focus.running ? '⏸' : '▶'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.focusCircleSm,
                    !state.focus.running && !focusHasStarted && { opacity: 0.4 },
                  ]}
                  onPress={() => {
                    if (!state.focus.running && !focusHasStarted) return;
                    setCenterAlert({ visible: true, type: 'exitFocus' });
                  }}
                >
                  <Text style={{ fontSize: 16 }}>⏹</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* ==================== TAB 3: CALENDAR PAGE ==================== */}
        {state.tab === 'calendar' &&
          (() => {
            const now = new Date();
            const viewDate = new Date(
              now.getFullYear(),
              now.getMonth() + state.calendarMonthOffset,
              1
            );
            const year = viewDate.getFullYear();
            const month = viewDate.getMonth();
            const firstDay = (viewDate.getDay() + 6) % 7;
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const streak = computeCalendarStreak(state, TODAY_KEY);
            const weekdays = (t('weekdays', state.lang) as string[]) || [
              '一',
              '二',
              '三',
              '四',
              '五',
              '六',
              '日',
            ];
            const dayTasks = state.tasks.filter((x) =>
              doesTaskOccurOnDate(x, state.selectedCalDate, TODAY_KEY)
            );

            return (
              <View>
                <View style={styles.focusHeader}>
                  <Text style={styles.pageH1}>{tr('calendarTitle')}</Text>
                  <TouchableOpacity
                    style={[styles.filterPill, styles.filterPillActive]}
                    onPress={() =>
                      updateState((p) => ({
                        ...p,
                        calendarMonthOffset: 0,
                        selectedCalDate: TODAY_KEY,
                      }))
                    }
                  >
                    <Text style={styles.filterPillTextActive}>{tr('backToday')}</Text>
                  </TouchableOpacity>
                </View>

                <View style={[styles.streakCard, { backgroundColor: cardBgColor }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <HeartIcon heart={state.theme.heart} size={18} />
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A' }}>
                      {tr('streakPrefix')} {streak} {tr('daysUnit')}
                    </Text>
                  </View>
                </View>

                <View style={[styles.calCard, { backgroundColor: cardBgColor }]}>
                  <View style={styles.calHeader}>
                    <TouchableOpacity
                      onPress={() =>
                        updateState((p) => ({
                          ...p,
                          calendarMonthOffset: p.calendarMonthOffset - 1,
                        }))
                      }
                    >
                      <Text style={{ fontSize: 18, paddingHorizontal: 10 }}>‹</Text>
                    </TouchableOpacity>
                    <Text style={{ fontSize: 15, fontWeight: '700' }}>
                      {year} / {month + 1}
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        updateState((p) => ({
                          ...p,
                          calendarMonthOffset: p.calendarMonthOffset + 1,
                        }))
                      }
                    >
                      <Text style={{ fontSize: 18, paddingHorizontal: 10 }}>›</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.calGrid}>
                    {weekdays.map((w, i) => (
                      <View key={`w-${i}`} style={styles.calCell}>
                        <Text style={{ fontSize: 11, color: '#818B82' }}>{w}</Text>
                      </View>
                    ))}
                    {Array.from({ length: firstDay }, (_, i) => (
                      <View key={`e-${i}`} style={styles.calCell} />
                    ))}
                    {Array.from({ length: daysInMonth }, (_, i) => {
                      const d = i + 1;
                      const dk = `${year}-${String(month + 1).padStart(2, '0')}-${String(
                        d
                      ).padStart(2, '0')}`;
                      const hasOpen = state.tasks.some(
                        (x) =>
                          doesTaskOccurOnDate(x, dk, TODAY_KEY) &&
                          !isTaskCompletedOnDate(state, x, dk)
                      );
                      const allDone = isDayAllCompleted(state, dk, TODAY_KEY);
                      const isSelected = dk === state.selectedCalDate;
                      const isToday = dk === TODAY_KEY;
                      return (
                        <TouchableOpacity
                          key={dk}
                          style={[
                            styles.calCell,
                            allDone && styles.calCellDone,
                            isToday && styles.calCellToday,
                            isSelected && styles.calCellSelected,
                          ]}
                          onPress={() => updateState((p) => ({ ...p, selectedCalDate: dk }))}
                        >
                          <Text
                            style={[
                              { fontSize: 13, color: '#252C2A' },
                              isSelected && { color: '#FFFFFF', fontWeight: '700' },
                            ]}
                          >
                            {d}
                          </Text>
                          {hasOpen && <View style={styles.calDot} />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <Text style={{ fontSize: 13, fontWeight: '700', marginBottom: 8 }}>
                  {state.selectedCalDate} ({dayTasks.length})
                </Text>
                <View style={{ gap: 10 }}>
                  {dayTasks.length === 0 ? (
                    <View style={[styles.taskCard, { backgroundColor: cardBgColor }]}>
                      <Text style={{ color: '#818B82', fontSize: 13 }}>{tr('noTasks')}</Text>
                    </View>
                  ) : (
                    dayTasks.map((tk) => renderTaskCard(tk, state.selectedCalDate))
                  )}
                </View>
              </View>
            );
          })()}

        {/* ==================== TAB 4: SETTINGS PAGE ==================== */}
        {state.tab === 'settings' && (
          <View>
            <Text style={[styles.pageH1, { marginBottom: 12 }]}>{tr('settingsTitle')}</Text>

            <View style={[styles.settingCard, { backgroundColor: cardBgColor }]}>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => {
                  setNickInput(state.nickname);
                  setActiveSheet('nickname');
                }}
              >
                <Text style={styles.settingLabel}>{tr('nickname')}</Text>
                <Text style={styles.settingVal}>{state.nickname} ›</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() => setActiveSheet('auth')}
              >
                <Text style={styles.settingLabel}>{tr('accountMgmt')}</Text>
                <Text style={styles.settingVal}>
                  {state.auth.mode === 'authenticated'
                    ? state.auth.identifier
                    : tr('notLoggedIn')}{' '}
                  ›
                </Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.settingCard, { backgroundColor: cardBgColor }]}>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => setActiveSheet('paywall')}
              >
                <Text style={styles.settingLabel}>{tr('entitlements')}</Text>
                <Text style={styles.settingVal}>
                  {proActive
                    ? state.entitlement.tier === 'pro'
                      ? tr('proMember')
                      : tr('trialActive')
                    : state.entitlement.expired
                    ? '已到期 (已锁定Pro资产)'
                    : `${tr('guestFree')} ${getOpenTaskCount(state)}/10`}{' '}
                  ›
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => {
                  setBgTab('solid');
                  setActiveSheet('themeBg');
                }}
              >
                <Text style={styles.settingLabel}>{tr('themeBg')}</Text>
                <Text style={styles.settingVal}>›</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => {
                  setReturnToTaskEditorAfterTrim(false);
                  setActiveSheet('soundMgr');
                }}
              >
                <Text style={styles.settingLabel}>
                  {tr('soundMgmt')} {!proActive ? ' [Pro]' : ''}
                </Text>
                <Text style={styles.settingVal}>{state.customSounds.length} ›</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() => setActiveSheet('widgets')}
              >
                <Text style={styles.settingLabel}>
                  {tr('widgets')} {!proActive ? ' [Pro]' : ''}
                </Text>
                <Text style={styles.settingVal}>›</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.settingCard, { backgroundColor: cardBgColor }]}>
              <View style={styles.settingRow}>
                <Text style={styles.settingLabel}>{tr('completedBottom')}</Text>
                <Switch
                  value={state.prefs.completedToBottom}
                  onValueChange={(v) =>
                    updateState((p) => ({
                      ...p,
                      prefs: { ...p.prefs, completedToBottom: v },
                    }))
                  }
                />
              </View>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => setActiveSheet('dailyReminder')}
              >
                <Text style={styles.settingLabel}>{tr('dailyReminder')}</Text>
                <Text style={styles.settingVal}>
                  {state.dailyReminder.enabled ? '✓ ' : ''}›
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() => setActiveSheet('language')}
              >
                <Text style={styles.settingLabel}>{tr('language')}</Text>
                <Text style={styles.settingVal}>
                  {LANGUAGE_OPTIONS.find((o) => o.code === state.lang)?.label || tr('langSystem')} ›
                </Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.settingCard, { backgroundColor: cardBgColor }]}>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => setActiveSheet('localBackup')}
              >
                <Text style={styles.settingLabel}>{tr('localBackup')}</Text>
                <Text style={styles.settingVal}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => setActiveSheet('feedback')}
              >
                <Text style={styles.settingLabel}>{tr('feedback')}</Text>
                <Text style={styles.settingVal}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() => setActiveSheet('about')}
              >
                <Text style={styles.settingLabel}>{tr('about')}</Text>
                <Text style={styles.settingVal}>›</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Floating + 记一件事 FAB */}
      {(state.tab === 'todo' || state.tab === 'calendar') && (
        <TouchableOpacity style={styles.fab} onPress={() => openTaskEditor(null)}>
          <Text style={styles.fabText}>＋ {tr('addTask')}</Text>
        </TouchableOpacity>
      )}

      {/* Sliding Capsule TabBar */}
      <View style={styles.tabbarWrap}>
        <View style={styles.tabbar}>
          <Animated.View
            style={[
              styles.tabbarSlider,
              {
                transform: [
                  {
                    translateX: tabAnim.interpolate({
                      inputRange: [0, 1, 2, 3],
                      outputRange: [0, (SCREEN_WIDTH - 46) / 4, ((SCREEN_WIDTH - 46) / 4) * 2, ((SCREEN_WIDTH - 46) / 4) * 3],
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
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{lbl}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* ==================== UNIFIED SPRING BOTTOM SHEETS ==================== */}
      <SpringBottomSheet
        visible={activeSheet !== null}
        title={
          activeSheet === 'taskEditor'
            ? editingTaskId
              ? tr('editTaskTitle')
              : tr('newTaskTitle')
            : activeSheet === 'listSelector'
            ? tr('belongingList')
            : activeSheet === 'language'
            ? tr('language')
            : activeSheet === 'themeBg' || activeSheet === 'bgAdjust'
            ? tr('themeBg')
            : activeSheet === 'soundMgr'
            ? tr('soundMgmt')
            : activeSheet === 'soundTrim'
            ? '制作提示音'
            : activeSheet === 'focusSettings'
            ? tr('focusSettings')
            : activeSheet === 'dailyReminder'
            ? tr('dailyReminder')
            : activeSheet === 'localBackup'
            ? tr('localBackup')
            : activeSheet === 'feedback'
            ? tr('feedback')
            : activeSheet === 'about'
            ? tr('about')
            : activeSheet === 'paywall'
            ? tr('upgradePro')
            : activeSheet === 'widgets'
            ? tr('widgets')
            : '设置'
        }
        onClose={() => setActiveSheet(null)}
      >
        {/* 1. Task Editor Sheet */}
        {activeSheet === 'taskEditor' && (
          <View style={{ gap: 12 }}>
            <TextInput
              style={styles.titleInput}
              placeholder={tr('taskTitlePh')}
              value={edTitle}
              onChangeText={setEdTitle}
            />
            <TextInput
              style={styles.descInput}
              placeholder={tr('notesPh')}
              value={edDesc}
              onChangeText={setEdDesc}
              multiline
            />

            <Text style={styles.fieldLabel}>{tr('belongingList')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {state.lists.map((l) => (
                <TouchableOpacity
                  key={l.id}
                  style={[styles.filterPill, edListId === l.id && styles.filterPillActive]}
                  onPress={() => setEdListId(l.id)}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      edListId === l.id && styles.filterPillTextActive,
                    ]}
                  >
                    {l.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>{tr('date')}</Text>
                <TextInput style={styles.fieldInput} value={edDate} onChangeText={setEdDate} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>{tr('timeOpt')}</Text>
                <TextInput
                  style={styles.fieldInput}
                  placeholder="--:--"
                  value={edTime}
                  onChangeText={setEdTime}
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.fieldLabel}>{tr('sound')}</Text>
              <TouchableOpacity
                onPress={() => {
                  setReturnToTaskEditorAfterTrim(true);
                  setActiveSheet('soundMgr');
                }}
              >
                <Text style={{ fontSize: 12, color: '#5F5E5A' }}>{tr('manageSounds')}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>{tr('repeat')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(['none', 'daily', 'weekdays', 'weekends', 'custom'] as const).map((rm) => (
                <TouchableOpacity
                  key={rm}
                  style={[styles.filterPill, edRepeat === rm && styles.filterPillActive]}
                  onPress={() => setEdRepeat(rm)}
                >
                  <Text
                    style={[styles.filterPillText, edRepeat === rm && styles.filterPillTextActive]}
                  >
                    {rm === 'none'
                      ? tr('noRepeat')
                      : rm === 'daily'
                      ? tr('daily')
                      : rm === 'weekdays'
                      ? tr('weekdaysOnly')
                      : rm === 'weekends'
                      ? tr('weekendsOnly')
                      : tr('customRepeat')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {edRepeat === 'custom' && (
              <View style={{ backgroundColor: '#FFFFFF', padding: 12, borderRadius: 14, gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(['weekly', 'monthly'] as const).map((ct) => (
                    <TouchableOpacity
                      key={ct}
                      style={[
                        styles.filterPill,
                        edRepeatCustom.type === ct && styles.filterPillActive,
                      ]}
                      onPress={() => setEdRepeatCustom((p) => ({ ...p, type: ct }))}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          edRepeatCustom.type === ct && styles.filterPillTextActive,
                        ]}
                      >
                        {ct === 'weekly' ? tr('byWeek') : tr('byMonth')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {edRepeatCustom.type === 'weekly' ? (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    {((t('weekdays', state.lang) as string[]) || ['一','二','三','四','五','六','日']).map((wd, idx) => {
                      const on = (edRepeatCustom.weekdays || []).includes(idx);
                      return (
                        <TouchableOpacity
                          key={idx}
                          style={[styles.dayCircle, on && styles.dayCircleActive]}
                          onPress={() =>
                            setEdRepeatCustom((p) => {
                              const cur = p.weekdays || [];
                              const next = cur.includes(idx)
                                ? cur.filter((x) => x !== idx)
                                : [...cur, idx];
                              return { ...p, weekdays: next.length ? next : [0] };
                            })
                          }
                        >
                          <Text style={{ color: on ? '#FFF' : '#1A1A1A', fontSize: 12 }}>{wd}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  <TextInput
                    style={styles.fieldInput}
                    keyboardType="number-pad"
                    value={String(edRepeatCustom.monthDay || 1)}
                    onChangeText={(v) =>
                      setEdRepeatCustom((p) => ({
                        ...p,
                        monthDay: Math.max(1, Math.min(31, parseInt(v, 10) || 1)),
                      }))
                    }
                  />
                )}
              </View>
            )}

            <TouchableOpacity style={styles.primaryBtn} onPress={saveTaskFromEditor}>
              <Text style={styles.primaryBtnText}>{tr('saveTaskBtn')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 2. Language Sheet (8 Languages, White Card, 52px row, ✓ on LEFT only) */}
        {activeSheet === 'language' && (
          <View style={styles.whiteCard16}>
            {LANGUAGE_OPTIONS.map((opt, idx) => {
              const selected = state.lang === opt.code;
              return (
                <TouchableOpacity
                  key={opt.code}
                  style={[
                    styles.langRow52,
                    idx === LANGUAGE_OPTIONS.length - 1 && { borderBottomWidth: 0 },
                  ]}
                  onPress={() => {
                    updateState((p) => ({ ...p, lang: opt.code }));
                    setActiveSheet(null);
                  }}
                >
                  <Text style={styles.langCheckLeft}>{selected ? '✓' : ''}</Text>
                  <Text style={styles.langLabelText}>{opt.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* 3. Paywall & Offline Soft-Lock Sheet */}
        {activeSheet === 'paywall' &&
          (() => {
            const prices = STORE_PRICES[state.regionMode];
            const savedBgCount =
              (state.theme.page.gallery || []).length +
              (state.focus.portholeTheme?.imageData ? 1 : 0);
            const savedSoundCount = state.customSounds.length;
            return (
              <View style={{ gap: 12 }}>
                {!proActive && (state.entitlement.expired || state.entitlement.clockTampered) && (
                  <View style={styles.expiredBanner}>
                    <Text style={styles.expiredTitle}>
                      {state.entitlement.clockTampered
                        ? '⚠️ 检测到系统时间异常回拨，Pro 权限已保护性冻结'
                        : '🔒 Pro 会员已到期 / 试用已结束'}
                    </Text>
                    <Text style={styles.expiredDesc}>
                      您的本机数据已安全保留（{savedBgCount} 张背景图 · {savedSoundCount} 段自制提示音），当前已自动回退为默认背景与「一声清响」提示音。重新订阅或恢复购买后立即无损恢复。
                    </Text>
                  </View>
                )}

                {proActive && (
                  <View style={styles.whiteCard16Pad}>
                    <Text style={{ fontWeight: '700', fontSize: 14 }}>
                      {state.entitlement.tier === 'trial'
                        ? '3天免费试用中（试用期不扣费）'
                        : 'Pro 会员已生效'}
                    </Text>
                    {state.entitlement.trialCancelled ? (
                      <Text style={{ color: '#E24B4A', fontSize: 12, marginTop: 4 }}>
                        您已退订，试用结束后将无法继续使用 Pro 功能。（不退订会按照年费产生扣费）
                      </Text>
                    ) : (
                      <TouchableOpacity
                        style={[styles.secondaryBtn, { marginTop: 8 }]}
                        onPress={() => {
                          updateState((p) => ({
                            ...p,
                            entitlement: { ...p.entitlement, trialCancelled: true },
                          }));
                          setCenterAlert({ visible: true, type: 'unsubscribe' });
                        }}
                      >
                        <Text style={{ color: '#E24B4A', fontWeight: '600', fontSize: 13 }}>
                          退订 / 取消自动续费
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                <View style={styles.whiteCard16Pad}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: '#1A1A1A' }}>
                    {tr('paywallPerks')}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#818B82', marginTop: 6, lineHeight: 16 }}>
                    非强制消费。在每个续期日期前至少一天，你可随时在“设置”&gt;“Apple账户”中取消。方案将自动续期，直到取消为止。
                  </Text>
                </View>

                {(['annual', 'lifetime', 'monthly'] as const).map((pl) => {
                  const sel = selectedPlan === pl;
                  const info = prices[pl];
                  return (
                    <TouchableOpacity
                      key={pl}
                      style={[styles.planCard, sel && styles.planCardSelected]}
                      onPress={() => setSelectedPlan(pl)}
                    >
                      <View>
                        <Text style={{ fontSize: 15, fontWeight: '700' }}>
                          {pl === 'annual'
                            ? tr('annualPlan')
                            : pl === 'lifetime'
                            ? tr('lifetimePlan')
                            : tr('monthlyPlan')}
                        </Text>
                        <Text style={{ fontSize: 12, color: '#818B82' }}>
                          {pl === 'annual'
                            ? `${prices.annual.trial}（不扣费）→ ${prices.annual.price}${prices.annual.period}`
                            : info.period}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 16, fontWeight: '700' }}>{info.price}</Text>
                    </TouchableOpacity>
                  );
                })}

                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => {
                    updateState((p) => activateProSubscription(p, selectedPlan));
                    setActiveSheet(null);
                    showToast('✓ 已开通并解锁全部本地 Pro 资产');
                  }}
                >
                  <Text style={styles.primaryBtnText}>
                    {selectedPlan === 'annual' ? prices.annual.trial : tr('upgradePro')}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })()}

        {/* 4. Sound Manager & Single-Track Trim Sheet */}
        {activeSheet === 'soundMgr' && (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.filterPill, soundTab === 'builtin' && styles.filterPillActive]}
                onPress={() => setSoundTab('builtin')}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    soundTab === 'builtin' && styles.filterPillTextActive,
                  ]}
                >
                  内置音效
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterPill, soundTab === 'my' && styles.filterPillActive]}
                onPress={() => setSoundTab('my')}
              >
                <Text
                  style={[styles.filterPillText, soundTab === 'my' && styles.filterPillTextActive]}
                >
                  我的音频
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.whiteCard16}>
              {soundTab === 'builtin' ? (
                BUILTIN_SOUNDS.filter((s) => s.id !== 'inherit' && s.id !== 'silent').map((s) => (
                  <View key={s.id} style={styles.settingRow}>
                    <Text style={styles.settingLabel}>{s.name}</Text>
                    <TouchableOpacity onPress={() => showToast(`♪ ${s.name}`)}>
                      <Text>▷</Text>
                    </TouchableOpacity>
                  </View>
                ))
              ) : state.customSounds.length === 0 ? (
                <View style={styles.settingRow}>
                  <Text style={{ color: '#818B82', fontSize: 13 }}>
                    暂无自定义音频，可从下方导入或提取
                  </Text>
                </View>
              ) : (
                state.customSounds.map((cs) => (
                  <View key={cs.id} style={styles.settingRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.settingLabel}>
                        {!proActive ? '🔒 ' : '♪ '}
                        {cs.name}
                      </Text>
                      <Text style={{ fontSize: 11, color: proActive ? '#818B82' : '#E24B4A' }}>
                        {proActive
                          ? `${cs.durationSec} 秒 · ${cs.sizeLabel || '1.0 MB'}`
                          : '已到期锁定 · 任务完成回退「一声清响」'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        if (!proActive) {
                          setActiveSheet('paywall');
                          return;
                        }
                        playTrimmedAudioRange(cs.dataUrl, cs.startSec, cs.endSec);
                      }}
                    >
                      <Text style={{ paddingHorizontal: 8 }}>▷</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={async () => {
                  if (!proActive) {
                    setActiveSheet('paywall');
                    return;
                  }
                  const picked = await pickAudioFileForSound();
                  if (picked) {
                    setTrimMeta({
                      uri: picked.uri,
                      fileName: picked.fileName,
                      totalDur: picked.totalDurSec,
                      sizeLabel: picked.sizeLabel,
                      sourceType: 'audio',
                    });
                    setTrimStart(0);
                    setTrimEnd(Math.min(30, picked.totalDurSec));
                    setTrimName(picked.fileName.replace(/\.[^.]+$/, ''));
                    setActiveSheet('soundTrim');
                  }
                }}
              >
                <Text style={styles.secondaryBtnText}>↑ 选择音频</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={async () => {
                  if (!proActive) {
                    setActiveSheet('paywall');
                    return;
                  }
                  const picked = await pickVideoForAudioExtraction();
                  if (picked) {
                    setTrimMeta({
                      uri: picked.uri,
                      fileName: picked.fileName,
                      totalDur: picked.totalDurSec,
                      sizeLabel: picked.sizeLabel,
                      sourceType: 'video',
                    });
                    setTrimStart(0);
                    setTrimEnd(Math.min(30, picked.totalDurSec));
                    setTrimName(picked.fileName.replace(/\.[^.]+$/, ''));
                    setActiveSheet('soundTrim');
                  }
                }}
              >
                <Text style={styles.secondaryBtnText}>♪ 从视频提取</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* 5. Feedback Sheet (小红书 123 / 微信 123) */}
        {activeSheet === 'feedback' && (
          <View style={{ gap: 10 }}>
            <View style={styles.whiteCard16}>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => Linking.openURL('https://www.xiaohongshu.com')}
              >
                <Text style={styles.settingLabel}>{tr('xhsLabel')}</Text>
                <Text style={styles.settingVal}>123 ›</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={async () => {
                  await Clipboard.setStringAsync('123');
                  showToast(tr('copiedWechat'));
                }}
              >
                <Text style={styles.settingLabel}>{tr('wechatLabel')}</Text>
                <Text style={styles.settingVal}>123 ›</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 12, color: '#818B82' }}>{tr('feedbackNote')}</Text>
          </View>
        )}

        {/* 6. About Sheet (White Heart Icon + 4 Options) */}
        {activeSheet === 'about' && (
          <View style={{ gap: 14, alignItems: 'center' }}>
            <View style={styles.aboutAppIcon}>
              <HeartIcon heart={state.theme.heart} size={36} />
            </View>
            <Text style={{ fontSize: 20, fontWeight: '700', color: '#1A1A1A' }}>demov1</Text>
            <Text style={{ fontSize: 12, color: '#818B82' }}>VERSION 1.0.0</Text>

            <View style={[styles.whiteCard16, { width: '100%' }]}>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => setCenterAlert({ visible: true, type: 'checkUpdate' })}
              >
                <Text style={styles.settingLabel}>{tr('checkUpdate')}</Text>
                <Text style={styles.settingVal}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => setActiveSheet('changelog')}
              >
                <Text style={styles.settingLabel}>{tr('changelog')}</Text>
                <Text style={styles.settingVal}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => setActiveSheet('userAgreement')}
              >
                <Text style={styles.settingLabel}>{tr('userAgreement')}</Text>
                <Text style={styles.settingVal}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() => setActiveSheet('privacyPolicy')}
              >
                <Text style={styles.settingLabel}>{tr('privacyPolicy')}</Text>
                <Text style={styles.settingVal}>›</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* 7. Daily Reminder Sheet */}
        {activeSheet === 'dailyReminder' && (
          <View style={{ gap: 12 }}>
            <View style={styles.whiteCard16}>
              <View style={[styles.settingRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.settingLabel}>{tr('dailyReminder')}</Text>
                <Switch
                  value={state.dailyReminder.enabled}
                  onValueChange={async (v) => {
                    updateState((p) => ({
                      ...p,
                      dailyReminder: { ...p.dailyReminder, enabled: v },
                    }));
                    if (v) {
                      await syncDailyReminderNotifications({
                        ...state,
                        dailyReminder: { ...state.dailyReminder, enabled: true },
                      });
                      showToast(tr('reminderEnabledToast'));
                    }
                  }}
                />
              </View>
            </View>
            <View style={styles.whiteCard16}>
              {state.dailyReminder.items.map((it, idx) => (
                <View key={it.id} style={styles.settingRow}>
                  <TextInput
                    style={{ flex: 1, fontSize: 14, color: '#1A1A1A' }}
                    value={it.text}
                    onChangeText={(txt) =>
                      updateState((p) => {
                        const next = [...p.dailyReminder.items];
                        next[idx] = { ...next[idx], text: txt };
                        return { ...p, dailyReminder: { ...p.dailyReminder, items: next } };
                      })
                    }
                  />
                  <Text style={styles.timePill}>{it.time}</Text>
                </View>
              ))}
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() =>
                  updateState((p) => ({
                    ...p,
                    dailyReminder: {
                      ...p.dailyReminder,
                      items: [
                        ...p.dailyReminder.items,
                        { id: 'rem-' + Date.now(), text: tr('reminderDefaultMsg'), time: '20:00' },
                      ],
                    },
                  }))
                }
              >
                <Text style={styles.settingLabel}>{tr('addReminder')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* 8. Local Data & Backup Sheet */}
        {activeSheet === 'localBackup' && (
          <View style={{ gap: 12 }}>
            <View style={styles.whiteCard16}>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => {
                  updateState(() => createDefaultState(TODAY_KEY));
                  setActiveSheet(null);
                  showToast('已恢复默认设置');
                }}
              >
                <Text style={styles.settingLabel}>恢复默认设置</Text>
                <Text style={styles.settingVal}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.settingRow, { borderBottomWidth: 0 }]}
                onPress={() => {
                  updateState((p) => ({ ...p, tasks: [], completionEvents: [] }));
                  setActiveSheet(null);
                  showToast('已清空预览任务');
                }}
              >
                <Text style={[styles.settingLabel, { color: '#E24B4A' }]}>清空预览任务</Text>
                <Text style={[styles.settingVal, { color: '#E24B4A' }]}>›</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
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
            if (wheelModal.target === 'pomodoro') {
              return {
                ...p,
                focus: {
                  ...p.focus,
                  pomodoroMin: val,
                  secondsLeft:
                    p.focus.mode === 'pomodoro' && p.focus.phase === 'focus' && !p.focus.running
                      ? val * 60
                      : p.focus.secondsLeft,
                },
              };
            }
            if (wheelModal.target === 'shortBreak') {
              return { ...p, focus: { ...p.focus, shortBreakMin: val } };
            }
            return {
              ...p,
              focus: {
                ...p.focus,
                customCountdownMin: val,
                secondsLeft:
                  p.focus.mode === 'countdown' && !p.focus.running
                    ? val * 60
                    : p.focus.secondsLeft,
              },
            };
          });
        }}
      />

      {/* Centered Modals: Exit Focus / Timer Ended / Check Update / Unsubscribe */}
      <Modal
        transparent
        visible={centerAlert.visible}
        animationType="fade"
        onRequestClose={() => setCenterAlert((p) => ({ ...p, visible: false }))}
      >
        <View style={styles.centerBackdrop}>
          <View style={styles.centerCard}>
            <Text style={styles.centerText}>
              {centerAlert.type === 'exitFocus'
                ? tr('exitFocusConfirm')
                : centerAlert.type === 'timerEnded'
                ? tr('timerEnded')
                : centerAlert.type === 'checkUpdate'
                ? tr('updatePromptMsg')
                : '您已退订，试用结束后将无法继续使用 Pro 功能。（不退订会按照年费产生扣费）'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
              {centerAlert.type === 'exitFocus' ? (
                <>
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { flex: 1 }]}
                    onPress={() => setCenterAlert((p) => ({ ...p, visible: false }))}
                  >
                    <Text style={styles.secondaryBtnText}>{tr('abandonBtn')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { flex: 1, backgroundColor: '#FCF4B6' }]}
                    onPress={() => {
                      setCenterAlert((p) => ({ ...p, visible: false }));
                      setFocusHasStarted(false);
                      updateState((p) => ({
                        ...p,
                        focus: {
                          ...p.focus,
                          running: false,
                          phase: 'focus',
                          secondsLeft:
                            p.focus.mode === 'pomodoro'
                              ? p.focus.pomodoroMin * 60
                              : p.focus.customCountdownMin * 60,
                          elapsedSeconds: 0,
                        },
                      }));
                    }}
                  >
                    <Text style={[styles.primaryBtnText, { color: '#1A1A1A' }]}>
                      {tr('finishedBtn')}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1 }]}
                  onPress={() => setCenterAlert((p) => ({ ...p, visible: false }))}
                >
                  <Text style={styles.primaryBtnText}>OK</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Toast Overlay */}
      {toastMsg && (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  mainScroll: {
    flex: 1,
  },
  mainContent: {
    paddingHorizontal: 23,
    paddingTop: 12,
    paddingBottom: 150,
  },
  todoTopbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  todoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  todoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillCard: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  listTriggerText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#1A1A1A',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(235,235,235,0.85)',
  },
  filterPillActive: {
    backgroundColor: '#333333',
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5F5E5A',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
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
    borderColor: '#B5B8B2',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxDone: {
    backgroundColor: '#5F5E5A',
    borderColor: '#5F5E5A',
  },
  checkboxMark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1A1A1A',
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: '#818B82',
  },
  taskMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  colorDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  metaText: {
    fontSize: 11.5,
    color: '#818B82',
  },
  focusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  pageH1: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  focusStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  focusStatText: {
    fontSize: 11,
    color: '#252C2A',
  },
  circleIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactSegmentWrap: {
    alignSelf: 'center',
    flexDirection: 'row',
    backgroundColor: '#ECECE7',
    borderRadius: 999,
    padding: 3,
    gap: 2,
    marginBottom: 14,
  },
  compactSegmentBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  compactSegmentBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  segmentText: {
    fontSize: 13,
    color: '#5F5E5A',
    fontWeight: '500',
  },
  segmentTextActive: {
    color: '#1A1A1A',
    fontWeight: '700',
  },
  focusStage: {
    alignItems: 'center',
    gap: 18,
    paddingVertical: 12,
  },
  tagPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(236,236,231,0.9)',
  },
  phaseBadge: {
    backgroundColor: 'rgba(53,106,92,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  phaseBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#356A5C',
  },
  portholeCircle: {
    width: 273,
    height: 273,
    borderRadius: 136.5,
    borderWidth: 6,
    borderColor: '#FFFFFF',
    backgroundColor: '#DBE9F5',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  portholeDigits: {
    fontSize: 56,
    fontWeight: '700',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  focusControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 26,
    marginTop: 8,
  },
  focusCircleSm: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircleBtn: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakCard: {
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  calCard: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  calHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calCell: {
    width: '14.28%',
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
  },
  calCellDone: {
    backgroundColor: '#D3E6DF',
  },
  calCellToday: {
    borderWidth: 1.5,
    borderColor: '#1A1A1A',
  },
  calCellSelected: {
    backgroundColor: '#1A1A1A',
  },
  calDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E24B4A',
    position: 'absolute',
    bottom: 3,
  },
  settingCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EFEFE9',
  },
  settingLabel: {
    fontSize: 15,
    color: '#1A1A1A',
  },
  settingVal: {
    fontSize: 13,
    color: '#818B82',
  },
  fab: {
    position: 'absolute',
    right: 23,
    bottom: 92,
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 18,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  tabbarWrap: {
    position: 'absolute',
    left: 23,
    right: 23,
    bottom: 20,
  },
  tabbar: {
    height: 58,
    backgroundColor: '#FDFDFD',
    borderRadius: 29,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    position: 'relative',
  },
  tabbarSlider: {
    position: 'absolute',
    left: 4,
    top: 4,
    bottom: 4,
    width: '25%',
    backgroundColor: '#EBEBEB',
    borderRadius: 25,
  },
  tabItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 12,
    color: '#818B82',
    fontWeight: '500',
  },
  tabLabelActive: {
    color: '#1A1A1A',
    fontWeight: '700',
  },
  titleInput: {
    fontSize: 20,
    fontWeight: '600',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E0',
    paddingVertical: 8,
    color: '#1A1A1A',
  },
  descInput: {
    fontSize: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E0',
    paddingVertical: 6,
    color: '#252C2A',
  },
  fieldLabel: {
    fontSize: 12,
    color: '#818B82',
    marginBottom: 4,
  },
  fieldInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    fontSize: 14,
    color: '#1A1A1A',
  },
  primaryBtn: {
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E7DF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#1A1A1A',
    fontSize: 14,
    fontWeight: '600',
  },
  whiteCard16: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
  },
  whiteCard16Pad: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
  },
  langRow52: {
    height: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EFEFE9',
  },
  langCheckLeft: {
    width: 24,
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  langLabelText: {
    fontSize: 15,
    color: '#1A1A1A',
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F2EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleActive: {
    backgroundColor: '#1A1A1A',
  },
  expiredBanner: {
    backgroundColor: '#FFF2F0',
    borderColor: '#FFCCC7',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  expiredTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#CF1322',
  },
  expiredDesc: {
    fontSize: 12,
    color: '#5F5E5A',
    lineHeight: 18,
  },
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E7DF',
  },
  planCardSelected: {
    borderColor: '#1A1A1A',
  },
  aboutAppIcon: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timePill: {
    backgroundColor: '#E5E5E0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 13,
    fontWeight: '600',
  },
  centerBackdrop: {
    flex: 1,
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
  centerText: {
    fontSize: 14,
    color: '#1A1A1A',
    textAlign: 'center',
    lineHeight: 20,
  },
  toast: {
    position: 'absolute',
    top: 54,
    alignSelf: 'center',
    backgroundColor: 'rgba(26,26,26,0.92)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 12,
  },
});
