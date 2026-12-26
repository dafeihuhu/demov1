// Pure Domain & State Engine (1:1 parity with demov1_final_prototype.html & PRODUCT_DESIGN_AND_VIBE_CODING_SPEC_FINAL.md)
import { LangSetting, t } from '../i18n';

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface RepeatCustom {
  type: 'weekly' | 'monthly';
  weekdays?: number[]; // 0=Mon .. 6=Sun
  monthDay?: number;   // 1..31
}

export type RepeatMode = 'none' | 'daily' | 'weekdays' | 'weekends' | 'custom' | 'weekly';

export interface TaskItem {
  id: string;
  listId: string;
  title: string;
  desc: string;
  dueDate: string | null;
  dueTime: string | null;
  repeat: RepeatMode;
  repeatCustom?: RepeatCustom | null;
  status: 'open' | 'completed';
  completedDate?: string;
  excludedDates?: string[];
  sound: string;
  streak: number;
  subtasks: Array<{ title: string; done: boolean }>;
}

export interface CustomSoundItem {
  id: string;
  name: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  sizeLabel?: string;
  sourceType?: 'video' | 'audio';
  dataUrl: string;
}

export interface ImageTransformTheme {
  imageData: string | null;
  blur: number;        // 0..20 (mapped to 0..8px via * 0.4)
  lightMask: number;   // 0..80 (%)
  cardOpacity: number; // 30..100 (%)
  posX: number;        // 0..100
  posY: number;        // 0..100
  scale: number;       // 1.00..2.00
}

export interface AppState {
  tab: 'todo' | 'focus' | 'calendar' | 'settings';
  todoFilter: 'today' | 'open';
  selectedListId: string;
  showSearch: boolean;
  searchQuery: string;
  calendarMonthOffset: number;
  selectedCalDate: string;
  lang: LangSetting;
  nickname: string;
  regionMode: 'china' | 'overseas';
  auth: { mode: 'guest' | 'authenticated'; identifier: string | null };
  entitlement: {
    tier: 'free' | 'trial' | 'pro';
    trialUsed: boolean;
    trialCancelled: boolean;
    expired: boolean;
    clockTampered: boolean;
    lastSeenTs: number;
    expiresAtTs?: number | null;
  };
  prefs: { completedToBottom: boolean; showCheckbox: boolean };
  dailyReminder: {
    enabled: boolean;
    items: Array<{ id: string; text: string; time: string }>;
  };
  theme: {
    heart: {
      mode: 'solid' | 'gradient';
      solid: RGB;
      from: RGB;
      to: RGB;
      angle: 45 | 90 | 135 | 180;
    };
    page: ImageTransformTheme & {
      mode: 'default' | 'solid' | 'image';
      solid: RGB;
      gallery: string[];
    };
    recentColors: RGB[];
    customBackgroundColors: RGB[];
  };
  lists: Array<{ id: string; name: string; color: string; sound: string }>;
  tasks: TaskItem[];
  customSounds: CustomSoundItem[];
  habitPresets: string[];
  completionEvents: Array<{ taskId: string; date: string }>;
  focus: {
    mode: 'pomodoro' | 'countup' | 'countdown';
    phase: 'focus' | 'shortBreak';
    style: 'porthole';
    running: boolean;
    pomodoroMin: number;
    shortBreakMin: number;
    longBreak: boolean;
    vibrate: boolean;
    silentRemind: boolean;
    customCountdownMin: number;
    secondsLeft: number;
    elapsedSeconds: number;
    startedAtTs?: number | null;
    accumulatedSec?: number;
    pomoCycle?: number;
    todayFocusMin: number;
    weekFocusMin: number;
    musicMode: 'mute' | 'tick' | 'custom';
    customMusicUrl: string | null;
    customMusicName: string;
    portholeImageData: string | null;
    portholeTheme: ImageTransformTheme;
    tag: string;
    tags: string[];
  };
  widgets: {
    lastTab: 'desktop' | 'lock';
    desktopKind: 'habits' | 'focus';
    desktopSize: 'small' | 'medium' | 'large';
    desktopBg: string;
    desktopBgMode?: 'color' | 'image';
    desktopBgImage?: string | null;
    directCheck: boolean;
    keepCompleted: boolean;
  };
}

export const PRESET_BG_COLORS = [
  '#DBE9F5', '#DEF1EF', '#F9E2DF', '#E6E2F7',
  '#DEE9D6', '#F9E2E9', '#DEEFFA', '#F9E7D8',
  '#E2D7E9', '#FCF2D2', '#D3E6DF',
];

