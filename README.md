# demov1 · 原生跨端移动应用工程（iOS + Android）

本工程基于 **方案 A（React Native + Expo Prebuild + 原生桥接模块）** 1:1 完整实现 [PRODUCT_DESIGN_AND_VIBE_CODING_SPEC_FINAL.md](file:///C:/Users/feihe/Documents/New%20project/app-audit-20261105/FINAL/PRODUCT_DESIGN_AND_VIBE_CODING_SPEC_FINAL.md) 与 [demov1_final_prototype.html](file:///c:/Users/feihe/Desktop/antibrain/demov1_final_prototype.html)。

- **应用名称**：`demov1`
- **包名（Bundle ID / Package）**：`com.demov1.app`
- **App Group（Widget 共享存储）**：`group.com.demov1.app`

---

## 1. 工程结构

- `App.tsx`：主应用原生界面（待办、专注、日历、设置 4 大 Tab + 全部底部弹簧弹层与居中弹窗）
- `src/core/engine.ts`：纯业务状态机（重复任务按具体日期独立打卡、当天全部完成计入连击、11 天顺延连击统计、免费/到期 10 条总配额锁、Soft-Lock 本地 Pro 资产拦截、最高水位防回调时间、`393:852` 构图安全钳位与轻柔模糊）
- `src/i18n/index.ts` & `src/locales/*.json`：8 语言国际化体系（`系统 / 简体中文 / 繁體中文 / English / 日本語 / Deutsch / Español / 한국어`）
- `src/bridges/nativeModules.ts`：4 大原生能力桥接（① 离线会员与防改时间校验 ② 每日提醒本地系统通知 ③ 相册视频提音与 `[startSec, endSec]` 精确区间播放 ④ 桌面/锁屏小组件快照同步）
- `src/components/SpringBottomSheet.tsx`：刚度 `260`、阻尼 `24`、遮罩 `0.45` 的统一底部滑出弹层
- `src/components/WheelDurationModal.tsx`：白底 `1–200` 分钟滚轮时长选择器
- `plugins/withDemov1Native.js`：Expo 原生配置插件（自动注入 iOS App Group、相册/音频权限及 Android Billing/精确闹钟权限）
- `tests/engine.test.mjs`：自动化回归测试套件
- `.github/workflows/build-mobile.yml`：GitHub Actions 云端自动打包工作流（同时产出 **Android `.apk`** 与 **iOS 无签名 `.ipa`**）

---

## 2. 通过 GitHub Actions 云端自动出包（推荐，免配本地复杂环境）

本工程已初始化 Git 仓库并内置 `.github/workflows/build-mobile.yml`：

1. 在 GitHub 新建一个仓库（例如 `demov1-mobile`）。
2. 在本目录下执行推送：
   ```powershell
   cd c:\Users\feihe\Desktop\antibrain\demov1-mobile
   git remote add origin https://github.com/<你的用户名>/demov1-mobile.git
   git branch -M main
   git push -u origin main
   ```
3. 打开 GitHub 仓库的 **Actions** 标签页，等待工作流 `Build Android APK & iOS Unsigned IPA (demov1)` 自动完成（或手动点击 `Run workflow`），在构建页面底部的 **Artifacts** 即可直接下载：
   - **`demov1-android-release-apk`**：解压即得 `.apk`，直接发到安卓手机安装测试。
   - **`demov1-ios-unsigned-ipa`**：解压即得 `demov1-ios-unsigned.ipa`（无签名 `.ipa`），直接用 **爱思助手 / Sideloadly / AltStore / TrollStore / 个人或企业证书签名工具** 自签即可安装到 iPhone 真机测试。

---

## 3. Windows 本地运行测试与编译 Android APK

1. **运行自动化核心测试**：
   ```powershell
   npm test
   ```
2. **若本地安装了 JDK 17 与 Android SDK，可在本地直接编译 `.apk`**：
   ```powershell
   npm install --legacy-peer-deps
   npx expo prebuild --platform android
   cd android
   .\gradlew assembleRelease
   ```
   生成的 APK 位于：`android\app\build\outputs\apk\release\app-release.apk`。
