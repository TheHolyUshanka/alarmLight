# alarmLight

The Android app schedules alarms, naps and light fades in native code. Use the checked-in Android project for builds. A clean Expo prebuild would replace the custom native files.

## Windows development

Install dependencies with `npm ci`. Set `JAVA_HOME` to a JDK (tested with 21), configure the Android SDK and put its platform tools on PATH.

| Command | Purpose |
| --- | --- |
| `npm run android` | Develop with Metro |
| `npm run check` | Run TypeScript, ESLint and Jest with the Android preset |
| `npm run test:android` | Run the Android unit tests with Robolectric |
| `npm run android:release` | Build a standalone ARM64 APK with JavaScript and audio included |
| `npm run android:install` | Build and update one connected ARM64 device with `adb install -r` |

The standalone APK is written to `android/app/build/outputs/apk/release/app-release.apk`. Keep the signing key used for the original installation so updates can preserve app data. For personal builds, Gradle uses `~/.android/alarmLight-personal.keystore` when present and otherwise uses the Android debug key. If installation reports a signature mismatch, check the signing key before uninstalling. Uninstalling removes settings and pairings.

For distribution, use a separate private signing key. Set `ALARMLIGHT_KEYSTORE`, `ALARMLIGHT_STORE_PASSWORD`, `ALARMLIGHT_KEY_ALIAS` and `ALARMLIGHT_KEY_PASSWORD` in the build environment and run `npm run android:distribution`. Keep these values outside source control. The original personal key was in Git history and should never be used for distribution.

## Alarm sounds

Open **Alarm settings → Alarm Sound → Change**. Hold a speaker to preview and release to stop. Tap a name to save it. **System default** follows the Android alarm setting. The other device options come from built-in alarm and ringtone entries because some Samsung phones classify alarm sounds as ringtones. The app stores the selected reference, without copying audio from the phone.

To check delivery, choose **Test** and lock the phone. The test uses a separate ten-second alarm and the same playback and dismissal screen as a scheduled alarm.

## Code guide

Start with `src/navigation/RootTabs.tsx` to see which screens the app opens. Within a feature, screens compose the view, hooks own interactive state and services handle device operations.

| Location | Responsibility |
| --- | --- |
| `src/features/alarm` | Daily schedule, dial editing, sun times and synchronization with Android |
| `src/features/settings` | Settings navigation, test alarm, selected lights, fade controls and sound picker |
| `src/features/lights` | Discovery, pairing, Hue and Elgato requests, polling and device controls |
| `src/features/nap` | Nap availability, duration picker and countdown |
| `src/features/whiteNoise` | Playback preferences and platform-specific playback hooks |
| `src/storage` | Persistent keys, validators, migrations and repositories |
| `src/native` | Typed wrappers for the Android module, audio events and platform fallbacks |
| `src/shared` and `src/theme` | Reusable controls, time and color utilities, error reporting and visual tokens |

### Following an alarm edit

1. The dial previews a drag locally. `useDialEditor` keeps the original minutes in case the user dismisses the picker. A completed edit goes through `features/alarm/services/planChanges.ts`.
2. The corresponding repository serializes the change. Alarm settings save only edited fields so other tabs can safely remove lights. Keep existing keys in `storage/storage.ts` stable when changing the data model.
3. After the save finishes, `syncNativePlan.ts` reads one consistent snapshot through `storage/planSnapshot.ts`. Avoid calling another queued operation inside a storage transaction. It would wait for itself.
4. The native wrapper sends the resulting plan to `AlarmModule.kt`. Android stores it for use while React Native is stopped. `RampScheduler.kt` schedules the daily wake alarm independently of light checkpoints. `WakeAlarmService.kt` handles playback for wake, test and nap alarms.

Use the repositories directly for reads and display-only preferences. Route edits that affect Android scheduling through `planChanges.ts`. The alarm warning observes synchronization failures. Interactive actions that depend on the latest plan, including Test and Nap, await synchronization before proceeding.

### Changing rules and adding tests

The dial uses local minutes after midnight. Android resolves these to dated windows and handles the actual wake time. Shared integer limits and defaults live in `src/shared/alarmConfig.json`. Gradle embeds them in `BuildConfig`, so changing them requires a native rebuild. Add shared fade cases to `tests/fixtures/schedules.json` and run both test commands when changing time math.

Keep tests beside the code they cover as `*.test.ts` or `*.test.tsx`. React Native Testing Library tests exercise rendered controls and hooks. Replace external device calls at the native or transport boundary. Jest reads import aliases from `tsconfig.json`. The Android unit tests live under `android/app/src/test`.

Use `UserVisibleError` only for messages authored in the app. Pass unexpected errors through `errorMessage` with a safe fallback. Keep network responses, bridge credentials and raw URLs out of user alerts.
