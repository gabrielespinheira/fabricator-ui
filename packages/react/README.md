# Fabricator UI for React

100+ accessible components for React on the web, Electron and Tauri, built on [Base UI](https://base-ui.com) and themed by one file.

[Components](https://fabricator.sharphaw.com/docs/components) · [Theme](https://fabricator.sharphaw.com/docs/foundations/theme) · [Blocks](https://fabricator.sharphaw.com/blocks) · [Changelog](https://fabricator.sharphaw.com/docs/changelog)

[![A finance dashboard built with Fabricator UI](https://fabricator.sharphaw.com/blocks/finance-01-light.webp)](https://fabricator.sharphaw.com/blocks)

## Install

The CLI installs the package, writes your theme and connects both to a Next.js App Router or Vite app:

```sh
npx fabcli@latest create my-app   # a new project
npx fabcli@latest init            # an app you have
```

To do it by hand, follow the steps below. You need React 19.

### 1. Add the packages

```sh
npm install @fabricator-ui/react @fabricator-ui/theme
npm install @fontsource-variable/inter @fontsource-variable/geist-mono
```

### 2. Import the styles

With Tailwind CSS 4, import the theme after Tailwind, so your own classes can use tokens such as `bg-surface-2`:

```css
@import "tailwindcss";
@import "@fabricator-ui/react/tailwind.css";
```

Without Tailwind, import the compiled stylesheet once, in your app entry or root layout:

```tsx
import "@fabricator-ui/react/styles.css"
```

### 3. Define a theme

```ts
// fabricator.theme.ts
import { defineTheme } from "@fabricator-ui/theme"

export const theme = defineTheme({ primary: "violet", radius: "large" })
```

### 4. Wrap the app

In Next.js:

```tsx
// app/layout.tsx
import "@fontsource-variable/inter/opsz.css"
import "@fontsource-variable/geist-mono/index.css"
import "./globals.css"

import type { ReactNode } from "react"
import { FabricatorRoot } from "@fabricator-ui/react/fabricator-root"
import { getThemeAttributes, getThemeStyle } from "@fabricator-ui/theme"

import { theme } from "../fabricator.theme"

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" {...getThemeAttributes(theme)} style={getThemeStyle(theme)}>
      <body>
        <FabricatorRoot theme={theme} colorScheme="system">
          {children}
        </FabricatorRoot>
      </body>
    </html>
  )
}
```

The attributes and style on `<html>` put the theme in the server's HTML, so the first paint already has your colours and corners. A Vite app needs only `FabricatorRoot` around it.

## Use

Each component has its own import:

```tsx
import { Button } from "@fabricator-ui/react/button"
import { Input } from "@fabricator-ui/react/input"

export function Invite() {
  return (
    <form className="flex gap-2">
      <Input type="email" placeholder="name@company.com" aria-label="Email" />
      <Button type="submit">Send invite</Button>
    </form>
  )
}
```

A component brings its own compiled CSS, so your bundle carries the styles of what you import. Hooks and helpers are under `./hooks/*` and `./lib/*`. Agent Chat also needs `ai` and `@ai-sdk/react`, which are optional peers.

| `FabricatorRoot` prop | Values                                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `theme`               | A theme from `defineTheme`                                                                                  |
| `colorScheme`         | `light`, `dark` or `system`. Leave it out when something else sets the `.dark` class, such as `next-themes` |
| `network`             | `auto` (default), `full` or `lite`, which loads media only when someone asks for it                         |

`useTheme()` changes the theme while the app runs, and keeps the keys you don't name:

```tsx
import { Button } from "@fabricator-ui/react/button"
import { useTheme } from "@fabricator-ui/react/fabricator-root"

export function CompactButton() {
  const { setTheme } = useTheme()
  return (
    <Button onClick={() => setTheme({ density: "compact" })}>Compact</Button>
  )
}
```

## Change a component

Props, `className` and the theme cover most changes. When they don't, copy that component's source into your app:

```sh
npx fabcli@latest eject button
```

The CLI lists the imports to point at your copy. To own every component's source instead, install with `--distribution source`. [Blocks](https://fabricator.sharphaw.com/blocks) aren't in the package: `npx fabcli@latest add settings-01` copies one into your app. See [Package or copy-in](https://fabricator.sharphaw.com/docs/installation/install-methods).

## Update

```sh
npx fabcli@latest update
```

This moves every Fabricator UI package to its latest version together.

Fabricator UI publishes the same release under two npm scopes, `@fab-js` and `@fabricator-ui`. Use one of them per app, because each installs its own copy of the components.

## License

[MIT](https://github.com/gabrielespinheira/fabricator-ui/blob/main/LICENSE.md). Parts derive from [shadcn/ui](https://github.com/shadcn-ui/ui); see [`NOTICE.md`](https://github.com/gabrielespinheira/fabricator-ui/blob/main/NOTICE.md).
