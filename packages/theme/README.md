# Fabricator UI Theme

Define your look once, and [Fabricator UI](https://fabricator.sharphaw.com) applies it the same way on the web, in React Native and in HTML wireframes.

`npx fabcli@latest create` and `init` install this package and write the file below for you. By hand:

```sh
npm install @fabricator-ui/theme
```

```ts
// fabricator.theme.ts
import { defineTheme } from "@fabricator-ui/theme"

export const theme = defineTheme({
  surface: "slate",
  primary: "#7c3aed",
  radius: "large",
  density: "compact",
  font: "geist",
})
```

Pass it to `FabricatorRoot`, from `@fabricator-ui/react/fabricator-root` or `@fabricator-ui/react-native/fabricator-root`:

```tsx
<FabricatorRoot theme={theme}>{children}</FabricatorRoot>
```

## Keys

Every key is optional.

| Key                    | Values                                                          | Default     |
| ---------------------- | --------------------------------------------------------------- | ----------- |
| `surface`              | A tint for the page and its cards: `slate`, `sepia`, … or a hex | `neutral`   |
| `primary`, `secondary` | `violet`, `blue`, `lime`, … or a hex                            | `neutral`   |
| `info`                 | `sky`, `blue`, `indigo` or a hex                                | A blue      |
| `success`              | `lime`, `green`, `emerald` or a hex                             | A green     |
| `warning`              | `orange`, `amber`, `yellow` or a hex                            | A yellow    |
| `destructive`          | `rose`, `red`, `orange` or a hex                                | A red       |
| `radius`               | `small`, `medium`, `large`, `xlarge`                            | `medium`    |
| `density`              | `compact`, `default`, `spacious`                                | `default`   |
| `motion`               | `smooth`, `default`, `snappy`, `instant`, `off`                 | `default`   |
| `loader`               | `skeleton`, `blueprint`                                         | `skeleton`  |
| `spinner`              | `orbit`, `ripple`, `quad-fold`, … (every Spinner pattern)       | `orbit`     |
| `iconStyle`            | `outline`, `fill`, `duotone` (Fabricator Icons only)            | `outline`   |
| `font`                 | `inter`, `geist`, `sf-pro`, `noto-sans` (web only)              | `inter`     |
| `fontHeading`          | The same, for headings                                          | Your `font` |

Buttons use exactly the colour you give, in light and dark. The theme picks a white or black label for it and works out the hover, text and icon colours. [Theme](https://fabricator.sharphaw.com/docs/foundations/theme) describes each key, and [Get started](https://fabricator.sharphaw.com/create) previews them.

## Functions

| Export                       | What it does                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| `defineTheme(input)`         | Returns a theme with the defaults filled in. Throws on a value it doesn't know                          |
| `mergeTheme(theme, patch)`   | Changes only the keys in the patch                                                                      |
| `parseTheme(text)`           | Reads `primary=violet,radius=large` or URL params. Returns `{ success, theme }` or `{ success, error }` |
| `themeToString(theme)`       | Writes that text form, with only what differs from the default                                          |
| `themeToSearchParams(theme)` | The same, as `URLSearchParams`                                                                          |
| `themeToInput(theme)`        | The object that defines the theme, to save as code or JSON                                              |
| `getThemeAttributes(theme)`  | The `data-*` attributes for `<html>`, to render on the server                                           |
| `getThemeStyle(theme)`       | The colour seeds that differ from the default, as CSS custom properties                                 |
| `scopeTheme(theme, patch)`   | What one part of a page writes to have its own theme: `{ theme, attributes, style, isRecolored }`       |
| `DEFAULT_THEME`              | The theme you get with no keys                                                                          |

Two more entries serve renderers and tools: `@fabricator-ui/theme/native` holds the React Native tokens, and `@fabricator-ui/theme/fonts` each typeface's font stack and Fontsource stylesheet.

## The code font

Code is Geist Mono with ligatures, under every typeface. `@fabricator-ui/react` already loads it. A project with the components' source imports it in its global stylesheet:

```css
@import "@fabricator-ui/theme/code-font.css";
```

That sets `--font-mono`, and a `--font-mono` of your own wins. Expo apps embed the cuts in `@fabricator-ui/theme/fonts/*.ttf` with `expo-font`; the CLI writes the entry. The font is Geist Mono under the [SIL Open Font License](https://openfontlicense.org), renamed `Geist Mono Code`.

When you render on the server, put the theme's attributes and style on `<html>`, so the first paint has it:

```tsx
<html {...getThemeAttributes(theme)} style={getThemeStyle(theme)}>
  <body>{children}</body>
</html>
```

## How it works

A theme becomes a few attributes and colour seeds on the page, such as `data-radius="large"` and `--primary-hue`. The component package's stylesheet holds the tokens and follows them, so updating the package updates your look too. The attributes also work on any element: `<section data-density="compact">` makes one region compact.

This package has no dependencies. It is generated from `apps/web/registry/fabricator` in the [repository](https://github.com/gabrielespinheira/fabricator-ui); [`docs/THEME.md`](https://github.com/gabrielespinheira/fabricator-ui/blob/main/docs/THEME.md) explains how.

## License

[MIT](https://github.com/gabrielespinheira/fabricator-ui/blob/main/LICENSE.md)
