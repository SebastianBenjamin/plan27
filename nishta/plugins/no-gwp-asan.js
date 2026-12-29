// Android 14 and later turn a memory checker (GWP-ASan) on for a few of all app starts. It follows the call stack in a way that
// Hermes, which runs generators on stacks of its own, does not survive: the app closed right after opening. So Nishta opts out.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');
module.exports = config =>
  withAndroidManifest(config, c => {
    AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults).$['android:gwpAsanMode'] = 'never';
    return c;
  });
