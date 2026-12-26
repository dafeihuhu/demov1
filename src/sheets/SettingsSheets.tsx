import React, { useEffect, useState } from 'react';
import { Image, Keyboard, Linking, Platform, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppState,
  createDefaultState,
  dedupeReminderItems,
  doesTaskOccurOnDate,
  isTaskCompletedOnDate,
  mergeHydratedState,
  STORE_PRICES,
} from '../core/engine';
import { activateProSubscription, normalizeTimeString, requestPinAndroidWidget, saveWidgetBackgroundImage } from '../bridges/nativeModules';
import { LANGUAGE_OPTIONS } from '../i18n';
import { CheckIcon, ChevronRightIcon, TrashIcon, UploadIcon } from '../components/Icons';
import { HeartIcon } from '../components/HeartIcon';
import { sheetStyles as s } from './sheetStyles';
import { SheetCommonProps } from './types';

const BACKUP_SNAPSHOT_KEY = '@demov1_preview_backup_snapshot_v1';

const WIDGET_COLORS = ['#FFFFFF', '#F4F1EA', '#EBF3EF', '#EEF2F8', '#F9EFF2', '#F5F0FA', '#1A1A1A'];

export const NicknameSheet: React.FC<SheetCommonProps> = ({
  state,
  tr,
  updateState,
  setActiveSheet,
  showToast,
}) => {
  const [val, setVal] = useState(state.nickname);
  return (
    <View style={s.gap12}>
      <TextInput
        style={s.fieldInput}
        placeholder={tr('nickPh')}
        value={val}
        onChangeText={setVal}
        autoFocus
      />
      <TouchableOpacity
        style={s.primaryBtn}
        onPress={() => {
          updateState((p) => ({ ...p, nickname: val.trim() || tr('defaultNickname') }));
          showToast(tr('nickSavedToast'));
          setActiveSheet(null);
        }}
      >
        <Text style={s.primaryBtnText}>{tr('save')}</Text>
      </TouchableOpacity>
    </View>
  );
};

