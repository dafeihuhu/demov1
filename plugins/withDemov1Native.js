// Expo Config Plugin: Configures iOS App Group (WidgetKit + StoreKit 2) & Android Billing/Alarm/Widget/Kotlin metadata
const { withInfoPlist, withEntitlementsPlist, withAndroidManifest, withGradleProperties, withProjectBuildGradle } = require('@expo/config-plugins');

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
    }
    return mod;
  });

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
