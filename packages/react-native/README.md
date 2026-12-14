# Fabricator UI for React Native

In an Expo SDK 58 or later app, use `fabricator-ui init --distribution package` to install the package and its native peers, set up Uniwind and wire the router layout. For manual setup, load `@fabricator-ui/react-native/styles.css` in the app's Uniwind CSS entry, import that entry from the app root, and mount `FabricatorRoot` from `@fabricator-ui/react-native/fabricator-root` around the navigator.

```tsx
import { Button } from "@fabricator-ui/react-native/button"
```

Every native component is a subpath, including the App Shell and its parts. Package components are generated from the same React Native registry that serves copy-in installs. Native modules that only some components need (`expo-audio`, `expo-video`, `expo-linear-gradient`, …) are optional peers; `fabricator.peers` in `package.json` maps each export to them, and `fabricator-ui add <component>` installs the missing ones at their tested versions. Update the package in your Expo app workspace. Use [copy-in](https://fabricator.sharphaw.com/docs/installation/install-methods) to edit component source.
