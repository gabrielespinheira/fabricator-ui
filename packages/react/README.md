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

Every component is a subpath, including the App Shell and its parts (`app-shell`, `app-nav`, `sidebar`, `user-menu`), with the hooks and helpers they use under `./hooks/*` and `./lib/*`. Each component imports its own compiled CSS, so your bundle carries only the styles of what you import. The styles sit in cascade layers in Tailwind's order, so any mix of components resolves the same way. Bring React 19 and React DOM 19. The package ships its CSS and maintains its implementation dependencies. Override CSS variables in your app stylesheet and use the `.dark` class for dark mode.

Use `fabricator-ui init --distribution package` to set up an existing Next.js App Router or Vite React app; add `--shell` to write the App Shell's two editable files into the app. Copy-in remains the CLI default and supports editable component source, blocks and examples. Run `npx fabricator-ui@latest update` to move it, and Fabricator Icons, to the latest version.
