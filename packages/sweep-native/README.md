# Fabricator UI Sweep for React Native

The native half of [Fabricator UI](https://fabricator.sharphaw.com)'s [Sweep](https://fabricator.sharphaw.com/docs/components/sweep), a screen transition for the one step that changes everything, such as paying or signing in. This Expo module photographs the screen, keeps the picture on top while the app changes under it, and opens it with a light that crosses the screen.

**You probably want `sweep`, not this package.** Add it to an app that uses Fabricator UI, and the CLI installs this module with it:

```sh
npx fabcli@latest add sweep
```

Then rebuild your development client with `npx expo run:ios` or `run:android`. In Expo Go, and anywhere else without the module, `sweep` changes the screen at once.

| Platform | Support                                                                                                  |
| -------- | -------------------------------------------------------------------------------------------------------- |
| iOS      | Core Animation plays the whole sweep, up to 120 frames a second, so a busy app can't make it drop frames |
| Android  | 8 and later, drawn by the GPU. On older versions the screen changes at once                              |
| Web      | Not needed: the web's `sweep` uses the browser's view transitions                                        |

The rest of this page is for people working on Sweep. The API can change before 1.0.

## Usage

JavaScript works out the whole sweep before it starts, and none runs while it plays.

```ts
import { SweepNative } from "@fabricator-ui/sweep-native"

const screen = await SweepNative?.capture({
  target: null, // or a view's React tag, to open from its middle
  longestHold: 4000, // ms the picture may stay before `play`
  ownPress: 300, // ms a touch still belongs to the press that started it
})
changeTheScreen()
if (screen) await SweepNative?.play(scene, light, glow, rim)
```

`src/index.ts` documents the scene. `light` and `glow` are tables of RGBA with premultiplied alpha, a row for each distance from the middle and a column for each angle; `rim` is a square picture stretched over the screen.

## How it behaves

- **`capture`** resolves with the window's size, and the middle of `target` in it. It resolves with `null` when nothing should play: Reduce Motion (Remove animations on Android), an app in the background, or, on Android, an open React Native `Modal`, which is a window of its own.
- **Touches** in the first 300 ms are swallowed, since they were meant for the old screen. After that a touch goes to the new screen and ends the sweep.
- **A picture never gets stuck.** It is taken away when `play` doesn't follow within `longestHold`, when the app goes to the background and when the window changes size.
- **`play`** resolves when the new screen is whole. The light that rests on the edges after that takes no touches.
- **Settling:** the new screen arrives a little large and settles. iOS moves only the layers' presentation, so their own transforms stay; Android scales the activity's content view and puts it back.
- **Screen readers** never see the picture.

## License

[MIT](https://github.com/gabrielespinheira/fabricator-ui/blob/main/LICENSE.md)