export const WIDGET_COLORS = [
  { label: '默认', hex: '#FFFFFF' },
  { label: '米白', hex: '#FCF8E8' },
  { label: '淡蓝', hex: '#E9F1F9' },
  { label: '淡绿', hex: '#E9F2EA' },
  { label: '淡粉', hex: '#FBEFF2' },
  { label: '淡紫', hex: '#F0EEF9' },
  { label: '淡黄', hex: '#FBF6D9' },
];

export const BUILTIN_SOUNDS = [
  { id: 'inherit', name: '跟随清单' },
  { id: 'chime', name: '一声清响' },
  { id: 'soft', name: '柔和轻音' },
  { id: 'celebrate', name: '小小庆祝' },
  { id: 'silent', name: '无声' },
];

export const STORE_PRICES = {
  china: {
    annual: { price: '¥48.00', period: '/年', monthlyEq: '¥4.00/月', trial: '3天免费试用' },
    lifetime: { price: '¥88.00', period: '一次购买永久使用' },
    monthly: { price: '¥12.00', period: '/月' },
  },
  overseas: {
    annual: { price: '$12.99', period: '/yr', monthlyEq: '$1.08/mo', trial: '3-Day Free Trial' },
    lifetime: { price: '$24.99', period: 'One-time purchase' },
    monthly: { price: '$2.99', period: '/mo' },
  },
};

export function formatDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function isValidDateKey(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  const m = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1970 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

export function getDaysInMonth(year: number, month1To12: number): number {
  return new Date(year, month1To12, 0).getDate();
}

export function offsetDateKey(days: number, baseDate: Date = new Date()): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  d.setDate(d.getDate() + days);
  return formatDateKey(d);
}

export function createDefaultState(todayKey: string = formatDateKey()): AppState {
  const [y, m, d] = todayKey.split('-').map(Number);
  const base = new Date(y, m - 1, d);
  const yesterdayKey = offsetDateKey(-1, base);
  return {
    tab: 'todo',
    todoFilter: 'today',
    selectedListId: 'all',
    showSearch: false,
    searchQuery: '',
    calendarMonthOffset: 0,
    selectedCalDate: todayKey,
    lang: 'system',
    nickname: '陪伴旅人',
    regionMode: 'china',
    auth: { mode: 'guest', identifier: null },
    entitlement: {
      tier: 'free',
      trialUsed: false,
      trialCancelled: false,
      expired: false,
      clockTampered: false,
      lastSeenTs: Date.now(),
      expiresAtTs: null,
    },
    prefs: { completedToBottom: true, showCheckbox: true },
    dailyReminder: {
      enabled: false,
      items: [{ id: 'rem-1', text: '开始规划今天的日程吧～', time: '09:00' }],
    },
    theme: {
      heart: {
        mode: 'solid',
        solid: { r: 226, g: 75, b: 74 },
        from: { r: 226, g: 75, b: 74 },
        to: { r: 242, g: 138, b: 128 },
        angle: 135,
      },
      page: {
        mode: 'default',
        solid: { r: 248, g: 248, b: 248 },
        imageData: null,
        blur: 0,
        lightMask: 25,
        cardOpacity: 90,
        posX: 50,
        posY: 50,
        scale: 1.1,
        gallery: [],
      },
      recentColors: [
        { r: 226, g: 75, b: 74 },
        { r: 53, g: 106, b: 92 },
        { r: 232, g: 133, b: 60 },
      ],
      customBackgroundColors: [],
    },
    lists: [
      { id: 'list-work', name: '工作计划', color: '#1A1A1A', sound: 'chime' },
      { id: 'list-daily', name: '日常陪伴', color: '#E24B4A', sound: 'soft' },
      { id: 'list-study', name: '学习成长', color: '#356A5C', sound: 'celebrate' },
    ],
    tasks: [
      {
        id: 't1',
        listId: 'list-daily',
        title: '早起喝一杯温水',
        desc: '',
        dueDate: todayKey,
        dueTime: '08:00',
        repeat: 'daily',
        status: 'open',
        sound: 'inherit',
        streak: 6,
        subtasks: [],
      },
      {
        id: 't2',
        listId: 'list-study',
        title: '背 30 个英语单词',
        desc: '',
        dueDate: todayKey,
        dueTime: '20:30',
        repeat: 'daily',
        status: 'open',
        sound: 'inherit',
        streak: 12,
        subtasks: [],
      },
      {
        id: 't3',
        listId: 'list-work',
        title: '确认周三项目排期',
        desc: '',
        dueDate: null,
        dueTime: null,
        repeat: 'none',
        status: 'open',
        sound: 'inherit',
        streak: 0,
        subtasks: [],
      },
    ],
    customSounds: [],
    habitPresets: ['早睡', '喝水 2000ml', '背单词', '运动 30 分钟'],
    completionEvents: [
      { taskId: 't2', date: offsetDateKey(-3, base) },
      { taskId: 't1', date: offsetDateKey(-3, base) },
      { taskId: 't2', date: offsetDateKey(-2, base) },
      { taskId: 't1', date: offsetDateKey(-2, base) },
      { taskId: 't2', date: yesterdayKey },
      { taskId: 't1', date: yesterdayKey },
    ],
    focus: {
      mode: 'pomodoro',
      phase: 'focus',
      style: 'porthole',
      running: false,
      pomodoroMin: 25,
      shortBreakMin: 5,
      longBreak: false,
      vibrate: false,
      silentRemind: false,
      customCountdownMin: 18,
      secondsLeft: 25 * 60,
      elapsedSeconds: 0,
      startedAtTs: null,
      accumulatedSec: 0,
      pomoCycle: 0,
      todayFocusMin: 25,
      weekFocusMin: 110,
      musicMode: 'mute',
      customMusicUrl: null,
      customMusicName: '',
      portholeImageData: null,
      portholeTheme: {
        imageData: null,
        blur: 0,
        lightMask: 15,
        cardOpacity: 90,
        posX: 50,
        posY: 50,
        scale: 1.1,
      },
      tag: '',
      tags: ['工作', '学习', '阅读'],
    },
    widgets: {
      lastTab: 'desktop',
      desktopKind: 'habits',
      desktopSize: 'medium',
      desktopBg: '#FFFFFF',
      desktopBgMode: 'color',
      desktopBgImage: null,
      directCheck: true,
      keepCompleted: true,
    },
  };
}

