import type { ConfigContext, ExpoConfig } from 'expo/config';
import type { WithAndroidWidgetsParams } from 'react-native-android-widget';
import WIDGETS from './src/widgets/list.json';
import fonts from './fonts.json';
const id = 'com.benjaminsebastian.nishta',
  cell = (n: number) => `${n * 73 - 16}dp` as const;
const widgets: WithAndroidWidgetsParams = {
  fonts: fonts as `./${string}`[],
  widgets: WIDGETS.map(w => ({
    name: w.id,
    label: `Nishta: ${w.name}`,
    description: w.about,
    minWidth: cell(w.size[0]),
    minHeight: cell(w.size[1]),
    targetCellWidth: w.size[0],
    targetCellHeight: w.size[1],
    previewImage: `./assets/widgets/${w.id}.png`,
    resizeMode: 'horizontal|vertical',
    widgetCategory: 'home_screen',
    updatePeriodMillis: 1800000,
  })),
};
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Nishta',
  slug: 'nishta',
  version: '1.0.0',
  scheme: 'nishta',
  orientation: 'portrait',
  icon: './assets/icons/tally.png',
  userInterfaceStyle: 'automatic',
  android: {
    package: id,
    versionCode: 1,
    adaptiveIcon: { foregroundImage: './assets/icons/tally-front.png', backgroundColor: '#14210a', monochromeImage: './assets/icons/tally-mono.png' },
    blockedPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE', 'android.permission.SYSTEM_ALERT_WINDOW'],
    // Everything stays on this phone: nothing goes to Google's phone backup.
    allowBackup: false,
  },
  ios: { bundleIdentifier: id },
  web: { bundler: 'metro', output: 'single' },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-sqlite',
    ['expo-splash-screen', { image: './assets/icons/tally-front.png', imageWidth: 160, backgroundColor: '#14210a' }],
    '@react-native-community/datetimepicker',
    ['./plugins/widget-sizes', Object.fromEntries(WIDGETS.map(w => [w.id, w.least]))],
    ['react-native-android-widget', widgets],
    './plugins/quick-window',
    './plugins/icons',
    './plugins/no-gwp-asan',
  ],
  experiments: { typedRoutes: false },
});
