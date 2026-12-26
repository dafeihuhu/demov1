// Expo Config Plugin: Configures iOS App Group, Kotlin 1.9.25, and Interactive Photo/Audio Widgets for Android 14+ & iOS 17+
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

// Android 14 (API 34) RemoteViews strictly whitelists FrameLayout/LinearLayout/ImageView/TextView (NO bare <View>)
const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/demov1_widget_bg">

    <ImageView
        android:id="@+id/widget_bg_tint"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:src="@drawable/demov1_widget_bg"
        android:scaleType="fitXY"
        android:contentDescription="@null" />

    <ImageView
        android:id="@+id/widget_bg_image"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:scaleType="centerCrop"
        android:visibility="gone"
        android:contentDescription="@null" />

    <ImageView
        android:id="@+id/widget_bg_scrim"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:src="@drawable/demov1_widget_scrim"
        android:scaleType="fitXY"
        android:visibility="gone"
        android:contentDescription="@null" />

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:orientation="vertical"
        android:padding="13dp">

        <LinearLayout
            android:id="@+id/widget_header"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:orientation="vertical">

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
                android:layout_marginTop="2dp"
                android:text="Today"
                android:textColor="#5F5E5A"
                android:textSize="11sp"
                android:maxLines="1"
                android:ellipsize="end" />
        </LinearLayout>

        <TextView
            android:id="@+id/widget_focus_body"
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="center"
            android:text="25:00"
            android:textColor="#1A1A1A"
            android:textSize="28sp"
            android:textStyle="bold"
            android:visibility="gone" />

        <TextView
            android:id="@+id/widget_empty_text"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="No tasks"
            android:textColor="#5F5E5A"
            android:textSize="12sp"
            android:visibility="gone" />

        <LinearLayout
            android:id="@+id/widget_tasks_container"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:orientation="vertical">

            <TextView
                android:id="@+id/widget_task_0"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:paddingTop="3dp"
                android:paddingBottom="3dp"
                android:textColor="#1A1A1A"
                android:textSize="12.5sp"
                android:maxLines="1"
                android:ellipsize="end"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_task_1"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:paddingTop="3dp"
                android:paddingBottom="3dp"
                android:textColor="#1A1A1A"
                android:textSize="12.5sp"
                android:maxLines="1"
                android:ellipsize="end"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_task_2"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:paddingTop="3dp"
                android:paddingBottom="3dp"
                android:textColor="#1A1A1A"
                android:textSize="12.5sp"
                android:maxLines="1"
                android:ellipsize="end"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_task_3"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:paddingTop="3dp"
                android:paddingBottom="3dp"
                android:textColor="#1A1A1A"
                android:textSize="12.5sp"
                android:maxLines="1"
                android:ellipsize="end"
                android:visibility="gone" />
        </LinearLayout>
    </LinearLayout>
</FrameLayout>
`;

const WIDGET_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#FFFFFF" />
    <corners android:radius="20dp" />
</shape>
`;

const WIDGET_SCRIM_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#78FFFFFF" />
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
    android:previewLayout="@layout/demov1_widget"
    android:previewImage="@mipmap/ic_launcher"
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
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

