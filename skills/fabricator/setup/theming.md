# Theming and extending

Changing what the tokens are. What they mean on a screen: [foundations.md](../foundations.md). How classes are written: [rules/styling.md](../rules/styling.md).

## Contents

- How it works
- Colour variables
- Brand and surface tint
- Dark mode
- Changing the theme
- Adding a colour
- Radius, motion and density
- Extending components
- Checking for updates

---

## How it works

CSS variables in the global stylesheet (`project.tailwindCss` in `info --json`) define the theme for `:root` and `.dark`; Tailwind v4 maps them to utilities; components use the utilities. Change a variable and everything follows. Keep the `tailwindcss` and `tw-animate-css` imports and the Fabricator utilities. Older projects can keep their existing compatibility imports. Colours are OKLCH.

In a package app (`@fab-js/react` or `-react-native`, or their `@fabricator-ui` names), the look lives in `fabricator.theme.ts` instead, and `FabricatorRoot` applies it:

```ts
import { defineTheme } from "@fab-js/theme"
export const theme = defineTheme({
  primary: "violet",
  radius: "large",
  density: "compact",
  font: "geist",
})
```

Change the look there, with the keys the CLI's theme flags take (`surface` and the colour roles, `radius`, `motion`, `density`, `loader`, `spinner`, `iconStyle`, `font`, `fontHeading`). A colour is a preset name (`violet`; the surface has `slate`, `ocean`, `sage`, …; statuses have their own family, like `info: "sky"`) or the brand's hex (`"#7c3aed"`): fills use exactly that colour in both modes, and the theme works out the label, hover, text and icon colours for contrast. `useTheme().setTheme({ density: "compact" })` changes it at runtime and keeps the rest. The theme sets `data-radius`, `data-density`, `data-motion`, `data-loader`, `data-spinner`, `data-icon-style`, `data-font` and the colour seeds (`--primary-hue`, `--primary-chroma`, `--primary-lightness`) on `<html>`; the palette follows the seeds. Never paste resolved tokens into a package app's CSS: an update can't reach them. Override a single variable after importing `styles.css` only when the theme has no key for it.

## Colour variables

Shared with every shadcn-compatible registry, so keep their names and meaning: `--background`, `--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive` (each with its `-foreground`), `--border`, `--input`, `--ring`, `--chart-1` to `-5`, `--sidebar-*`, `--radius`.

Fabricator adds its own: `--surface-0` to `-8` with `--shadow-1` to `-8`, the role tokens (`--info`, `--success`, `--warning` and each role's `-hover`, `-press`, `-text`, `-mark`, `-border`, `-surface-N`), `--hover`, `--active`, `--selected`, `--tint`, `--focus-ring`, `--chart-series-1` to `-8`, `--density-*`, `--motion-*`. They ship in the `cssVars` of the items that use them, so `add` writes them.

## Brand and surface tint

Each role is one colour, held as an OKLCH hue, chroma and lightness. The surfaces are a tint plus how light the page is in each theme. Every label, text and state is calculated from them and tested for contrast.

```css
:root {
  --primary-hue: 277;
  --primary-chroma: 0.2;
  --primary-lightness: 0.53;
  --surface-hue: 277;
  --surface-chroma: 0.01;
  --surface-light: 0.96; /* 0.92 to 1 */
  --surface-dark: 0.22; /* 0 (true black) to 0.29 */
}
```

Primary and secondary take any hue; statuses are clamped to their family. The preset writes the shared tokens as plain colours, so after setting the variables point those tokens at the roles and surfaces as the Colors page's generated CSS does, or pick them at Get started and apply the code it gives.

## Dark mode

`.dark` on the root element. In Next.js, `next-themes`:

```tsx
<ThemeProvider attribute="class" defaultTheme="system" enableSystem>
  {children}
</ThemeProvider>
```

`ThemeToggle` switches it.

## Changing the theme

```bash
npx fabcli@latest apply <preset> --only theme,font   # colours and fonts, no component reinstall
npx fabcli@latest apply <preset>                      # also reinstalls components: ask first
```

Preset codes are opaque; pass them through. See [cli.md](cli.md#switching-presets).

## Adding a colour

Define it for both themes in the global stylesheet, register it, use it. Never a new stylesheet.

```css
:root {
  --brand-2: oklch(0.62 0.15 200);
  --brand-2-foreground: oklch(0.99 0.01 200);
}
.dark {
  --brand-2: oklch(0.72 0.12 200);
  --brand-2-foreground: oklch(0.2 0.03 200);
}
@theme inline {
  --color-brand-2: var(--brand-2);
  --color-brand-2-foreground: var(--brand-2-foreground);
}
```

Check 4.5:1 for text and 3:1 for controls in both themes. `warning`, `success` and `info` exist already.

## Radius, motion and density

- **Radius:** four sizes, all squircles where the browser draws them and round elsewhere: Small (almost square), Medium (the default), Large and Extra large. Set `radius` in the theme or `--radius large`; a copy-in project can `add radius-large`. Components take corners from roles, never `rounded-lg`: `rounded-(--radius-control)` for controls, `rounded-(--radius-surface)` for containers, `rounded-(--radius-panel)` for large frames, `rounded-(--radius-mark)` for small parts. A layer inside another is the outer corner minus the gap: `rounded-(--radius-nested)` for a row in a `p-1` popup. shadcn's `--radius` still drives `rounded-lg` in your own markup.
- **Motion:** `data-motion="smooth|snappy|instant|off"` on `<html>`, or any element for its subtree; portalled popups follow `<html>`. Retune one role with `:root { --motion-popup: 200ms; }`; `--motion-scale` multiplies all.
- **Density:** `<html data-density="spacious">` or `DensityProvider` around a region. `density-*` utilities take breakpoints.

## Extending components

In order of preference:

1. A built-in variant or size.
2. Layout classes through `className`.
3. A new `cva` variant in the installed source, using tokens. Keep every existing name, prop and `data-slot`; add, never rename. In package mode, wrap instead.
4. A wrapper that composes components into the product's own piece:

```tsx
export function ConfirmDialog({
  title,
  description,
  action,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger render={children} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
```

## Checking for updates

```bash
npx fabcli@latest diff button
npx fabcli@latest add button --dry-run
npx fabcli@latest add button --diff button.tsx
```

Merge by hand around local edits: [cli.md](cli.md#updating-components).
