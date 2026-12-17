const { withGradleProperties } = require('@expo/config-plugins');

/**
 * Build the Android app for 64-bit ARM only (arm64-v8a).
 * Sets `reactNativeArchitectures=arm64-v8a` in android/gradle.properties so the
 * React Native Gradle plugin produces a single arm64 ABI and no x86/x86_64/armeabi-v7a
 * native libraries are packaged into the APK.
 */
module.exports = function withArm64(config) {
  return withGradleProperties(config, (cfg) => {
    const rest = cfg.modResults.filter(
      (item) => !(item.type === 'property' && item.key === 'reactNativeArchitectures')
    );
    rest.push({
      type: 'property',
      key: 'reactNativeArchitectures',
      value: 'arm64-v8a',
    });
    cfg.modResults = rest;
    return cfg;
  });
};
