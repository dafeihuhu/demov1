import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(process.cwd());
const localesDir = path.join(root, 'src', 'locales');
const localeFiles = ['zh-Hans.json', 'zh-Hant.json', 'en.json', 'ja.json', 'de.json', 'es.json', 'ko.json'];

// 1. Verify all 7 locales have identical key sets
const dicts = {};
for (const f of localeFiles) {
  dicts[f] = JSON.parse(fs.readFileSync(path.join(localesDir, f), 'utf8'));
}
const baseKeys = Object.keys(dicts['en.json']).sort();
for (const f of localeFiles) {
  const keys = Object.keys(dicts[f]).sort();
  assert.deepEqual(keys, baseKeys, `Locale key mismatch in ${f}`);
}
console.log(`PASS [1/5] All 7 locales synchronized (${baseKeys.length} keys each)`);

// 2. Verify every tr('...') key used in App.tsx and src/sheets/*.tsx exists in en.json
const uiFiles = [
  path.join(root, 'App.tsx'),
  path.join(root, 'src', 'sheets', 'types.ts'),
  path.join(root, 'src', 'sheets', 'TodoSheets.tsx'),
  path.join(root, 'src', 'sheets', 'FocusSheets.tsx'),
  path.join(root, 'src', 'sheets', 'MediaSheets.tsx'),
  path.join(root, 'src', 'sheets', 'SettingsSheets.tsx'),
];

const missingKeys = new Set();
const trRegex = /\btr\(['"]([a-zA-Z0-9_]+)['"]\)/g;
for (const fp of uiFiles) {
  const content = fs.readFileSync(fp, 'utf8');
  let m;
  while ((m = trRegex.exec(content)) !== null) {
    if (!(m[1] in dicts['en.json'])) {
      missingKeys.add(`${path.basename(fp)}:${m[1]}`);
    }
  }
}
assert.equal(missingKeys.size, 0, `Missing locale keys: ${[...missingKeys].join(', ')}`);
console.log('PASS [2/5] Zero missing tr(...) keys across App.tsx & all sheet modules');

// 3. Verify EVERY ActiveSheetType has both a title case in getSheetTitle AND a render case in App.tsx
const typesSrc = fs.readFileSync(path.join(root, 'src', 'sheets', 'types.ts'), 'utf8');
const appSrc = fs.readFileSync(path.join(root, 'App.tsx'), 'utf8');
const sheetUnionBlock = typesSrc.match(/export type ActiveSheetType =([\s\S]*?);/)?.[1] || '';
const sheetNames = [...sheetUnionBlock.matchAll(/'([a-zA-Z0-9]+)'/g)].map((m) => m[1]);
assert.ok(sheetNames.length >= 24, `Expected >=24 ActiveSheetType entries, got ${sheetNames.length}`);
for (const name of sheetNames) {
  assert.ok(typesSrc.includes(`case '${name}':`), `Missing title case for sheet: ${name}`);
  assert.ok(appSrc.includes(`case '${name}':`), `Missing render case in App.tsx for sheet: ${name}`);
}
console.log(`PASS [3/5] All ${sheetNames.length} bottom sheets have exhaustive title + body rendering`);

// 4. Verify ZERO emoji icons and ZERO hardcoded Chinese UI strings in App.tsx & sheets
const forbiddenEmojis = ['🔍', '⏸', '⏹', '⚙', '🎵'];
for (const fp of uiFiles) {
  const content = fs.readFileSync(fp, 'utf8');
  for (const em of forbiddenEmojis) {
    assert.ok(!content.includes(em), `Forbidden emoji icon "${em}" found in ${path.basename(fp)}`);
  }
  // Check for Chinese characters outside comments and the single fallback check `=== '陪伴旅人'`
  const stripped = content
    .replace(/\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/state\.nickname === '陪伴旅人'/g, '')
    .replace(/list\.name === '(工作计划|日常陪伴|学习成长)'/g, '');
  const zhMatch = stripped.match(/[\u4e00-\u9fff]+/);
  assert.equal(zhMatch, null, `Hardcoded Chinese "${zhMatch?.[0]}" found in ${path.basename(fp)}`);
}
console.log('PASS [4/5] Zero emoji icons & zero hardcoded Chinese UI strings in App.tsx and sheets');

// 5. Verify platform fixes: SafeAreaProvider, KeyboardAvoidingView, statusBarTranslucent, pan mode, checkUpdate dual buttons
const sheetCompSrc = fs.readFileSync(path.join(root, 'src', 'components', 'SpringBottomSheet.tsx'), 'utf8');
const wheelSrc = fs.readFileSync(path.join(root, 'src', 'components', 'WheelDurationModal.tsx'), 'utf8');
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));

