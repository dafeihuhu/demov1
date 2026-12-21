// Expo Config Plugin: Configures iOS App Group, Kotlin 1.9.25, and real Android AppWidgetProvider + Native Bridge
const fs = require('fs');
const path = require('path');
const {
  withInfoPlist,
  withEntitlementsPlist,
  withAndroidManifest,
  withGradleProperties,
  withProjectBuildGradle,
  withMainApplication,
  withXcodeProject,
  withDangerousMod,
} = require('@expo/config-plugins');

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="14dp"
    android:background="@drawable/demov1_widget_bg">

    <TextView
        android:id="@+id/widget_title"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="demov1"
        android:textColor="#1A1A1A"
        android:textSize="14sp"
        android:textStyle="bold"
        android:maxLines="1"
        android:ellipsize="end" />

    <TextView
        android:id="@+id/widget_subtitle"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:text="Today"
        android:textColor="#818B82"
        android:textSize="11sp"
        android:maxLines="1"
        android:ellipsize="end" />

    <TextView
        android:id="@+id/widget_body"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:text="• Open demov1 to plan your day"
        android:textColor="#333333"
        android:textSize="12sp"
        android:lineSpacingExtra="3dp"
        android:maxLines="5"
        android:ellipsize="end" />
</LinearLayout>
`;

const WIDGET_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#FFFFFF" />
    <corners android:radius="20dp" />
</shape>
`;

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="110dp"
    android:minHeight="110dp"
    android:targetCellWidth="2"
    android:targetCellHeight="2"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/demov1_widget"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen" />
`;

const WIDGET_PROVIDER_KT = `package com.demov1.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.widget.RemoteViews
import org.json.JSONObject