class Demov1WidgetProvider : AppWidgetProvider() {

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_TOGGLE_TASK) {
            val taskId = intent.getStringExtra(EXTRA_TASK_ID) ?: return
            handleTaskToggle(context, taskId)
        }
    }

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
        const val KEY_PENDING_TOGGLES = "pending_toggles_json"
        const val ACTION_TOGGLE_TASK = "com.demov1.app.ACTION_TOGGLE_TASK"
        const val EXTRA_TASK_ID = "extra_task_id"

        private var activePlayer: MediaPlayer? = null
        private val mainHandler = Handler(Looper.getMainLooper())
        private var stopRunnable: Runnable? = null

        private fun stopPlayer() {
            stopRunnable?.let { mainHandler.removeCallbacks(it) }
            stopRunnable = null
            try {
                activePlayer?.stop()
                activePlayer?.release()
            } catch (_: Exception) {}
            activePlayer = null
        }

        private fun playTaskSound(
            context: Context,
            soundId: String,
            customUri: String?,
            startSec: Double,
            endSec: Double
        ) {
            if (soundId == "silent") return
            stopPlayer()
            try {
                val attrs = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()

                if (soundId == "custom" && !customUri.isNullOrEmpty()) {
                    val normalizedPath = customUri.removePrefix("file://")
                    val canUseFile = File(normalizedPath).exists()
                    val isContentUri = customUri.startsWith("content://")
                    if (canUseFile || isContentUri) {
                        val mp = MediaPlayer()
                        mp.setAudioAttributes(attrs)
                        if (isContentUri) {
                            mp.setDataSource(context.applicationContext, Uri.parse(customUri))
                        } else {
                            mp.setDataSource(normalizedPath)
                        }
                        mp.prepare()
                        val sMs = (startSec.coerceAtLeast(0.0) * 1000).toInt()
                        val eMs = (endSec.coerceAtLeast(startSec + 0.3) * 1000).toInt()
                        if (sMs > 0 && sMs < mp.duration) mp.seekTo(sMs)
                        mp.setOnCompletionListener { stopPlayer() }
                        mp.start()
                        activePlayer = mp
                        val durMs = (eMs - sMs).coerceIn(300, 30000).toLong()
                        val r = Runnable { stopPlayer() }
                        stopRunnable = r
                        mainHandler.postDelayed(r, durMs)
                        return
                    }
                }

                val resId = when (soundId) {
                    "soft" -> R.raw.demov1_soft
                    "celebrate" -> R.raw.demov1_celebrate
                    else -> R.raw.demov1_chime
                }
                val afd = context.applicationContext.resources.openRawResourceFd(resId) ?: return
                val mp = MediaPlayer()
                try {
                    mp.setAudioAttributes(attrs)
                    mp.setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
                } finally {
                    afd.close()
                }
                mp.prepare()
                mp.setOnCompletionListener { stopPlayer() }
                mp.start()
                activePlayer = mp
            } catch (_: Exception) {
                stopPlayer()
            }
        }

        private fun handleTaskToggle(context: Context, taskId: String) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val raw = prefs.getString(KEY_SNAPSHOT, null) ?: return
            try {
                val obj = JSONObject(raw)
                val todayKey = obj.optString("todayKey", "")
                val arr = obj.optJSONArray("topTasks") ?: return
                var toggledToDone = false
                var soundId = "chime"
                var customUri: String? = null
                var startSec = 0.0
                var endSec = 5.0
                val prevOpenCount = obj.optInt("todayOpenCount", arr.length())
                var foundTask = false

                for (i in 0 until arr.length()) {
                    val item = arr.optJSONObject(i) ?: continue
                    if (item.optString("id") == taskId) {
                        val done = !item.optBoolean("done", false)
                        item.put("done", done)
                        toggledToDone = done
                        foundTask = true
                        soundId = item.optString("soundId", "chime")
                        customUri = if (item.isNull("customSoundUri")) null else item.optString("customSoundUri", "")
                        startSec = item.optDouble("startSec", 0.0)
                        endSec = item.optDouble("endSec", 5.0)
                        break
                    }
                }
                if (foundTask) {
                    val nextOpen = (prevOpenCount + if (toggledToDone) -1 else 1).coerceAtLeast(0)
                    obj.put("todayOpenCount", nextOpen)
                }

                val pendingRaw = prefs.getString(KEY_PENDING_TOGGLES, "[]") ?: "[]"
                val pendingArr = try { JSONArray(pendingRaw) } catch (_: Exception) { JSONArray() }
                val rec = JSONObject()
                rec.put("taskId", taskId)
                rec.put("dateKey", todayKey)
                rec.put("done", toggledToDone)
                pendingArr.put(rec)

                prefs.edit()
                    .putString(KEY_SNAPSHOT, obj.toString())
                    .putString(KEY_PENDING_TOGGLES, pendingArr.toString())
                    .apply()

                updateAllWidgets(context)

                if (toggledToDone) {
                    playTaskSound(context, soundId, customUri, startSec, endSec)
                }
            } catch (_: Exception) {
            }
        }

        private fun decodeSampledBitmap(filePath: String, reqSize: Int = 512): Bitmap? {
            return try {
                val clean = filePath.removePrefix("file://")
                val f = File(clean)
                if (!f.exists()) return null
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeFile(clean, bounds)
                var sample = 1
                while (bounds.outWidth / sample > reqSize || bounds.outHeight / sample > reqSize) {
                    sample *= 2
                }
                val opts = BitmapFactory.Options().apply { inSampleSize = sample }
                BitmapFactory.decodeFile(clean, opts)
            } catch (_: Exception) {
                null
            }
        }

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
            val taskViewIds = intArrayOf(R.id.widget_task_0, R.id.widget_task_1, R.id.widget_task_2, R.id.widget_task_3)

            var title = "demov1"
            var subtitle = "0"
            var bgHex = "#FFFFFF"
            var hasPhotoBg = false
            var isFocus = false

            for (vid in taskViewIds) views.setViewVisibility(vid, View.GONE)
            views.setViewVisibility(R.id.widget_focus_body, View.GONE)
            views.setViewVisibility(R.id.widget_empty_text, View.GONE)
            views.setViewVisibility(R.id.widget_tasks_container, View.GONE)
            views.setViewVisibility(R.id.widget_bg_image, View.GONE)
            views.setViewVisibility(R.id.widget_bg_scrim, View.GONE)
            views.setViewVisibility(R.id.widget_bg_tint, View.VISIBLE)

            if (raw != null) {
                try {
                    val obj = JSONObject(raw)
                    val kind = obj.optString("desktopKind", "habits")
                    val streak = obj.optInt("streakDays", 0)
                    val focusMin = obj.optInt("todayFocusMin", 0)
                    val pomoMin = obj.optInt("pomodoroMin", 25)
                    bgHex = obj.optString("desktopBg", "#FFFFFF")
                    val bgMode = obj.optString("desktopBgMode", "color")
                    val bgImgPath = if (obj.isNull("desktopBgImagePath")) null else obj.optString("desktopBgImagePath", "")

                    if (bgMode == "image" && !bgImgPath.isNullOrEmpty()) {
                        val bmp = decodeSampledBitmap(bgImgPath, 512)
                        if (bmp != null) {
                            views.setImageViewBitmap(R.id.widget_bg_image, bmp)
                            views.setViewVisibility(R.id.widget_bg_tint, View.GONE)
                            views.setViewVisibility(R.id.widget_bg_image, View.VISIBLE)
                            views.setViewVisibility(R.id.widget_bg_scrim, View.VISIBLE)
                            hasPhotoBg = true
                        }
                    }

                    val lblTodo = obj.optString("labelTodo", "Todo")
                    val lblFocus = obj.optString("labelFocus", "Focus")
                    val lblOpen = obj.optString("labelOpen", "Open")
                    val lblStreak = obj.optString("labelStreak", "Streak")
                    val lblDays = obj.optString("labelDaysUnit", "d")
                    val lblToday = obj.optString("labelToday", "Today")
                    val lblMin = obj.optString("labelMinUnit", "m")
                    val lblEmpty = obj.optString("labelEmpty", "No tasks")

                    if (kind == "focus") {
                        isFocus = true
                        title = "demov1 · \${lblFocus}"
                        subtitle = "\${lblToday} \${focusMin}\${lblMin} · \${lblStreak} \${streak}\${lblDays}"
                        views.setTextViewText(R.id.widget_focus_body, String.format("%02d:00", pomoMin))
                        views.setViewVisibility(R.id.widget_focus_body, View.VISIBLE)
                    } else {
                        val openCount = obj.optInt("todayOpenCount", 0)
                        title = "demov1 · \${lblTodo}"
                        subtitle = "\${lblOpen} \${openCount} · \${lblStreak} \${streak}\${lblDays}"
                        val arr = obj.optJSONArray("topTasks")
                        if (arr == null || arr.length() == 0) {
                            views.setTextViewText(R.id.widget_empty_text, lblEmpty)
                            views.setViewVisibility(R.id.widget_empty_text, View.VISIBLE)
                        } else {
                            views.setViewVisibility(R.id.widget_tasks_container, View.VISIBLE)
                            val count = minOf(arr.length(), taskViewIds.size)
                            for (i in 0 until count) {
                                val item = arr.optJSONObject(i) ?: continue
                                val tid = item.optString("id", "")
                                val tTitle = item.optString("title", "")
                                val done = item.optBoolean("done", false)
                                val rowId = taskViewIds[i]
                                views.setTextViewText(rowId, (if (done) "✓ " else "○ ") + tTitle)
                                views.setViewVisibility(rowId, View.VISIBLE)

                                val toggleIntent = Intent(context, Demov1WidgetProvider::class.java).apply {
                                    action = ACTION_TOGGLE_TASK
                                    putExtra(EXTRA_TASK_ID, tid)
                                }
                                val pi = PendingIntent.getBroadcast(
                                    context,
                                    appWidgetId * 10 + i + 1,
                                    toggleIntent,
                                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                                )
                                views.setOnClickPendingIntent(rowId, pi)
                            }
                        }
                    }
                } catch (_: Exception) {
                }
            }

            val isDark = !hasPhotoBg && bgHex.equals("#1A1A1A", ignoreCase = true)
            if (!hasPhotoBg) {
                try {
                    views.setInt(R.id.widget_bg_tint, "setColorFilter", Color.parseColor(bgHex))
                } catch (_: Exception) {}
            }
            val fgMain = Color.parseColor(if (isDark) "#FFFFFF" else "#1A1A1A")
            val fgSub = Color.parseColor(if (isDark) "#A3A3A3" else "#5F5E5A")
            views.setTextColor(R.id.widget_title, fgMain)
            views.setTextColor(R.id.widget_subtitle, fgSub)
            views.setTextColor(R.id.widget_focus_body, fgMain)
            views.setTextColor(R.id.widget_empty_text, fgSub)
            for (vid in taskViewIds) {
                views.setTextColor(vid, fgMain)
            }
            views.setTextViewText(R.id.widget_title, title)
            views.setTextViewText(R.id.widget_subtitle, subtitle)

            val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            if (launchIntent != null) {
                val pending = PendingIntent.getActivity(
                    context,
                    0,
                    launchIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.widget_header, pending)
                if (isFocus) {
                    views.setOnClickPendingIntent(R.id.widget_focus_body, pending)
                }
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
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun syncWidgetBgImage(filePath: String, promise: Promise) {
        try {
            Demov1WidgetProvider.updateAllWidgets(reactContext)
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun syncWidgetCustomSound(fileName: String, filePath: String, promise: Promise) {
        promise.resolve(true)
    }

    @ReactMethod
    fun consumePendingToggles(promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                Demov1WidgetProvider.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val pending = prefs.getString(Demov1WidgetProvider.KEY_PENDING_TOGGLES, "[]") ?: "[]"
            prefs.edit().remove(Demov1WidgetProvider.KEY_PENDING_TOGGLES).apply()
            promise.resolve(pending)
        } catch (_: Exception) {
            promise.resolve("[]")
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
        } catch (_: Exception) {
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
import AppIntents
import AVFoundation
import ImageIO
import UIKit

private let kAppGroupSuite = "group.com.demov1.app"
private let kSnapshotKey = "snapshot_json"
private let kPendingTogglesKey = "pending_toggles_json"

struct Demov1WidgetTask: Codable, Identifiable {
    let id: String
    let title: String
    var done: Bool
    let soundId: String?
    let customSoundUri: String?
    let customSoundFileName: String?
    let startSec: Double?
    let endSec: Double?
}

struct Demov1Snapshot: Codable {
    var todayKey: String?
    var todayOpenCount: Int?
    var streakDays: Int?
    var todayFocusMin: Int?
    var pomodoroMin: Int?
    var desktopKind: String?
    var desktopBg: String?
    var desktopBgMode: String?
    var desktopBgImagePath: String?
    var labelTodo: String?
    var labelFocus: String?
    var labelOpen: String?
    var labelStreak: String?
    var labelDaysUnit: String?
    var labelToday: String?
    var labelMinUnit: String?
    var labelEmpty: String?
    var topTasks: [Demov1WidgetTask]?
}

struct PendingWidgetToggle: Codable {
    let taskId: String
    let dateKey: String
    let done: Bool
}

@available(iOS 17.0, *)
struct ToggleDemov1TaskIntent: AppIntent {
    static var title: LocalizedStringResource = "Toggle Task"
    static var openAppWhenRun: Bool = false

    @Parameter(title: "Task ID")
    var taskId: String

    init() { self.taskId = "" }
    init(taskId: String) { self.taskId = taskId }

    func perform() async throws -> some IntentResult {
        guard let defaults = UserDefaults(suiteName: kAppGroupSuite),
              let raw = defaults.string(forKey: kSnapshotKey),
              let data = raw.data(using: .utf8),
              var snap = try? JSONDecoder().decode(Demov1Snapshot.self, from: data),
              var tasks = snap.topTasks else {
            return .result()
        }

        var toggledDone = false
        var foundTask = false
        var playSoundId = "chime"
        var customFileName: String? = nil
        var startSec: Double = 0
        var endSec: Double = 5
        let prevOpenCount = snap.todayOpenCount ?? tasks.filter { !$0.done }.count

        for i in tasks.indices {
            if tasks[i].id == taskId {
                tasks[i].done.toggle()
                toggledDone = tasks[i].done
                foundTask = true
                playSoundId = tasks[i].soundId ?? "chime"
                customFileName = tasks[i].customSoundFileName
                startSec = max(0, tasks[i].startSec ?? 0)
                endSec = max(startSec + 0.3, tasks[i].endSec ?? (startSec + 5))
                break
            }
        }
        snap.topTasks = tasks
        if foundTask {
            snap.todayOpenCount = max(0, prevOpenCount + (toggledDone ? -1 : 1))
        }

        if let encoded = try? JSONEncoder().encode(snap), let outStr = String(data: encoded, encoding: .utf8) {
            defaults.set(outStr, forKey: kSnapshotKey)
        }

        var pending: [PendingWidgetToggle] = []
        if let pRaw = defaults.string(forKey: kPendingTogglesKey),
           let pData = pRaw.data(using: .utf8),
           let decoded = try? JSONDecoder().decode([PendingWidgetToggle].self, from: pData) {
            pending = decoded
        }
        pending.append(PendingWidgetToggle(taskId: taskId, dateKey: snap.todayKey ?? "", done: toggledDone))
        if let pEnc = try? JSONEncoder().encode(pending), let pStr = String(data: pEnc, encoding: .utf8) {
            defaults.set(pStr, forKey: kPendingTogglesKey)
        }
        defaults.synchronize()
        WidgetCenter.shared.reloadAllTimelines()

        if toggledDone && playSoundId != "silent" {
            var player: AVAudioPlayer? = nil
            var isCustom = false

            try? AVAudioSession.sharedInstance().setCategory(.ambient, options: [.mixWithOthers])
            try? AVAudioSession.sharedInstance().setActive(true)

            if playSoundId == "custom",
               let fname = customFileName,
               let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: kAppGroupSuite) {
                let soundsDir = container.appendingPathComponent("sounds")
                let baseName = (fname as NSString).deletingPathExtension
                let m4aCandidate = soundsDir.appendingPathComponent("\\(baseName).m4a")
                let rawCandidate = soundsDir.appendingPathComponent(fname)
                for candidate in [m4aCandidate, rawCandidate] {
                    if FileManager.default.fileExists(atPath: candidate.path),
                       let p = try? AVAudioPlayer(contentsOf: candidate) {
                        player = p
                        isCustom = true
                        break
                    }
                }
            }

            if player == nil {
                let resName: String
                switch playSoundId {
                case "soft": resName = "soft"
                case "celebrate": resName = "celebrate"
                default: resName = "chime"
                }
                if let builtinUrl = Bundle.main.url(forResource: resName, withExtension: "wav") ?? Bundle.main.url(forResource: "chime", withExtension: "wav") {
                    player = try? AVAudioPlayer(contentsOf: builtinUrl)
                    isCustom = false
                }
            }

            if let p = player {
                if isCustom && startSec > 0 && startSec < p.duration {
                    p.currentTime = startSec
                }
                p.play()
                let playSec = isCustom ? min(max(endSec - startSec, 0.35), 10.0) : 0.75
                try? await Task.sleep(nanoseconds: UInt64(playSec * 1_000_000_000))
                p.stop()
            }
        }
        return .result()
    }
}

struct Demov1Entry: TimelineEntry {
    let date: Date
    let snapshot: Demov1Snapshot?
    let bgImage: UIImage?
}

struct Demov1Provider: TimelineProvider {
    private func loadSnapshot() -> Demov1Snapshot? {
        guard let defaults = UserDefaults(suiteName: kAppGroupSuite),
              let raw = defaults.string(forKey: kSnapshotKey),
              let data = raw.data(using: .utf8) else {
            return nil
        }
        return try? JSONDecoder().decode(Demov1Snapshot.self, from: data)
    }

    private func loadDownsampledImage(at url: URL, maxPixelSize: CGFloat = 640) -> UIImage? {
        let sourceOpts = [kCGImageSourceShouldCache: false] as CFDictionary
        guard let src = CGImageSourceCreateWithURL(url as CFURL, sourceOpts) else { return nil }
        let thumbOpts = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: maxPixelSize,
        ] as CFDictionary
        guard let cgImg = CGImageSourceCreateThumbnailAtIndex(src, 0, thumbOpts) else { return nil }
        return UIImage(cgImage: cgImg)
    }

    private func loadBgImage(_ snap: Demov1Snapshot?) -> UIImage? {
        guard snap?.desktopBgMode == "image",
              let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: kAppGroupSuite) else {
            return nil
        }
        let imgUrl = container.appendingPathComponent("widget_bg.jpg")
        guard FileManager.default.fileExists(atPath: imgUrl.path) else { return nil }
        return loadDownsampledImage(at: imgUrl, maxPixelSize: 640)
    }

    func placeholder(in context: Context) -> Demov1Entry {
        Demov1Entry(date: Date(), snapshot: nil, bgImage: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (Demov1Entry) -> Void) {
        let s = loadSnapshot()
        completion(Demov1Entry(date: Date(), snapshot: s, bgImage: loadBgImage(s)))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Demov1Entry>) -> Void) {
        let s = loadSnapshot()
        let entry = Demov1Entry(date: Date(), snapshot: s, bgImage: loadBgImage(s))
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

extension View {
    @ViewBuilder
    func demov1WidgetBackground<BG: View>(addLegacyPadding: Bool = true, @ViewBuilder background: () -> BG) -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) {
                background()
            }
        } else if addLegacyPadding {
            self.padding(14).background(background())
        } else {
            self.background(background())
        }
    }
}

