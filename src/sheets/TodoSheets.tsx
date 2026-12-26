import React, { useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { canCreateOpenTask, isTaskCompletedOnDate, RepeatMode, RGB } from '../core/engine';
import { t } from '../i18n';

const rgbToCss = (c: RGB) => `rgb(${c.r}, ${c.g}, ${c.b})`;

function normalizeTimeStr(raw: string): string {
  const s = raw.trim();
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
  return s;
}

function hslToRgb(h: number, sat: number, light: number): RGB {
  const s = sat / 100;
  const l = light / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}
import { CheckIcon, ChevronRightIcon, HelpIcon, PlayIcon } from '../components/Icons';
import { HeartIcon } from '../components/HeartIcon';
import { SingleSlider } from '../components/RangeSlider';
import { sheetStyles as s } from './sheetStyles';
import { getListDisplayName, SheetCommonProps, TaskDraft } from './types';

const LIST_DOT_COLORS = ['#E24B4A', '#356A5C', '#4A6FA5', '#D97706', '#8B5CF6', '#EC4899'];

const HEART_GRID_COLORS: RGB[] = [
  { r: 226, g: 75, b: 74 },
  { r: 236, g: 72, b: 153 },
  { r: 249, g: 115, b: 22 },
  { r: 234, g: 179, b: 8 },
  { r: 53, g: 106, b: 92 },
  { r: 59, g: 130, b: 246 },
  { r: 139, g: 92, b: 246 },
  { r: 26, g: 26, b: 26 },
  { r: 244, g: 114, b: 182 },
  { r: 45, g: 212, b: 191 },
  { r: 168, g: 85, b: 247 },
  { r: 120, g: 113, b: 108 },
];

interface TaskEditorProps extends SheetCommonProps {
  draft: TaskDraft;
  setDraft: React.Dispatch<React.SetStateAction<TaskDraft>>;
  onSaveTask: () => void;
  onDeleteTask: (id: string) => void;
  onOpenSoundManager: () => void;
}

export const TaskEditorSheet: React.FC<TaskEditorProps> = ({
  state,
  tr,
  draft,
  setDraft,
  onSaveTask,
  onDeleteTask,
  onOpenSoundManager,
  openDateModal,
  openTimeModal,
  playSoundById,
  showToast,
}) => {
  const [soundDropdownOpen, setSoundDropdownOpen] = useState(false);

  const soundOptions = [
    { id: 'inherit', label: tr('soundFollowList') },
    { id: 'chime', label: tr('soundChime') },
    { id: 'soft', label: tr('soundSoft') },
    { id: 'celebrate', label: tr('soundCelebrate') },
    { id: 'silent', label: tr('soundSilent') },
    ...state.customSounds.map((cs) => ({ id: cs.id, label: cs.name })),
  ];

  const currentSoundLabel =
    soundOptions.find((o) => o.id === draft.sound)?.label || tr('soundFollowList');

  const rawWeekdays = t('weekdays', state.lang);
  const weekdays: string[] = Array.isArray(rawWeekdays)
    ? rawWeekdays
    : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  return (
    <View style={s.gap12}>
      <TextInput
        style={s.titleInput}
        placeholder={tr('taskTitlePh')}
        placeholderTextColor="#9CA3AF"
        value={draft.title}
        onChangeText={(v) => setDraft((p) => ({ ...p, title: v }))}
      />
      <TextInput
        style={s.descInput}
        placeholder={tr('notesPh')}
        placeholderTextColor="#9CA3AF"
        value={draft.desc}
        onChangeText={(v) => setDraft((p) => ({ ...p, desc: v }))}
        multiline
      />

      <Text style={s.fieldLabel}>{tr('belongingList')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {state.lists.map((l) => {
          const active = draft.listId === l.id;
          return (
            <TouchableOpacity
              key={l.id}
              style={[s.pill, active && s.pillActive]}
              onPress={() => setDraft((p) => ({ ...p, listId: l.id }))}
            >
              <Text style={[s.pillText, active && s.pillTextActive]}>
                {getListDisplayName(l, tr)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={s.fieldLabel}>{tr('date')}</Text>
          <TouchableOpacity
            style={[s.fieldInput, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
            onPress={() => {
              Keyboard.dismiss();
              openDateModal(draft.date, (dk) => setDraft((p) => ({ ...p, date: dk })));
            }}
          >
            <Text style={{ fontSize: 14, color: '#1A1A1A', fontVariant: ['tabular-nums'] }}>
              {draft.date || 'YYYY-MM-DD'}
            </Text>
            <Text style={{ fontSize: 12, color: '#818B82' }}>▾</Text>
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={s.fieldLabel}>{tr('timeOpt')}</Text>
          <TouchableOpacity
            style={[s.fieldInput, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
            onPress={() => {
              Keyboard.dismiss();
              openTimeModal(draft.time, (hhmm) => setDraft((p) => ({ ...p, time: hhmm })));
            }}
          >
            <Text style={{ fontSize: 14, color: '#1A1A1A', fontVariant: ['tabular-nums'] }}>
              {draft.time || '--:--'}
            </Text>
            <Text style={{ fontSize: 12, color: '#818B82' }}>▾</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Sound row: label + dropdown + preview + Manage Sounds + ? */}
      <View style={s.gap8}>
        <View style={s.rowBetween}>
          <View style={s.rowCenter}>
            <Text style={s.fieldLabel}>{tr('sound')}</Text>
            <TouchableOpacity hitSlop={8} onPress={() => showToast(tr('soundInfoTip'))}>
              <HelpIcon size={14} color="#818B82" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={onOpenSoundManager}>
            <Text style={{ fontSize: 12, color: '#356A5C', fontWeight: '600' }} numberOfLines={1}>
              {tr('manageSounds')}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={s.rowCenter}>
          <TouchableOpacity
            style={[s.fieldInput, { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
            onPress={() => setSoundDropdownOpen((v) => !v)}
          >
            <Text style={{ fontSize: 14, color: '#1A1A1A' }} numberOfLines={1}>
              {currentSoundLabel}
            </Text>
            <Text style={{ fontSize: 12, color: '#818B82' }}>{soundDropdownOpen ? '▴' : '▾'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={localStyles.previewBtn}
            onPress={() => playSoundById(draft.sound)}
          >
            <PlayIcon size={14} color="#1A1A1A" />
          </TouchableOpacity>
        </View>

        {soundDropdownOpen && (
          <View style={s.whiteCard}>
            {soundOptions.map((opt, idx) => {
              const sel = draft.sound === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[s.settingRow, idx === soundOptions.length - 1 && s.settingRowLast]}
                  onPress={() => {
                    setDraft((p) => ({ ...p, sound: opt.id }));
                    setSoundDropdownOpen(false);
                    playSoundById(opt.id);
                  }}
                >
                  <Text style={[s.settingLabel, sel && { fontWeight: '700' }]}>{opt.label}</Text>
                  {sel && <CheckIcon size={15} color="#1A1A1A" />}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      {/* Repeat */}
      <Text style={s.fieldLabel}>{tr('repeat')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['none', 'daily', 'weekdays', 'weekends', 'custom'] as RepeatMode[]).map((rm) => {
          const active = draft.repeat === rm;
          const label =
            rm === 'none'
              ? tr('noRepeat')
              : rm === 'daily'
              ? tr('daily')
              : rm === 'weekdays'
              ? tr('weekdaysOnly')
              : rm === 'weekends'
              ? tr('weekendsOnly')
              : tr('customRepeat');
          return (
            <TouchableOpacity
              key={rm}
              style={[s.pill, active && s.pillActive]}
              onPress={() => setDraft((p) => ({ ...p, repeat: rm }))}
            >
              <Text style={[s.pillText, active && s.pillTextActive]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {draft.repeat === 'custom' && (
        <View style={s.whiteCardPad}>
          <View style={s.rowCenter}>
            {(['weekly', 'monthly'] as const).map((ct) => {
              const active = draft.repeatCustom.type === ct;
              return (
                <TouchableOpacity
                  key={ct}
                  style={[s.pill, active && s.pillActive]}
                  onPress={() =>
                    setDraft((p) => ({ ...p, repeatCustom: { ...p.repeatCustom, type: ct } }))
                  }
                >
                  <Text style={[s.pillText, active && s.pillTextActive]}>
                    {ct === 'weekly' ? tr('byWeek') : tr('byMonth')}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {draft.repeatCustom.type === 'weekly' ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
              {weekdays.map((wd, idx) => {
                const days = draft.repeatCustom.weekdays || [0];
                const active = days.includes(idx);
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[localStyles.wdBtn, active && localStyles.wdBtnActive]}
                    onPress={() => {
                      const next = active
                        ? days.filter((d) => d !== idx)
                        : [...days, idx].sort((a, b) => a - b);
                      setDraft((p) => ({
                        ...p,
                        repeatCustom: { ...p.repeatCustom, weekdays: next.length ? next : [idx] },
                      }));
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: active ? '#FFF' : '#5F5E5A' }}>
                      {wd}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <SingleSlider
              label={`${tr('monthDayPrefix')}${draft.repeatCustom.monthDay || 1}${tr('monthDaySuffix')}`}
              min={1}
              max={31}
              step={1}
              value={draft.repeatCustom.monthDay || 1}
              onChange={(v) =>
                setDraft((p) => ({ ...p, repeatCustom: { ...p.repeatCustom, monthDay: v } }))
              }
            />
          )}
        </View>
      )}

      {/* Action buttons */}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
        {draft.editingTaskId && (
          <TouchableOpacity
            style={s.dangerBtn}
            onPress={() => onDeleteTask(draft.editingTaskId!)}
          >
            <Text style={s.dangerBtnText}>{tr('delete')}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[s.primaryBtn, { flex: 1 }]}
          onPress={() => {
            Keyboard.dismiss();
            onSaveTask();
          }}
        >
          <Text style={s.primaryBtnText}>{tr('saveTaskBtn')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export const ListSelectorSheet: React.FC<SheetCommonProps> = ({
  state,
  tr,
  updateState,
  setActiveSheet,
  showToast,
}) => {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [dotColor, setDotColor] = useState(LIST_DOT_COLORS[0]);

  return (
    <View style={s.gap12}>
      <View style={s.whiteCard}>
        <TouchableOpacity
          style={s.settingRow}
          onPress={() => {
            updateState((p) => ({ ...p, selectedListId: 'all' }));
            setActiveSheet(null);
          }}
        >
          <Text style={[s.settingLabel, state.selectedListId === 'all' && { fontWeight: '700' }]}>
            {tr('allLists')}
          </Text>
          {state.selectedListId === 'all' && <CheckIcon size={16} color="#1A1A1A" />}
        </TouchableOpacity>
        {state.lists.map((l, idx) => {
          const active = state.selectedListId === l.id;
          return (
            <TouchableOpacity
              key={l.id}
              style={[s.settingRow, idx === state.lists.length - 1 && s.settingRowLast]}
              onPress={() => {
                updateState((p) => ({ ...p, selectedListId: l.id }));
                setActiveSheet(null);
              }}
            >
              <View style={s.rowCenter}>
                <View style={[s.dot, { backgroundColor: l.color }]} />
                <Text style={[s.settingLabel, active && { fontWeight: '700' }]}>
                  {getListDisplayName(l, tr)}
                </Text>
              </View>
              {active && <CheckIcon size={16} color="#1A1A1A" />}
            </TouchableOpacity>
          );
        })}
      </View>

      {!adding ? (
        <TouchableOpacity style={s.secondaryBtn} onPress={() => setAdding(true)}>
          <Text style={s.secondaryBtnText}>{tr('addCustomList')}</Text>
        </TouchableOpacity>
      ) : (
        <View style={s.whiteCardPad}>
          <TextInput
            style={s.fieldInput}
            placeholder={tr('listNamePh')}
            value={name}
            onChangeText={setName}
            autoFocus
          />
          <View style={s.rowCenter}>
            {LIST_DOT_COLORS.map((c) => (
              <TouchableOpacity
                key={c}
                style={[
                  localStyles.colorSwatchSm,
                  { backgroundColor: c },
                  dotColor === c && localStyles.colorSwatchActive,
                ]}
                onPress={() => setDotColor(c)}
              />
            ))}
          </View>
          <TouchableOpacity
            style={s.primaryBtn}
            onPress={() => {
              const trimmed = name.trim();
              if (!trimmed) return;
              const newId = 'list-' + Date.now();
              updateState((p) => ({
                ...p,
                lists: [...p.lists, { id: newId, name: trimmed, color: dotColor, sound: 'chime' }],
                selectedListId: newId,
              }));
              showToast(tr('listCreatedToast'));
              setActiveSheet(null);
            }}
          >
            <Text style={s.primaryBtnText}>{tr('createListBtn')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export const TodoMoreSheet: React.FC<SheetCommonProps> = ({
  todayKey,
  tr,
  updateState,
  setActiveSheet,
  showToast,
}) => (
  <View style={s.whiteCard}>
    <TouchableOpacity style={s.settingRow} onPress={() => setActiveSheet('batchImport')}>
      <Text style={s.settingLabel}>{tr('batchImportTitle')}</Text>
      <ChevronRightIcon />
    </TouchableOpacity>
    <TouchableOpacity style={s.settingRow} onPress={() => setActiveSheet('habitPresets')}>
      <Text style={s.settingLabel}>{tr('habitPresetsTitle')}</Text>
      <ChevronRightIcon />
    </TouchableOpacity>
    <TouchableOpacity
      style={[s.settingRow, s.settingRowLast]}
      onPress={() => {
        updateState((p) => {
          const nextTasks = p.tasks
            .filter((tk) => !(tk.status === 'completed' && (!tk.repeat || tk.repeat === 'none')))
            .map((tk) => {
              if (tk.repeat && tk.repeat !== 'none' && isTaskCompletedOnDate(p, tk, todayKey)) {
                const prevEx = tk.excludedDates || [];
                return prevEx.includes(todayKey)
                  ? tk
                  : { ...tk, excludedDates: [...prevEx, todayKey] };
              }
              return tk;
            });
          const keptIds = new Set(nextTasks.map((tk) => tk.id));
          return {
            ...p,
            tasks: nextTasks,
            completionEvents: p.completionEvents.filter((ev) => keptIds.has(ev.taskId)),
          };
        });
        setActiveSheet(null);
        showToast(tr('clearedCompletedToast'));
      }}
    >
      <Text style={[s.settingLabel, { color: '#E24B4A' }]}>{tr('clearCompletedBtn')}</Text>
      <ChevronRightIcon color="#E24B4A" />
    </TouchableOpacity>
  </View>
);

export const BatchImportSheet: React.FC<SheetCommonProps> = ({
  state,
  todayKey,
  tr,
  updateState,
  setActiveSheet,
  showToast,
}) => {
  const [text, setText] = useState('');
  return (
    <View style={s.gap12}>
      <TextInput
        style={s.multilineInput}
        placeholder={tr('batchImportPh')}
        multiline
        value={text}
        onChangeText={setText}
        autoFocus
      />
      <TouchableOpacity
        style={s.primaryBtn}
        onPress={() => {
          const lines = text
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
          if (!lines.length) return;
          if (!canCreateOpenTask(state, lines.length)) {
            showToast(tr('limitReachedToast'));
            setActiveSheet('paywall');
            return;
          }
          const targetList = state.selectedListId === 'all' ? state.lists[0]?.id || 'list-work' : state.selectedListId;
          updateState((p) => ({
            ...p,
            tasks: [
              ...lines.map((title, idx) => ({
                id: `t-${Date.now()}-${idx}`,
                listId: targetList,
                title,
                desc: '',
                dueDate: todayKey,
                dueTime: null,
                repeat: 'none' as const,
                status: 'open' as const,
                sound: 'inherit',
                streak: 0,
                subtasks: [],
              })),
              ...p.tasks,
            ],
          }));
          showToast(tr('batchImportDoneToast'));
          setActiveSheet(null);
        }}
      >
        <Text style={s.primaryBtnText}>{tr('batchImportBtn')}</Text>
      </TouchableOpacity>
    </View>
  );
};

export const HabitPresetsSheet: React.FC<SheetCommonProps> = ({
  state,
  todayKey,
  tr,
  updateState,
  setActiveSheet,
  showToast,
}) => {
  const [customHabit, setCustomHabit] = useState('');

  const addTaskFromPreset = (title: string) => {
    if (!canCreateOpenTask(state, 1)) {
      showToast(tr('limitReachedToast'));
      setActiveSheet('paywall');
      return;
    }
    updateState((p) => ({
      ...p,
      tasks: [
        {
          id: 't-' + Date.now(),
          listId: p.lists[1]?.id || p.lists[0]?.id || 'list-life',
          title,
          desc: '',
          dueDate: todayKey,
          dueTime: null,
          repeat: 'daily',
          status: 'open',
          sound: 'inherit',
          streak: 0,
          subtasks: [],
        },
        ...p.tasks,
      ],
    }));
    showToast('✓ ' + title);
    setActiveSheet(null);
  };

  return (
    <View style={s.gap12}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {state.habitPresets.map((hp) => (
          <TouchableOpacity key={hp} style={s.pill} onPress={() => addTaskFromPreset(hp)}>
            <Text style={s.pillText}>+ {hp}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={s.whiteCardPad}>
        <TextInput
          style={s.fieldInput}
          placeholder={tr('newHabitPh')}
          value={customHabit}
          onChangeText={setCustomHabit}
        />
        <TouchableOpacity
          style={s.secondaryBtn}
          onPress={() => {
            const v = customHabit.trim();
            if (!v) return;
            updateState((p) => ({
              ...p,
              habitPresets: p.habitPresets.includes(v) ? p.habitPresets : [...p.habitPresets, v],
            }));
            setCustomHabit('');
          }}
        >
          <Text style={s.secondaryBtnText}>{tr('addCustomHabitBtn')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export const HeartColorSheet: React.FC<SheetCommonProps> = ({ state, tr, updateState }) => {
  const heart = state.theme.heart;
  const [pickerTab, setPickerTab] = useState<'grid' | 'spectrum' | 'sliders'>('grid');
  const [gradStop, setGradStop] = useState<'from' | 'to'>('from');
  const [hue, setHue] = useState(0);
  const [lightness, setLightness] = useState(55);

  const activeRgb: RGB =
    heart.mode === 'solid' ? heart.solid : gradStop === 'from' ? heart.from : heart.to;

  const applyRgb = (rgb: RGB, recordRecent: boolean) => {
    updateState((p) => {
      const nextHeart =
        p.theme.heart.mode === 'solid'
          ? { ...p.theme.heart, solid: rgb }
          : gradStop === 'from'
          ? { ...p.theme.heart, from: rgb }
          : { ...p.theme.heart, to: rgb };
      const exists = p.theme.recentColors.some((c) => c.r === rgb.r && c.g === rgb.g && c.b === rgb.b);
      return {
        ...p,
        theme: {
          ...p.theme,
          heart: nextHeart,
          recentColors:
            recordRecent && !exists
              ? [rgb, ...p.theme.recentColors].slice(0, 8)
              : p.theme.recentColors,
        },
      };
    });
  };

  const swatchRows: RGB[][] = [
    HEART_GRID_COLORS.slice(0, 4),
    HEART_GRID_COLORS.slice(4, 8),
    HEART_GRID_COLORS.slice(8, 12),
  ];

  return (
    <View style={s.gap12}>
      <View style={{ alignItems: 'center', paddingVertical: 6 }}>
        <HeartIcon heart={heart} size={46} />
      </View>

      <View style={s.rowCenter}>
        {(['solid', 'gradient'] as const).map((m) => (
          <TouchableOpacity
            key={m}
            style={[s.pill, { flex: 1, alignItems: 'center' }, heart.mode === m && s.pillActive]}
            onPress={() =>
              updateState((p) => ({ ...p, theme: { ...p.theme, heart: { ...p.theme.heart, mode: m } } }))
            }
          >
            <Text style={[s.pillText, heart.mode === m && s.pillTextActive]}>
              {m === 'solid' ? tr('solidMode') : tr('gradMode')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {heart.mode === 'gradient' && (
        <View style={s.whiteCardPad}>
          <View style={s.rowBetween}>
            <TouchableOpacity
              style={[s.pill, gradStop === 'from' && s.pillActive]}
              onPress={() => setGradStop('from')}
            >
              <Text style={[s.pillText, gradStop === 'from' && s.pillTextActive]}>A</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.pill, gradStop === 'to' && s.pillActive]}
              onPress={() => setGradStop('to')}
            >
              <Text style={[s.pillText, gradStop === 'to' && s.pillTextActive]}>B</Text>
            </TouchableOpacity>
            {([45, 90, 135, 180] as const).map((ang) => (
              <TouchableOpacity
                key={ang}
                style={[s.pill, heart.angle === ang && s.pillActive]}
                onPress={() =>
                  updateState((p) => ({
                    ...p,
                    theme: { ...p.theme, heart: { ...p.theme.heart, angle: ang } },
                  }))
                }
              >
                <Text style={[s.pillText, heart.angle === ang && s.pillTextActive]}>{ang}°</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      <View style={s.rowCenter}>
        {(['grid', 'spectrum', 'sliders'] as const).map((tb) => (
          <TouchableOpacity
            key={tb}
            style={[s.pill, pickerTab === tb && s.pillActive]}
            onPress={() => setPickerTab(tb)}
          >
            <Text style={[s.pillText, pickerTab === tb && s.pillTextActive]}>
              {tb === 'grid' ? tr('grid') : tb === 'spectrum' ? tr('spectrum') : tr('sliders')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {pickerTab === 'grid' ? (
        <View style={s.gap10}>
          {swatchRows.map((row, rIdx) => (
            <View key={rIdx} style={localStyles.swatchRow}>
              {row.map((c, cIdx) => (
                <TouchableOpacity
                  key={cIdx}
                  style={[
                    localStyles.swatchBox,
                    { backgroundColor: rgbToCss(c) },
                    activeRgb.r === c.r && activeRgb.g === c.g && activeRgb.b === c.b && localStyles.colorSwatchActive,
                  ]}
                  onPress={() => applyRgb(c, true)}
                />
              ))}
            </View>
          ))}
        </View>
      ) : pickerTab === 'spectrum' ? (
        <View style={s.whiteCardPad}>
          <View style={localStyles.spectrumStrip}>
            {[0, 30, 60, 100, 140, 180, 210, 250, 290, 330].map((hVal) => (
              <TouchableOpacity
                key={hVal}
                style={[localStyles.spectrumCell, { backgroundColor: rgbToCss(hslToRgb(hVal, 82, lightness)) }]}
                onPress={() => {
                  setHue(hVal);
                  applyRgb(hslToRgb(hVal, 82, lightness), true);
                }}
              />
            ))}
          </View>
          <SingleSlider
            label={tr('hueLabel')}
            valueText={`${hue}°`}
            min={0}
            max={359}
            value={hue}
            trackFillColor={rgbToCss(hslToRgb(hue, 82, lightness))}
            onChange={(hVal) => {
              setHue(hVal);
              applyRgb(hslToRgb(hVal, 82, lightness), false);
            }}
            onChangeEnd={(hVal) => applyRgb(hslToRgb(hVal, 82, lightness), true)}
          />
          <SingleSlider
            label={tr('lightnessLabel')}
            valueText={`${lightness}%`}
            min={20}
            max={85}
            value={lightness}
            trackFillColor={rgbToCss(hslToRgb(hue, 82, lightness))}
            onChange={(lVal) => {
              setLightness(lVal);
              applyRgb(hslToRgb(hue, 82, lVal), false);
            }}
            onChangeEnd={(lVal) => applyRgb(hslToRgb(hue, 82, lVal), true)}
          />
        </View>
      ) : (
        <View style={s.whiteCardPad}>
          <SingleSlider
            label="R"
            min={0}
            max={255}
            value={activeRgb.r}
            trackFillColor="#E24B4A"
            onChange={(r) => applyRgb({ ...activeRgb, r }, false)}
            onChangeEnd={(r) => applyRgb({ ...activeRgb, r }, true)}
          />
          <SingleSlider
            label="G"
            min={0}
            max={255}
            value={activeRgb.g}
            trackFillColor="#356A5C"
            onChange={(g) => applyRgb({ ...activeRgb, g }, false)}
            onChangeEnd={(g) => applyRgb({ ...activeRgb, g }, true)}
          />
          <SingleSlider
            label="B"
            min={0}
            max={255}
            value={activeRgb.b}
            trackFillColor="#3B82F6"
            onChange={(b) => applyRgb({ ...activeRgb, b }, false)}
            onChangeEnd={(b) => applyRgb({ ...activeRgb, b }, true)}
          />
        </View>
      )}

      {state.theme.recentColors.length > 0 && (
        <View style={s.gap8}>
          <Text style={s.fieldLabel}>{tr('recentColorsLabel')}</Text>
          <View style={s.rowCenter}>
            {state.theme.recentColors.map((c, idx) => (
              <TouchableOpacity
                key={idx}
                style={[localStyles.colorSwatchSm, { backgroundColor: rgbToCss(c) }]}
                onPress={() => applyRgb(c, false)}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

const localStyles = StyleSheet.create({
  previewBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wdBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EAECE8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wdBtnActive: {
    backgroundColor: '#1A1A1A',
  },
  colorSwatchSm: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  colorSwatchActive: {
    borderWidth: 2.5,
    borderColor: '#1A1A1A',
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 10,
  },
  swatchBox: {
    flex: 1,
    height: 44,
    borderRadius: 12,
  },
  spectrumStrip: {
    flexDirection: 'row',
    height: 36,
    borderRadius: 12,
    overflow: 'hidden',
  },
  spectrumCell: {
    flex: 1,
    height: 36,
  },
});
