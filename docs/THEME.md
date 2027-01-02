# Theme

One theme contract for every surface: the React and React Native packages, copy-in projects, the HTML runtime, the CLI and the website read the same theme and apply it the same way. Contract 11 in [AGENTS.md](../AGENTS.md#the-contract). The plan that introduced it is [plans/theme-contract.md](plans/theme-contract.md).

## What a theme is

A theme is the look (`registry/fabricator/look.ts`): surface tint, six colour roles, radius, motion, density, loader, spinner, icon style, font and heading font. It has one text form, the comma list HTML's `data-look` and the CLI's `--look` take: `primary=violet,radius=large,density=compact,font=geist`; `/create` writes the same values as one CLI flag each (`--primary violet --radius large`, `lookArgs` in `packages/setup`). Only values that differ from the default are written. A colour reads as a preset name for its key (`LOOK_COLOR_NAMES`: the surface and each role have their own, from `look-presets.ts`), a hex (`#7c3aed`, or six digits without `#` in a URL), `oklch()` or the exact `<hue>_<chroma>` (lightness 0.48, what every fill had before it was a seed; a surface may add `_<light>_<dark>`); the look keeps all three, clamped to what sRGB holds and to a status's family. It writes a preset as its name, a role's colour as its hex, which reads back exactly, and a surface as its numbers, because no hex is a page's colour. Never round-trip a theme through text to change it: `mergeTheme` parses the patch over the theme (`parseLook`'s `base`). The default is `DEFAULT_LOOK` (Medium radius, default density and motion, skeleton loader, Orbit spinner, Outline icons, Inter).

On a page, a theme becomes attributes and colour seeds, never a list of resolved tokens. The stylesheet holds every token, so a package update reaches every app, and the theme only picks among them.

| Theme field               | On the page                                   | Default in the compiled CSS |
| ------------------------- | --------------------------------------------- | --------------------------- |
| `radius`                  | `data-radius="small\|large\|xlarge"`          | Medium                      |
| `density`                 | `data-density="compact\|spacious"`            | default                     |
| `motion`                  | `data-motion="smooth\|snappy\|instant\|off"`  | default                     |
| `loader`                  | `data-loader="blueprint"`                     | skeleton                    |
| `spinner`                 | `data-spinner="<pattern>"`                    | Orbit                       |
| `iconStyle`               | `data-icon-style="fill\|duotone"`             | Outline                     |
| `font`                    | `data-font="geist\|sf-pro\|noto-sans"`        | Inter                       |
| `fontHeading`             | `data-font-heading="<typeface>"`              | the `font`                  |
| `surface`                 | `--surface-hue`, `-chroma`, `-light`, `-dark` | neutral                     |
| `primary`, `secondary`, … | `--<role>-hue`, `-chroma`, `-lightness`       | the palette's seeds         |

`getThemeAttributes(theme)` returns only the attributes that differ from the compiled stylesheet, so the default theme writes nothing. `getThemeStyle(theme)` returns only changed seeds. `data-spinner` sets the `--spinner-*` variables a Spinner without a `variant` reads (`getSpinnerSwitchCss` in `foundations.ts`, from `spinner-model.ts`); React Native gets the pattern's index in `--spinner-variant`. `data-icon-style` sets `--icon-line`, `--icon-tone` and `--icon-solid` (`icon-style.ts`), which show the layers of an icon imported from `@fabricator-ui/icons/themed`: it holds every drawing, so a server-rendered icon is right from the first paint. React Native gets the style's index in `--icon-style`, and `FabricatorRoot` passes it to `IconProvider`. Only Fabricator Icons have styles, so a look on another library writes outline. Each switch is an attribute selector, so it also works on any element: `<section data-density="compact">` scopes it.

In the package and HTML stylesheets the palette is linked to the seeds (`PALETTE_LINKS` in `foundation-tokens.ts`), so setting `--primary-hue`, `--primary-chroma` and `--primary-lightness` recolours `--primary`, its text, borders and every component that uses them. At the default seeds every linked token equals the literal palette.

## `@fab-js/theme`

