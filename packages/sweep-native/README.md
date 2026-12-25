# @fabricator-ui/sweep-native

The native half of Fabricator UI's Sweep, as an Expo module. It photographs the screen, keeps the picture on top while the app changes under it, and opens it with a light that crosses the screen. JavaScript works the whole sweep out before it starts; none runs while it plays.

Install it with `npx fabcli@latest add sweep` in a React Native project, which adds it with the `sweep` item. Call `sweep` from that item: this package only draws what it is given, and its API can still change before 1.0.

## Platforms

- **iOS:** Core Animation. Every layer gets its whole animation at once and the system's render server plays it, up to 120 frames a second, so a busy app can't make it drop frames.
- **Android:** one view, drawn by the GPU from a handful of textures. Android 8 and later; on older versions the screen changes at once.
- **Web:** not part of this package. The web's `sweep` uses the browser's view transitions.

It needs a development build (`npx expo run:ios` or `run:android`). In Expo Go `SweepNative` is `null`, and `sweep` makes its change at once.

## Usage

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
