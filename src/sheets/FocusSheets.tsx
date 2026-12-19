import React, { useState } from 'react';
import { Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { pickAudioFileForSound } from '../bridges/nativeModules';
import { CheckIcon, ChevronRightIcon, UploadIcon } from '../components/Icons';
import { sheetStyles as s } from './sheetStyles';
import { SheetCommonProps } from './types';

export const FocusSettingsSheet: React.FC<SheetCommonProps> = ({
  state,
  tr,
  updateState,
  openWheelModal,
}) => {
  const f = state.focus;
  return (
    <View style={s.gap12}>
      <Text style={s.fieldLabel}>{tr('pomodoroSettingsSection')}</Text>
      <View style={s.whiteCard}>
        <TouchableOpacity
          style={s.settingRow}
          onPress={() => openWheelModal('pomodoro', tr('pomoDur'), f.pomodoroMin)}
        >
          <Text style={s.settingLabel}>{tr('pomoDur')}</Text>
          <View style={s.rowCenter}>
            <Text style={s.settingVal}>
              {f.pomodoroMin} {tr('minUnit')}
            </Text>
            <ChevronRightIcon />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.settingRow}
          onPress={() => openWheelModal('shortBreak', tr('shortBreakDur'), f.shortBreakMin)}
        >
          <Text style={s.settingLabel}>{tr('shortBreakDur')}</Text>
          <View style={s.rowCenter}>
            <Text style={s.settingVal}>
              {f.shortBreakMin} {tr('minUnit')}
            </Text>
            <ChevronRightIcon />
          </View>
        </TouchableOpacity>

        <View style={[s.settingRow, s.settingRowLast]}>
          <Text style={s.settingLabel}>{tr('enableLongBreak')}</Text>
          <Switch
            value={f.longBreak}
            trackColor={{ false: '#D8DCD6', true: '#356A5C' }}
            onValueChange={(v) =>
              updateState((p) => ({ ...p, focus: { ...p.focus, longBreak: v } }))
            }
          />
        </View>
      </View>
      <Text style={s.mutedText}>{tr('pomoNote')}</Text>

      <View style={s.whiteCard}>
        <View style={s.settingRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={s.settingLabel}>{tr('vibrate')}</Text>
            <Text style={s.mutedText}>{tr('vibrateNote')}</Text>
          </View>
          <Switch
            value={f.vibrate}
            trackColor={{ false: '#D8DCD6', true: '#356A5C' }}
            onValueChange={(v) =>
              updateState((p) => ({ ...p, focus: { ...p.focus, vibrate: v } }))
            }
          />
        </View>
        <View style={[s.settingRow, s.settingRowLast]}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={s.settingLabel}>{tr('silentRemind')}</Text>
            <Text style={s.mutedText}>{tr('silentNote')}</Text>
          </View>
          <Switch
            value={f.silentRemind}
            trackColor={{ false: '#D8DCD6', true: '#356A5C' }}
            onValueChange={(v) =>
              updateState((p) => ({ ...p, focus: { ...p.focus, silentRemind: v } }))
            }
          />
        </View>
      </View>
    </View>
  );
};

export const FocusTagsSheet: React.FC<SheetCommonProps> = ({
  state,
  tr,
  updateState,
  setActiveSheet,
}) => {
  const [newTag, setNewTag] = useState('');
  return (
    <View style={s.gap12}>
      <View style={s.whiteCard}>
        <TouchableOpacity
          style={s.settingRow}
          onPress={() => {
            updateState((p) => ({ ...p, focus: { ...p.focus, tag: '' } }));
            setActiveSheet(null);
          }}
        >
          <Text style={[s.settingLabel, !state.focus.tag && { fontWeight: '700' }]}>
            {tr('noTag')}
          </Text>
          {!state.focus.tag && <CheckIcon size={16} color="#1A1A1A" />}
        </TouchableOpacity>
        {state.focus.tags.map((tg, idx) => {
          const active = state.focus.tag === tg;
          return (
            <TouchableOpacity
              key={tg}
              style={[s.settingRow, idx === state.focus.tags.length - 1 && s.settingRowLast]}
              onPress={() => {
                updateState((p) => ({ ...p, focus: { ...p.focus, tag: tg } }));
                setActiveSheet(null);
              }}
            >
              <Text style={[s.settingLabel, active && { fontWeight: '700' }]}>{tg}</Text>
              {active && <CheckIcon size={16} color="#1A1A1A" />}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={s.whiteCardPad}>
        <TextInput
          style={s.fieldInput}
          placeholder={tr('focusTagPh')}
          value={newTag}
          onChangeText={setNewTag}
        />
        <TouchableOpacity
          style={s.secondaryBtn}
          onPress={() => {
            const v = newTag.trim();
            if (!v) return;
            updateState((p) => ({
              ...p,
              focus: {
                ...p.focus,
                tags: p.focus.tags.includes(v) ? p.focus.tags : [...p.focus.tags, v],
                tag: v,
              },
            }));
            setNewTag('');
            setActiveSheet(null);
          }}
        >
          <Text style={s.secondaryBtnText}>{tr('addTag')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export const FocusMusicSheet: React.FC<SheetCommonProps> = ({
  state,
  tr,
  updateState,
  setActiveSheet,
  showToast,
}) => {
  const mode = state.focus.musicMode;
  return (
    <View style={s.gap12}>
      <View style={s.whiteCard}>
        {(['mute', 'tick', 'custom'] as const).map((m, idx) => {
          const active = mode === m;
          const label =
            m === 'mute'
              ? tr('musicMute')
              : m === 'tick'
              ? tr('musicTick')
              : `${tr('musicCustom')}${state.focus.customMusicName ? ` · ${state.focus.customMusicName}` : ''}`;
          return (
            <TouchableOpacity
              key={m}
              style={[s.settingRow, idx === 2 && s.settingRowLast]}
              onPress={() => {
                updateState((p) => ({ ...p, focus: { ...p.focus, musicMode: m } }));
                if (m !== 'custom' || state.focus.customMusicUrl) {
                  setActiveSheet(null);
                }
              }}
            >
              <Text style={[s.settingLabel, active && { fontWeight: '700' }]} numberOfLines={1}>
                {label}
              </Text>
              {active && <CheckIcon size={16} color="#1A1A1A" />}
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        style={[s.secondaryBtn, { flexDirection: 'row', gap: 8 }]}
        onPress={async () => {
          const picked = await pickAudioFileForSound();
          if (!picked) return;
          updateState((p) => ({
            ...p,
            focus: {
              ...p.focus,
              musicMode: 'custom',
              customMusicName: picked.fileName,
              customMusicUrl: picked.uri,
            },
          }));
          showToast('✓ ' + picked.fileName);
          setActiveSheet(null);
        }}
      >
        <UploadIcon size={16} color="#1A1A1A" />
        <Text style={s.secondaryBtnText}>{tr('focusUploadMusic')}</Text>
      </TouchableOpacity>
    </View>
  );
};
