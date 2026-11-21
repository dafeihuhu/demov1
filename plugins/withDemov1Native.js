// Expo Config Plugin: Configures iOS App Group (WidgetKit + StoreKit 2) & Android Billing/Alarm/Widget metadata
const { withInfoPlist, withEntitlementsPlist, withAndroidManifest } = require('@expo/config-plugins');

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

  return config;
};
