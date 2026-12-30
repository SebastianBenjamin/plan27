# Nishta

An Android app for plans, habits, products and passwords. Everything stays on the phone: no account, no backup, no internet needed.

- `src/core` the rules and storage, `src/app` the screens, `src/theme` the 22 looks and 10 palettes, `src/widgets` the home screen widgets
- `modules/nudge` the Android part: exact reminders, alarms, the encrypted vault, the app icon

`npm run check` runs the type check and the tests. `npx expo start --web` opens it in a browser.
A push to the `nishta` branch builds the APK (branch `nishta-apk`) and tries it on an emulator.

An AI can write plans, habits and tasks for it: Plan, "Import a plan", has the instructions to give it. `src/core/share.ts` reads the answer, and nothing is added before you have seen it.