// V10/V12/FINAL: Runtime Entitlement & Anti-Tampering Check
export function isProActive(state: AppState): boolean {
  return (
    (state.entitlement.tier === 'pro' || state.entitlement.tier === 'trial') &&
    !state.entitlement.expired &&
    !state.entitlement.clockTampered
  );
}

// V10/FINAL: Offline Anti-Clock-Tampering & Expiration Verification
export function verifyClockAndExpiryIntegrity(state: AppState, nowTs: number = Date.now()): AppState {
  const ent = { ...state.entitlement };
  // If system clock was rolled back by more than 5 minutes compared to high-water mark
  if (nowTs < (ent.lastSeenTs || 0) - 5 * 60 * 1000) {
    ent.clockTampered = true;
  } else {
    ent.lastSeenTs = Math.max(ent.lastSeenTs || 0, nowTs);
  }
  // If offline receipt expiry timestamp has passed and user unsubscribed / didn't renew
  if (ent.expiresAtTs && nowTs >= ent.expiresAtTs && ent.trialCancelled) {
    ent.tier = 'free';
    ent.expired = true;
  }
  return { ...state, entitlement: ent };
}

// V12/FINAL: Strict 10-task total limit when Free or Expired
export function getOpenTaskCount(state: AppState): number {
  return state.tasks.length;
}

export function canCreateOpenTask(state: AppState, add: number = 1): boolean {
  return isProActive(state) || state.tasks.length + add <= 10;
}

// V10/FINAL: Soft-Lock Custom Sound Fallback ('chime' when expired/free)
export function resolveTaskSound(state: AppState, task: TaskItem): string {
  let sid = task.sound && task.sound !== 'inherit' ? task.sound : null;
  if (!sid) {
    const list = state.lists.find((l) => l.id === task.listId);
    sid = list && list.sound && list.sound !== 'inherit' ? list.sound : 'chime';
  }
  if (!isProActive(state) && state.customSounds.some((s) => s.id === sid)) {
    return 'chime';
  }
  return sid;
}

