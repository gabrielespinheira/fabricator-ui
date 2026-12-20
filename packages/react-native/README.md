# Fabricator UI for React Native

In an Expo SDK 58 or later app, `npx fabricator-ui@latest init` installs the package and its native peers, sets up Uniwind, writes `fabricator.theme.ts` and wires the router layout. For manual setup, load `@fabricator-ui/react-native/styles.css` in the app's Uniwind CSS entry, import that entry from the app root, and mount `FabricatorRoot` from `@fabricator-ui/react-native/fabricator-root` around the navigator with your theme (`defineTheme` from `@fabricator-ui/theme`): `<FabricatorRoot theme={theme}>`. `useTheme().setTheme(patch)` changes it at runtime. `react-native-keyboard-controller` is a required peer: the root mounts its `KeyboardProvider`.

Components draw in Inter at 400, 500, 600 and 700. `init` embeds those cuts in the app binary with expo-font, adding this entry to `plugins` in `app.json`; for manual setup, add it yourself and rebuild the app:

```json
[
  "expo-font",
  {
    "ios": {
      "fonts": [
        "@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf",
        "@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf",
        "@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf",
        "@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf"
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
        }
      ]
    }
  }
]
```

Loading the fonts at runtime with `useFonts` registers each cut as its own family, so medium and semibold text draws at regular weight.

```tsx
import { Button } from "@fabricator-ui/react-native/button"
```

Every native component is a subpath, including the App Shell and its parts. Package components are generated from the same React Native registry that serves copy-in installs. Native modules that only some components need (`expo-audio`, `expo-video`, `expo-linear-gradient`, …) are optional peers; `fabricator.peers` in `package.json` maps each export to them, and `fabricator-ui add <component>` installs the missing ones at their tested versions. Update the package in your Expo app workspace. `npx fabricator-ui@latest eject <component>` copies one component's source into the app; use [copy-in](https://fabricator.sharphaw.com/docs/installation/install-methods) to edit every component's source.
