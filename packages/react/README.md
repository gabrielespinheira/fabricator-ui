# Fabricator UI for React web

Install the package into the web app or the workspace that owns your design system.

```sh
bun add @fabricator-ui/react
```

With Tailwind CSS 4, import the theme after Tailwind in your stylesheet, so your own classes reach Fabricator's tokens:

```css
@import "tailwindcss";
@import "@fabricator-ui/react/tailwind.css";
```

Without Tailwind, import the compiled base once in your app entry or root layout:

```tsx
import "@fabricator-ui/react/styles.css"
```

Import the Base UI components you use by subpath.

```tsx
import { Button } from "@fabricator-ui/react/button"
```

For an interface the library has no component for, compose it from the primitives and traits of [Composite](https://fabricator.sharphaw.com/composite/docs).

```tsx
import { Drag, Surface, Text } from "@fabricator-ui/react/composite"
```

Wrap the app once in `FabricatorRoot` with your theme: shape, density, motion, loader, fonts and colours, with the keys of [Get started](https://fabricator.sharphaw.com/create). Next.js also renders the theme's attributes on `<html>`, so the first paint has it.

```tsx
// fabricator.theme.ts
import { defineTheme } from "@fabricator-ui/theme"
export const theme = defineTheme({ primary: "260_0.15", shape: "pill" })

// app/layout.tsx
import "@fontsource-variable/inter/opsz.css"
import { FabricatorRoot } from "@fabricator-ui/react/fabricator-root"
import { getThemeAttributes } from "@fabricator-ui/theme"

import { theme } from "../fabricator.theme"

;<html lang="en" {...getThemeAttributes(theme)}>
  <body>
    <FabricatorRoot theme={theme}>{children}</FabricatorRoot>
  </body>
</html>
```

`useTheme()` returns the theme and `setTheme(patch)`, which changes only what it names, so a settings screen can switch density or colour at runtime.

Every component is a subpath, including the App Shell and its parts (`app-shell`, `app-nav`, `sidebar`, `user-menu`), with the hooks and helpers they use under `./hooks/*` and `./lib/*`. Each component imports its own compiled CSS, so your bundle carries only the styles of what you import. The styles sit in cascade layers in Tailwind's order, so any mix of components resolves the same way. Bring React 19 and React DOM 19. The package ships its CSS and maintains its implementation dependencies. Components take the theme's typeface (Inter by default) with or without Tailwind; import `@fabricator-ui/react/base.css` for Fabricator's page base too. Use the `.dark` class for dark mode, or `colorScheme` on `FabricatorRoot`.

`npx fabcli@latest create` and `init` set all of this up: the package is the CLI's default for Next.js App Router and Vite React apps. Add `--shell` to write the App Shell's two editable files into the app. To change one component's code, `npx fabcli@latest eject button` copies it into your app and lists the imports to point at it. Blocks, and editable source for every component, come with [copy-in](https://fabricator.sharphaw.com/docs/installation/install-methods) (`--distribution source`). Run `npx fabcli@latest update` to move the package, and Fabricator Icons, to the latest version.
