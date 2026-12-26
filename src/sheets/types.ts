import { AppState, CustomSoundItem, ImageTransformTheme, RepeatCustom, RepeatMode } from '../core/engine';

export type ActiveSheetType =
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

export interface TaskDraft {
  editingTaskId: string | null;
  title: string;
  desc: string;
  listId: string;
  date: string;
  time: string;
  sound: string;
  repeat: RepeatMode;
  repeatCustom: RepeatCustom;
}

export interface TrimDraft {
  uri: string;
  fileName: string;
  totalDur: number;
  sizeLabel: string;
  sourceType: 'video' | 'audio';
  startSec: number;
  endSec: number;
  name: string;
}

export interface BgDraft extends ImageTransformTheme {
  target: 'page' | 'porthole';
}

export interface SheetCommonProps {
  state: AppState;
  proActive: boolean;
  todayKey: string;
  tr: (key: string) => string;
  updateState: (updater: (prev: AppState) => AppState) => void;
  setActiveSheet: (sheet: ActiveSheetType) => void;
  showToast: (msg: string) => void;
  openWheelModal: (target: 'pomodoro' | 'shortBreak' | 'countdown', title: string, initial: number) => void;
  openDateModal: (initialDate: string, onConfirm: (dateKey: string) => void) => void;
  openTimeModal: (initialTime: string, onConfirm: (hhmm: string) => void) => void;
  openCenterModal: (type: 'exitFocus' | 'timerEnded' | 'checkUpdate' | 'unsubscribe') => void;
  playSoundById: (soundId: string) => void;
}

export function getSheetTitle(
  sheet: Exclude<ActiveSheetType, null>,
  editingTaskId: string | null,
  tr: (key: string) => string,
): string {
  switch (sheet) {
    case 'taskEditor':
      return editingTaskId ? tr('editTaskTitle') : tr('newTaskTitle');
    case 'listSelector':
      return tr('belongingList');
    case 'todoMore':
      return tr('todoMoreTitle');
    case 'batchImport':
      return tr('batchImportTitle');
    case 'habitPresets':
      return tr('habitPresetsTitle');
    case 'heartColor':
      return tr('colorTitle');
    case 'focusSettings':
      return tr('focusSettings');
    case 'focusTags':
      return tr('selectTag');
    case 'focusMusic':
      return tr('musicTitle');
    case 'themeBg':
    case 'bgAdjust':
      return tr('themeBg');
    case 'soundMgr':
      return tr('soundMgmt');
    case 'soundTrim':
      return tr('soundTrimTitle');
    case 'widgets':
      return tr('widgets');
    case 'dailyReminder':
      return tr('dailyReminder');
    case 'language':
      return tr('language');
    case 'localBackup':
      return tr('localBackup');
    case 'feedback':
      return tr('feedback');
    case 'about':
      return tr('about');
    case 'changelog':
      return tr('changelog');
    case 'userAgreement':
      return tr('userAgreement');
    case 'privacyPolicy':
      return tr('privacyPolicy');
    case 'nickname':
      return tr('editNickname');
    case 'auth':
      return tr('accountMgmt');
    case 'paywall':
      return tr('upgradePro');
    default: {
      const _exhaustive: never = sheet;
      return String(_exhaustive);
    }
  }
}

export type SoundListGetter = (sounds: CustomSoundItem[]) => Array<{ id: string; label: string; isCustom?: boolean }>;

export function getListDisplayName(
  list: { id: string; name: string },
  tr: (key: string) => string,
): string {
  if (list.id === 'list-work' && list.name === '工作计划') return tr('listWork');
  if ((list.id === 'list-daily' || list.id === 'list-life') && list.name === '日常陪伴') return tr('listLife');
  if (list.id === 'list-study' && list.name === '学习成长') return tr('listStudy');
  return list.name;
}