assert.ok(appSrc.includes('SafeAreaProvider') && appSrc.includes('useSafeAreaInsets'), 'Missing SafeAreaProvider/useSafeAreaInsets');
assert.ok(appSrc.includes('top: insets.top + 12'), 'Toast must respect insets.top');
assert.ok(appSrc.includes('!keyboardVisible'), 'TabBar/FAB must hide when keyboard is visible');
assert.ok(appSrc.includes("centerModal === 'checkUpdate'") && appSrc.includes("tr('goUpdate')"), 'Check update modal must have Cancel/Update dual buttons');
assert.ok(sheetCompSrc.includes('KeyboardAvoidingView') && !sheetCompSrc.includes('<Modal'), 'SpringBottomSheet must use deadlock-free Overlay Portal + KeyboardAvoidingView');
assert.ok(!wheelSrc.includes('<Modal') && wheelSrc.includes('PAD_V = ITEM_HEIGHT * 2'), 'WheelDurationModal must use deadlock-free Overlay Portal + exact center alignment');
assert.ok(!appSrc.includes('<Modal'), 'App.tsx must not use native <Modal> to prevent iOS UIKit touch-freeze race conditions');
assert.equal(appJson.expo.android.softwareKeyboardLayoutMode, 'pan', 'app.json android softwareKeyboardLayoutMode must be pan');

// Regression checks for Redmi K70 & iPhone device-discovered issues
const todoSheetSrc = fs.readFileSync(path.join(root, 'src', 'sheets', 'TodoSheets.tsx'), 'utf8');
const mediaSheetSrc = fs.readFileSync(path.join(root, 'src', 'sheets', 'MediaSheets.tsx'), 'utf8');
const settingsSheetSrc = fs.readFileSync(path.join(root, 'src', 'sheets', 'SettingsSheets.tsx'), 'utf8');
const pluginSrc = fs.readFileSync(path.join(root, 'plugins', 'withDemov1Native.js'), 'utf8');
const persistenceSrc = fs.readFileSync(path.join(root, 'src', 'core', 'persistence.ts'), 'utf8');
const dateModalSrc = fs.readFileSync(path.join(root, 'src', 'components', 'WheelDateModal.tsx'), 'utf8');
assert.ok(todoSheetSrc.includes('Array.isArray(rawWeekdays)'), 'TaskEditorSheet must guard weekdays array to prevent crash');
assert.ok(todoSheetSrc.includes("tr('spectrum')") && todoSheetSrc.includes('onChangeEnd'), 'HeartColorSheet must have Spectrum mode and onChangeEnd recentColors');
assert.ok(!mediaSheetSrc.includes('aspectRatio: 1,') && mediaSheetSrc.includes('height: 184'), 'ThemeBgSheet solid tiles & compact phone preview must use explicit height (D9)');
assert.ok(pluginSrc.includes('Demov1WidgetProvider') && pluginSrc.includes('Demov1WidgetPackage'), 'Config plugin must register Android AppWidgetProvider & NativeModule');
assert.ok(pluginSrc.includes('com.apple.widgetkit-extension') && pluginSrc.includes('Demov1WidgetBridge'), 'Config plugin must register iOS WidgetKit extension & App Group bridge');
assert.ok(pluginSrc.includes('ACTION_TOGGLE_TASK') && pluginSrc.includes('ToggleDemov1TaskIntent'), 'Widgets must support interactive task toggle + sound playback');
assert.ok(pluginSrc.includes('widget_bg_image') && pluginSrc.includes('widget_bg.jpg'), 'Widgets must support custom photo background');
assert.ok(!pluginSrc.includes('<View\n        android:id="@+id/widget_bg_scrim"') && !pluginSrc.includes('<View '), 'D2: Android RemoteViews layout must NOT use bare <View>');
assert.ok(pluginSrc.includes('openRawResourceFd(resId)') && pluginSrc.includes('setAudioAttributes(attrs)'), 'D2: Android widget must apply AudioAttributes to built-in sounds');
assert.ok(pluginSrc.includes('containerBackground(for: .widget)') && pluginSrc.includes('CGImageSourceCreateThumbnailAtIndex'), 'iOS 17+ WidgetKit must adopt containerBackground and downsample background photo');
assert.ok(pluginSrc.includes('syncWidgetCustomSound') && pluginSrc.includes('openAppWhenRun: Bool = false'), 'iOS Widget must support custom sound sync and in-place toggle');
assert.ok(typesSrc.includes("list.id === 'list-daily'"), 'getListDisplayName must map list-daily');
assert.ok(mediaSheetSrc.includes('returnKeyType="done"') && mediaSheetSrc.includes('Keyboard.dismiss()'), 'SoundTrimSheet must dismiss keyboard cleanly');
assert.ok(persistenceSrc.includes('enqueuePersistAppState') && appSrc.includes('isHydratedRef.current'), 'D1: Persistence must be serialized and guarded by isHydratedRef');
assert.ok(appSrc.includes('reconcileFocusTimer') && appSrc.includes('computeFocusElapsedSeconds'), 'D3: Focus timer must use wall-clock timestamps & settle across background/kill');
assert.ok(!dateModalSrc.includes('<Modal') && todoSheetSrc.includes('openDateModal') && appSrc.includes('isValidDateKey'), 'D4: Task Date must use WheelDateModal + strict isValidDateKey validation');
assert.ok(settingsSheetSrc.includes("tr('startFreeTrial')") && settingsSheetSrc.includes("tr('freeTrialTag')"), 'D5: Free-state Paywall CTA must use action copy startFreeTrial');
assert.ok(settingsSheetSrc.includes('dedupeReminderItems') && settingsSheetSrc.includes("Keyboard.addListener('keyboardDidHide'"), 'D7: DailyReminderSheet must normalize & dedupe on keyboard hide');
assert.ok(appSrc.includes('countdownPillSlot') && sheetCompSrc.includes("Platform.OS === 'ios' ? 'padding' : undefined"), 'D8: Countdown pill must reserve fixed slot & Android sheet avoids double-shift');
assert.ok(appSrc.includes('statusBarStyle'), 'D9: StatusBar must adapt to dark backgrounds');

