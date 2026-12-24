# Demos

One runnable demo per framework, each showing the library's components from this repository. They are for trying the library locally: nothing here is published, CI never runs it, and nothing outside this folder imports from it.

| Folder                         | Framework             | What                                                                | Runs on                                     |
| ------------------------------ | --------------------- | ------------------------------------------------------------------- | ------------------------------------------- |
| [`react`](react/README.md)     | React and Vite        | Every web component, example and block                              | Any browser                                 |
| [`pwa`](pwa/README.md)         | React, Vite and PWA   | The React demo as an installable standalone Progressive Web App     | iOS, iPadOS, Android, desktop browsers      |
| [`electron`](electron)         | Electron              | The website's `/desktop` route in a window                          | macOS, Windows, Linux                       |
| [`tauri`](tauri/README.md)     | Tauri                 | The React demo bundled for mobile; the `/desktop` route in a window | iOS, iPadOS, Android, macOS, Windows, Linux |
| [`react-native`](react-native) | React Native and Expo | Every React Native component and Fabricator's screen blocks         | iOS, iPadOS, Android                        |

## Commands

Run them from the repository root with `bun run demo <command>`, or from this folder with `bun run <command>`. Arguments after the command reach the demo's script, such as `bun run demo react-native:ipad --device "<name>"`. Each command starts with the folder it runs in, and that folder's `package.json` has the rest of its scripts.

| Demo           | Launch                                                          | Check                                | Build                                    |
| -------------- | --------------------------------------------------------------- | ------------------------------------ | ---------------------------------------- |
| `react`        | `react`                                                         | `react:check`, `react:check:browser` | `react:build`, `react:preview`           |
| `pwa`          | `pwa`                                                           | `pwa:check`                          | `pwa:build`, `pwa:preview`               |
| `electron`     | `electron`                                                      |                                      |                                          |
| `tauri`        | `tauri:desktop`, `tauri:ios`, `tauri:ipad`, `tauri:android`     | `tauri:check`                        | `tauri:build:ios`, `tauri:build:android` |
| `react-native` | `react-native:ios`, `react-native:ipad`, `react-native:android` | `react-native:check`                 |                                          |

`bun run demo check` typechecks, formats and tests every demo, and checks the React Native sources with React Native's own types. Run it after changing a demo.

Run `bun install` and `bun run registry:build` at the root once first. `react-native` has its own install because React Native pins its own React; its launch commands run it. Prerequisites and what each check covers are in [`docs/PLATFORMS.md`](../docs/PLATFORMS.md) and the demos' READMEs.

## React Native performance

Run `EXPO_PUBLIC_COMPONENT_PERF=1 bun run --cwd demos/react-native start --dev-client` from the repository root, then open the installed development app. Set the same variable when bundling a release build for a device. The benchmark opens in place of the component explorer.

The screen mounts 200 buttons, 1,000 Kanban cards, or 1,000 files in a File Tree. It also has a slider to drag. It reports the first layout callback and five seconds of JS animation-frame gaps. React commit counts appear in builds with profiling enabled. Measure UI frames separately with Instruments on iOS or `adb shell dumpsys gfxinfo` on Android.