// V9/V10/FINAL: Recurring Task Date Matching Engine
export function doesTaskOccurOnDate(task: TaskItem, dateKey: string, todayKey: string = formatDateKey()): boolean {
  if (!dateKey) return false;
  if (task.excludedDates && task.excludedDates.includes(dateKey)) return false;
  if (!task.repeat || task.repeat === 'none') {
    return task.dueDate === dateKey;
  }
  const startDate = task.dueDate || todayKey;
  if (dateKey < startDate) return false;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // 0=Mon .. 6=Sun
  if (task.repeat === 'daily') return true;
  if (task.repeat === 'weekdays') return dow >= 0 && dow <= 4;
  if (task.repeat === 'weekends') return dow === 5 || dow === 6;
  if (task.repeat === 'weekly') {
    const [sy, sm, sd] = startDate.split('-').map(Number);
    const sdow = (new Date(sy, sm - 1, sd).getDay() + 6) % 7;
    return dow === sdow;
  }
  if (task.repeat === 'custom' && task.repeatCustom) {
    if (task.repeatCustom.type === 'monthly') return d === (task.repeatCustom.monthDay || 1);
    if (task.repeatCustom.type === 'weekly') return (task.repeatCustom.weekdays || []).includes(dow);
  }
  return false;
}

// V11/FINAL: Per-Date Independent Completion Check
export function isTaskCompletedOnDate(state: AppState, task: TaskItem, dateKey: string): boolean {
  if (!task.repeat || task.repeat === 'none') {
    return task.status === 'completed';
  }
  return state.completionEvents.some((e) => e.taskId === task.id && e.date === dateKey);
}

// V11/FINAL: Toggle Task Completion for a Specific Date without cross-day pollution
export function toggleTaskCompleteInState(
  state: AppState,
  taskId: string,
  dateKey: string = formatDateKey(),
  todayKey: string = formatDateKey()
): { nextState: AppState; blockedByQuota: boolean; completedNow: boolean; soundToPlay: string | null } {
  const taskIdx = state.tasks.findIndex((x) => x.id === taskId);
  if (taskIdx < 0) {
    return { nextState: state, blockedByQuota: false, completedNow: false, soundToPlay: null };
  }
  const task = { ...state.tasks[taskIdx] };
  const isRecurring = Boolean(task.repeat && task.repeat !== 'none');
  const eventDate = isRecurring ? dateKey : task.dueDate || dateKey || todayKey;
  const currentlyDone = isTaskCompletedOnDate(state, task, eventDate);

  const nextTasks = [...state.tasks];
  let nextEvents = [...state.completionEvents];

  if (!currentlyDone) {
    if (!isRecurring) {
      task.status = 'completed';
      task.completedDate = eventDate;
    }
    task.streak = (task.streak || 0) + 1;
    if (!nextEvents.some((e) => e.taskId === task.id && e.date === eventDate)) {
      nextEvents.push({ taskId: task.id, date: eventDate });
    }
    nextTasks[taskIdx] = task;
    const nextState = { ...state, tasks: nextTasks, completionEvents: nextEvents };
    return {
      nextState,
      blockedByQuota: false,
      completedNow: true,
      soundToPlay: resolveTaskSound(nextState, task),
    };
  } else {
    if (!isRecurring && !canCreateOpenTask(state, 0) && !isProActive(state) && state.tasks.length > 10) {
      return { nextState: state, blockedByQuota: true, completedNow: false, soundToPlay: null };
    }
    if (!isRecurring) {
      task.status = 'open';
      delete task.completedDate;
    }
    nextEvents = nextEvents.filter((e) => !(e.taskId === task.id && e.date === eventDate));
    nextTasks[taskIdx] = task;
    return {
      nextState: { ...state, tasks: nextTasks, completionEvents: nextEvents },
      blockedByQuota: false,
      completedNow: false,
      soundToPlay: null,
    };
  }
}

// V11/FINAL: A day is marked complete ONLY when ALL tasks scheduled on that day are completed
export function isDayAllCompleted(state: AppState, dateKey: string, todayKey: string = formatDateKey()): boolean {
  const tasksForDay = state.tasks.filter((x) => doesTaskOccurOnDate(x, dateKey, todayKey));
  if (tasksForDay.length > 0) {
    return tasksForDay.every((x) => isTaskCompletedOnDate(state, x, dateKey));
  }
  return state.completionEvents.some((e) => e.date === dateKey);
}

