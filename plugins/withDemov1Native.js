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
    android:widgetCategory="home_screen|keyguard" />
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

                    if (kind == "focus") {
                        title = "demov1 · Focus"
                        subtitle = "Today \${focusMin}m · Streak \${streak}d"
                        body = String.format("%02d:00", pomoMin)
                    } else {
                        val openCount = obj.optInt("todayOpenCount", 0)
                        title = "demov1 · Todo"
                        subtitle = "\${openCount} open · Streak \${streak}d"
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

  return config;
};
