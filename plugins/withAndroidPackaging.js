const { withGradleProperties } = require('@expo/config-plugins');

/**
 * Shrink the release APK without touching app code:
 * - android.enableBundleCompression=true lets AGP deflate the Hermes bundle
 *   (index.android.bundle) inside the APK instead of storing it uncompressed
 *   (~84 MB -> ~20 MB).
 * - expo.useLegacyPackaging=true compresses the arm64 native libraries in the
 *   APK and extracts them at install time (~24 MB -> ~8 MB).
 */
function setProperty(items, key, value) {
  const rest = items.filter((item) => !(item.type === 'property' && item.key === key));
  rest.push({ type: 'property', key, value });
  return rest;
}

module.exports = function withAndroidPackaging(config) {
  return withGradleProperties(config, (cfg) => {
    let items = cfg.modResults;
    items = setProperty(items, 'android.enableBundleCompression', 'true');
    items = setProperty(items, 'expo.useLegacyPackaging', 'true');
    cfg.modResults = items;
    return cfg;
  });
};