struct Demov1WidgetView: View {
    @Environment(\\.widgetFamily) var family
    var entry: Demov1Entry

    var body: some View {
        let snap = entry.snapshot
        let bgHex = snap?.desktopBg ?? "#FFFFFF"
        let hasPhoto = entry.bgImage != nil
        let isDark = !hasPhoto && bgHex.uppercased() == "#1A1A1A"
        let fgPrimary: Color = isDark ? .white : Color(red: 0.1, green: 0.1, blue: 0.1)
        let fgMuted: Color = isDark ? Color(white: 0.68) : Color(red: 0.37, green: 0.37, blue: 0.35)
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
            .demov1WidgetBackground(addLegacyPadding: false) {
                Color.clear
            }
        } else {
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
                        let limit = family == .systemLarge ? 5 : 3
                        ForEach(tasks.prefix(limit)) { item in
                            if #available(iOS 17.0, *) {
                                Button(intent: ToggleDemov1TaskIntent(taskId: item.id)) {
                                    Text("\\(item.done ? "✓" : "○") \\(item.title)")
                                        .font(.system(size: 12.5, weight: .medium))
                                        .foregroundColor(item.done ? fgMuted : fgPrimary)
                                        .lineLimit(1)
                                        .frame(maxWidth: .infinity, alignment: .leading)
                                }
                                .buttonStyle(.plain)
                            } else {
                                Text("\\(item.done ? "✓" : "○") \\(item.title)")
                                    .font(.system(size: 12.5, weight: .medium))
                                    .foregroundColor(item.done ? fgMuted : fgPrimary)
                                    .lineLimit(1)
                            }
                        }
                    }
                    Spacer(minLength: 0)
                }
            }
            .demov1WidgetBackground {
                if let uiImg = entry.bgImage {
                    ZStack {
                        Image(uiImage: uiImg)
                            .resizable()
                            .scaledToFill()
                        Color.white.opacity(0.45)
                    }
                } else {
                    colorFromHex(bgHex)
                }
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
import AVFoundation

@objc(Demov1WidgetModule)
class Demov1WidgetModule: NSObject {
    private let suiteName = "group.com.demov1.app"

    @objc
    static func requiresMainQueueSetup() -> Bool {
        return false
    }

    @objc(syncWidgetData:resolver:rejecter:)
    func syncWidgetData(_ snapshotJson: String, resolver resolve: @escaping (Any?) -> Void, rejecter reject: @escaping (String?, String?, Error?) -> Void) {
        if let defaults = UserDefaults(suiteName: suiteName) {
            defaults.set(snapshotJson, forKey: "snapshot_json")
            defaults.synchronize()
        }
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        resolve(true)
    }

    @objc(syncWidgetBgImage:resolver:rejecter:)
    func syncWidgetBgImage(_ filePath: String, resolver resolve: @escaping (Any?) -> Void, rejecter reject: @escaping (String?, String?, Error?) -> Void) {
        if let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: suiteName) {
            let dst = container.appendingPathComponent("widget_bg.jpg")
            let src = URL(fileURLWithPath: filePath)
            try? FileManager.default.removeItem(at: dst)
            try? FileManager.default.copyItem(at: src, to: dst)
        }
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        resolve(true)
    }

    @objc(syncWidgetCustomSound:filePath:resolver:rejecter:)
    func syncWidgetCustomSound(_ fileName: String, filePath: String, resolver resolve: @escaping (Any?) -> Void, rejecter reject: @escaping (String?, String?, Error?) -> Void) {
        guard let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: suiteName) else {
            resolve(fileName)
            return
        }
        let dir = container.appendingPathComponent("sounds", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let src = URL(fileURLWithPath: filePath)
        let ext = src.pathExtension.lowercased()

        // Transcode video containers (.mp4/.mov/.m4v) into .m4a so AVAudioPlayer inside WidgetKit can play them directly
        if ext == "mp4" || ext == "mov" || ext == "m4v" {
            let baseName = (fileName as NSString).deletingPathExtension
            let m4aName = "\\(baseName).m4a"
            let dst = dir.appendingPathComponent(m4aName)
            try? FileManager.default.removeItem(at: dst)
            let asset = AVURLAsset(url: src)
            if let exporter = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetAppleM4A) {
                exporter.outputURL = dst
                exporter.outputFileType = .m4a
                exporter.exportAsynchronously {
                    if exporter.status == .completed {
                        resolve(m4aName)
                    } else {
                        let rawDst = dir.appendingPathComponent(fileName)
                        try? FileManager.default.removeItem(at: rawDst)
                        try? FileManager.default.copyItem(at: src, to: rawDst)
                        resolve(fileName)
                    }
                }
                return
            }
        }

        let dst = dir.appendingPathComponent(fileName)
        try? FileManager.default.removeItem(at: dst)
        try? FileManager.default.copyItem(at: src, to: dst)
        resolve(fileName)
    }

    @objc(consumePendingToggles:rejecter:)
    func consumePendingToggles(_ resolve: @escaping (Any?) -> Void, rejecter reject: @escaping (String?, String?, Error?) -> Void) {
        if let defaults = UserDefaults(suiteName: suiteName) {
            let pending = defaults.string(forKey: "pending_toggles_json") ?? "[]"
            defaults.removeObject(forKey: "pending_toggles_json")
            defaults.synchronize()
            resolve(pending)
            return
        }
        resolve("[]")
    }
}
`;

const IOS_BRIDGE_OBJC = `#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(Demov1WidgetModule, NSObject)
RCT_EXTERN_METHOD(syncWidgetData:(NSString *)snapshotJson
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(syncWidgetBgImage:(NSString *)filePath
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(syncWidgetCustomSound:(NSString *)fileName
                  filePath:(NSString *)filePath
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(consumePendingToggles:(RCTPromiseResolveBlock)resolve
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
      app.receiver = app.receiver.filter((r) => r.$?.['android:name'] !== '.Demov1WidgetProvider');
      app.receiver.push({
        $: {
          'android:name': '.Demov1WidgetProvider',
          'android:exported': 'true',
          'android:label': 'demov1',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
              { $: { 'android:name': 'com.demov1.app.ACTION_TOGGLE_TASK' } },
            ],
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
      const projRoot = mod.modRequest.projectRoot;
      const javaDir = path.join(root, 'app', 'src', 'main', 'java', 'com', 'demov1', 'app');
      const layoutDir = path.join(root, 'app', 'src', 'main', 'res', 'layout');
      const drawableDir = path.join(root, 'app', 'src', 'main', 'res', 'drawable');
      const xmlDir = path.join(root, 'app', 'src', 'main', 'res', 'xml');
      const rawDir = path.join(root, 'app', 'src', 'main', 'res', 'raw');

      for (const d of [javaDir, layoutDir, drawableDir, xmlDir, rawDir]) {
        fs.mkdirSync(d, { recursive: true });
      }
      fs.writeFileSync(path.join(layoutDir, 'demov1_widget.xml'), WIDGET_LAYOUT_XML, 'utf8');
      fs.writeFileSync(path.join(drawableDir, 'demov1_widget_bg.xml'), WIDGET_BG_XML, 'utf8');
      fs.writeFileSync(path.join(drawableDir, 'demov1_widget_scrim.xml'), WIDGET_SCRIM_XML, 'utf8');
      fs.writeFileSync(path.join(xmlDir, 'demov1_widget_info.xml'), WIDGET_INFO_XML, 'utf8');
      fs.writeFileSync(path.join(javaDir, 'Demov1WidgetProvider.kt'), WIDGET_PROVIDER_KT, 'utf8');
      fs.writeFileSync(path.join(javaDir, 'Demov1WidgetModule.kt'), WIDGET_MODULE_KT, 'utf8');
      fs.writeFileSync(path.join(javaDir, 'Demov1WidgetPackage.kt'), WIDGET_PACKAGE_KT, 'utf8');

      for (const sName of ['chime', 'soft', 'celebrate']) {
        const srcWav = path.join(projRoot, 'assets', 'sounds', `${sName}.wav`);
        if (fs.existsSync(srcWav)) {
          fs.copyFileSync(srcWav, path.join(rawDir, `demov1_${sName}.wav`));
        }
      }
      return mod;
    },
  ]);

  config = withGradleProperties(config, (mod) => {
    const setProp = (key, value) => {
      const idx = mod.modResults.findIndex((p) => p.type === 'property' && p.key === key);
      if (idx >= 0) mod.modResults[idx].value = value;
      else mod.modResults.push({ type: 'property', key, value });
    };
    setProp('android.kotlinVersion', '1.9.25');
    // Build only real phone ARM architectures (arm64-v8a + armeabi-v7a), stripping 34 MB of PC emulator x86/x86_64 bloat
    setProp('reactNativeArchitectures', 'armeabi-v7a,arm64-v8a');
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

  // iOS WidgetKit Extension files + WAV resources + App Group Swift bridge
  config = withDangerousMod(config, [
    'ios',
    async (mod) => {
      const iosRoot = mod.modRequest.platformProjectRoot;
      const projRoot = mod.modRequest.projectRoot;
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

      for (const sName of ['chime', 'soft', 'celebrate']) {
        const srcWav = path.join(projRoot, 'assets', 'sounds', `${sName}.wav`);
        if (fs.existsSync(srcWav)) {
          fs.copyFileSync(srcWav, path.join(widgetDir, `${sName}.wav`));
        }
      }
      return mod;
    },
  ]);

  config = withXcodeProject(config, (mod) => {
    const project = mod.modResults;
    const appName = mod.modRequest.projectName || 'demov1';
    const mainTarget = project.getFirstTarget();

    const appGroupKey = project.findPBXGroupKey({ name: appName }) || project.getFirstProject().firstProject.mainGroup;
    if (!project.hasFile(`${appName}/Demov1WidgetBridge.swift`)) {
      project.addSourceFile(`${appName}/Demov1WidgetBridge.swift`, { target: mainTarget.uuid }, appGroupKey);
    }
    if (!project.hasFile(`${appName}/Demov1WidgetBridge.m`)) {
      project.addSourceFile(`${appName}/Demov1WidgetBridge.m`, { target: mainTarget.uuid }, appGroupKey);
    }

    const existingTarget = project.pbxTargetByName('Demov1Widget');
    if (!existingTarget) {
      const widgetTarget = project.addTarget('Demov1Widget', 'app_extension', 'Demov1Widget', 'com.demov1.app.widget');
      // Empty initial array avoids node-xcode creating spurious PBXBuildFile entries for plist/entitlements
      const widgetGroup = project.addPbxGroup([], 'Demov1Widget', 'Demov1Widget');
      const rootGroupKey = project.getFirstProject().firstProject.mainGroup;
      project.addToPbxGroup(widgetGroup.uuid, rootGroupKey);
      project.addFile('Demov1Widget.entitlements', widgetGroup.uuid);

      project.addBuildPhase([], 'PBXSourcesBuildPhase', 'Sources', widgetTarget.uuid);
      project.addSourceFile('Demov1Widget.swift', { target: widgetTarget.uuid }, widgetGroup.uuid);
      project.addBuildPhase(
        ['WidgetKit.framework', 'SwiftUI.framework', 'AVFoundation.framework', 'AppIntents.framework', 'ImageIO.framework'],
        'PBXFrameworksBuildPhase',
        'Frameworks',
        widgetTarget.uuid
      );
      project.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', widgetTarget.uuid);
      for (const wavName of ['chime.wav', 'soft.wav', 'celebrate.wav']) {
        const wavFile = project.addFile(wavName, widgetGroup.uuid, { lastKnownFileType: 'audio.wav' });
        if (wavFile) {
          wavFile.target = widgetTarget.uuid;
          wavFile.uuid = project.generateUuid();
          project.addToPbxBuildFileSection(wavFile);
          project.addToPbxResourcesBuildPhase(wavFile);
        }
      }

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
