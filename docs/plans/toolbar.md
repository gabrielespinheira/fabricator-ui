# Toolbar

A Fabricator-only component: a row or column of commands, icon-only or icon and label, in groups split by hairlines. Reference: a short film of floating toolbars (formatting row, zoom column, find bar, comment composer, a dark Reply chip). Upstream has no `toolbar`, so the name is free.

## Decisions

- **Primitives per base.** Base UI `Toolbar`, Radix `Toolbar`, React Aria `Toolbar`. Each gives the WAI-ARIA toolbar pattern: one Tab stop and arrow keys along the orientation. Only Radix adds Home and End on the toolbar itself.
- **API, Base UI's flavour.** The same props on every base, so the examples only differ in imports:
  - `Toolbar`: `orientation` (`horizontal` | `vertical`), `variant` (`default` raised surface | `ghost` no surface, for headers and cards | `inverted` foreground fill, for a selection or bulk action bar), `size` (`sm` pins compact, `default` follows the region, `lg` pins spacious).
  - `ToolbarButton`: `size` (`default` label | `icon` square). Composes with triggers through `render` (Base UI), `asChild` (Radix) or as the trigger's child (React Aria).
  - `ToolbarToggleGroup` + `ToolbarToggleItem`: `multiple`, `value: string[]`, `defaultValue`, `onValueChange`. Radix's `type` and React Aria's `selectedKeys` are mapped inside.
  - `ToolbarGroup`, `ToolbarSeparator` (perpendicular to the toolbar), `ToolbarLink`, `ToolbarInput`.
- **Geometry.** Items are controls (`--density-36`, the control corner); the bar hugs them with `p-(--density-4)` and `--radius-wrap`, so the corners are concentric. Labelled items sit a step closer to their icon. The ghost variant drops the padding so items align with the content around them.
- **Hover.** Commands are not alternatives, so buttons keep a plain `bg-hover` wash, as the Editor toolbar does. Toggle groups are alternatives, so they are a fluid hover container with a sliding selection in single mode, as `ToggleGroup`.
- **Disabled items stay focusable** on Base UI (its toolbar default) and show `cursor-not-allowed`.
- **Overflow.** The bar never grows past its container (`max-w-full`) and scrolls along its axis. Items dissolve into the bar's fill at an edge they run past: sticky pseudo-elements paint the fill (a mask would take the raised bar's shadow), shown by a scroll timeline, and the ghost bar masks with `scroll-fade-x`. Scroll padding keeps a focused item clear of the fade. On React Native a horizontal row scrolls inside the bar with painted edge fades. Folding commands into a More menu needs the commands as data, which the composable API doesn't have; the Editor keeps its own fit. Follow-up if a use appears.
- **Native.** Same exports and props. A `View` with `role="toolbar"`; buttons are `Pressable`s with `PressWash`; the toggle group reuses native fluid hover (`track: "drag"`). Toggle value logic comes from the shared model. `ToolbarLink` opens its `href` with `Linking`. Arrow-key roving has no touch equivalent; VoiceOver reads the toolbar role and each label.

## Files

- Model: `registry/fabricator/shared/lib/toolbar-model.ts` (+ test): separator orientation, toggle value step.
- Web: `registry/fabricator/{base,radix,aria}/ui/toolbar.tsx`, `registry/styles/fabricator/toolbar.css`, item in `registry/fabricator/registry.ts`, `tsconfig.json` alias.
- Native: `registry/native/ui/toolbar.tsx`, `registry/styles/native/toolbar.css`, `registry/native/items/content.ts`, `differences.ts`, `examples/native/toolbar-example.tsx`.
- Examples per base: `toolbar-demo`, `toolbar-vertical`, `toolbar-labels`, `toolbar-variants`, `toolbar-sizes`, `toolbar-find`, `toolbar-menu`, `toolbar-disabled`.
- Docs: `content/docs/components/{base,radix,aria,native}/toolbar.mdx`, `meta.json` per base, group in `lib/component-groups.ts` (Layout since December 2026: it arranges commands around content), catalog card, `skills/fabricator/components.md`, `DESIGN.md`, unreleased changelog.
- Tests: `registry/fabricator/__tests__/toolbar.test.tsx`, same markup contract on the three bases.

## Scenarios covered

Every state: hover, focus-visible, pressed, toggled on, disabled, a menu trigger open (`aria-expanded`), the input focused and filled, long labels, an empty group. Every input: pointer, keyboard (Tab in, arrows, Home/End, Space/Enter), touch, screen reader. Light and dark, three densities, phone and desktop widths, reduced motion (the fluid hover keeps fades and drops travel).