class Demov1WidgetProvider : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId)
        }
    }

    companion object {
        const val PREFS_NAME = "demov1_widget_prefs"
        const val KEY_SNAPSHOT = "snapshot_json"

        fun updateAllWidgets(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, Demov1WidgetProvider::class.java))
            for (id in ids) {
                updateWidget(context, manager, id)
            }
        }

        fun updateWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
            val views = RemoteViews(context.packageName, R.layout.demov1_widget)
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_SNAPSHOT, null)

            var title = "demov1"
            var subtitle = "0 tasks"
            var body = "• Tap to open demov1"
            var bgHex = "#FFFFFF"

            if (raw != null) {
                try {
                    val obj = JSONObject(raw)
                    val kind = obj.optString("desktopKind", "habits")
                    val streak = obj.optInt("streakDays", 0)
                    val focusMin = obj.optInt("todayFocusMin", 0)
                    val pomoMin = obj.optInt("pomodoroMin", 25)
                    bgHex = obj.optString("desktopBg", "#FFFFFF")
                    val lblTodo = obj.optString("labelTodo", "Todo")
                    val lblFocus = obj.optString("labelFocus", "Focus")
                    val lblOpen = obj.optString("labelOpen", "Open")
                    val lblStreak = obj.optString("labelStreak", "Streak")
                    val lblDays = obj.optString("labelDaysUnit", "d")
                    val lblToday = obj.optString("labelToday", "Today")
                    val lblMin = obj.optString("labelMinUnit", "m")
                    val lblEmpty = obj.optString("labelEmpty", "No tasks")

                    if (kind == "focus") {
                        title = "demov1 · \${lblFocus}"
                        subtitle = "\${lblToday} \${focusMin}\${lblMin} · \${lblStreak} \${streak}\${lblDays}"
                        body = String.format("%02d:00", pomoMin)
                    } else {
                        val openCount = obj.optInt("todayOpenCount", 0)
                        title = "demov1 · \${lblTodo}"
                        subtitle = "\${lblOpen} \${openCount} · \${lblStreak} \${streak}\${lblDays}"
                        body = lblEmpty
                        val arr = obj.optJSONArray("topTasks")
                        if (arr != null && arr.length() > 0) {
                            val lines = mutableListOf<String>()
                            for (i in 0 until arr.length()) {
                                val item = arr.optJSONObject(i) ?: continue
                                val done = item.optBoolean("done", false)
                                val t = item.optString("title", "")
                                if (t.isNotEmpty()) {
                                    lines.add((if (done) "✓ " else "• ") + t)
                                }
                            }
                            if (lines.isNotEmpty()) body = lines.joinToString("\\n")
                        }
                    }
                } catch (_: Exception) {
                }
            }

            val isDark = bgHex.equals("#1A1A1A", ignoreCase = true)
            try {
                views.setInt(R.id.widget_root, "setBackgroundColor", Color.parseColor(bgHex))
            } catch (_: Exception) {
            }
            views.setTextColor(R.id.widget_title, Color.parseColor(if (isDark) "#FFFFFF" else "#1A1A1A"))
            views.setTextColor(R.id.widget_subtitle, Color.parseColor(if (isDark) "#A3A3A3" else "#818B82"))
            views.setTextColor(R.id.widget_body, Color.parseColor(if (isDark) "#EAEAEA" else "#333333"))
            views.setTextViewText(R.id.widget_title, title)
            views.setTextViewText(R.id.widget_subtitle, subtitle)
            views.setTextViewText(R.id.widget_body, body)

            val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            if (launchIntent != null) {
                val pending = PendingIntent.getActivity(
                    context,
                    0,
                    launchIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.widget_root, pending)
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
`;

const WIDGET_MODULE_KT = `package com.demov1.app

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class Demov1WidgetModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "Demov1WidgetModule"

    @ReactMethod
    fun syncWidgetData(snapshotJson: String, promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                Demov1WidgetProvider.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            prefs.edit().putString(Demov1WidgetProvider.KEY_SNAPSHOT, snapshotJson).apply()
            Demov1WidgetProvider.updateAllWidgets(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun requestPinWidget(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val manager = AppWidgetManager.getInstance(reactContext)
                val provider = ComponentName(reactContext, Demov1WidgetProvider::class.java)
                if (manager.isRequestPinAppWidgetSupported) {
                    val ok = manager.requestPinAppWidget(provider, null, null)
                    promise.resolve(ok)
                    return
                }
            }
            promise.resolve(false)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }
}
`;

const WIDGET_PACKAGE_KT = `package com.demov1.app

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class Demov1WidgetPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(Demov1WidgetModule(reactContext))

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
`;

const IOS_WIDGET_INFO_PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>$(DEVELOPMENT_LANGUAGE)</string>
  <key>CFBundleDisplayName</key>
  <string>demov1</string>
  <key>CFBundleExecutable</key>
  <string>$(EXECUTABLE_NAME)</string>
  <key>CFBundleIdentifier</key>
  <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>$(PRODUCT_NAME)</string>
  <key>CFBundlePackageType</key>
  <string>$(PRODUCT_BUNDLE_PACKAGE_TYPE)</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>NSExtension</key>
  <dict>
    <key>NSExtensionPointIdentifier</key>
    <string>com.apple.widgetkit-extension</string>
  </dict>
</dict>
</plist>
`;

const IOS_WIDGET_ENTITLEMENTS = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.application-groups</key>
  <array>
    <string>group.com.demov1.app</string>
  </array>
</dict>
</plist>
`;

const IOS_WIDGET_SWIFT = `import WidgetKit
import SwiftUI

struct Demov1WidgetTask: Decodable, Identifiable {
    let id: String
    let title: String
    let done: Bool
}

struct Demov1Snapshot: Decodable {
    let todayOpenCount: Int?
    let streakDays: Int?
    let todayFocusMin: Int?
    let pomodoroMin: Int?
    let desktopKind: String?
    let desktopBg: String?
    let labelTodo: String?
    let labelFocus: String?
    let labelOpen: String?
    let labelStreak: String?
    let labelDaysUnit: String?
    let labelToday: String?
    let labelMinUnit: String?
    let labelEmpty: String?
    let topTasks: [Demov1WidgetTask]?
}

struct Demov1Entry: TimelineEntry {
    let date: Date
    let snapshot: Demov1Snapshot?
}

struct Demov1Provider: TimelineProvider {
    private let suiteName = "group.com.demov1.app"
    private let key = "snapshot_json"

    private func loadSnapshot() -> Demov1Snapshot? {
        guard let defaults = UserDefaults(suiteName: suiteName),
              let raw = defaults.string(forKey: key),
              let data = raw.data(using: .utf8) else {
            return nil
        }
        return try? JSONDecoder().decode(Demov1Snapshot.self, from: data)
    }

    func placeholder(in context: Context) -> Demov1Entry {
        Demov1Entry(date: Date(), snapshot: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (Demov1Entry) -> Void) {
        completion(Demov1Entry(date: Date(), snapshot: loadSnapshot()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Demov1Entry>) -> Void) {
        let entry = Demov1Entry(date: Date(), snapshot: loadSnapshot())
        let next = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date().addingTimeInterval(1800)
        completion(Timeline(entries: [entry], policy: .after(next)))
    }
}

private func colorFromHex(_ hex: String?) -> Color {
    let cleaned = (hex ?? "#FFFFFF").trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
    var int: UInt64 = 0
    Scanner(string: cleaned).scanHexInt64(&int)
    let r = Double((int >> 16) & 0xFF) / 255.0
    let g = Double((int >> 8) & 0xFF) / 255.0
    let b = Double(int & 0xFF) / 255.0
    return Color(red: r, green: g, blue: b)
}

struct Demov1WidgetView: View {
    @Environment(\\.widgetFamily) var family
    var entry: Demov1Entry

    var body: some View {
        let snap = entry.snapshot
        let bgHex = snap?.desktopBg ?? "#FFFFFF"
        let isDark = bgHex.uppercased() == "#1A1A1A"
        let fgPrimary: Color = isDark ? .white : Color(red: 0.1, green: 0.1, blue: 0.1)
        let fgMuted: Color = isDark ? Color(white: 0.68) : Color(red: 0.5, green: 0.54, blue: 0.51)
        let streak = snap?.streakDays ?? 0
        let focusMin = snap?.todayFocusMin ?? 0
        let openCount = snap?.todayOpenCount ?? 0
        let kind = snap?.desktopKind ?? "habits"
        let tasks = snap?.topTasks ?? []

        let lblTodo = snap?.labelTodo ?? "Todo"
        let lblFocus = snap?.labelFocus ?? "Focus"
        let lblToday = snap?.labelToday ?? "Today"
        let lblMin = snap?.labelMinUnit ?? "m"
        let lblDays = snap?.labelDaysUnit ?? "d"
        let lblEmpty = snap?.labelEmpty ?? "No tasks"

        if family == .accessoryRectangular {
            VStack(alignment: .leading, spacing: 2) {
                Text("demov1 · \\(streak)\\(lblDays)")
                    .font(.caption.bold())
                Text("\\(openCount) \\(lblTodo) · \\(focusMin)\\(lblMin)")
                    .font(.caption2)
            }
        } else {
            ZStack {
                colorFromHex(bgHex)
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text(kind == "focus" ? "demov1 · \\(lblFocus)" : "demov1 · \\(lblTodo)")
                            .font(.system(size: 13, weight: .bold))
                            .foregroundColor(fgPrimary)
                        Spacer()
                        Text("\\(streak)\\(lblDays)")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundColor(fgMuted)
                    }

                    if kind == "focus" {
                        Spacer()
                        Text(String(format: "%02d:00", snap?.pomodoroMin ?? 25))
                            .font(.system(size: 28, weight: .bold, design: .rounded))
                            .foregroundColor(fgPrimary)
                        Text("\\(lblToday) \\(focusMin)\\(lblMin)")
                            .font(.system(size: 11))
                            .foregroundColor(fgMuted)
                        Spacer()
                    } else {
                        if tasks.isEmpty {
                            Text(lblEmpty)
                                .font(.system(size: 12))
                                .foregroundColor(fgMuted)
                        } else {
                            let limit = family == .systemLarge ? 6 : 3
                            ForEach(tasks.prefix(limit)) { item in
                                Text("\\(item.done ? "✓" : "•") \\(item.title)")
                                    .font(.system(size: 12))
                                    .foregroundColor(item.done ? fgMuted : fgPrimary)
                                    .lineLimit(1)
                            }
                        }
                        Spacer(minLength: 0)
                    }
                }
                .padding(14)
            }
        }
    }
}

@main
struct Demov1WidgetBundle: WidgetBundle {
    var body: some Widget {
        Demov1Widget()
    }
}

struct Demov1Widget: Widget {
    let kind: String = "Demov1Widget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Demov1Provider()) { entry in
            Demov1WidgetView(entry: entry)
        }
        .configurationDisplayName("demov1")
        .description("Today's habits, streak & focus timer.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    }
}
`;

const IOS_BRIDGE_SWIFT = `import Foundation
import WidgetKit

@objc(Demov1WidgetModule)
class Demov1WidgetModule: NSObject {
    @objc
    static func requiresMainQueueSetup() -> Bool {
        return false
    }

    @objc(syncWidgetData:resolver:rejecter:)
    func syncWidgetData(_ snapshotJson: String, resolver resolve: @escaping (Any?) -> Void, rejecter reject: @escaping (String?, String?, Error?) -> Void) {
        if let defaults = UserDefaults(suiteName: "group.com.demov1.app") {
            defaults.set(snapshotJson, forKey: "snapshot_json")
            defaults.synchronize()
        }
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        resolve(true)
    }
}
`;

const IOS_BRIDGE_OBJC = `#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(Demov1WidgetModule, NSObject)
RCT_EXTERN_METHOD(syncWidgetData:(NSString *)snapshotJson
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
@end
`;

module.exports = function withDemov1Native(config) {
  config = withEntitlementsPlist(config, (mod) => {
    mod.modResults['com.apple.security.application-groups'] = ['group.com.demov1.app'];
    return mod;
  });

  config = withInfoPlist(config, (mod) => {
    mod.modResults.NSPhotoLibraryUsageDescription =
      mod.modResults.NSPhotoLibraryUsageDescription ||
      '用于上传自定义主题背景图、专注计时器背景图或从相册视频提取提示音（仅在本地处理）。';
    return mod;
  });

  config = withAndroidManifest(config, (mod) => {
    const app = mod.modResults.manifest.application?.[0];
    if (app) {
      app.$['android:allowBackup'] = 'true';
      app.receiver = app.receiver || [];
      const exists = app.receiver.some((r) => r.$?.['android:name'] === '.Demov1WidgetProvider');
      if (!exists) {
        app.receiver.push({
          $: {
            'android:name': '.Demov1WidgetProvider',
            'android:exported': 'true',
            'android:label': 'demov1',
          },
          'intent-filter': [
            {
              action: [{ $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } }],
            },
          ],
          'meta-data': [
            {
              $: {
                'android:name': 'android.appwidget.provider',
                'android:resource': '@xml/demov1_widget_info',
              },
            },
          ],
        });
      }
    }
    return mod;
  });

  config = withMainApplication(config, (mod) => {
    if (mod.modResults.language === 'kt' && !mod.modResults.contents.includes('Demov1WidgetPackage()')) {
      if (mod.modResults.contents.includes('val packages = PackageList(this).packages')) {
        mod.modResults.contents = mod.modResults.contents.replace(
          'val packages = PackageList(this).packages',
          'val packages = PackageList(this).packages\n            packages.add(Demov1WidgetPackage())'
        );
      } else {
        mod.modResults.contents = mod.modResults.contents.replace(
          /PackageList\(this\)\.packages\.apply\s*\{/,
          'PackageList(this).packages.apply {\n              add(Demov1WidgetPackage())'
        );
      }
    }
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      const root = mod.modRequest.platformProjectRoot;
      const javaDir = path.join(root, 'app', 'src', 'main', 'java', 'com', 'demov1', 'app');
      const layoutDir = path.join(root, 'app', 'src', 'main', 'res', 'layout');
      const drawableDir = path.join(root, 'app', 'src', 'main', 'res', 'drawable');
      const xmlDir = path.join(root, 'app', 'src', 'main', 'res', 'xml');

      for (const d of [javaDir, layoutDir, drawableDir, xmlDir]) {
        fs.mkdirSync(d, { recursive: true });
      }
      fs.writeFileSync(path.join(layoutDir, 'demov1_widget.xml'), WIDGET_LAYOUT_XML, 'utf8');
      fs.writeFileSync(path.join(drawableDir, 'demov1_widget_bg.xml'), WIDGET_BG_XML, 'utf8');
      fs.writeFileSync(path.join(xmlDir, 'demov1_widget_info.xml'), WIDGET_INFO_XML, 'utf8');
      fs.writeFileSync(path.join(javaDir, 'Demov1WidgetProvider.kt'), WIDGET_PROVIDER_KT, 'utf8');
      fs.writeFileSync(path.join(javaDir, 'Demov1WidgetModule.kt'), WIDGET_MODULE_KT, 'utf8');
      fs.writeFileSync(path.join(javaDir, 'Demov1WidgetPackage.kt'), WIDGET_PACKAGE_KT, 'utf8');
      return mod;
    },
  ]);

  config = withGradleProperties(config, (mod) => {
    const idx = mod.modResults.findIndex((p) => p.type === 'property' && p.key === 'android.kotlinVersion');
    if (idx >= 0) mod.modResults[idx].value = '1.9.25';
    else mod.modResults.push({ type: 'property', key: 'android.kotlinVersion', value: '1.9.25' });
    return mod;
  });

  config = withProjectBuildGradle(config, (mod) => {
    if (mod.modResults.language === 'groovy') {
      mod.modResults.contents = mod.modResults.contents.replace(
        /classpath\(['"]org\.jetbrains\.kotlin:kotlin-gradle-plugin['"]\)/g,
        "classpath('org.jetbrains.kotlin:kotlin-gradle-plugin:1.9.25')"
      );
    }
    return mod;
  });

  // iOS WidgetKit Extension files + App Group Swift bridge
  config = withDangerousMod(config, [
    'ios',
    async (mod) => {
      const iosRoot = mod.modRequest.platformProjectRoot;
      const appName = mod.modRequest.projectName || 'demov1';
      const widgetDir = path.join(iosRoot, 'Demov1Widget');
      const appDir = path.join(iosRoot, appName);

      fs.mkdirSync(widgetDir, { recursive: true });
      fs.mkdirSync(appDir, { recursive: true });

      fs.writeFileSync(path.join(widgetDir, 'Info.plist'), IOS_WIDGET_INFO_PLIST, 'utf8');
      fs.writeFileSync(path.join(widgetDir, 'Demov1Widget.entitlements'), IOS_WIDGET_ENTITLEMENTS, 'utf8');
      fs.writeFileSync(path.join(widgetDir, 'Demov1Widget.swift'), IOS_WIDGET_SWIFT, 'utf8');
      fs.writeFileSync(path.join(appDir, 'Demov1WidgetBridge.swift'), IOS_BRIDGE_SWIFT, 'utf8');
      fs.writeFileSync(path.join(appDir, 'Demov1WidgetBridge.m'), IOS_BRIDGE_OBJC, 'utf8');
      return mod;
    },
  ]);

  config = withXcodeProject(config, (mod) => {
    const project = mod.modResults;
    const appName = mod.modRequest.projectName || 'demov1';
    const mainTarget = project.getFirstTarget();

    // Add Swift/ObjC bridge files to main app target (Expo's main app group has no 'path', so prefix with appName)
    const appGroupKey = project.findPBXGroupKey({ name: appName }) || project.getFirstProject().firstProject.mainGroup;
    if (!project.hasFile(`${appName}/Demov1WidgetBridge.swift`)) {
      project.addSourceFile(`${appName}/Demov1WidgetBridge.swift`, { target: mainTarget.uuid }, appGroupKey);
    }
    if (!project.hasFile(`${appName}/Demov1WidgetBridge.m`)) {
      project.addSourceFile(`${appName}/Demov1WidgetBridge.m`, { target: mainTarget.uuid }, appGroupKey);
    }

    // Add Demov1Widget WidgetKit app_extension target once
    const existingTarget = project.pbxTargetByName('Demov1Widget');
    if (!existingTarget) {
      const widgetTarget = project.addTarget('Demov1Widget', 'app_extension', 'Demov1Widget', 'com.demov1.app.widget');
      const widgetGroup = project.addPbxGroup(
        ['Info.plist', 'Demov1Widget.entitlements'],
        'Demov1Widget',
        'Demov1Widget'
      );
      const rootGroupKey = project.getFirstProject().firstProject.mainGroup;
      project.addToPbxGroup(widgetGroup.uuid, rootGroupKey);

      project.addBuildPhase([], 'PBXSourcesBuildPhase', 'Sources', widgetTarget.uuid);
      // Bare filename relative to widgetGroup (whose path is already 'Demov1Widget')
      project.addSourceFile('Demov1Widget.swift', { target: widgetTarget.uuid }, widgetGroup.uuid);
      project.addBuildPhase(['WidgetKit.framework', 'SwiftUI.framework'], 'PBXFrameworksBuildPhase', 'Frameworks', widgetTarget.uuid);
      project.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', widgetTarget.uuid);

      const configs = project.pbxXCBuildConfigurationSection();
      for (const key of Object.keys(configs)) {
        const cfg = configs[key];
        const bid = String(cfg?.buildSettings?.PRODUCT_BUNDLE_IDENTIFIER || '').replace(/"/g, '');
        if (bid === 'com.demov1.app.widget') {
          cfg.buildSettings.SWIFT_VERSION = '5.0';
          cfg.buildSettings.IPHONEOS_DEPLOYMENT_TARGET = '16.0';
          cfg.buildSettings.TARGETED_DEVICE_FAMILY = '"1,2"';
          cfg.buildSettings.INFOPLIST_FILE = '"Demov1Widget/Info.plist"';
          cfg.buildSettings.CODE_SIGN_ENTITLEMENTS = '"Demov1Widget/Demov1Widget.entitlements"';
          cfg.buildSettings.GENERATE_INFOPLIST_FILE = 'NO';
          cfg.buildSettings.SKIP_INSTALL = 'YES';
          cfg.buildSettings.APPLICATION_EXTENSION_API_ONLY = 'YES';
          cfg.buildSettings.MARKETING_VERSION = '1.0.0';
          cfg.buildSettings.CURRENT_PROJECT_VERSION = '1';
          cfg.buildSettings.LD_RUNPATH_SEARCH_PATHS = '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"';
        }
      }
    }
    return mod;
  });

  return config;
};