Published as `@fab-js/theme` and `@fabricator-ui/theme` (the workspace's name, `packages/theme`), one build under both scopes like the component packages ([CLI.md](CLI.md#react-package-setup)). Generated, never hand-edited (contract 6). `bun run --cwd apps/web theme:build` (`scripts/build-theme-package.mts`) compiles the pure modules in `apps/web/registry/fabricator/` into `packages/theme/dist`. It follows the import closure of three entries, copies the code font and the Canvas's handwriting beside them, and fails on any import outside `@/registry/fabricator/*`, so React, the DOM and the website can't leak in. `react:build` and `react-native:build` run it first; `scripts/publish-icons.sh` publishes it before the React packages.

| Export                                    | What                                                                                                                                                                         |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@fab-js/theme`                           | `defineTheme`, `parseTheme`, `themeToString`, `themeToSearchParams`, `mergeTheme`, `getThemeAttributes`, `getThemeStyle`, `THEME_ATTRIBUTES`, `THEME_SEEDS`, `DEFAULT_THEME` |
| `@fab-js/theme/native`                    | The React Native theme: `getNativeTheme`, `getNativeCssVariables`, `getNativeRuntimeVariables`, `toNativeStylesheet`                                                         |
| `@fab-js/theme/fonts`                     | `TYPEFACE_FAMILIES`, `TYPEFACE_FONTSOURCE`, `getFontsourceImport`, `getFontsourceUrl`, `CODE_FONT_FAMILY`, `CODE_FONT_STACK`, `getCodeFontFaces`                             |
| `@fab-js/theme/code-font.css`, `/fonts/*` | The code font: one stylesheet for a copy-in web project, and the files themselves (`woff2` for web, `ttf` cuts for Expo)                                                     |
| `@fab-js/theme/hand-font.css`             | The handwriting of a hand-drawn Canvas, for a copy-in web project; its `ttf` cuts are in `/fonts/*` too                                                                      |

`defineTheme(input)` takes the comma form's keys as an object (`{ primary: "violet", radius: "large" }`), fills the rest from the default and throws on a bad value with the key's name. `parseTheme` reads the text or `URLSearchParams` form and returns `{ success, theme }` or `{ success: false, error }`. `mergeTheme(theme, patch)` changes only what the patch names.

## Fonts

The package defines each typeface's family stack and a `[data-font]` switch (`package-fonts.ts`, in the React package's base layer). Package elements use `font-family: var(--font-sans, <Inter stack>)`, so components never fall back to the browser's serif. The files come from Fontsource: the app imports one stylesheet (`@fontsource-variable/inter/opsz.css`, `geist`, `noto-sans`); SF Pro is the Apple system font in front of Inter. The switch also sets each face's fit (`--font-fit`, `--font-tracking`; [STYLES.md](STYLES.md#typography)). The CLI installs and imports the theme's font (`getPackageFont` in `packages/setup`, kept equal to `TYPEFACE_FONTSOURCE` by a test). The HTML runtime loads Inter and, for another `font` or `fontHeading`, that face from jsDelivr.

**Code draws in `Geist Mono Code` under every typeface** ([STYLES.md](STYLES.md#typography)), and its files ship with the packages. `@fab-js/react/styles.css` and the HTML runtime declare it and load it from their own `dist/fonts`, so a package app imports nothing. A copy-in project gets it from one stylesheet, `@fabricator-ui/theme/code-font.css`: the two `@font-face` rules and a `--font-mono` in the base layer. The CLI's first `init` adds that import unless the project already sets `--font-mono`, and an update never does. A `--font-mono` outside a layer, such as a `next/font` class, wins over it.

**A hand-drawn Canvas writes in `Shantell Sans Sketch`**, the one face a component brings itself. No theme names it: `canvas-whiteboard` does, with `look: "sketch"`. On the web its styles import `hand-font.css`, and the browser fetches the file only when such a board is on the page. In React Native the item loads the two cuts with `expo-font` when the kit is made, so there's nothing to register and no rebuild. A project's own `--font-hand` wins on the web.

React Native projects use Inter by default. The CLI registers its 400, 500, 600 and 700 cuts with expo-font in the Expo app's `app.json`, so they're embedded in the binary under one family and `fontWeight` picks each cut. It registers the code font's three cuts from `@fab-js/theme/fonts/*` (500, its italic and 700) the same way, and sets `--font-mono: "Geist Mono Code"` in the app's stylesheet. The app needs a native rebuild ([CLI.md](CLI.md)). The packages' own default stays Menlo on iOS and `monospace` on Android, because React Native draws a family the binary doesn't have in the proportional system font. The [Expo demo](PLATFORMS.md#theme) loads its own extra families to preview the look's `font` and `fontHeading`.

## Roots

Each platform wraps the app once in `FabricatorRoot`, with the same props (contract 9).

```tsx
// src/fabricator.theme.ts, written by the CLI
import { defineTheme } from "@fab-js/theme"
export const theme = defineTheme({ primary: "violet", radius: "large" })

// The app's root
import { FabricatorRoot } from "@fab-js/react/fabricator-root"

import { theme } from "./fabricator.theme"
;<FabricatorRoot theme={theme} colorScheme="system">
  {app}
</FabricatorRoot>
```

- **Web** (`registry/fabricator/shared/ui/fabricator-root.tsx`, item `fabricator-root`): writes the theme's attributes and seeds on `<html>` in a layout effect, sets the `dark` class for `colorScheme` (and follows the system when it's `system`), syncs an un-scoped `<meta name="theme-color">` to `--surface-1` when present (so standalone PWAs match the status bar in light and dark), and mounts the Tooltip provider. Next.js also renders `<html {...getThemeAttributes(theme)}>` on the server, so the first paint has the theme. Leave `colorScheme` out when something else owns the `dark` class (`next-themes`).
- **React Native** (`registry/native/ui/fabricator-root.tsx`): applies the theme through `native-theme.ts` and Uniwind, writes the density and radius for the window's width into the theme (`getDeviceVariables`, so a control keeps its proportions at every size), and mounts the gesture, safe-area, portal and keyboard providers.
- **`FabricatorScope`** (same item, both platforms) themes one part of the app: `theme` is a patch or a whole theme, `colorScheme` its mode. `scopeTheme(around, patch)` in `theme.ts` works out what the part writes: every attribute and seed that differs from the theme around it, and the colours again when any changed. On the web that lands on a `display: contents` element, or on the scope's own box when it has a `className` or `style`. Its popups open at the end of the page in an element that wears the same attributes (`lib/portal-scope.ts`), which moves into the fullscreen element while there is one; a scope rendered into another window gets that window's. On React Native the part is a Uniwind `ScopedTheme` with `ScopedVariables`, which `PortalScope` carries into every portal, and `container="self"` gives it a `PortalHost` of its own for a native modal screen. Fonts are the app's there.
- **`network`** (`"auto"`, `"full"` or `"lite"`) says whether to spare the connection. It describes the visitor's connection, so it is a prop and not a theme field. On the web the root writes `data-network` on `<html>`, `auto` follows the browser's data saver and connection speed (Chromium only), and a server that reads the `Save-Data` header can render the attribute itself. An HTML wireframe sets the same attribute. React Native doesn't report a metered connection, so `auto` is `full` there and the app passes what it knows. In lite mode players preload nothing and don't autoplay, and Signal Map launches no signals on its own.
- **`useTheme()`** returns `{ theme, setTheme }` on both. `setTheme(patch)` merges, so a settings screen can change density or colour at runtime and keep the rest. A new `theme` prop replaces what `setTheme` patched.

## HTML

`<html data-look="primary=violet,radius=large">`, or `?look=` in the URL, themes a wireframe with the same text form. The runtime loads the theme reader only for a page with a look (`scripts/html-package/read-theme.ts`, its own chunk), applies attributes and seeds before the first island renders, and reports a bad look in the corner panel. An attribute the HTML sets itself (`data-density`) wins over `data-look`; `?look=` wins over both. A page without a look gets the default theme's attributes (none while it matches the stylesheet; `defaultAttributes` in the runtime config, computed at build time), as an app's `FabricatorRoot` does, without loading the reader. `html:smoke` renders a sample of snippets with `?look=`.

## Setup

Web package apps import `@fab-js/react/styles.css` for precompiled styles. With Tailwind 4, import `tailwindcss` and `@fab-js/react/tailwind.css` to use the theme in app utilities. The last layer belongs to the app. A source project gets the same variants through its foundations item.

- **Package by default.** `create` installs `@fab-js/react` (and `@fab-js/react-native` for Expo) where `getPackageSetupError` allows it: Next.js and Vite monorepos and Expo. Anything else, and `--icons`, fall back to copy-in with a one-line note. `init` installs the package in a Next.js App Router, Vite React or Expo app without `components.json`, and copies in when the project already does, names components or passes a copy-in option (`getInitDistribution` in `packages/cli/src/commands/init.ts`). `--distribution source` always copies in. Get started selects **Install as a package** first and shows the same fallback.
- **Theme file.** The CLI writes `fabricator.theme.ts` (`src/` when the app has one) from the theme flags, with no network, installs `@fab-js/theme` and the font at the CLI's version, and mounts `FabricatorRoot`. It never overwrites an existing theme file.
- **Copy-in projects** keep getting the look as cssVars from `/init` (contracts 2 and 4). The foundations CSS has the `data-radius`, `data-density`, `data-motion`, `data-loader`, `data-spinner` and `data-icon-style` switches, so `FabricatorRoot` changes those at runtime there too. `data-icon-style` needs components installed with themed icons, which `/init` does only for a look with another style than Outline ([CLI.md](CLI.md)). Colour seeds and `data-font` take effect in package and HTML apps only: copy-in palettes are written at install, and copy-in fonts come from the framework's font loader.
- **Eject.** `fabcli eject <component>` copies one component's source from the registry into the app's `components/ui`, when it needs to change. It stops when the installed package isn't the CLI's version (`--force` to proceed), needs Tailwind on web, installs the file's undeclared dependencies, records it under `fabricator.ejected` in `package.json`, and prints every import to change (`src/app.tsx:3  @fab-js/react/button → @/components/ui/button`) without editing them. `update` and `doctor` list ejected components.
- **Blocks** stay copy-in. `add <block>` in a package app explains that and links the block's page.

## How it fits

```mermaid
flowchart TB
  subgraph source["Source: apps/web/registry/fabricator"]
    modules["look, color-roles, radius, density<br/>motion, typeface, package-fonts, theme"]
  end
  subgraph theme["@fab-js/theme (generated)"]
    api["defineTheme, parseTheme<br/>getThemeAttributes, getThemeStyle"]
    native["/native"]
    fonts["/fonts"]
  end
  subgraph renderers["Renderers"]
    react["@fab-js/react<br/>FabricatorRoot, styles.css"]
    rn["@fab-js/react-native<br/>FabricatorRoot"]
    html["@fabricator-ui/html<br/>data-look, ?look="]
    copyin["Copy-in projects<br/>/init cssVars"]
  end
  subgraph setup["Setup"]
    cli["CLI: fabricator.theme.ts, eject"]
    site["/create and site settings"]
  end
  modules --> api & native & fonts
  api --> react & cli
  modules --> rn & html & copyin & site
```

The React Native package and the HTML runtime bundle the same source modules rather than importing the package, and copy-in projects get them through the `native-theme` and foundations items. The site sets `data-radius`, `data-density`, `data-font` and the seeds on `<html>` from its settings.

## Done when

- [ ] A new theme field has a `THEME_ATTRIBUTES` attribute or a `THEME_SEEDS` variable, a switch in the foundations CSS and the package CSS, the native theme, `parseLook` and `defineTheme`, and the theme tests cover it.
- [ ] `bun run --cwd apps/web theme:build` passes and `packages/theme/dist` imports nothing outside itself.
- [ ] The web and native `FabricatorRoot` keep the same props; `bun run --cwd apps/web native:parity --strict` passes.
- [ ] `html:smoke` passes, including the `?look=` pages.
- [ ] A package app created with theme flags builds, and its components follow the theme in light and dark.