// V12/FINAL: Contiguous Streak Calculation (supports forward contiguous checked days + backward history)
export function computeCalendarStreak(state: AppState, todayKey: string = formatDateKey()): number {
  const [y, m, d] = todayKey.split('-').map(Number);
  const baseDate = new Date(y, m - 1, d);
  let streak = 0;
  let endOffset = isDayAllCompleted(state, todayKey, todayKey) ? 0 : -1;
  if (endOffset === 0) {
    while (endOffset < 365 && isDayAllCompleted(state, offsetDateKey(endOffset + 1, baseDate), todayKey)) {
      endOffset++;
    }
  }
  for (let i = endOffset; i > endOffset - 365; i--) {
    const dk = offsetDateKey(i, baseDate);
    if (isDayAllCompleted(state, dk, todayKey)) streak++;
    else break;
  }
  return streak;
}

// V7/V9/V11/FINAL: 393:852 Safe Clamped Background Transform & Gentle Blur (0..20 -> 0..8px)
export function computeImageTransform(theme: Partial<ImageTransformTheme>) {
  const blurLevel = theme.blur ?? 0;
  const blurPx = Number((blurLevel * 0.4).toFixed(1));
  const baseScale = theme.scale ?? 1.1;
  const effScale = Math.max(baseScale, 1.25);
  const maxPanPct = ((effScale - 1) / (2 * effScale)) * 100;
  const posX = theme.posX ?? 50;
  const posY = theme.posY ?? 50;
  const translateX = Number((((50 - posX) / 50) * maxPanPct).toFixed(2));
  const translateY = Number((((50 - posY) / 50) * maxPanPct).toFixed(2));
  const maskAlpha = Number(((theme.lightMask ?? 25) / 100).toFixed(2));
  const cardAlpha = Number(((theme.cardOpacity ?? 90) / 100).toFixed(2));
  return {
    blurPx,
    effScale: Number(effScale.toFixed(2)),
    translateX,
    translateY,
    maskAlpha,
    cardAlpha,
  };
}

export function formatRepeatTag(task: TaskItem, langSetting: LangSetting = 'system'): string {
  if (!task.repeat || task.repeat === 'none') return '';
  if (task.repeat === 'daily') return String(t('daily', langSetting));
  if (task.repeat === 'weekdays') return String(t('weekdaysOnly', langSetting));
  if (task.repeat === 'weekends') return String(t('weekendsOnly', langSetting));
  if (task.repeat === 'custom' && task.repeatCustom) {
    const rc = task.repeatCustom;
    if (rc.type === 'monthly') {
      return `${t('monthDayPrefix', langSetting)}${rc.monthDay || 1}${t('monthDaySuffix', langSetting)}`;
    }
    const rawWds = t('weekdays', langSetting);
    const wds = Array.isArray(rawWds) ? rawWds : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
    return (rc.weekdays || []).map((i) => wds[i] || '').filter(Boolean).join(' ');
  }
  return String(t('repeat', langSetting));
}

// ==================== Wall-Clock Focus Timer Engine (Drift-Free & Process-Kill Resilient) ====================
export function getFocusTotalSeconds(focus: AppState['focus']): number {
  if (focus.mode === 'countdown') return Math.max(1, focus.customCountdownMin) * 60;
  if (focus.phase === 'shortBreak') {
    const cycle = focus.pomoCycle ?? 0;
    const isLongBreak = focus.longBreak && cycle > 0 && cycle % 4 === 0;
    const breakMin = isLongBreak ? Math.max(15, focus.shortBreakMin * 3) : focus.shortBreakMin;
    return Math.max(1, breakMin) * 60;
  }
  return Math.max(1, focus.pomodoroMin) * 60;
}

export function computeFocusElapsedSeconds(focus: AppState['focus'], nowTs: number = Date.now()): number {
  const base = Math.max(0, Math.floor(focus.accumulatedSec ?? focus.elapsedSeconds ?? 0));
  if (!focus.running || !focus.startedAtTs) {
    return base;
  }
  const deltaSec = Math.max(0, Math.floor((nowTs - focus.startedAtTs) / 1000));
  return base + deltaSec;
}

