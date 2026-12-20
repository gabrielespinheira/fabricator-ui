# @fabricator-ui/theme

The [Fabricator UI](https://fabricator.sharphaw.com) theme contract: define a theme once, and the React package, the React Native package and HTML wireframes apply it the same way.

```ts
// fabricator.theme.ts
import { defineTheme } from "@fabricator-ui/theme"

export const theme = defineTheme({
  surface: "slate",
  primary: "#7c3aed",
  shape: "pill",
  density: "compact",
  font: "geist",
})
```

Pass it to `FabricatorRoot` from `@fabricator-ui/react` or `@fabricator-ui/react-native`. The keys are the ones [Get started](https://fabricator.sharphaw.com/create) and the CLI's theme flags use: `surface` and the colour roles, `shape`, `motion`, `density`, `loader`, `font` and `fontHeading`. A colour is a preset name (`violet`, `slate`) or any hex; the theme keeps its hue and strength and sets the lightness, so text on it stays readable. Anything left out keeps the default.

| Export                        | What                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `defineTheme(input)`          | A theme from the keys above; throws on a bad value                                                           |
| `parseTheme(text)`            | Reads `primary=violet,shape=pill` or URL params; returns `{ success, theme }` or `{ success: false, error }` |
| `themeToString(theme)`        | The comma form, holding only what differs from the default                                                   |
| `mergeTheme(theme, patch)`    | The theme with the patch's keys changed                                                                      |
| `getThemeAttributes(theme)`   | The `data-*` attributes for `<html>`, for server rendering                                                   |
| `getThemeStyle(theme)`        | The colour seeds (`--primary-hue`, …) that differ from the default                                           |
| `@fabricator-ui/theme/native` | The React Native theme the native package draws with                                                         |
| `@fabricator-ui/theme/fonts`  | Each typeface's family stack and Fontsource stylesheet                                                       |

A theme never writes resolved tokens into your app: the package stylesheets hold them, and the theme picks among them, so an update reaches every app. Generated from the Fabricator UI registry; see `docs/THEME.md` in the repository.
