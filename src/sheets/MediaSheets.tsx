import React, { useState } from 'react';
import { Image, Keyboard, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { computeImageTransform, RGB } from '../core/engine';

const rgbToCss = (c: RGB) => `rgb(${c.r}, ${c.g}, ${c.b})`;
import {
  persistLocalMediaFile,
  pickAudioFileForSound,
  pickVideoForAudioExtraction,
  playTrimmedAudioRange,
} from '../bridges/nativeModules';
import { CheckIcon, CloseIcon, LockIcon, MusicIcon, PlayIcon, TrashIcon, UploadIcon } from '../components/Icons';
import { DualRangeSlider, SingleSlider } from '../components/RangeSlider';
import { sheetStyles as s } from './sheetStyles';
import { BgDraft, SheetCommonProps, TrimDraft } from './types';

const SOLID_BG_SWATCHES: RGB[] = [
  { r: 248, g: 248, b: 248 },
  { r: 244, g: 241, b: 234 },
  { r: 235, g: 243, b: 239 },
  { r: 238, g: 242, b: 248 },
  { r: 249, g: 239, b: 242 },
  { r: 245, g: 240, b: 250 },
  { r: 252, g: 246, b: 232 },
  { r: 232, g: 236, b: 233 },
  { r: 229, g: 235, b: 242 },
  { r: 242, g: 232, b: 229 },
  { r: 236, g: 236, b: 236 },
];

const WAVEFORM_BARS = [
  18, 34, 26, 46, 30, 52, 22, 40, 48, 28, 36, 56, 24, 42, 32, 50,
  20, 38, 44, 26, 54, 30, 40, 22, 46, 34, 48, 26, 36, 42, 28, 20,
];

interface ThemeBgProps extends SheetCommonProps {
  onSelectImageForAdjust: (uri: string, target: 'page' | 'porthole') => void;
}

export const ThemeBgSheet: React.FC<ThemeBgProps> = ({
  state,
  proActive,
  tr,
  updateState,
  setActiveSheet,
  showToast,
  onSelectImageForAdjust,
}) => {
  const [tab, setTab] = useState<'solid' | 'image'>('solid');
  const [customOpen, setCustomOpen] = useState(false);
  const [customRgb, setCustomRgb] = useState<RGB>(state.theme.page.solid);

  const pickLocalPhoto = async () => {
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
    if (res.canceled || !res.assets?.[0]?.uri) return;
    const uri = await persistLocalMediaFile(res.assets[0].uri, 'images', 'pagebg', res.assets[0].fileName || undefined);
    updateState((p) => ({
      ...p,
      theme: {
        ...p.theme,
        page: {
          ...p.theme.page,
          gallery: [uri, ...p.theme.page.gallery.filter((g) => g !== uri)].slice(0, 11),
        },
      },
    }));
    onSelectImageForAdjust(uri, 'page');
  };

  const solidRows: Array<Array<{ rgb?: RGB; idx: number; isPlus?: boolean }>> = [
    SOLID_BG_SWATCHES.slice(0, 4).map((rgb, i) => ({ rgb, idx: i })),
    SOLID_BG_SWATCHES.slice(4, 8).map((rgb, i) => ({ rgb, idx: i + 4 })),
    [
      ...SOLID_BG_SWATCHES.slice(8, 11).map((rgb, i) => ({ rgb, idx: i + 8 })),
      { idx: 11, isPlus: true },
    ],
  ];

  return (
    <View style={s.gap12}>
      <View style={s.rowCenter}>
        <TouchableOpacity
          style={[s.pill, { flex: 1, alignItems: 'center' }, tab === 'solid' && s.pillActive]}
          onPress={() => setTab('solid')}
        >
          <Text style={[s.pillText, tab === 'solid' && s.pillTextActive]}>{tr('solidStyle')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.pill, { flex: 1, alignItems: 'center' }, tab === 'image' && s.pillActive]}
          onPress={() => setTab('image')}
        >
          <Text style={[s.pillText, tab === 'image' && s.pillTextActive]}>
            {tr('localImages')}
            {!proActive ? ' Pro' : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {tab === 'solid' ? (
        <View style={s.gap12}>
          <View style={s.gap10}>
            {solidRows.map((row, rIdx) => (
              <View key={rIdx} style={localStyles.gridRow}>
                {row.map((cell) => {
                  if (cell.isPlus) {
                    return (
                      <TouchableOpacity
                        key="plus"
                        style={[localStyles.solidTile, localStyles.plusTile]}
                        onPress={() => setCustomOpen((v) => !v)}
                      >
                        <Text style={{ fontSize: 22, color: '#1A1A1A' }}>＋</Text>
                      </TouchableOpacity>
                    );
                  }
                  const c = cell.rgb!;
                  const selected =
                    (cell.idx === 0 && state.theme.page.mode === 'default') ||
                    (state.theme.page.mode === 'solid' &&
                      state.theme.page.solid.r === c.r &&
                      state.theme.page.solid.g === c.g &&
                      state.theme.page.solid.b === c.b);
                  return (
                    <TouchableOpacity
                      key={cell.idx}
                      style={[
                        localStyles.solidTile,
                        { backgroundColor: rgbToCss(c) },
                        selected && localStyles.tileSelected,
                      ]}
                      onPress={() => {
                        updateState((p) => ({
                          ...p,
                          theme: {
                            ...p.theme,
                            page: { ...p.theme.page, mode: cell.idx === 0 ? 'default' : 'solid', solid: c },
                          },
                        }));
                        showToast(tr('bgSavedToast'));
                      }}
                    />
                  );
                })}
              </View>
            ))}
          </View>

          {customOpen && (
            <View style={s.whiteCardPad}>
              <Text style={s.fieldLabel}>{tr('bgCustomColor')}</Text>
              <SingleSlider
                label="R"
                min={0}
                max={255}
                value={customRgb.r}
                trackFillColor="#E24B4A"
                onChange={(r) => setCustomRgb((p) => ({ ...p, r }))}
              />
              <SingleSlider
                label="G"
                min={0}
                max={255}
                value={customRgb.g}
                trackFillColor="#356A5C"
                onChange={(g) => setCustomRgb((p) => ({ ...p, g }))}
              />
              <SingleSlider
                label="B"
                min={0}
                max={255}
                value={customRgb.b}
                trackFillColor="#3B82F6"
                onChange={(b) => setCustomRgb((p) => ({ ...p, b }))}
              />
              <TouchableOpacity
                style={s.primaryBtn}
                onPress={() => {
                  updateState((p) => ({
                    ...p,
                    theme: { ...p.theme, page: { ...p.theme.page, mode: 'solid', solid: customRgb } },
                  }));
                  showToast(tr('bgSavedToast'));
                  setCustomOpen(false);
                }}
              >
                <Text style={s.primaryBtnText}>{tr('saveBg')}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : (
        <View style={s.gap12}>
          <View style={localStyles.grid4}>
            {state.theme.page.gallery.map((uri, idx) => (
              <TouchableOpacity
                key={idx}
                style={[localStyles.photoTile, state.theme.page.imageData === uri && localStyles.tileSelected]}
                onPress={() => {
                  if (!proActive) {
                    setActiveSheet('paywall');
                    return;
                  }
                  onSelectImageForAdjust(uri, 'page');
                }}
              >
                <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                {!proActive && (
                  <View style={localStyles.photoLockOverlay}>
                    <LockIcon size={14} color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={[localStyles.photoTile, localStyles.plusTile]} onPress={pickLocalPhoto}>
              <UploadIcon size={20} color="#1A1A1A" />
              <Text style={{ fontSize: 10, color: '#5F5E5A', marginTop: 4, textAlign: 'center' }} numberOfLines={2}>
                {tr('uploadLocalImg')}
              </Text>
            </TouchableOpacity>
          </View>

          {state.theme.page.mode === 'image' && (
            <TouchableOpacity
              style={s.secondaryBtn}
              onPress={() => {
                updateState((p) => ({
                  ...p,
                  theme: { ...p.theme, page: { ...p.theme.page, mode: 'default', imageData: null } },
                }));
                showToast(tr('bgResetToast'));
              }}
            >
              <Text style={s.secondaryBtnText}>{tr('resetDefaultBg')}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
};

interface BgAdjustProps extends SheetCommonProps {
  draft: BgDraft;
  setDraft: React.Dispatch<React.SetStateAction<BgDraft>>;
}

export const BgAdjustSheet: React.FC<BgAdjustProps> = ({
  tr,
  draft,
  setDraft,
  updateState,
  setActiveSheet,
  showToast,
}) => {
  const tf = computeImageTransform(draft);
  const isPorthole = draft.target === 'porthole';

  return (
    <View style={s.gap12}>
      <View style={{ alignItems: 'center' }}>
        <View style={isPorthole ? localStyles.portholePreview : localStyles.phonePreview}>
          {draft.imageData && (
            <Image
              source={{ uri: draft.imageData }}
              style={[
                StyleSheet.absoluteFill,
                {
                  transform: [
                    { scale: tf.effScale },
                    { translateX: (tf.translateX / 100) * (isPorthole ? 132 : 92) },
                    { translateY: (tf.translateY / 100) * (isPorthole ? 132 : 184) },
                  ],
                },
              ]}
              blurRadius={tf.blurPx}
              resizeMode="cover"
            />
          )}
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: `rgba(255,255,255,${tf.maskAlpha})` },
            ]}
          />
          {!isPorthole && (
            <View
              style={[
                localStyles.mockCard,
                { backgroundColor: `rgba(255,255,255,${(draft.cardOpacity || 80) / 100})` },
              ]}
            >
              <View style={localStyles.mockLineLg} />
              <View style={localStyles.mockLineSm} />
            </View>
          )}
        </View>
      </View>

      <View style={localStyles.compactSliderCard}>
        <SingleSlider
          label={tr('bgBlur')}
          valueText={`${draft.blur}`}
          min={0}
          max={20}
          step={1}
          value={draft.blur}
          onChange={(blur) => setDraft((p) => ({ ...p, blur }))}
        />
        <SingleSlider
          label={tr('bgLightMask')}
          valueText={`${draft.lightMask}%`}
          min={0}
          max={80}
          step={1}
          value={draft.lightMask}
          onChange={(lightMask) => setDraft((p) => ({ ...p, lightMask }))}
        />
        {!isPorthole && (
          <SingleSlider
            label={tr('bgCardOpacity')}
            valueText={`${draft.cardOpacity}%`}
            min={30}
            max={100}
            step={1}
            value={draft.cardOpacity}
            onChange={(cardOpacity) => setDraft((p) => ({ ...p, cardOpacity }))}
          />
        )}
        <SingleSlider
          label={tr('bgPosX')}
          valueText={`${draft.posX}%`}
          min={0}
          max={100}
          step={1}
          value={draft.posX}
          onChange={(posX) => setDraft((p) => ({ ...p, posX }))}
        />
        <SingleSlider
          label={tr('bgPosY')}
          valueText={`${draft.posY}%`}
          min={0}
          max={100}
          step={1}
          value={draft.posY}
          onChange={(posY) => setDraft((p) => ({ ...p, posY }))}
        />
        <SingleSlider
          label={tr('bgScale')}
          valueText={`${draft.scale.toFixed(2)}×`}
          min={1}
          max={2}
          step={0.05}
          value={draft.scale}
          onChange={(scale) => setDraft((p) => ({ ...p, scale }))}
        />
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TouchableOpacity
          style={[s.secondaryBtn, { flex: 1 }]}
          onPress={() => {
            if (isPorthole) {
              updateState((p) => ({
                ...p,
                focus: {
                  ...p.focus,
                  portholeImageData: null,
                  portholeTheme: { ...p.focus.portholeTheme, imageData: null },
                },
              }));
            } else {
              updateState((p) => ({
                ...p,
                theme: { ...p.theme, page: { ...p.theme.page, mode: 'default', imageData: null } },
              }));
            }
            showToast(tr('bgResetToast'));
            setActiveSheet(null);
          }}
        >
          <Text style={s.secondaryBtnText}>{tr('resetDefaultBg')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.primaryBtn, { flex: 1 }]}
          onPress={() => {
            if (isPorthole) {
              updateState((p) => ({
                ...p,
                focus: {
                  ...p.focus,
                  portholeImageData: draft.imageData,
                  portholeTheme: {
                    imageData: draft.imageData,
                    blur: draft.blur,
                    lightMask: draft.lightMask,
                    cardOpacity: draft.cardOpacity,
                    posX: draft.posX,
                    posY: draft.posY,
                    scale: draft.scale,
                  },
                },
              }));
            } else {
              updateState((p) => ({
                ...p,
                theme: {
                  ...p.theme,
                  page: {
                    ...p.theme.page,
                    mode: 'image',
                    imageData: draft.imageData,
                    blur: draft.blur,
                    lightMask: draft.lightMask,
                    cardOpacity: draft.cardOpacity,
                    posX: draft.posX,
                    posY: draft.posY,
                    scale: draft.scale,
                  },
                },
              }));
            }
            showToast(tr('bgSavedToast'));
            setActiveSheet(null);
          }}
        >
          <Text style={s.primaryBtnText}>{tr('saveBg')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

interface SoundMgrProps extends SheetCommonProps {
  selectedSoundId?: string;
  onSelectSound?: (soundId: string) => void;
  onPickedForTrim: (meta: {
    uri: string;
    fileName: string;
    durationSec: number;
    sizeLabel: string;
    sourceType: 'video' | 'audio';
  }) => void;
}

export const SoundMgrSheet: React.FC<SoundMgrProps> = ({
  state,
  proActive,
  tr,
  updateState,
  setActiveSheet,
  playSoundById,
  selectedSoundId,
  onSelectSound,
  onPickedForTrim,
}) => {
  const [tab, setTab] = useState<'builtin' | 'my'>('my');

  const builtinList = [
    { id: 'chime', name: tr('soundChime') },
    { id: 'soft', name: tr('soundSoft') },
    { id: 'celebrate', name: tr('soundCelebrate') },
    { id: 'silent', name: tr('soundSilent') },
  ];

  return (
    <View style={s.gap12}>
      <View style={s.rowCenter}>
        <TouchableOpacity
          style={[s.pill, tab === 'builtin' && s.pillActive]}
          onPress={() => setTab('builtin')}
        >
          <Text style={[s.pillText, tab === 'builtin' && s.pillTextActive]}>
            {tr('builtinSounds')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.pill, tab === 'my' && s.pillActive]}
          onPress={() => setTab('my')}
        >
          <Text style={[s.pillText, tab === 'my' && s.pillTextActive]}>{tr('myAudio')}</Text>
        </TouchableOpacity>
      </View>

      {tab === 'builtin' ? (
        <View style={s.whiteCard}>
          {builtinList.map((b, idx) => {
            const isSel = selectedSoundId === b.id;
            return (
              <TouchableOpacity
                key={b.id}
                style={[s.settingRow, idx === builtinList.length - 1 && s.settingRowLast]}
                onPress={() => {
                  playSoundById(b.id);
                  if (onSelectSound) onSelectSound(b.id);
                }}
              >
                <Text style={[s.settingLabel, isSel && { fontWeight: '700' }]}>{b.name}</Text>
                <View style={s.rowCenter}>
                  {isSel && <CheckIcon size={14} color="#1A1A1A" />}
                  <PlayIcon size={14} color="#1A1A1A" />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <View style={s.gap12}>
          {state.customSounds.length === 0 ? (
            <View style={[s.whiteCardPad, { alignItems: 'center', paddingVertical: 20 }]}>
              <Text style={s.mutedText}>{tr('noCustomAudio')}</Text>
            </View>
          ) : (
            <View style={s.whiteCard}>
              {state.customSounds.map((cs, idx) => {
                const isSel = selectedSoundId === cs.id;
                return (
                  <View
                    key={cs.id}
                    style={[s.settingRow, idx === state.customSounds.length - 1 && s.settingRowLast]}
                  >
                    <TouchableOpacity
                      style={[s.rowCenter, { flex: 1, paddingVertical: 4 }]}
                      activeOpacity={0.7}
                      onPress={() => {
                        if (!proActive) {
                          setActiveSheet('paywall');
                          return;
                        }
                        playTrimmedAudioRange(cs.dataUrl, cs.startSec, cs.endSec);
                        if (onSelectSound) onSelectSound(cs.id);
                      }}
                    >
                      <MusicIcon size={16} color="#1A1A1A" />
                      <View style={{ flex: 1 }}>
                        <Text style={[s.settingLabel, isSel && { fontWeight: '700' }]} numberOfLines={1}>
                          {cs.name}
                        </Text>
                        <Text style={s.mutedText}>
                          {cs.startSec.toFixed(1)}s – {cs.endSec.toFixed(1)}s · {cs.sizeLabel || 'Audio'}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {!proActive ? (
                      <TouchableOpacity style={s.lockBadge} onPress={() => setActiveSheet('paywall')}>
                        <LockIcon size={11} color="#FFFFFF" />
                        <Text style={s.lockBadgeText}>{tr('soundLockedBadge')}</Text>
                      </TouchableOpacity>
                    ) : (
                      <View style={s.rowCenter}>
                        {isSel && <CheckIcon size={14} color="#1A1A1A" />}
                        <TouchableOpacity
                          hitSlop={8}
                          onPress={() => playTrimmedAudioRange(cs.dataUrl, cs.startSec, cs.endSec)}
                        >
                          <PlayIcon size={15} color="#1A1A1A" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          hitSlop={8}
                          onPress={() =>
                            updateState((p) => ({
                              ...p,
                              customSounds: p.customSounds.filter((x) => x.id !== cs.id),
                            }))
                          }
                        >
                          <TrashIcon size={16} color="#E24B4A" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              style={[s.secondaryBtn, { flex: 1, flexDirection: 'row', gap: 6 }]}
              onPress={async () => {
                if (!proActive) {
                  setActiveSheet('paywall');
                  return;
                }
                const picked = await pickAudioFileForSound();
                if (!picked) return;
                onPickedForTrim({
                  uri: picked.uri,
                  fileName: picked.fileName,
                  durationSec: picked.totalDurSec,
                  sizeLabel: picked.sizeLabel,
                  sourceType: 'audio',
                });
              }}
            >
              <UploadIcon size={15} color="#1A1A1A" />
              <Text style={s.secondaryBtnText} numberOfLines={1}>
                {tr('pickAudioBtn')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.secondaryBtn, { flex: 1, flexDirection: 'row', gap: 6 }]}
              onPress={async () => {
                if (!proActive) {
                  setActiveSheet('paywall');
                  return;
                }
                const picked = await pickVideoForAudioExtraction();
                if (!picked) return;
                onPickedForTrim({
                  uri: picked.uri,
                  fileName: picked.fileName,
                  durationSec: picked.totalDurSec,
                  sizeLabel: picked.sizeLabel,
                  sourceType: 'video',
                });
              }}
            >
              <MusicIcon size={15} color="#1A1A1A" />
              <Text style={s.secondaryBtnText} numberOfLines={1}>
                {tr('extractFromVideoBtn')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

interface SoundTrimProps extends SheetCommonProps {
  draft: TrimDraft;
  setDraft: React.Dispatch<React.SetStateAction<TrimDraft>>;
  onSaveSound: (useForCurrentTask: boolean) => void;
}

export const SoundTrimSheet: React.FC<SoundTrimProps> = ({
  tr,
  draft,
  setDraft,
  onSaveSound,
}) => {
  const total = Math.max(1, draft.totalDur);
  const startRatio = draft.startSec / total;
  const endRatio = draft.endSec / total;

  return (
    <View style={s.gap12}>
      <Pressable style={s.whiteCardPad} onPress={() => Keyboard.dismiss()}>
        <Text style={s.settingLabel} numberOfLines={1}>
          {draft.fileName}
        </Text>
        <Text style={s.mutedText}>
          {total.toFixed(1)}s · {draft.sizeLabel}
        </Text>

        {/* Dual-color dynamic waveform */}
        <View style={localStyles.waveBox}>
          {WAVEFORM_BARS.map((h, i) => {
            const pos = i / Math.max(1, WAVEFORM_BARS.length - 1);
            const inRange = pos >= startRatio && pos <= endRatio;
            return (
              <View
                key={i}
                style={[
                  localStyles.waveBar,
                  { height: h, backgroundColor: inRange ? '#1A1A1A' : '#D2D4CE' },
                ]}
              />
            );
          })}
        </View>

        <View style={s.rowBetween}>
          <Text style={s.mutedText}>{draft.startSec.toFixed(1)}s</Text>
          <Text style={[s.mutedText, { fontWeight: '700', color: '#1A1A1A' }]}>
            {(draft.endSec - draft.startSec).toFixed(1)}s
          </Text>
          <Text style={s.mutedText}>{draft.endSec.toFixed(1)}s</Text>
        </View>

        <Text style={s.mutedText}>{tr('trimRangeLabel')}</Text>
        <DualRangeSlider
          min={0}
          max={total}
          start={draft.startSec}
          end={draft.endSec}
          maxSpan={30}
          minSpan={1}
          onChange={(startSec, endSec) => setDraft((p) => ({ ...p, startSec, endSec }))}
          onChangeEnd={(startSec, endSec) => {
            Keyboard.dismiss();
            if (draft.uri) {
              playTrimmedAudioRange(draft.uri, startSec, endSec);
            }
          }}
        />
      </Pressable>

      <View style={localStyles.nameInputWrap}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <TextInput
            style={[s.fieldInput, { paddingRight: 36 }]}
            placeholder={tr('soundNamePh')}
            value={draft.name}
            onChangeText={(name) => setDraft((p) => ({ ...p, name }))}
            returnKeyType="done"
            blurOnSubmit
            onSubmitEditing={() => Keyboard.dismiss()}
          />
          {draft.name.length > 0 && (
            <TouchableOpacity
              style={localStyles.clearNameBtn}
              hitSlop={8}
              onPress={() => setDraft((p) => ({ ...p, name: '' }))}
            >
              <CloseIcon size={14} color="#818B82" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={localStyles.doneKeyBtn}
          onPress={() => Keyboard.dismiss()}
        >
          <Text style={{ fontSize: 12, fontWeight: '600', color: '#1A1A1A' }}>{tr('doneBtn')}</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TouchableOpacity
          style={[s.secondaryBtn, { flex: 1 }]}
          onPress={() => {
            Keyboard.dismiss();
            onSaveSound(false);
          }}
        >
          <Text style={s.secondaryBtnText}>{tr('saveOnlyBtn')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.primaryBtn, { flex: 1 }]}
          onPress={() => {
            Keyboard.dismiss();
            onSaveSound(true);
          }}
        >
          <Text style={s.primaryBtnText}>{tr('saveAndUseBtn')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const localStyles = StyleSheet.create({
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  grid4: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  solidTile: {
    flex: 1,
    height: 62,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  photoTile: {
    width: '22%',
    height: 92,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#EAECE8',
  },
  plusTile: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  tileSelected: {
    borderWidth: 2.5,
    borderColor: '#1A1A1A',
  },
  photoLockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  phonePreview: {
    width: 92,
    height: 184,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#EAECE8',
    borderWidth: 2,
    borderColor: '#1A1A1A',
    justifyContent: 'center',
    padding: 9,
  },
  compactSliderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 2,
  },
  nameInputWrap: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearNameBtn: {
    position: 'absolute',
    right: 10,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EAECE8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneKeyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#EAECE8',
  },
  portholePreview: {
    width: 132,
    height: 132,
    borderRadius: 66,
    overflow: 'hidden',
    backgroundColor: '#DCE8F5',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  mockCard: {
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  mockLineLg: {
    height: 8,
    width: '80%',
    borderRadius: 4,
    backgroundColor: 'rgba(26,26,26,0.25)',
  },
  mockLineSm: {
    height: 6,
    width: '50%',
    borderRadius: 3,
    backgroundColor: 'rgba(26,26,26,0.14)',
  },
  waveBox: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  waveBar: {
    width: 4,
    borderRadius: 2,
  },
});