export function reconcileFocusTimer(
  state: AppState,
  nowTs: number = Date.now(),
): { nextState: AppState; justCompleted: boolean; elapsedSec: number } {
  const f = state.focus;
  const elapsedSec = computeFocusElapsedSeconds(f, nowTs);
  if (!f.running) {
    return { nextState: state, justCompleted: false, elapsedSec };
  }
  if (f.mode === 'countup') {
    return { nextState: state, justCompleted: false, elapsedSec };
  }
  const totalSec = getFocusTotalSeconds(f);
  if (elapsedSec < totalSec) {
    return { nextState: state, justCompleted: false, elapsedSec };
  }
  const minsEarned = Math.max(1, Math.round(totalSec / 60));
  const earnedFocus = f.phase === 'focus' ? minsEarned : 0;
  const nextCycle = f.mode === 'pomodoro' && f.phase === 'focus' ? (f.pomoCycle ?? 0) + 1 : f.pomoCycle ?? 0;
  const nextPhase: 'focus' | 'shortBreak' =
    f.mode === 'pomodoro' ? (f.phase === 'focus' ? 'shortBreak' : 'focus') : 'focus';

  return {
    justCompleted: true,
    elapsedSec: 0,
    nextState: {
      ...state,
      focus: {
        ...f,
        running: false,
        startedAtTs: null,
        accumulatedSec: 0,
        elapsedSeconds: 0,
        pomoCycle: nextCycle,
        todayFocusMin: f.todayFocusMin + earnedFocus,
        weekFocusMin: f.weekFocusMin + earnedFocus,
        phase: nextPhase,
      },
    },
  };
}

// ==================== Safe Deep Hydration Merge & Reminder Deduplication ====================
export function mergeHydratedState(raw: Partial<AppState> | null | undefined, todayKey: string = formatDateKey()): AppState {
  const def = createDefaultState(todayKey);
  if (!raw || typeof raw !== 'object') return def;

  const rawTheme = raw.theme || ({} as Partial<AppState['theme']>);
  const rawFocus = raw.focus || ({} as Partial<AppState['focus']>);
  const rawWidgets = raw.widgets || ({} as Partial<AppState['widgets']>);

  return {
    ...def,
    ...raw,
    auth: { ...def.auth, ...(raw.auth || {}) },
    entitlement: { ...def.entitlement, ...(raw.entitlement || {}) },
    prefs: { ...def.prefs, ...(raw.prefs || {}) },
    dailyReminder: {
      ...def.dailyReminder,
      ...(raw.dailyReminder || {}),
      items: Array.isArray(raw.dailyReminder?.items) ? raw.dailyReminder.items : def.dailyReminder.items,
    },
    theme: {
      ...def.theme,
      ...rawTheme,
      heart: { ...def.theme.heart, ...(rawTheme.heart || {}) },
      page: {
        ...def.theme.page,
        ...(rawTheme.page || {}),
        gallery: Array.isArray(rawTheme.page?.gallery) ? rawTheme.page.gallery : def.theme.page.gallery,
      },
      recentColors: Array.isArray(rawTheme.recentColors) ? rawTheme.recentColors : def.theme.recentColors,
      customBackgroundColors: Array.isArray(rawTheme.customBackgroundColors)
        ? rawTheme.customBackgroundColors
        : def.theme.customBackgroundColors,
    },
    lists: Array.isArray(raw.lists) && raw.lists.length > 0 ? raw.lists : def.lists,
    tasks: Array.isArray(raw.tasks) ? raw.tasks : def.tasks,
    customSounds: Array.isArray(raw.customSounds) ? raw.customSounds : def.customSounds,
    habitPresets: Array.isArray(raw.habitPresets) ? raw.habitPresets : def.habitPresets,
    completionEvents: Array.isArray(raw.completionEvents) ? raw.completionEvents : def.completionEvents,
    focus: {
      ...def.focus,
      ...rawFocus,
      portholeTheme: { ...def.focus.portholeTheme, ...(rawFocus.portholeTheme || {}) },
      tags: Array.isArray(rawFocus.tags) ? rawFocus.tags : def.focus.tags,
      startedAtTs: typeof rawFocus.startedAtTs === 'number' ? rawFocus.startedAtTs : null,
      accumulatedSec:
        typeof rawFocus.accumulatedSec === 'number'
          ? rawFocus.accumulatedSec
          : typeof rawFocus.elapsedSeconds === 'number'
          ? rawFocus.elapsedSeconds
          : 0,
    },
    widgets: { ...def.widgets, ...rawWidgets },
  };
}

export function dedupeReminderItems(
  items: AppState['dailyReminder']['items'],
  normalizeTime: (raw: string) => string,
): AppState['dailyReminder']['items'] {
  const seen = new Set<string>();
  const out: AppState['dailyReminder']['items'] = [];
  for (const it of items) {
    const normalizedTime = normalizeTime(it.time || '09:00') || '09:00';
    const text = (it.text || '').trim();
    const key = `${normalizedTime}::${text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...it, time: normalizedTime });
  }
  return out;
}
