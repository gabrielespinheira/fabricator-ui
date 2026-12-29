# Fabricator UI for React Native

Accessible components for iOS, iPadOS and Android apps made with Expo. They share names, variants and theme with [Fabricator UI for React](https://fabricator.sharphaw.com), and add touch gestures and optional haptics.

[Setup guide](https://fabricator.sharphaw.com/docs/installation/react-native) · [Components](https://fabricator.sharphaw.com/docs/components) · [Differences from web](https://fabricator.sharphaw.com/docs/installation/react-native-differences) · [Changelog](https://fabricator.sharphaw.com/docs/changelog)

## Install

```sh
npx fabcli@latest create my-app -t expo   # a new app
npx fabcli@latest init                    # an Expo app you have
```

The CLI installs the package and its native peers, sets up [Uniwind](https://uniwind.dev) (Tailwind CSS for React Native), writes `fabricator.theme.ts` and wraps the router layout. Then build a development client, because the package uses native modules:

```sh
npx expo run:ios   # or run:android
```

You need Expo SDK 58, React Native 0.88 and React 19.3, or later.

## Use

Each component has its own import:

```tsx
import { Button } from "@fabricator-ui/react-native/button"

export function Save({ onSave }: { onSave: () => void }) {
  return (
    <Button variant="outline" onPress={onSave}>
      Save
    </Button>
  )
}
```

`onPress` takes the place of the web's `onClick`. A few web components, such as Code Editor, have no React Native version yet; the [differences guide](https://fabricator.sharphaw.com/docs/installation/react-native-differences) lists them.

### Components with native modules

Audio, video, haptics, gradients and similar modules are optional peers, so an app installs only what it uses. Name the component, and the CLI installs what's missing at versions tested together:

```sh
npx fabcli@latest add video-player
```

Rebuild the development client afterwards. `fabricator.peers` in this package's `package.json` lists the modules each component needs.

## Theme

```ts
// fabricator.theme.ts
import { defineTheme } from "@fabricator-ui/theme"

export const theme = defineTheme({ primary: "violet", radius: "large" })
```

`FabricatorRoot` applies it, and sets up gestures, safe areas, the keyboard and the place overlays render:

```tsx
// src/app/_layout.tsx
import "../global.css"

import { FabricatorRoot } from "@fabricator-ui/react-native/fabricator-root"
import { Stack } from "expo-router"

import { theme } from "../fabricator.theme"

export default function Layout() {
  return (
    <FabricatorRoot theme={theme} colorScheme="system">
      <Stack />
    </FabricatorRoot>
  )
}
```

`useTheme().setTheme({ density: "compact" })` changes it while the app runs. The theme's `font` applies on the web only: React Native draws in Inter. See [Theme](https://fabricator.sharphaw.com/docs/foundations/theme).

## Manual setup

`init` does all of this. By hand:

1. Install this package, `@fabricator-ui/theme` and the required peers in `package.json`, with `npx expo install` for the native ones.
2. Import the styles in your app's stylesheet, in this order:

   ```css
   @import "tailwindcss";
   @import "uniwind";
   @import "@fabricator-ui/react-native/styles.css";
   ```

3. Wrap the Metro config, with the path to that stylesheet:

   ```js
   // metro.config.js
   const { getDefaultConfig } = require("expo/metro-config")
   const { withUniwindConfig } = require("uniwind/metro")

   module.exports = withUniwindConfig(getDefaultConfig(__dirname), {
     cssEntryFile: "./src/global.css",
     dtsFile: "./src/uniwind-types.d.ts",
   })
   ```

4. Import the stylesheet in the root layout and mount `FabricatorRoot`, as [above](#theme).
5. Embed Inter and the code font with the `expo-font` plugin, name the code font in the stylesheet, and rebuild the app:

   ```css
   @theme inline {
     --font-mono: "Geist Mono Code";
   }
   ```

<details>
<summary>The <code>expo-font</code> entry for <code>plugins</code> in <code>app.json</code></summary>

```json
[
  "expo-font",
  {
    "ios": {
      "fonts": [
        "@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf",
        "@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf",
        "@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf",
        "@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf",
        "@fabricator-ui/theme/fonts/GeistMonoCode-Medium.ttf",
        "@fabricator-ui/theme/fonts/GeistMonoCode-MediumItalic.ttf",
        "@fabricator-ui/theme/fonts/GeistMonoCode-Bold.ttf"
      ]
    },
    "android": {
      "fonts": [
        {
          "fontFamily": "Inter",
          "fontDefinitions": [
            {
              "path": "@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf",
              "weight": 400
            },
            {
              "path": "@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf",
              "weight": 500
            },
            {
              "path": "@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf",
              "weight": 600
            },
            {
              "path": "@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf",
              "weight": 700
            }
          ]
        },
        {
          "fontFamily": "Geist Mono Code",
          "fontDefinitions": [
            {
              "path": "@fabricator-ui/theme/fonts/GeistMonoCode-Medium.ttf",
              "weight": 500
            },
            {
              "path": "@fabricator-ui/theme/fonts/GeistMonoCode-MediumItalic.ttf",
              "weight": 500,
              "style": "italic"
            },
            {
              "path": "@fabricator-ui/theme/fonts/GeistMonoCode-Bold.ttf",
              "weight": 700
            }
          ]
        }
      ]
    }
  }
]
```

Embedding the fonts keeps each family's weights together. Loading them with `useFonts` registers each as its own family, and medium and semibold text then draws at regular weight.

</details>

## Change a component

```sh
npx fabcli@latest eject button
```

This copies one component's source into your app and lists the imports to point at it. To own every component's source, install with `--distribution source`. See [Package or copy-in](https://fabricator.sharphaw.com/docs/installation/install-methods).

## Update

```sh
npx fabcli@latest update
```

Fabricator UI publishes the same release under two npm scopes, `@fab-js` and `@fabricator-ui`. Use one of them per app, because each installs its own copy of the components.

## License

[MIT](https://github.com/gabrielespinheira/fabricator-ui/blob/main/LICENSE.md). Parts derive from [shadcn/ui](https://github.com/shadcn-ui/ui); see [`NOTICE.md`](https://github.com/gabrielespinheira/fabricator-ui/blob/main/NOTICE.md).
