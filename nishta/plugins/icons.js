// Two app icons to choose from. Each one is an "alias" of the app's start screen, and only one of them is switched on.
// Also puts the small white picture for notifications in place.
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');
const ICONS = { Tally: '#14210a', Steps: '#1e4fd8' };
const LAUNCH = 'android.intent.category.LAUNCHER';
module.exports = config => {
  config = withAndroidManifest(config, c => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults),
      main = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    main['intent-filter'] = (main['intent-filter'] ?? []).filter(f => !(f.category ?? []).some(x => x.$['android:name'] === LAUNCH));
    app['activity-alias'] = Object.keys(ICONS).map((n, i) => ({
      $: {
        'android:name': `.Icon${n}`,
        'android:targetActivity': '.MainActivity',
        'android:enabled': i === 0 ? 'true' : 'false',
        'android:exported': 'true',
        'android:icon': `@mipmap/icon_${n.toLowerCase()}`,
        'android:roundIcon': `@mipmap/icon_${n.toLowerCase()}`,
        'android:label': '@string/app_name',
      },
      'intent-filter': [
        { action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }], category: [{ $: { 'android:name': LAUNCH } }] },
      ],
    }));
    return c;
  });
  return withDangerousMod(config, [
    'android',
    c => {
      const res = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res'),
        put = (dir, name, data) => {
          fs.mkdirSync(path.join(res, dir), { recursive: true });
          fs.writeFileSync(path.join(res, dir, name), data);
        },
        art = n => fs.readFileSync(path.join(c.modRequest.projectRoot, 'assets/icons', n));
      let colors = '';
      for (const [n, bg] of Object.entries(ICONS)) {
        const k = n.toLowerCase();
        put('mipmap-xxxhdpi', `icon_${k}.png`, art(`${k}-small.png`));
        put('drawable-xxxhdpi', `icon_${k}_front.png`, art(`${k}-front-small.png`));
        put('drawable-xxxhdpi', `icon_${k}_mono.png`, art(`${k}-mono-small.png`));
        put(
          'mipmap-anydpi-v26',
          `icon_${k}.xml`,
          `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <background android:drawable="@color/icon_${k}_back"/>\n  <foreground android:drawable="@drawable/icon_${k}_front"/>\n  <monochrome android:drawable="@drawable/icon_${k}_mono"/>\n</adaptive-icon>\n`,
        );
        colors += `  <color name="icon_${k}_back">${bg}</color>\n`;
      }
      put('values', 'icon_colors.xml', `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${colors}</resources>\n`);
      put('drawable-xxxhdpi', 'nudge_icon.png', art('note.png'));
      return c;
    },
  ]);
};
