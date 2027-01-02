# Fabricator UI components

How to write or change a component, example or block in this repo. Read it in full before you start; every rule here is one the existing components already follow, so a new component that follows them looks, moves, sizes and behaves like the rest of the library on every platform.

This file owns the component rules: the foundations every component draws from, how source and style maps are written for the web, responsiveness and input, the port to each platform, accessibility and the definition of done. Neighbouring docs own the rest:

| For                                                             | Read                                                   |
| --------------------------------------------------------------- | ------------------------------------------------------ |
| Which component a screen calls for, layout, what a colour means | [`DESIGN.md`](DESIGN.md)                               |
| How tokens are made (recipes, files, tests), excluded items     | [`docs/STYLES.md`](docs/STYLES.md)                     |
| React Native porting in detail                                  | [`registry/native/README.md`][native-readme]           |
| Declaring an item, the build, generated files                   | [`docs/REGISTRY.md`](docs/REGISTRY.md)                 |
| A component's group, sidebar place and catalog card             | [`docs/COMPONENT-GROUPS.md`](docs/COMPONENT-GROUPS.md) |
| Docs pages, the changelog page                                  | [`docs/WEBSITE.md`](docs/WEBSITE.md)                   |

[native-readme]: apps/web/registry/native/README.md

A component's look has one written spec: its style map. Each rule opens with a comment saying why it looks the way it does, so there is no second description to keep in step. Paths below are under `apps/web/` unless they start at the root.

## What makes a Fabricator component