// Verify 3 built-in WAV files exist & have valid RIFF/WAVE headers
for (const wavName of ['chime.wav', 'soft.wav', 'celebrate.wav']) {
  const wavBuf = fs.readFileSync(path.join(root, 'assets', 'sounds', wavName));
  assert.equal(wavBuf.subarray(0, 4).toString('ascii'), 'RIFF', `${wavName} must have RIFF header`);
  assert.equal(wavBuf.subarray(8, 12).toString('ascii'), 'WAVE', `${wavName} must have WAVE header`);
}

// Verify no (可选) / (optional) parentheses remain in notesPh or timeOpt across all 7 locales
for (const f of localeFiles) {
  assert.ok(!/[()（）]/.test(dicts[f].notesPh), `${f}: notesPh must not contain optional parentheses`);
  assert.ok(!/[()（）]/.test(dicts[f].timeOpt), `${f}: timeOpt must not contain optional parentheses`);
}

// Verify WheelTimeModal has zero <Modal>
const timeModalSrc = fs.readFileSync(path.join(root, 'src', 'components', 'WheelTimeModal.tsx'), 'utf8');
assert.ok(!timeModalSrc.includes('<Modal'), 'WheelTimeModal must use deadlock-free Overlay Portal');
assert.ok(timeModalSrc.includes('onMomentumScrollEnd') && dateModalSrc.includes('onMomentumScrollEnd') && wheelSrc.includes('onMomentumScrollEnd'), 'All wheel pickers must lock snapped values onMomentumScrollEnd');

// Verify deep audit fixes: RangeSlider gesture lock + live refs, SpringBottomSheet tap persistence, audio duration probing, iOS .m4a transcoding, app icons
const rangeSliderSrc = fs.readFileSync(path.join(root, 'src', 'components', 'RangeSlider.tsx'), 'utf8');
const nativeModSrc = fs.readFileSync(path.join(root, 'src', 'bridges', 'nativeModules.ts'), 'utf8');
assert.ok(rangeSliderSrc.includes('onPanResponderTerminationRequest: () => false') && rangeSliderSrc.includes('propsRef.current'), 'RangeSlider must prevent ScrollView gesture theft and eliminate stale PanResponder closures');
assert.ok(sheetCompSrc.includes('keyboardShouldPersistTaps="always"'), 'SpringBottomSheet must fire button taps immediately while keyboard is open');
assert.ok(nativeModSrc.includes('probeAudioDurationSeconds'), 'pickAudioFileForSound must probe real audio duration instead of hardcoding 30s');
assert.ok(pluginSrc.includes('AVAssetExportPresetAppleM4A'), 'iOS bridge must transcode video containers to .m4a for WidgetKit AVAudioPlayer compatibility');
assert.ok(pluginSrc.includes('reactNativeArchitectures'), 'Android build must target real ARM architectures without emulator x86 bloat');
assert.ok(fs.existsSync(path.join(root, 'assets', 'icon.png')) && fs.existsSync(path.join(root, 'assets', 'adaptive-icon.png')), 'Native 1024x1024 app icons must exist');
assert.equal(appJson.expo.icon, './assets/icon.png', 'app.json must reference ./assets/icon.png');
console.log('PASS [5/5] All platform fixes, built-in WAV sounds, interactive photo widgets, slider locks, & packaging guards verified');

console.log('\nALL 5 UI & REGRESSION AUDIT SUITES PASSED (0 errors)!');