export const AuthSheet: React.FC<SheetCommonProps> = ({
  state,
  tr,
  updateState,
  setActiveSheet,
  showToast,
}) => {
  const [identifier, setIdentifier] = useState(state.auth.identifier || '');
  const loggedIn = state.auth.mode === 'authenticated' && !!state.auth.identifier;

  return (
    <View style={s.gap12}>
      {loggedIn ? (
        <View style={s.whiteCardPad}>
          <Text style={s.settingLabel}>
            {tr('authLoggedInPrefix')}
            {state.auth.identifier}
          </Text>
          <TouchableOpacity
            style={s.dangerBtn}
            onPress={() => {
              updateState((p) => ({ ...p, auth: { mode: 'guest', identifier: null } }));
              showToast(tr('authLoggedOutToast'));
              setActiveSheet(null);
            }}
          >
            <Text style={s.dangerBtnText}>{tr('logoutBtn')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={s.gap12}>
          <Text style={s.mutedText}>{tr('authGuestHint')}</Text>
          <TextInput
            style={s.fieldInput}
            placeholder={tr('authPh')}
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={s.primaryBtn}
            onPress={() => {
              const v = identifier.trim();
              if (!v) return;
              updateState((p) => ({ ...p, auth: { mode: 'authenticated', identifier: v } }));
              showToast(tr('authLoggedInToast'));
              setActiveSheet(null);
            }}
          >
            <Text style={s.primaryBtnText}>{tr('authLoginBtn')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export const PaywallSheet: React.FC<SheetCommonProps> = ({
  state,
  proActive,
  tr,
  updateState,
  setActiveSheet,
  showToast,
  openCenterModal,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'annual' | 'lifetime' | 'monthly'>('annual');
  const prices = STORE_PRICES[state.regionMode];
  const autoRenewNotice =
    Platform.OS === 'android' ? tr('autoRenewNoticeAndroid') : tr('autoRenewNoticeIos');

  const isTrial = state.entitlement.tier === 'trial' && proActive;
  const isFullPro = state.entitlement.tier === 'pro' && proActive;

  return (
    <View style={s.gap12}>
      {proActive && (
        <View style={s.whiteCardPad}>
          <Text style={[s.settingLabel, { fontWeight: '700' }]}>
            {isTrial ? tr('trialActiveStatus') : tr('proActiveStatus')}
          </Text>
          <TouchableOpacity
            style={s.dangerBtn}
            onPress={() => {
              updateState((p) => ({
                ...p,
                entitlement: { ...p.entitlement, trialCancelled: true },
              }));
              setActiveSheet(null);
              openCenterModal('unsubscribe');
            }}
          >
            <Text style={s.dangerBtnText}>{tr('unsubscribeBtn')}</Text>
          </TouchableOpacity>
        </View>
      )}

      <Text style={{ fontSize: 13, color: '#1A1A1A', fontWeight: '600', lineHeight: 20 }}>
        {tr('paywallPerks')}
      </Text>
      <Text style={s.mutedText}>{autoRenewNotice}</Text>

      {(['annual', 'lifetime', 'monthly'] as const).map((pl) => {
        const sel = selectedPlan === pl;
        const info = prices[pl];
        const subtitle =
          pl === 'annual'
            ? `${tr('freeTrialTag')}${tr('freeTrialNoCharge')} → ${prices.annual.price}${tr('perYear')}`
            : pl === 'lifetime'
            ? tr('oneTimePurchase')
            : tr('perMonth');

        return (
          <TouchableOpacity
            key={pl}
            style={[s.planCard, sel && s.planCardSelected]}
            onPress={() => setSelectedPlan(pl)}
          >
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: '#1A1A1A' }}>
                {pl === 'annual'
                  ? tr('annualPlan')
                  : pl === 'lifetime'
                  ? tr('lifetimePlan')
                  : tr('monthlyPlan')}
              </Text>
              <Text style={s.mutedText}>{subtitle}</Text>
            </View>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#1A1A1A' }}>{info.price}</Text>
          </TouchableOpacity>
        );
      })}

      <TouchableOpacity
        style={[s.primaryBtn, isFullPro && { opacity: 0.55 }]}
        disabled={isFullPro}
        onPress={() => {
          const willStartTrial = selectedPlan === 'annual' && !state.entitlement.trialUsed;
          updateState((p) => activateProSubscription(p, selectedPlan));
          setActiveSheet(null);
          showToast(willStartTrial ? tr('trialUnlockedToast') : tr('proUnlockedToast'));
        }}
      >
        <Text style={s.primaryBtnText}>
          {isFullPro
            ? tr('alreadyProBtn')
            : selectedPlan === 'annual' && !state.entitlement.trialUsed
            ? tr('startFreeTrial')
            : tr('upgradePro')}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export const WidgetsSheet: React.FC<SheetCommonProps> = ({
  state,
  proActive,
  todayKey,
  tr,
  updateState,
  setActiveSheet,
  showToast,
}) => {
  const surface = Platform.OS === 'android' ? 'desktop' : state.widgets.lastTab;
  const size = state.widgets.desktopSize;
  const kind = state.widgets.desktopKind;
  const bgColor = state.widgets.desktopBg || WIDGET_COLORS[0];
  const bgMode = state.widgets.desktopBgMode || 'color';
  const bgImage = state.widgets.desktopBgImage || null;
  const hasPhotoBg = bgMode === 'image' && Boolean(bgImage);
  const isDark = !hasPhotoBg && bgColor === '#1A1A1A';
  const todayTasks = state.tasks.filter((tk) => doesTaskOccurOnDate(tk, todayKey, todayKey));
  const todayOpenCount = todayTasks.filter((tk) => !isTaskCompletedOnDate(state, tk, todayKey)).length;

  const setWidgetField = (patch: Partial<AppState['widgets']>) =>
    updateState((p) => ({ ...p, widgets: { ...p.widgets, ...patch } }));

  const pickWidgetBgImage = async () => {
    if (!proActive) {
      setActiveSheet('paywall');
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (res.canceled || !res.assets?.[0]?.uri) return;
    const saved = await saveWidgetBackgroundImage(res.assets[0].uri);
    if (saved) {
      setWidgetField({ desktopBgMode: 'image', desktopBgImage: saved });
      showToast(tr('bgSavedToast'));
    }
  };

  return (
    <View style={s.gap12}>
      {Platform.OS === 'ios' && (
        <View style={s.rowCenter}>
          {(['desktop', 'lock'] as const).map((sf) => (
            <TouchableOpacity
              key={sf}
              style={[s.pill, { flex: 1, alignItems: 'center' }, surface === sf && s.pillActive]}
              onPress={() => setWidgetField({ lastTab: sf })}
            >
              <Text style={[s.pillText, surface === sf && s.pillTextActive]}>
                {sf === 'desktop' ? tr('desktop') : tr('lockScreen')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {surface === 'desktop' ? (
        <View style={s.gap12}>
          <View style={s.rowCenter}>
            {(['small', 'medium', 'large'] as const).map((sz) => (
              <TouchableOpacity
                key={sz}
                style={[s.pill, size === sz && s.pillActive]}
                onPress={() => setWidgetField({ desktopSize: sz })}
              >
                <Text style={[s.pillText, size === sz && s.pillTextActive]}>
                  {sz === 'small' ? tr('widgetSmall') : sz === 'medium' ? tr('widgetMedium') : tr('widgetLarge')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={s.rowCenter}>
            {(['habits', 'focus'] as const).map((m) => (
              <TouchableOpacity
                key={m}
                style={[s.pill, kind === m && s.pillActive]}
                onPress={() => setWidgetField({ desktopKind: m })}
              >
                <Text style={[s.pillText, kind === m && s.pillTextActive]}>
                  {m === 'habits' ? tr('widgetTodoMode') : tr('widgetFocusMode')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Live Desktop Widget Card Preview */}
          <View style={{ alignItems: 'center', paddingVertical: 6 }}>
            <View
              style={[
                localStyles.widgetCard,
                {
                  backgroundColor: bgColor,
                  width: size === 'small' ? 148 : 280,
                  minHeight: size === 'large' ? 220 : 136,
                  overflow: 'hidden',
                },
              ]}
            >
              {hasPhotoBg && bgImage && (
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Image source={{ uri: bgImage }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.45)' }]} />
                </View>
              )}
              <View style={s.rowBetween}>
                <View style={s.rowCenter}>
                  <HeartIcon heart={state.theme.heart} size={16} />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: isDark ? '#FFF' : '#1A1A1A' }}>
                    {kind === 'habits' ? tr('tabTodo') : tr('tabFocus')}
                  </Text>
                </View>
                <Text style={{ fontSize: 11, color: isDark ? '#A3A3A3' : '#5F5E5A' }}>demov1</Text>
              </View>

              {kind === 'habits' ? (
                <View style={{ gap: 6, marginTop: 8 }}>
                  {todayTasks.slice(0, size === 'large' ? 5 : 3).map((tk) => {
                    const done = isTaskCompletedOnDate(state, tk, todayKey);
                    return (
                      <Text
                        key={tk.id}
                        style={{
                          fontSize: 13,
                          color: done ? '#818B82' : isDark ? '#EAEAEA' : '#1A1A1A',
                          fontWeight: '500',
                        }}
                        numberOfLines={1}
                      >
                        {done ? '✓' : '○'} {tk.title}
                      </Text>
                    );
                  })}
                  {todayTasks.length === 0 && (
                    <Text style={{ fontSize: 12, color: '#5F5E5A' }}>{tr('noTasks')}</Text>
                  )}
                </View>
              ) : (
                <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1, paddingVertical: 12 }}>
                  <Text style={{ fontSize: 32, fontWeight: '700', color: isDark ? '#FFF' : '#1A1A1A' }}>
                    {String(state.focus.pomodoroMin).padStart(2, '0')}:00
                  </Text>
                  <Text style={{ fontSize: 12, color: isDark ? '#A3A3A3' : '#5F5E5A' }}>
                    {tr('todayShort')} {state.focus.todayFocusMin}
                    {tr('minUnit')}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <Text style={s.fieldLabel}>{tr('widgetThemeColor')}</Text>
          <View style={s.rowCenter}>
            {WIDGET_COLORS.map((c) => (
              <TouchableOpacity
                key={c}
                style={[
                  localStyles.colorDot,
                  { backgroundColor: c },
                  !hasPhotoBg && bgColor === c && { borderWidth: 2.5, borderColor: '#356A5C' },
                ]}
                onPress={() => setWidgetField({ desktopBgMode: 'color', desktopBg: c })}
              />
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              style={[s.secondaryBtn, { flex: 1, flexDirection: 'row', gap: 6 }]}
              onPress={pickWidgetBgImage}
            >
              <UploadIcon size={15} color="#1A1A1A" />
              <Text style={s.secondaryBtnText} numberOfLines={1}>
                {tr('widgetBgImageBtn')}
              </Text>
            </TouchableOpacity>
            {hasPhotoBg && (
              <TouchableOpacity
                style={s.secondaryBtn}
                onPress={() => {
                  setWidgetField({ desktopBgMode: 'color', desktopBgImage: null });
                  showToast(tr('bgResetToast'));
                }}
              >
                <Text style={[s.secondaryBtnText, { color: '#E24B4A' }]}>
                  {tr('widgetClearBgBtn')}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {Platform.OS === 'android' ? (
            <TouchableOpacity
              style={s.primaryBtn}
              onPress={async () => {
                if (!proActive) {
                  setActiveSheet('paywall');
                  return;
                }
                const pinned = await requestPinAndroidWidget();
                showToast(pinned ? tr('widgetPinSentToast') : tr('widgetPinUnsupportedToast'));
              }}
            >
              <Text style={s.primaryBtnText}>{tr('addWidgetToHome')}</Text>
            </TouchableOpacity>
          ) : (
            <Text style={[s.mutedText, { textAlign: 'center' }]}>
              {tr('widgetPinUnsupportedToast')}
            </Text>
          )}
        </View>
      ) : (
        <View style={localStyles.lockPreview}>
          <Text style={{ fontSize: 38, fontWeight: '700', color: '#FFFFFF' }}>09:41</Text>
          <View style={localStyles.lockPill}>
            <HeartIcon heart={state.theme.heart} size={14} />
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600' }}>
              {tr('todayShort')} {state.focus.todayFocusMin}
              {tr('minUnit')} · {todayOpenCount} {tr('tabTodo')}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
};

const DEFAULT_REMINDER_SLOTS = [
  '20:00',
  '21:00',
  '08:00',
  '12:00',
  '18:00',
  '09:00',
  '10:00',
  '14:00',
  '16:00',
  '22:00',
];

export const DailyReminderSheet: React.FC<SheetCommonProps> = ({
  state,
  tr,
  updateState,
  showToast,
}) => {
  const normalizeAndDedupe = () => {
    updateState((p) => {
      const cleaned = dedupeReminderItems(p.dailyReminder.items, normalizeTimeString);
      const prev = p.dailyReminder.items;
      const unchanged =
        cleaned.length === prev.length &&
        cleaned.every(
          (it, idx) =>
            it.id === prev[idx].id && it.time === prev[idx].time && it.text === prev[idx].text,
        );
      if (unchanged) return p;
      return {
        ...p,
        dailyReminder: {
          ...p.dailyReminder,
          items: cleaned,
        },
      };
    });
  };

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => {
      normalizeAndDedupe();
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={s.gap12}>
      <View style={s.whiteCard}>
        <View style={[s.settingRow, s.settingRowLast]}>
          <Text style={s.settingLabel}>{tr('dailyReminder')}</Text>
          <Switch
            value={state.dailyReminder.enabled}
            trackColor={{ false: '#D8DCD6', true: '#356A5C' }}
            onValueChange={(val) => {
              updateState((p) => ({
                ...p,
                dailyReminder: {
                  ...p.dailyReminder,
                  enabled: val,
                  items: dedupeReminderItems(p.dailyReminder.items, normalizeTimeString),
                },
              }));
              if (val) showToast(tr('reminderEnabledToast'));
            }}
          />
        </View>
      </View>

      <View style={s.whiteCard}>
        {state.dailyReminder.items.map((item) => (
          <View key={item.id} style={s.settingRow}>
            <TextInput
              style={{ flex: 1, fontSize: 14, color: '#1A1A1A', paddingRight: 8 }}
              value={item.text}
              onChangeText={(txt) =>
                updateState((p) => ({
                  ...p,
                  dailyReminder: {
                    ...p.dailyReminder,
                    items: p.dailyReminder.items.map((it) =>
                      it.id === item.id ? { ...it, text: txt } : it,
                    ),
                  },
                }))
              }
              onBlur={normalizeAndDedupe}
            />
            <TextInput
              style={localStyles.timeInput}
              value={item.time}
              placeholder="09:00"
              returnKeyType="done"
              onChangeText={(tm) =>
                updateState((p) => ({
                  ...p,
                  dailyReminder: {
                    ...p.dailyReminder,
                    items: p.dailyReminder.items.map((it) =>
                      it.id === item.id ? { ...it, time: tm } : it,
                    ),
                  },
                }))
              }
              onBlur={normalizeAndDedupe}
              onSubmitEditing={() => {
                Keyboard.dismiss();
                normalizeAndDedupe();
              }}
            />
            <TouchableOpacity
              hitSlop={8}
              style={{ marginLeft: 8 }}
              onPress={() =>
                updateState((p) => ({
                  ...p,
                  dailyReminder: {
                    ...p.dailyReminder,
                    items: p.dailyReminder.items.filter((it) => it.id !== item.id),
                  },
                }))
              }
            >
              <TrashIcon size={15} color="#E24B4A" />
            </TouchableOpacity>
          </View>
        ))}
        <TouchableOpacity
          style={[s.settingRow, s.settingRowLast]}
          onPress={() => {
            Keyboard.dismiss();
            updateState((p) => {
              const cleaned = dedupeReminderItems(p.dailyReminder.items, normalizeTimeString);
              const defaultMsg = tr('reminderDefaultMsg');
              const usedTimes = new Set(
                cleaned
                  .filter((it) => (it.text || '').trim() === defaultMsg.trim())
                  .map((it) => it.time),
              );
              const nextSlot =
                DEFAULT_REMINDER_SLOTS.find((slot) => !usedTimes.has(slot)) ||
                `${String((8 + cleaned.length) % 24).padStart(2, '0')}:30`;
              return {
                ...p,
                dailyReminder: {
                  ...p.dailyReminder,
                  items: [
                    ...cleaned,
                    { id: 'rem-' + Date.now(), text: defaultMsg, time: nextSlot },
                  ],
                },
              };
            });
          }}
        >
          <Text style={[s.settingLabel, { color: '#356A5C' }]}>{tr('addReminder')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export const LanguageSheet: React.FC<SheetCommonProps> = ({
  state,
  tr,
  updateState,
  setActiveSheet,
}) => (
  <View style={s.whiteCard}>
    {LANGUAGE_OPTIONS.map((opt, idx) => {
      const sel = state.lang === opt.code;
      const displayLabel = opt.code === 'system' ? tr('langSystem') : opt.label;
      return (
        <TouchableOpacity
          key={opt.code}
          style={[s.settingRow, { minHeight: 52 }, idx === LANGUAGE_OPTIONS.length - 1 && s.settingRowLast]}
          onPress={() => {
            updateState((p) => ({ ...p, lang: opt.code }));
            setActiveSheet(null);
          }}
        >
          <View style={s.rowCenter}>
            <View style={{ width: 20, alignItems: 'center' }}>
              {sel && <CheckIcon size={15} color="#1A1A1A" />}
            </View>
            <Text style={[s.settingLabel, sel && { fontWeight: '700' }]}>{displayLabel}</Text>
          </View>
        </TouchableOpacity>
      );
    })}
  </View>
);

interface LocalBackupProps extends SheetCommonProps {
  onResetStorageGuard?: () => void;
}

export const LocalBackupSheet: React.FC<LocalBackupProps> = ({
  state,
  todayKey,
  tr,
  updateState,
  setActiveSheet,
  showToast,
  onResetStorageGuard,
}) => {
  const bytes = JSON.stringify(state).length;
  const kbLabel = `${(bytes / 1024).toFixed(1)} KB`;

  const handleExport = async () => {
    try {
      const payload = JSON.stringify(state, null, 2);
      await AsyncStorage.setItem(BACKUP_SNAPSHOT_KEY, payload);
      const fileUri = `${FileSystem.cacheDirectory}demov1-backup-${todayKey}.json`;
      await FileSystem.writeAsStringAsync(fileUri, payload);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, { mimeType: 'application/json' });
      }
      showToast(tr('backupExportedToast'));
    } catch {
      showToast(tr('backupExportedToast'));
    }
  };

  const handleRestoreBackup = async () => {
    try {
      const raw = await AsyncStorage.getItem(BACKUP_SNAPSHOT_KEY);
      if (!raw) {
        showToast(tr('noBackupToast'));
        return;
      }
      const parsed = JSON.parse(raw);
      if (onResetStorageGuard) onResetStorageGuard();
      updateState(() => mergeHydratedState(parsed, todayKey));
      setActiveSheet(null);
      showToast(tr('backupRestoredToast'));
    } catch {
      showToast(tr('noBackupToast'));
    }
  };

  return (
    <View style={s.gap12}>
      <View style={s.whiteCardPad}>
        <Text style={s.fieldLabel}>{tr('storageStatsLabel')}</Text>
        <Text style={s.bodyText}>
          {kbLabel} · {state.tasks.length} {tr('tabTodo')} · {state.theme.page.gallery.length}{' '}
          {tr('localImages')} · {state.customSounds.length} {tr('myAudio')}
        </Text>
      </View>

      <View style={s.whiteCard}>
        <TouchableOpacity style={s.settingRow} onPress={handleExport}>
          <Text style={s.settingLabel}>{tr('exportBackupJson')}</Text>
          <ChevronRightIcon />
        </TouchableOpacity>
        <TouchableOpacity style={s.settingRow} onPress={handleRestoreBackup}>
          <Text style={s.settingLabel}>{tr('restorePreviewBackup')}</Text>
          <ChevronRightIcon />
        </TouchableOpacity>
        <TouchableOpacity
          style={s.settingRow}
          onPress={() => {
            const toastText = tr('restoredDefaultsToast');
            if (onResetStorageGuard) onResetStorageGuard();
            updateState(() => createDefaultState(todayKey));
            setActiveSheet(null);
            showToast(toastText);
          }}
        >
          <Text style={s.settingLabel}>{tr('restoreDefaults')}</Text>
          <ChevronRightIcon />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.settingRow, s.settingRowLast]}
          onPress={() => {
            updateState((p) => ({ ...p, tasks: [], completionEvents: [] }));
            setActiveSheet(null);
            showToast(tr('clearedTasksToast'));
          }}
        >
          <Text style={[s.settingLabel, { color: '#E24B4A' }]}>{tr('clearPreviewTasks')}</Text>
          <ChevronRightIcon color="#E24B4A" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

export const FeedbackSheet: React.FC<SheetCommonProps> = ({ tr, showToast }) => (
  <View style={s.gap12}>
    <View style={s.whiteCard}>
      <TouchableOpacity
        style={s.settingRow}
        onPress={() => Linking.openURL('https://www.xiaohongshu.com')}
      >
        <Text style={s.settingLabel}>{tr('xhsLabel')}</Text>
        <View style={s.rowCenter}>
          <Text style={s.settingVal}>123</Text>
          <ChevronRightIcon />
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        style={[s.settingRow, s.settingRowLast]}
        onPress={async () => {
          await Clipboard.setStringAsync('123');
          showToast(tr('copiedWechat'));
        }}
      >
        <Text style={s.settingLabel}>{tr('wechatLabel')}</Text>
        <View style={s.rowCenter}>
          <Text style={s.settingVal}>123</Text>
          <ChevronRightIcon />
        </View>
      </TouchableOpacity>
    </View>
    <Text style={[s.mutedText, { textAlign: 'center' }]}>{tr('feedbackNote')}</Text>
  </View>
);

export const AboutSheet: React.FC<SheetCommonProps> = ({
  state,
  tr,
  setActiveSheet,
  openCenterModal,
}) => (
  <View style={[s.gap12, { alignItems: 'center' }]}>
    <View style={localStyles.aboutIcon}>
      <HeartIcon heart={state.theme.heart} size={34} />
    </View>
    <Text style={{ fontSize: 18, fontWeight: '700', color: '#1A1A1A' }}>demov1</Text>
    <Text style={s.mutedText}>VERSION 1.0.0</Text>

    <View style={[s.whiteCard, { width: '100%' }]}>
      <TouchableOpacity
        style={s.settingRow}
        onPress={() => {
          setActiveSheet(null);
          openCenterModal('checkUpdate');
        }}
      >
        <Text style={s.settingLabel}>{tr('checkUpdate')}</Text>
        <ChevronRightIcon />
      </TouchableOpacity>
      <TouchableOpacity style={s.settingRow} onPress={() => setActiveSheet('changelog')}>
        <Text style={s.settingLabel}>{tr('changelog')}</Text>
        <ChevronRightIcon />
      </TouchableOpacity>
      <TouchableOpacity style={s.settingRow} onPress={() => setActiveSheet('userAgreement')}>
        <Text style={s.settingLabel}>{tr('userAgreement')}</Text>
        <ChevronRightIcon />
      </TouchableOpacity>
      <TouchableOpacity
        style={[s.settingRow, s.settingRowLast]}
        onPress={() => setActiveSheet('privacyPolicy')}
      >
        <Text style={s.settingLabel}>{tr('privacyPolicy')}</Text>
        <ChevronRightIcon />
      </TouchableOpacity>
    </View>
  </View>
);

export const TextDocSheet: React.FC<{ content: string }> = ({ content }) => (
  <View style={s.whiteCardPad}>
    <Text style={s.bodyText}>{content}</Text>
  </View>
);

const localStyles = StyleSheet.create({
  widgetCard: {
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  lockPreview: {
    backgroundColor: '#1E2421',
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 14,
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  timeInput: {
    backgroundColor: '#EAECE8',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    fontSize: 13,
    fontWeight: '600',
    color: '#1A1A1A',
    minWidth: 64,
    textAlign: 'center',
  },
  aboutIcon: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
});