1. **One API.** A component keeps its name, target path, exports, props, variant names and `data-slot`s; renaming or removing one is a breaking change with a changelog entry (contract 1). Components derived from upstream kept upstream's names, so code written for those still works. A new component follows the same shape: parts, `data-slot`s, `variant` and `size`.
2. **Source holds behaviour; the style map holds the look.** Structure and mechanics are inline classes; anything a style could change is a placeholder resolved by `registry/styles/fabricator/<name>.css`.
3. **Every value comes from a foundation.** Colour from the roles and neutrals, size from the density, timing from the motion roles, corners from the radius roles, height from the surface ladder. No hex, no pixels for controls, no milliseconds.
4. **The region decides the size and speed.** A component never fixes its density or motion; it follows `data-density` and `data-motion` from the nearest ancestor, portals included.
5. **Behaviour is pure and shared.** Logic (positions, parsing, selection, scales) lives in a tested model shared by React web and React Native. Rendering code wires it to events.
6. **Built-in, never per use.** Fluid hover, sliding selection, the press, focus, sounds and haptics come from the component, so the people using it write none of them.
7. **Every state, every input.** Hover, focus, pressed, open, selected, disabled, invalid, loading ([at one size](#waiting)), empty, long content; pointer, keyboard, touch and screen reader.
8. **The same on every platform.** React Native matches the web API. A gap is recorded, never silent.
9. **Small API.** Compose parts before adding props; no option without a use; names follow Base UI (`value`, `onValueChange`, `defaultValue`, `disabled`, `render`).

## Work in this order

1. **Classify the change.** A look change touches only the style map. A behaviour change edits the component's source. A screen is a block.
2. **Read the references.** The closest Fabricator component: `button` (variants and sizes), `input` (a field frame), `checkbox` (a stateful control), `dialog` (an overlay), `tabs` (fluid hover with a sliding selection), `select` (a portalled list), `rating` (a Fabricator-only control with a model), `app-shell` (container queries and panels).
3. **Write the model first** when there is logic: `registry/fabricator/shared/lib/<name>-model.ts` with a colocated `<name>-model.test.ts`, written before the code that uses it. No React, DOM or React Native imports.
4. **Write the web source**, then **the style map**.
5. **Write the examples and the docs page.** One page per component; the React Native half is generated ([WEBSITE.md](docs/WEBSITE.md#docs)).
6. **Port it:** the React Native item or a dated exception.
7. **Check it** against [Done when](#done-when) in the running site and on devices.

## Where things live

| What                                                 | Where                                                                                  |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Components written per base, one tree per base       | `registry/bases/base/ui/<name>.tsx`, declared in `registry/bases/base/ui/_registry.ts` |
| Shared components                                    | `registry/fabricator/shared/ui/<name>.tsx`                                             |
| Pure models, shared hooks                            | `registry/fabricator/shared/lib/<name>-model.ts`, `registry/fabricator/shared/hooks/`  |
| The look                                             | `registry/styles/fabricator/<name>.css`, under `/* MARK: <Component> */`               |
| Fabricator items, excluded items                     | `registry/fabricator/registry.ts`; screen blocks in `registry/fabricator/blocks.ts`    |
| Foundations (surfaces, roles, density, motion, look) | `registry/fabricator/*.ts`, generated into `app/fabricator.css`                        |
| Fluid hover, density, sounds                         | `shared/lib/fluid-hover.tsx`, `shared/ui/density.tsx`, `shared/lib/sounds.ts`          |
| Web examples                                         | `examples/base/<name>-example.tsx`, `<name>-<intent>.tsx`                              |
| Docs pages                                           | `content/docs/components/<name>.mdx`, the React web component; no React Native half    |
| React Native item and look                           | `registry/native/ui/<name>.tsx`, `registry/styles/native/<name>.css`                   |
| Platform gaps                                        | `registry/native/parity-exceptions.json`                                               |

`style-fabricator.css`, `app/fabricator.css`, `styles/*` and the registry indexes are generated: rebuild them, never edit them (contract 6).

## Upstream

Fabricator UI forked from shadcn/ui at the commit in `NOTICE.md` and no longer tracks it. Every file in the tree is ours to change. Upstream's newer source is a reference to port from by hand when a fix is worth it, never a sync ([MAINTAINING.md](docs/MAINTAINING.md#upstream)). To read it, sparse-clone it outside the repo:

```bash
git clone --filter=blob:none --sparse https://github.com/shadcn-ui/ui.git <scratch>/shadcn
git -C <scratch>/shadcn sparse-checkout set apps/v4/registry apps/v4/examples packages/shadcn/src packages/registry/src skills
```

## Bases

| Base   | Composition                               | Example                                                         |
| ------ | ----------------------------------------- | --------------------------------------------------------------- |
| `base` | `render` prop, `useRender` / `mergeProps` | `<DialogPrimitive.Close render={<Button variant="ghost" />} />` |

- **Base UI is the reference.** A component that needs its primitive is written in `registry/bases/base/ui/`; one that needs none keeps a single source in `shared/ui/`, which wins over a base file at the same path.
- Shared files import base-specific code through `@/registry/bases/__base__/…`. The build resolves it to the web tree. `apps/web/tsconfig.json` resolves it to `registry/fabricator/shared/` first, then `registry/bases/base/`, as the build does.
- Menubar, Native Select and Chart are left out (`FABRICATOR_EXCLUDED_ITEMS`).

## Source

```tsx
"use client"

// only for state, effects, context, events or an interactive primitive
import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "cn"

function DialogContent({ className, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Popup
      data-slot="dialog-content"
      className={cn(
        "cn-dialog-content fixed top-1/2 left-1/2 z-50 grid w-full",
        className
      )}
      {...props}
    />
  )
}

export { DialogContent }
```

- Plain function components, `ref` as a regular prop, one `export { … }` block at the bottom, `className` merged last through `cn()` (from the `cn` package; `lib/utils.ts` re-exports it).
- Props extend the primitive's: `DialogPrimitive.Popup.Props` (Base UI), `React.ComponentProps<"div">` (HTML). Document each added prop with a one-line JSDoc comment.
- `data-slot="<component>-<part>"` on every rendered part. Parents style children with `has-data-[slot=…]:` and `in-data-[slot=…]:`.
- State a style needs is a `data-*` attribute on the part (`data-size`, `data-variant`, `data-orientation`, `data-disabled`), never a class chosen in JavaScript.
- Variants use `cva` with the axes `variant` and `size`, `defaultVariants` set, and placeholder values (`default: "cn-button-variant-default"`).
- Controlled and uncontrolled both work: `value`, `defaultValue`, `onValueChange`, plus `onValueCommitted` where a drag ends.
- Open the file with a short comment on what the component is and which WAI-ARIA pattern it follows when it isn't obvious.
- Registry files import each other as `@/registry/bases/base/ui/<name>`; the build and CLI rewrite it.
- The same source ships in `@fabricator-ui/react` and `@fabricator-ui/react-native` ([REGISTRY.md](docs/REGISTRY.md)): a new `ui`, `component`, `hook` or `lib` item is packaged automatically. Keep it package-safe: write classes where the build sees them (`className`, `cn()`, `cva()`, or a `const` that reaches one), never assemble class names from fragments, and select other elements by `data-slot`, not by a utility class. `react:build` fails on a class string it can't prefix.

## Placeholders and style maps

**What goes where**

- **Inline in source:** what every style shares: display, flex and grid mechanics, positioning, `z-50` on popups, `outline-none`, `select-none`, disabled mechanics, `[&_svg]:pointer-events-none`, group names, `@container` names.
- **Placeholder** (`cn-<component>[-<part>][-variant-<v>|-size-<s>]`): anything a style could change: radius, colour, border, shadow, spacing, height, gap, type, focus ring, invalid state, timing, cursor.
- **Placeholders compile in any whole string literal:** a `className`, a `cn(...)` or `cva(...)` argument, a ternary, a constant, a default value or a map. The npm packages prefix only what reaches a `className`, `cn()` or `cva()`, also through `?:`, `&&` and `??`, so wrap a default value or an object's class in `cn()`. A placeholder a `cva` uses twice is filled the first time and dropped the second, so give each value its own. One built from pieces (`` `cn-button-${size}` ``) ships unreplaced, and a condition around two placeholders keeps both looks in the source, so put variant styles in the rule behind a `data-*` attribute (`data-[size=sm]:control-sm`) where one works.
- Every placeholder needs a rule in the style map. `__tests__/placeholders.test.ts` fails when one that has a rule is left in the built files; nothing catches one without a rule, so check the compiled class list.
- State variants come from `registry/fabricator/tailwind.ts` (`data-open:`, `data-checked:`, `data-disabled:`, …), which match Base UI's attributes.
- Install-time markers stay literal for the CLI: `cn-menu-target`, `cn-menu-translucent`, `cn-font-heading`, `cn-rtl-flip`, `cn-logical-sides`.

**Writing the rules**

1. Every placeholder a component uses has a rule in its style file. Rules may change completely; placeholder names may not, because the native tree shares them.
2. Each rule opens with a comment on why it looks the way it does, under a `/* MARK: <Component> */` heading, in the order of the component's parts. That comment is the component's spec.
3. Sizes come from the density tokens; colour from the role tokens or the neutrals; durations, curves and zooms from the motion roles. `__tests__/density-usage.test.ts` and `__tests__/motion-usage.test.ts` fail on fixed values.
4. Where source hard-codes a duration or a size, the rule overrides it with an important class (`duration-sheet!`); class merging keeps the source's class otherwise.
5. A rule reaches its component's parts by slot (`[&_[data-slot=rating-star-fill]]:`), never by a class name.
6. **`:has()` stays on the subject, or the rule ends at a class.** In a rule whose `:has()` sits on an ancestor, the browser restyles, on every insert anywhere in the document, every element its last compound could match: `>:first-child` or `*` is the whole page, `[data-slot=…]` half of it, `input` every input. A `has-[…]:` on the element it styles is fine (`has-[>img]:pt-0`), and so is a single `group-has-[…]/name:` (it ends at the element's own class). To style a part from what its container holds, put the rule on the part with a variant ending in `&` (`[[data-slot=input-group]:has(>[data-align=inline-end])>&]:pe-…`), have the container set a custom property the part reads, or have the component set a `data-*` attribute. Stacked or negated forms (`not-has-`, `group-x:group-has-`) count as ancestor `:has()`. `bun run perf page` fails when an insert restyles more than a thirtieth of the page, and `bun run perf rules --compare` proves a rewritten rule computes the same styles as `HEAD`.

## Behaviour

Behaviour CSS can't express (fluid hover, a sliding selection, density on a portal) goes in the component's source, in place.

1. Keep every export, prop, variant and `data-slot` (contract 1).
2. Style through placeholders, not inline classes.
3. Import Fabricator libs with `@/registry/bases/base/lib/…` (`@/registry/bases/__base__/…` in `shared/`).
4. A new registry dependency goes on the item's declaration (`registry/bases/base/ui/_registry.ts`, or `registry/fabricator/registry.ts` for a Fabricator item).

### Waiting

A loading state never changes a component's size: nothing beside it moves, and the next press lands where it was aimed.

- **Hide, don't remove.** What a wait covers keeps its place at `opacity-0`, and a `Spinner` sits over it in an absolute box. `Button` does it for `loading`, so compose `Button` before drawing your own.
- **One label.** Never "Saving…" for "Save": two words have two widths, and `aria-busy` already says it. A status that has to change its word keeps the room of its longest one, or on a phone the title beside it gains or loses a line.
- **A slot is there before it is needed.** A mark, a count or an action that comes with a state keeps its room in the others (`invisible`, or an empty slot of its size).
- **First data takes its room from what is known:** a chart's legend from `config`, a calendar from its range, a cover from having been passed. Where nothing says, one `Skeleton` at the usual size. A stand-in is `aria-hidden` or `inert`, with one status that names the wait.
- **The name is `loading`,** with `data-loading` and `aria-busy` on the part that waits. Focus stays where it was.
- **Content may grow, a wait may not.** A failure that opens or results that arrive are content.
- **The server's drawing is the first state.** What a component learns once it runs (its width, how many rows match, where it scrolls) is read from what it was given or worked out in CSS. Where neither can say, it stays `visibility: hidden` until it's known, and is never drawn in one place and then another.
- **What frames a page changes no context as it starts.** React drops the HTML of a section still streaming in when a context above it changes, and shows its fallback again. What a frame learns once it mounts (its size, its scroll element) goes through a `tracked-store`, and a value it rebuilds is memoized.

`bun run --cwd apps/web perf loading` measures each component in every state of its wait, starting with what the server draws, in its own room and in a phone card's 280px, and fails when one moves by half a pixel. It also streams a page into each frame. A new loading state adds its case to `loading.fixture.tsx`.

## Our behaviour is a default

An advanced component (Canvas, Data Table, Event Calendar, Kanban, Properties, Record View, Resource Timeline and whatever joins them) has opinions: what a press opens, what Delete does, which fields a form has. Each is a default an app can change through the public API, never a rule. It works whole from one line, and comes apart in six levels, each keeping everything before it ([Composing](apps/web/content/docs/foundations/composing.mdx)):

1. **Nothing.** `<EventCalendar events={events} />` is complete.
2. **Words and language.** Every string a person reads or hears is in one `<NAME>_LABELS` object in `lib/<name>-labels.ts`, read with `useLabels`. The component takes `labels` and `locale`; `FabricatorRoot` sets both for the app. A label with a number or a name in it is a function. Dates and numbers go through `Intl` with the locale. `label-usage.test.ts` fails on fixed English; its list of files still to convert only gets shorter.
3. **What happens.** Everything a person can do is a command with an id, in one list built on `lib/command-set.ts`. Menus, bars, keys, drags and an app's own buttons all run it, so `commands` changes them together: `false` turns it off, an object changes part of it, `run` gets `runDefault`, a new id adds one. A handler never calls the action directly, or that route escapes the app's change. `isShown` and `canRun` get every record it would change, and a gesture gets the record as it would be saved, as `next`.
4. **One piece.** What repeats takes a render function that gets everything the default draws from, and the default's part is exported to wrap. What appears once is a part whose children take the place of what it draws, with a hook for its state (`useEventForm`).
5. **The layout.** A `<Name>Root` holds the controller, the frame and the keyboard, and draws nothing. The component is an assembly of that root and public parts, printed on its page. Parts find their controller in the context, and take it as a prop when placed outside.
6. **The whole interface.** The hook alone has the state, the rules, saving and undo.

Two more hold at every level:

- **The app hears everything once.** `onNotice` gets each message with its Retry or Undo, and `false` says the app shows it. A failed one waits until it's answered; it's never dropped for the next.
- **Records are the app's.** A change says what a person did and what to store, applies at once, goes back when the save rejects, and takes the server's ids from what the save resolves with.

Our component gets no private advantage: what it uses to assemble itself is exported. A test compiles the assembly its page prints from the public entry points and compares the HTML (`event-calendar-composed.test.tsx`). An inline `commands`, `labels` or render function must not redraw every record; compare what a command looks like, and read what it does when it runs.

## Logic lives in models

Anything that computes (a position, a value from a pointer, a date grid, a parse, a scale, a keyboard step, a selection rule) is a pure function in `registry/fabricator/shared/lib/<name>-model.ts`, tested first with Vitest. The component calls it and renders the result. This is what keeps the platforms equal:

- React web and React Native import the same model, so they can't drift.

One adapter per SDK or service (file pickers, clipboard, audio, haptics, windows, drag and drop, the calendar engine): the component consumes typed results, never the SDK. Models to copy from: `rating-model`, `spinner-model`, `data-table-model`, `file-tree-model`, and `event-calendar-model` with FullCalendar kept inside `ui/event-calendar-engine.tsx`. Resource Timeline shows the other half: with no engine to wrap, `timeline-axis-model` and `resource-timeline-model` place every row and bar, and its renderers only draw.

## Foundations

Use these through their tokens and utilities. How they are calculated is in [STYLES.md](docs/STYLES.md).

### Surfaces and elevation

An eight-level ladder of backgrounds, each paired with a shadow that starts with a 1px ring. **Surfaces have no borders: the ring is the edge.** Light: level 1 is the page (#F3F3F3), level 2 is #F7F7F7, then flat white separated only by shadow. Dark: each level is a step lighter. `surface-0` grounds a screen that stands alone (the auth blocks), with no shadow. A project's surface tint and page lightness (`--surface-hue`, `--surface-chroma`, `--surface-light`, `--surface-dark`) flow through every level, so never write a surface colour.

| Level    | Classes                                                    | Holds                                                                |
| -------- | ---------------------------------------------------------- | -------------------------------------------------------------------- |
| Page     | `bg-background` (surface 1)                                | The page; in an App Shell, the main column and panels                |
| 2        | `bg-card shadow-surface-2 rounded-(--radius-card)`         | The default card, inset regions, the sidebar on its own              |
| 3        | `bg-surface-3 shadow-surface-3 rounded-(--radius-surface)` | Raised cards, menus, popovers, selects, hover cards, sheets, drawers |
| 4        | `bg-surface-4 shadow-surface-4`                            | The active tab, anything raised inside a level-3 surface             |
| 5        | `bg-surface-5 shadow-surface-5 rounded-(--radius-surface)` | Dialogs, alert dialogs, toasts, chart tooltips                       |
| Inverted | `bg-foreground text-background`                            | Tooltips                                                             |
| Scrim    | `bg-black/40 dark:bg-black/80`                             | Behind dialogs and sheets                                            |

- A child sits above its parent. A quiet area inside a surface is a faint wash (`bg-hover`, `bg-muted`), never a lower level.
- Height means layering, never importance. No other shadows, no borders on surfaces; status surfaces are the tinted ladder (`bg-<role>-surface-N`).
- Portalled surfaces set their own level; they don't inherit the parent's.

### Colour

Six roles, each one colour (`--<role>-hue`, `--<role>-chroma`, `--<role>-lightness`) turned into the same tokens by one recipe, contrast-tested in both themes at any setting:

- **Primary:** the main action and "on": the default button, links, checked controls, a switch that is on, a slider's range, progress, a selected date. Neutral (the foreground colour) until a project picks a hue.
- **Secondary:** a soft second action.
- **Info, success, warning, destructive:** statuses, each kept to its hue family. `error` is another name for `destructive`.

| Token                                        | Use                                                               |
| -------------------------------------------- | ----------------------------------------------------------------- |
| `bg-<role>`, `text-<role>-foreground`        | A fill and the label on it: buttons, checked controls             |
| `bg-<role>-hover`, `bg-<role>-press`         | The fill's hover and pressed steps                                |
| `bg-<role>-mark`, `text-<role>-mark`         | An icon, dot, bar, edge or ring on a surface                      |
| `text-<role>-text`                           | Coloured text on any neutral or tinted surface; all coloured text |
| `border-<role>-border`, `ring-<role>-border` | The role's hairline                                               |
| `bg-<role>-surface-1…8`                      | A tinted ladder level; light uses 1–2, dark starts at 3           |
| `text-foreground`, `text-muted-foreground`   | The two text steps; a third comes from size or weight             |

**A fill never stands without its label.** The fill is the project's exact colour, so a yellow or navy one can vanish against the page. The mark is the same colour held to 3:1 on every surface up to dialogs, and the text to 7:1.

**States** work with any palette:

- **Solid:** `bg-<role> text-<role>-foreground hover:bg-<role>-hover active:bg-<role>-press`, opaque steps away from the label, so it only gains contrast. Secondary: `hover:bg-secondary/80`.
- **Soft** (destructive button, invalid washes): `bg-<role>/12 text-<role>-text hover:bg-<role>/16 active:bg-<role>/20`.
- **Neutral:** `bg-hover` (4% black, 6% white) for hover and lit rows, `bg-active` (7%, 10%) for pressed, selected and toggled on. Ghost controls rest `text-muted-foreground` and turn `text-foreground` with the wash.
- The pressed step also applies while a trigger's popup is open (`aria-expanded:`).
- **Status contrast:** low (default) is the neutral panel with only the icon in `text-<s>-mark`; high is `bg-<s>-surface-1 dark:bg-<s>-surface-3 ring-1 ring-inset ring-<s>-border` with the description in `text-<s>-text`.

**Focus** is one 1px blue ring with no offset: `focus-visible:ring-1 focus-visible:ring-ring`, one blue in every palette, darker in light mode so it keeps 3:1 on every page. The exceptions, each for a reason: checkbox, radio and switch add `ring-offset-2 ring-offset-background` to clear the filled control; text fields focus with a neutral `ring-foreground/50` because the caret already marks focus; the slider draws a ring 4px outside its thumb.

A focusable region (App Shell content, a code block's scroll area, a player, a file tree, a device panel) rings only for Tab and F6 navigation: `focus-visible:not-data-pointer-focus:ring-1`, and the component calls `usePointerFocus()` (item `pointer-focus`). Browsers turn on `:focus-visible` for a clicked element at the next key press, which would draw a ring round the whole region under a pointer. Controls keep plain `focus-visible:`.

Forced colours (Windows contrast themes) drop every `box-shadow`, so the rings vanish there. The foundations draw a 2px `Highlight` outline on `:focus-visible` and keep surfaces, fields and buttons edged in system colours, selected by `data-slot`. A new surface or a fill that carries state (selected, checked, a range) adds its slot to that block in `foundations.ts`; a part whose colour is the content (a swatch, a chart series, code) takes `forced-color-adjust: none` there.

**Invalid:** `aria-invalid:ring-1 aria-invalid:ring-destructive-mark`; fields add a `bg-destructive/5` hover wash; messages and invalid labels are `text-destructive-text`. **Disabled:** `opacity-50 pointer-events-none`; a button that stays focusable (`aria-disabled`) keeps pointer events and shows `cursor-not-allowed`.

- **A field's edge is `input`, not `border`:** a soft grey, a step firmer than a divider, for fields, select triggers, an off switch and a slider's track. The foundations raise it to 3:1 for `prefers-contrast: more`. Checkboxes and radios have nothing else to show them, so their box is `border-foreground/50`. A labelled button's outline stays on `border`.
- `border` is 12% of the foreground; dividers inside menus and tables are `border/60`. Lines exist only where a component must be read (a field's frame, a table's footer rule and a lined table's row rules, menu group separators).
- Chart series take `--chart-series-1…8` in config order; never a role. Code takes `text-syntax-<name>`.
- **Code goes through Syntax Highlight**, never a hand-made `<pre>` or mono well. Code people read (a reply's code block, a key to copy) is the default panel; code a component reports (a tool's output or arguments, a command, a stack trace, a crash) is `variant="well"`, with `SyntaxHighlightCopy` straight inside it for the corner Copy and `streaming` on the content while it arrives; on a surface that already has a fill (a value among details) it is `variant="plain"`. A component styles only its layout on top (a maximum height, a margin); the fill, type, padding, caret and Copy come from the well. A part that lays out its own rows (File Diff) paints them with `SyntaxHighlightTokens`. Code outside it (a tool's argument values, a terminal, a field that holds code) is set in `font-mono type-code`, the same type. Short identifiers inline in text (a tool name, a path) stay caption `font-mono`.
- Colour you write by hand is a deviation, allowed only where content behind the control is arbitrary (see [Known deviations](#known-deviations)) and recorded there.

### Density

Three densities size every component: **compact** (dashboards, dense tables), **default** (apps), **spacious** (websites, touch-first screens). `data-density="<name>"` on any element, or the `density-<name>` utilities (which work at breakpoints), switches everything inside it.

Tokens are named after their default value. Write `h-(--density-36)`, `px-(--density-16)`, `gap-(--density-6)`, `text-(length:--density-text-13)`, `size-(--density-icon-16)`. They are CSS variables rather than theme keys because class merging only knows arbitrary values: `h-control` would never conflict with a consumer's `h-12`.

| Token                          | Compact                   | Default | Spacious | Sizes                                                             |
| ------------------------------ | ------------------------- | ------- | -------- | ----------------------------------------------------------------- |
| `--density-48`                 | 46                        | 48      | 50       | Command input row, App Shell and panel headers                    |
| `--density-40`                 | 38                        | 40      | 42       | Tab strip, large avatars, media tiles                             |
| `--density-36`                 | 34                        | 36      | 38       | Controls and lg switch tracks, menu rows, table head, tab tracks  |
| `--density-32`                 | 30                        | 32      | 34       | Sidebar rows, avatars, calendar cells                             |
| `--density-28`                 | 26                        | 28      | 30       | Tabs and segmented items, sub-rows, chips                         |
| `--density-24`                 | 22                        | 24      | 26       | Badges, row actions                                               |
| `--density-20`                 | 18                        | 20      | 22       | Kbd; sm switch (midway to 16) and default switch (midway to 24)   |
| `--density-16`                 | 14                        | 16      | 18       | Button padding, card spacing, dialog and sheet gaps               |
| `--density-12`                 | 10                        | 12      | 14       | Tab, accordion, table and popover padding                         |
| `--density-10`                 | 9                         | 10      | 11       | Input, select, toggle and badge padding                           |
| `--density-8`, `-6`, `-4`      | 7, 5, 4                   | 8, 6, 4 | 9, 7, 4  | Row padding and gaps, button gaps, track padding                  |
| `--density-gap-<4 to 64>`      | ×0.85                     | ×1      | ×1.15    | Layout: dialog and page insets, gaps between fields, cards, bands |
| `--density-text-32` / `-24`    | 32 / 24                   | 32 / 24 | 32 / 24  | Card values / small card values                                   |
| `--density-text-16` / `-14`    | 16 / 14                   | 16 / 14 | 16 / 14  | Dialog and card titles / small card titles                        |
| `--density-text-13`            | 13                        | 13      | 13       | Body and control text                                             |
| `--density-text-12` / `-11`    | 12 / 11                   | 12 / 11 | 12 / 11  | Captions, labels, errors / shortcuts, Kbd                         |
| `--density-icon-20`            | 20                        | 20      | 20       | Leading icons of sidebar rows                                     |
| `--density-icon-18`            | 18                        | 18      | 18       | Icons in a card's item list, pinned tabs                          |
| `--density-icon-16` / `-14`    | 16 / 14                   | 16 / 14 | 16 / 14  | Icons / auxiliary icons beside a label, small separators          |
| `--density-icon-12`            | 12                        | 12      | 12       | Auxiliary icons in caption-size headers and rows                  |
| `--density-icon-stroke-<step>` | Stroke for that icon size |         |          | `[stroke-width:var(--density-icon-stroke-16)]`; `+ 0.25` on hover |

- **A size or a gap.** `--density-<px>` sizes a part: its height, its padding, the gap between its icon and label. `--density-gap-<px>` spaces a layout: a dialog's inset, the gap between fields, cards or a page's bands. From 20px up they differ, because a 40px control moves by 2 and a 40px gap by 6. Blocks and examples never use `gap-4`; `density-usage.test.ts` fails on it.
- **Spacious on a touch screen** draws 44px controls (`@media (pointer: coarse)` in `density.ts`). React Native has its own scale, `TOUCH_DENSITY`, which is what `spacious` means there.
- **Never write a fixed control size.** Derived geometry is a `calc()` of tokens (an inline addon sits `(group height − content height) / 2` from the edge; a menu inset is two row paddings plus an icon).
- **`size` is not a density:** `sm` adds `control-sm` (32px, 14px text) and `lg` adds `control-lg` (40px, 16px), from `CONTROL_SIZES`; the default follows the region. Button `xs` is a fixed 24px floor, and so are its icons: 14px, 12px trailing, with their strokes.
- **Containers** (card, item, avatar, sidebar rows) take their sizes as steps of the scale, so they grow and shrink with it.
- **Portalled parts** (menus, select, combobox, popover, hover card, tooltip, dialog, sheet, drawer) read `useDensity()` from `DensityProvider` before the portal and set `data-density`, so a popup matches the region it opened from. They also pass `usePortalContainer()` (`lib/portal-scope`) to the portal's `container`, which puts the popup in the right window, in the fullscreen element and in the theme of the `FabricatorScope` around it. A new overlay does both. A bar or menu anchored to something other than a trigger (the editor's selection bar) opens in the top layer instead, through `popover="manual"`, where no parent crops it and it keeps its region. Toasts follow `<html>`.

### Shape

Every corner comes from a radius role (`registry/fabricator/radius.ts`), never `rounded-lg` or a literal: the look's radius (Small, Medium, Large, Extra large) sets each role, every corner is a squircle, and the control corner follows the density's control height, so `size="sm"` and `size="lg"` stay proportional.

| Role    | Class                        | For                                                                                              |
| ------- | ---------------------------- | ------------------------------------------------------------------------------------------------ |
| Control | `rounded-(--radius-control)` | Single-line controls and their highlights: button, input, select trigger, badge, toggle, tooltip |
| Surface | `rounded-(--radius-surface)` | Containers: popover, menu, dialog, alert, toast, code block, kanban card, App Shell inset cards  |
| Card    | `rounded-(--radius-card)`    | `Card` (`--radius-card-sm` on `size="sm"`, `--radius-card-inner` for a tray's panel)             |
| Panel   | `rounded-(--radius-panel)`   | Large frames: sheet and drawer edges                                                             |
| Mark    | `rounded-(--radius-mark)`    | Small parts: checkbox, kbd, inline marks, chart and event chips                                  |

**Layers are concentric: an inner corner is the outer one minus the gap between their edges.** `rounded-(--radius-nested)` is a row in a `p-1` popup (surface − 4px), `rounded-(--radius-inner)` a part inside a control (control − `--density-4`), `rounded-(--radius-wrap)` a track hugging its controls with `p-(--density-4)` (control + `--density-4`), and `rounded-(--radius-addon)` and `rounded-(--radius-addon-key)` a 24px button or a 20px keycap centred in an input (control minus half the height they leave). Any other gap writes the same sum inline, `rounded-[max(var(--radius-mark),calc(var(--radius-surface)-var(--density-6)))]`, with the gap equal on both axes at that corner. A Fluid Hover highlight in a popup takes the rows' corner through `[--fluid-hover-radius:var(--radius-nested)]` on the popup. Switches, avatars, status dots and slider thumbs are `rounded-full` in every shape. `__tests__/radius-usage.test.ts` fails on rungs and literal radii in the style maps.

### Typography and weight

Use the ten styles in `registry/fabricator/type-scale.ts`: headings `h1`–`h6` and text `lg`, `base`, `sm`, `xs`. A style map sets one style's three variables together, `text-(length:--type-<style>-size) leading-(--type-<style>-leading)`, plus `tracking-(--type-<style>-tracking)` on headings and `lg`, so a consumer can replace any of them with `className`. On web, `type-<style>` sets all three. Text outside a component is the `text` item's `Text`. Apply native text classes to the text leaf or its TextStyle context.

Labels, field values, buttons, menu rows and table cells are `base` (15/22 at the default density); actions add 500. Descriptions, helpers and captions are `sm` (13/18). Badges, counters and fine print are `xs` (12/16). Card and group titles are `h4` (17/24), dialog and sheet titles `h3` (20/26), page titles and headline numbers `h1` (30/36), all at 600. Document sizes stay independent of density. See [DESIGN.md](DESIGN.md#typography) for the full table.

- **Hover changes colour (muted → foreground) and icon stroke (the size's `--density-icon-stroke-<step>` → a quarter unit heavier); weight changes only for persistent state** (checked, selected, open). Reserve room for the widest state. Use `font-normal data-checked:font-semibold` with `transition-[font-weight]`; the `weight-*` utilities are the same weights.
- Text inputs are `text-base md:text-(length:--type-base-size) md:leading-(--type-base-leading)` so iOS doesn't zoom into them below 16px.
- Figures that update or sit in columns use `tabular-nums`. `text-box-trim` centres text optically in fixed-height controls. Sentence case, no tracking on labels.

### Motion

By role, never milliseconds. Every animation belongs to a role whose tokens the speed retimes.

| Role                                 | Covers                                                   | Use                                         |
| ------------------------------------ | -------------------------------------------------------- | ------------------------------------------- |
| feedback                             | Hover, colour, focus, icon stroke, weight                | `duration-feedback ease-feedback`           |
| press                                | Buttons and toggles while held (to 0.97), `:active` only | `motion-press`                              |
| glide                                | The fluid hover highlight's fade                         | `duration-glide ease-enter`                 |
| move                                 | Indicators, thumbs, checkmarks, progress, widths         | `duration-move ease-move`                   |
| tooltip, popup, dialog, sheet, toast | Each surface's whole enter and exit recipe               | `motion-<surface>`, `motion-scrim`          |
| disclosure                           | Collapsible panels                                       | `motion-disclosure`                         |
| bounce                               | Layout that should feel physical (accordion items)       | `motion-bounce`, `ease-bounce`              |
| settle                               | Layout that follows the pointer without a wobble         | `duration-settle ease-settle`               |
| reveal                               | Charts and Text Motion playing in, once                  | read from `--motion-reveal`                 |
| springs                              | What follows the pointer or can be interrupted           | `--motion-spring-<name>`, `spring-model`    |
| spring in CSS                        | A transition that only starts and lands                  | `duration-<name>-spring ease-<name>-spring` |
| stagger                              | Menu rows entering top to bottom across groups           | `motion-stagger`, `menu-stagger`            |

- Speeds `smooth`, `default`, `snappy`, `instant` via `data-motion` on any element; `off` stops motion; `--motion-scale` multiplies every duration. A JavaScript tween reads the tokens from its element so a scoped speed retimes it.
- Ease-out for what enters or leaves, ease-in-out for what moves, plain `ease` for colour. Exits are about 30% quicker (`duration-<role>-exit`). Popups grow from their trigger (`origin-(--transform-origin)`), dialogs from the centre, nothing from below 0.9.
- Animate `transform` and `opacity`. Widths animate only where deliberate (panels, Search), on the move timing.
- Springs never drive what overshooting would break: a closing gap would overlap and a chevron would wobble.
- A large surface never transitions its background. The transition also runs when the theme changes, so the surface trails everything around it and its edge shows as a line. A state that needs a fade rests at transparent, where a new theme has nothing to animate (the App Shell's peeking sidebar). `__tests__/app-shell-frame.browser.mjs` watches the shell for this.
- Reduce Motion is `data-motion="off"` for the whole page: every role is 0ms and scripted motion shows its last frame. The foundations do it when you use the roles, so write no `motion-reduce:` or `motion-safe:` class. A loading indicator is the exception, because a still one looks frozen: Spinner, Progress's sweep and the loader's trace keep going, timed by `--motion-essential-scale`, and only the theme's `off` stops them.
- Scripts ask `lib/motion-policy` (`isMotionStill(element)`, `useMotionPolicy()`, `getScrollBehavior(element)`), never `matchMedia`; native ones ask `native/lib/motion-policy`, which `useMotion` already does.
- A menu popup runs `useMenuStagger` (`menu-stagger`) as a ref, so its rows, labels and rules come in as one sequence instead of one per group; on React Native the content is a `MenuStaggerScope` and each row a `MenuStaggerView`. `motion-press` scales on `:active` alone, because Base UI's `data-pressed` also marks a toggle that is on and the trigger of an open menu.
- An arbitrary transition uses `calc(var(--motion-<role>) * var(--motion-scale, 1))`.

### Performance

A component must not cost the page anything it isn't showing. `__tests__/performance-usage.test.ts` fails on the first three.

- **Move with `translate`, `scale`, `rotate` and `opacity`.** A fill that grows is a full-width bar moved into its track (`meter-fill`, driven by `--meter-fill`). Animate a size only where the content has to move with it, and never write `transition-all`.
- **One frame loop.** Scripted motion runs on `startFrames({ read, write }, element)` from `lib/frame-scheduler`: every read before any write, and nothing while the element is off screen or the tab is hidden. A CSS loop on SVG parts or custom properties takes `pauseUnseen` as its ref, since browsers keep restyling those off screen.
- **One listener per signal.** Settings come from `motion-policy` and `network`, whose stores share one listener for the page.
- **Never put a descendant `:has()` on the page's own boxes** (the shell, the sidebar wrapper, `:root`, `body`), and never write a bare `in-[:has(…)]`. The browser keeps one list for every `:has()` rule, so one such rule makes every insert on the page check all of them. `:has(> child)` or a `data-*` attribute costs nothing.
- **Don't write a live value into an inherited custom property** high in the tree: everything under it is restyled. Set it on the element that reads it.
- **Don't end a rule at any child of a place in a list:** `[&>*+*]:` or `:first-child>*`. A list that gains or loses a row then restyles everything inside the rows beside it, on every page the stylesheet reaches. Write `[&>:where(:not(:first-child))]:`, or name the child (`:first-child>[data-slot]`). The same test fails on it.
- **Lite mode.** `useNetwork().lite` is true on a slow or metered connection. Fetch nothing nobody asked for: no preload, no autoplay. Repeated images are `loading="lazy" decoding="async"`.
- **Lists:** rows subscribe to what they draw (`tracked-store`), not to a context that changes on every keystroke.
- **Nothing eases in on load.** What a component mounts with is already there. A transition its first style or first measure would start (a chip's or a cluster's entrance, an accordion's first shape, a thumb's first place, a list's first height, the fades of the edges a scroll area finds) is held off by `data-instant` on the element or its container. Where the first style would start it, the attribute is in the markup, so a server-rendered page holds too; elsewhere a layout effect sets it. It comes off two frames after mount, or three frames after the last write where a library writes a frame late (cmdk, Base UI's scroll area). A keyframe animation can't be held, because it plays when the hold ends: it waits for a first change instead (`data-swapped` on a copy icon, `data-toggled` on an accordion item), and a closed panel kept as `hidden="until-found"` never plays its close (`not-[[hidden]]:`).
- **`*:` and `**:` are free to write.** Tailwind wraps them in `:is()`, which hides the parent from the browser's ancestor filter, so every element on the page runs the full match against each one. The site's PostCSS and the package build unwrap them (`lib/fast-child-selectors.mjs`), with the same specificity and order; copy-in projects keep Tailwind's form. Don't rewrite one as `[&>*]:`: arbitrary variants sort after `md:` and `dark:`, and the rule would beat them.

### Fluid hover

One `bg-hover` highlight glides to the item nearest the pointer (no dead zones; a click in a gap goes to the lit item), and a `bg-active` selection slides between selected items. Both travel on the `lead` and `trail` springs, one per edge, so they stretch toward the next item and keep their velocity when the target changes. The primitive's keyboard highlight moves the same highlight. Any list of alternatives uses it: menus, select, combobox, command, tabs, tab strip, toggle groups, sidebar, accordion triggers, table rows, file tree. Skip it where items are far apart or a wrong click would hurt.

```tsx
import { FluidHoverHighlight, FluidHoverSelection, useFluidHover, useMergedRef } from "@/registry/bases/base/lib/fluid-hover"

const fluid = useFluidHover<HTMLDivElement>({
  items: '[role="menuitem"]',         // items inside the container
  highlighted: "[data-highlighted]",  // the primitive's keyboard highlight (optional)
  selected: "[data-checked]",         // gets the sliding selection (optional)
  axis: "y",                          // "x" strips, "xy" grids, "auto" follows orientation
})
const mergedRef = useMergedRef(fluid.attach, ref)

<Primitive.Container ref={mergedRef} {...fluid.props} {...props}>
  <FluidHoverSelection selection={fluid.selection} />
  <FluidHoverHighlight hover={fluid.hover} />
  {children}
</Primitive.Container>
```

- The container's rule makes it `relative isolate`; the overlays sit under the items. It gets `data-fluid-hover`; the lit item gets `data-fluid-hover-active`.
- Items keep a fallback hover and drop it inside a fluid container: `data-highlighted:bg-hover in-data-[fluid-hover]:data-highlighted:bg-transparent`. The lit item: `data-fluid-hover-active:text-foreground data-fluid-hover-active:[&_svg]:stroke-2`.
- One container per group: split a list at its separators so the highlight never crosses groups. A submenu has its own.
- Disabled items are skipped. Reduce Motion drops the travel and the fades.
- The overlays land on the item's layout box to the subpixel (`refineRect`) and take its corner, so an item whose corner differs (a size that pins a density) puts that density on the container, and an outlined item's overlay keeps a transparent border and `bg-clip-padding` so the fill meets the border's inner curve. Items that scale while held drop the press scale inside the container (`[--motion-press-scale:1]`), because the overlays don't scale.
- A menu popup that can open submenus also merges `useSubmenuAim()` (`shared/hooks/use-submenu-aim.ts`) into the same ref, so the rows the pointer crosses on its way to an open submenu don't take over. It works through the trigger's `aria-controls`.

### Cursors

The cursor says what a press will do, set in the style map: `pointer` on anything that activates on click (buttons, toggles, tabs, triggers, every menu and list row, checkable labels, calendar days); `text` on text entry; `grab` → `grabbing` on what you drag; `ew-resize` or `col-resize` on resize edges; `not-allowed` on disabled controls that keep pointer events; `default` on everything else. Menu rows never carry an inline `cursor-default`.

### Icons, scrollbars, rendering, sounds

- **Icons:** registry source uses `<IconPlaceholder lucide="…" tabler="…" hugeicons="…" phosphor="…" remixicon="…" />` with all five filled; the CLI swaps in the project's library. Size by job, each with its matching `--density-icon-stroke-<step>`: `--density-icon-16` for icons that name an action or thing; `--density-icon-14` for auxiliary icons beside a label (a trailing chevron, a reply's actions, a row's remove), which a Button draws by itself for `data-icon="inline-end"`; `--density-icon-12` for auxiliary icons in caption-size headers and rows (disclosure chevrons, open in new tab). A `size="sm"` button pins compact, whose 14 step is 12px, so a region that wants 14 captures the token on its own container (Message Actions does). A component owns its icon slot, and a nested control owns its own. Pair any CSS size override with the stroke from the same step, including responsive overrides. Keep a chip or tab close mark at step 12 inside a target of at least 24px. Use matching steps for opposite pagination arrows. Preserve caller sizing and stroke utilities. Use `data-icon="inline-start" | "inline-end"` with logical padding. Icon props take components (`icon={CheckIcon}`). A theme can draw every icon filled (`iconStyle`), so a control whose filled icon is its on state carries `data-icon-style="outline"` (`<IconProvider variant="outline">` on native).
- **Scroll:** use `<Scroll fade>` from `scroll-area` for independent regions, or `scroll-fade` / `scroll-fade-x` on an existing viewport. Keep the scrollbar unless another affordance makes scrolling clear. Wheel smoothing is opt-in. Touch keeps native scrolling. See [Scroll](apps/web/content/docs/foundations/scroll.mdx).
- **Rendering:** no half-pixel transforms at rest (centre dialogs with `inset-0 m-auto h-fit`, not `translate(-50%)`); measure positions in whole pixels (`offsetTop`).
- **Sounds and haptics:** `<SoundEffects />` picks a sound from `data-slot`, the ARIA role or `data-sound`, so a component that uses standard slots and roles needs nothing. Play one cue per change. Tab selection uses a fixed `note` after the value changes. Button size and direction never change pitch. The app owns asynchronous outcomes, including `thud` after deletion. Silence redundant triggers with `data-sound="none"` and toasts with `data: { sound: "none" }`. Add recipes to `sound-recipes.ts` with an optional haptic in `sounds-model.ts`.

## Responsive and input

Design the phone first and widen it. A component adapts to the room it is given, because the same component sits in a full page, a narrow card, a side panel and a phone.

- **Respond to the container, not the window.** A component that lays out its own parts by width names a container (`@container/<name>`) and uses container variants (`@md:flex-row`): the App Shell, its panels, Chat Input, the pie and donut charts. Viewport breakpoints (`sm:`, `md:`) are only for what depends on the screen itself: a dialog's maximum width, the iOS input zoom, a sheet's width.
- **Measure only when CSS can't decide,** with a `ResizeObserver`, and let container queries cover the first paint.
- **Never let content break the frame.** `min-w-0` on flexible children, `truncate` on names with the full value in a tooltip; numbers, dates and statuses never truncate. Prose takes `text-balance` (headings) or `text-pretty`. A strip that can overflow scrolls sideways with `scroll-fade-x`; a toolbar of commands, which a mouse can't scroll, folds what doesn't fit into a menu (`getToolbarFit`). Test the longest name, the largest number and an empty value.
- **Enter and Escape wait for the input method.** Every custom key handler in a text field returns first on `isImeComposing(event)` (item `keyboard`), so Enter that confirms a Japanese, Chinese or Korean conversion never commits or submits. It checks `keyCode 229` too, which Safari needs.
- **Overlays scroll inside.** A panel that can outgrow the viewport (dialog, sheet, a long list) caps its height at the dynamic viewport, scrolls its content and takes `overscroll-contain`, so a fling at its end doesn't scroll the page behind.
- **Pointer type, not screen size, decides input behaviour.** Hover is an enhancement: anything revealed on hover is also reachable by focus and on touch. Use `pointer-coarse:` and `pointer-fine:` for what differs (Data Table hides its resize affordances on coarse pointers; Questionnaire rows grow to `--density-48`). Targets are at least 24px at compact; touch-first regions take spacious density for 44px.
- **Phone forms are the component's job.** A surface that can't fit takes its phone form itself (the App Shell's panels become a bottom drawer and its actions fold into one menu; the sidebar moves behind the page). Consumers never write a second component for phones.
- **Left to right only:** no RTL docs, demos or checks, but write logical utilities (`ms-*`, `ps-*`, `start-*`, `text-start`) and keep the `cn-rtl-flip` markers, so RTL can come later.
- **Desktop windows:** components work in Electron and Tauri unchanged. A component that owns window chrome (the App Shell's title bar) marks drag regions with `app-region: drag` and every control inside with `no-drag`, and finds its window through the `desktop-window` item. CDP clicks skip the native hit test, so prove a window control by auditing its `app-region` rects.

## Platforms

Each web component has a React Native item under the same name. What a platform lacks is recorded, never silent.

| Platform                     | Source             | Parity                                                  |
| ---------------------------- | ------------------ | ------------------------------------------------------- |
| Web, desktop, Tauri mobile   | The web tree       | Desktop and Tauri reuse the web components (contract 5) |
| React Native (Expo, Uniwind) | `registry/native/` | Same API as web (contract 9), `native:parity --strict`  |

### React Native

Read [`registry/native/README.md`][native-readme] before writing native source. The essentials:

- **The web API is the contract,** Base UI's flavour of it: same named exports, `variant` and `size` values, declared props, `data-slot`s and placeholder names. `onClick` becomes `onPress`. Native may add, never rename. A real exception is a dated entry in `registry/native/parity-exceptions.json`.
- **Same tokens, smaller CSS.** Rules go in `registry/styles/native/<name>.css` with the web file's reasoning. `hover:`, `group-*`, `has-*`, `in-*`, `peer-*`, `before:`, `after:` and `[&_svg]:` don't exist: pass state through context and `data-*` props, turn hover into `active:`, and add `-text` placeholders for text colour (text style doesn't inherit).
- **Text only inside `Text`** from `ui/text`; parts holding children call `renderTextChildren`; text colour that follows state uses `<TextStyle eases>`.
- **Motion through hooks:** `useMotion(role)`, `useSurfaceAnimation`, `usePress`; eased fills with `PressEffect` and `StateFill`, because `active:` snaps.
- **Fluid hover on touch:** a press lights the row, a drag moves the highlight where `track` is set, and lists that scroll wait 90ms before lighting (`FluidHoverList`, `FluidHoverScrollList`, `useFluidRow`).
- **Sizes for the device:** phones default to 40pt controls and 16pt text, tablets to 38pt and 15pt; `size` goes through `useControlSize`, and small controls reach 44pt through `getTouchSlop`. `md:` (768pt) is the tablet layout.
- **Overlays** read `usePortalScope()` before the portal, pass its `hostName` to the portal, wrap the content in `PortalScope` (density, language and the theme of a `FabricatorScope`), and handle Android back and outside press.
- Icons import from `@fabricator-ui/icons-react-native` by value. Native source never imports from `demos/react-native`.

## Accessibility

- Keyboard and ARIA come from the primitive; keep them intact by composing, not wrapping. A custom interactive component implements its WAI-ARIA Authoring Practices pattern in full: roles, states, keys, focus management.
- `focus-visible:` ring placeholders on every interactive element; `aria-invalid:` styling on every form control; forms use `Field` / `FieldGroup` with `data-invalid`.
- Every control has a name: icon-only buttons an `aria-label`, sliders and switches a label, overlays a title (`sr-only` if hidden). Charts have a table for screen readers.
- Colour never carries meaning alone: pair it with an icon, a sign or text.
- Motion honours `prefers-reduced-motion` through the motion roles and the motion policy. `prefers-reduced-transparency` turns every backdrop blur off; a see-through surface gives itself a solid fill for it.
- Native: `role`, `aria-checked`, `aria-expanded` and friends on every part; `accessibilityLabel` on a `Pressable` with no text; VoiceOver and TalkBack checked on devices.

## Examples, blocks and the site

- Colour from semantic tokens (`bg-primary`, `text-muted-foreground`); one class covers light and dark. A variant first, then tokens, then new CSS variables. `className` on library components is for layout.
- Gaps through flex and grid; `size-10` for equal sides; `truncate` for one-line overflow; `cn()` for conditional classes.
- Items sit in their group (`SelectGroup`, `CommandGroup`, …). Dialog, Sheet and Drawer always have a Title. Cards use Header, Title, Description, Content and Footer. Use `Alert`, `Empty`, `Skeleton`, `Badge` and `Avatar` (`src` and `alt`, which gives the initials) for their roles.
- Loading buttons: `loading` on `Button`, the label unchanged. Loading text: `motion-shimmer`. Scroll edges: `scroll-fade`. Toasts: `toast`. Overlays manage their own stacking.
- Examples show every variant, size and state (disabled, invalid, loading, controlled, open from state) with real content from the Fabricator identity (`scripts/rebrand.ts`), and follow [`DESIGN.md`](DESIGN.md).
- Screen blocks (`registry/fabricator/shared/blocks/<name>/`) use the same Base UI components as the docs. A form disables its controls while it submits with a disabled `<fieldset className="contents">`, so one attribute covers every control.

## Dependencies

- Reuse what the library already depends on: `@base-ui/react`, `cmdk`, `sonner`, `react-day-picker` + `date-fns`, `embla-carousel-react`, `input-otp`, `react-resizable-panels`, `motion`.
- Fabricator's own, each behind its component's files: `@tanstack/react-table` and `@tanstack/react-virtual` (Data Table), `@fullcalendar/react` with `temporal-polyfill` and `@date-fns/tz` (Event Calendar), `@xyflow/react` (Canvas, its structural CSS imported into the `base` layer by the item) and `@dagrejs/dagre` (Canvas Layout), `d3-scale`, `d3-shape` and `d3-hierarchy` (inside the chart models only), and CodeMirror 6 (`@codemirror/*`, `@lezer/*`; Code Editor, loaded when one is on the page).
- A new runtime dependency needs a written reason in the PR: size, maintenance, licence, React 19 support, and its native equivalent. Pin only a dependency whose minor releases break, such as a beta. Otherwise declare a caret range from the tested version (`d3-shape@^3.2.1`) so `add` never downgrades a project, and leave Expo modules bare (`expo-audio`): the CLI's `expo install --fix` matches them to the app's SDK. Base primitives belong on the base's `index` / `style` item.
- Web drag sensors go through `lib/sortable.tsx`, which keeps the list and loads dnd-kit (`lib/sortable-engine.tsx`) when the page is idle. Import dnd-kit nowhere else, or every page with a list downloads it first. Kanban resolves card placement against its own scroll viewport, from `kanban-model`. Shared files that need popups describe them as data for `ui/property-controls.tsx`, which renders them with Base UI parts. React Native uses its own drag adapter, and both platforms offer move actions.

## Seeing a change

The site renders the Fabricator style, so it shows what `add` installs.

- **CSS loop:** edit `registry/styles/fabricator/<name>.css`, run `bun run registry:build --examples` in `apps/web`, open `/view/base-fabricator/<name>-example`. It hot-reloads.
- **Compiled loop** (source changes, docs pages): `scripts/build-fabricator.sh [base|all]` in `apps/web` rebuilds `styles/*-fabricator` under a lock, safe with parallel workers.
- **Native:** `bun run registry:native --check <names>` compiles without writing; `bun run demo react-native:ios` runs the explorer.
- If the dev server can't resolve a generated file that exists, stop it, delete `apps/web/.next/dev`, restart. Every style folder the site renders needs an `@source` line in `app/globals.css`.
- **First load:** what a screen doesn't need in order to be drawn loads later, through `lib/deferred`: a popup's calendar, a form, a player, a library behind one gesture. `defer(() => import("…"))` names the file, `usePreload` fetches it when the page is idle, and `useDeferred(file, open)` at once when someone asks. Open the popup once the file is here (`open={open && part !== null}`), so it opens at its full size with focus where it belongs, and keep a part that draws before it's pressed out of it. The sizes are in `packages/react/size-baseline.json` ([REGISTRY.md](docs/REGISTRY.md)).
- **Cost:** `bun run --cwd apps/web perf [fixture…] --compare` mounts each fixture in headless Chrome with production React and prints commits, renders, restyled elements, script, style and layout time next to `HEAD`'s, then runs each fixture's budget. Fixtures live in `registry/fabricator/__tests__/perf/` (`<name>.fixture.tsx` with `<name>.perf.mjs`); `stylesheet = true` compiles the real Fabricator CSS for one. CI runs every fixture with `--counts`, which skips the budgets in milliseconds, in three parts (`--shard 1/3`); `check` takes `{ isTimed }` for a budget in time. A change made for speed lands with a fixture that shows it, and a budget that fails if it regresses.
- Check light and dark, each density and motion speed the change affects, keyboard only, a phone width and a wide desktop. Recapture visible changes: `bun run registry:capture --force && bun run pages:capture` in `apps/web`, dev server running.

## Known deviations

Places where the code breaks a rule above. Fix the code, then delete the line; a new deviation is added here with its reason.

- `AppShellPageTitle` is a fixed `text-2xl` (24px), outside the density scale. Pick one page-title size and give it a token.
- Navigation menu triggers keep the source's fixed `h-9`, so they ignore density.
- Fixed sizes the density test misses: the Empty description (`text-[13px]/relaxed`), and svg `size-3` in badge and kbd. Extend `density-usage.test.ts` to catch them.
- Device sizes window chrome with `--device-px` and hardware in shares of the frame width. Window chrome reaches full size at 1280px. Interactive tabs keep a 24px minimum target and scroll when space runs out.
- `native-select.css` and `chart.css` style excluded items. Delete them, or note why they stay until Chart returns.
- `bg-tint`, `bg-tint-hover` and `bg-selected` are defined but used by no style map.
- Raw colours, kept because the control sits on arbitrary content no token stays legible on: the Video Player's chrome (white on black scrims), Image Compare's line, knob and labels (white), the Color Picker's thumb edges and hue track. Rating's default stars are `amber-400` because a score reads as yellow whatever the palette; a `--rating` token would let a project retune it. Device pictures real hardware: the phones' metal bands, bezels, buttons and cameras, macOS's traffic lights and the shadows under the hardware keep the devices' own colours in both themes.

## Done when

Report each applicable line as passed, or name what wasn't run and why.

- [ ] The web source has the change, the look is in the style map with its why-comments, and no rule writes a fixed size, colour or duration.
- [ ] Logic lives in a tested model; `bun run check` and `bun run test` pass.
- [ ] A full `bun run registry:build` ran; `fabcli add --dry-run` succeeds against the local registry for each base.
- [ ] Examples cover every variant, size and state; new ones are named `<component>-example` or `<component>-<intent>` and indexed with `registry:build --examples`.
- [ ] The component has one docs page, `apps/web/content/docs/components/<name>.mdx`, with Preview, Installation (CLI + Manual), Usage, Composition, Examples, API reference and Accessibility Its previews and code show the React web component; when the native version differs, `bun run native:differences` regenerated the React Native differences guide. Document setup helpers, bundled parts and compatibility adapters in their owning guide and keep their original install paths.
- [ ] Seen in the running site: light and dark, each affected density and motion speed, keyboard only, phone and desktop widths, the longest and empty content, axe clean.
- [ ] The native item follows, or a dated `parity-exceptions.json` entry explains why; `bun run native:parity` passes and the demo was checked on the iOS Simulator and Android Emulator ([PLATFORMS.md](docs/PLATFORMS.md#done-when)).
- [ ] A new component has a group and, unless the homepage leaves its kind out, a catalog card ([COMPONENT-GROUPS.md](docs/COMPONENT-GROUPS.md#adding-a-component)).
- [ ] A new component or variant appears where [`DESIGN.md`](DESIGN.md) chooses between components, keeping it within one agent read (about 25,000 tokens).
- [ ] `bun run --cwd apps/web react:build` and `react:size` pass; a new export's size is recorded with `react:size --update`, and `react-native:build` ran.
- [ ] A changed foundation rule is updated in this file; a user-visible change has a section in `apps/web/content/docs/changelog/unreleased.mdx` and its slug in that page's `new` or `updated` frontmatter.
