# Fabricator UI Composite

Composite is a set of **seven Primitives** and **ten Traits** for React web. A Primitive gives content its structure or meaning. A Trait adds a specific capability, such as reordering or positioning. Your feature owns the data and decides what an interaction changes.

In a [strip of saved views](#sortable-saved-views), `Group` tracks which view is open, `Sort` changes the order, and `ContextMenu` acts on the view that opened the menu. Moving an inactive view should leave the open view alone. A stable ID for each view keeps these operations independent.

[Choose a composition](#choose-a-composition) · [Set up](#set-up) · [Primitives](#primitives) · [Traits](#traits) · [Recipes](#recipes) · [Verify a feature](#verify-a-feature) · [Maintain Composite](#maintain-composite)

[Playground](https://fabricator.sharphaw.com/composite) · [Live reference](https://fabricator.sharphaw.com/composite/docs) · [Package](packages/composite/README.md) · [Public exports](apps/web/registry/fabricator/shared/lib/composite.tsx)

## Choose a composition

Use an existing Fabricator UI component when it covers the interaction. Reach for Composite when a feature needs a different arrangement, several independent interactions, or its own visual treatment. You can use both in the same app. For instance, put a custom sorting surface **inside** a standard Dialog when the task needs modal focus.

Start with the smallest working version. Pick the element that carries the meaning, then lay it out with a Surface. Identify what the app stores, such as a selected ID or an ordered list. Add each Trait around the smallest region it should affect. Verify that removing that Trait leaves the other actions usable.

| If the user needs to… | Start with | What the app decides |
| --- | --- | --- |
| Arrange a row, stack, grid or raised card | [Surface](#surface) | Layout and which layers need elevation |
| Rename a title in place | [Text](#text) with `editable` | Validation and when to persist the new string |
| Show a glyph or photograph | [Icon](#icon) or [Image](#image) | Accessible name, crop and fallback |
| Run a command or follow a URL | [Button](#button) | `onPress` for the action or `href` for navigation |
| Collect a value | [Input](#input) | Field type, validation and submission |
| Select filters or switch panels | [Group](#group) with Buttons | Selected IDs and whether each ID has a panel |
| Reorder one collection | [Sort](#sort) | Ordered IDs, allowed moves and persistence |
| Move a marker or transfer an item | [Drag](#drag), plus [Drop](#drop) for a destination | Local position or a transfer between records |
| Choose files | [Drop](#drop) with `onFiles` | Allowed files, upload, retry and removal |
| Place a hint or a panel | [Float](#float) | Reference, visibility, focus and dismissal |
| Animate content or dim what is behind it | [Motion](#motion) or [Fade](#fade) | Transition, text effect or backdrop |
| Reveal overflowing content | [Scroll](#scroll) | Axis, available space and edge masks |
| Let someone resize a widget | [Resize](#resize) | Anchored side, size limits and snap points |
| Advance through cards | [Swipe](#swipe) with Buttons | Index, end conditions and keyboard alternative |
| Act on the item that opened a menu | [ContextMenu](#contextmenu) | Permitted actions and target ID |

The eight [example compositions](#existing-examples) are UI studies. A drawer built with Float and Fade can look right while the page behind it remains interactive. Use the full Drawer or Dialog when background isolation, focus containment, Escape dismissal and focus return are required. Follow [DESIGN.md](DESIGN.md) for screen and component choices.

## Set up

Composite requires React and React DOM 19 or newer and targets the web. See [platform scope](docs/REGISTRY.md#composite-library) before planning an Expo feature. Choose the import path already used by the app. Keep a composition on one implementation so its providers and consumers share the same React contexts.

### Package

```sh
bun add @fabricator-ui/composite
```

Load the compiled stylesheet once in the app entry or root layout.

```ts
import "@fabricator-ui/composite/styles.css"
```

Use named imports from `@fabricator-ui/composite`. Its public paths are the package root and `./styles.css`. The package works independently of Tailwind and `@fabricator-ui/react`. If both libraries export a name you need, alias it at the import, for example `Button as CompositeButton`. Add `@fabricator-ui/icons` as a direct dependency when importing glyphs.

| Public exports | Names |
| --- | --- |
| Primitives | `Surface`, `Group`, `Text`, `Icon`, `Image`, `Button`, `Input` |
| Traits | `Float`, `Motion`, `Drag`, `Drop`, `Sort`, `Scroll`, `Fade`, `Resize`, `Swipe`, `ContextMenu` |

For links use `Button href`, for corners use `shape`, and for tab panels use `Group selection="tabs"`. To build an Avatar, Drawer or Carousel with Composite, copy the relevant [example](#existing-examples). Those names are outside the package's public exports.

### Editable source

In an existing Fabricator UI project, `npx fabricator-ui@latest add composite` copies the library and its registry dependencies. Import the same names from `@/lib/composite` with the default aliases. Use the project's Fabricator styles. Keep the website's `@/styles/base-fabricator/…` imports out of app code.

### First composition

This example uses only the package and React. The parent owns the saved title. The editor owns the temporary draft. Press Escape to discard the draft or Enter to commit it.

```tsx
"use client"

import { useState } from "react"
import { Button, Surface, Text } from "@fabricator-ui/composite"

export function ProjectTitle() {
  const [title, setTitle] = useState("Coastal study")
  return (
    <Surface
      level={2}
      direction="row"
      align="center"
      justify="space-between"
      padding={4}
      gap={3}
    >
      <Text
        as="h2"
        variant="subtitle"
        editable
        editLabel="Project title"
        onCommit={(next) => setTitle(next.trim() || title)}
      >
        {title}
      </Text>
      <Button href="/projects" variant="ghost">
        All projects
      </Button>
    </Surface>
  )
}
```

In a framework with Server Components, put hooks, event callbacks, render functions and DOM references in a client component. Pass serializable records across the server boundary. The examples below are separate modules.

## Primitives

### Surface

[Surface reference](apps/web/content/docs/composite/primitives/surface.mdx) · Layout, elevation and local theme.

A Surface renders a `div`. Omit `level` for a transparent layout container. A level chooses a matched background and shadow. The shadow already defines the edge. Raise the level when one layer sits above another.

| Prop | Meaning |
| --- | --- |
| `direction` | Flex `"column"` by default, or `"row"`. |
| `columns` | A positive integer switches to that many equal grid tracks. It takes precedence over `direction`. |
| `align`, `justify` | CSS `alignItems` and `justifyContent`. |
| `padding`, `gap` | Numbers in theme spacing units. `padding={3}` also informs nested corner geometry. |
| `level` | Integer 0 through 8. Level 0 has no shadow. Typical choices are 1 for the page, 2 for a card, 3 for a raised panel and 5 for a dialog surface. |
| `invert` | Switch the local palette to the opposite mode. With no explicit level, inversion uses 1. Inverting again restores the original mode. |
| `shape` | `"squircle"` by default, `"rounded"` or `"pill"`. Descendants inherit the nearest Surface shape. |
| `panelFor` | ID of the corresponding Button inside a tabs Group. |
| Other div props | Use `role`, `id`, ARIA attributes, `ref`, `className` and `style` where needed. |

Put `.dark` on the document root for dark mode. Use `invert` for a local contrast change, such as a tooltip. The enclosing density, tint and motion settings still apply. Shape is a property. Surface, Image, Button and the Input editor accept overrides. Prefer `padding` over unrelated CSS padding when nesting them so Composite can subtract the inset from the inner radius. If you override the generated layout with `style`, you own the resulting alignment.

### Group

[Group reference](apps/web/content/docs/composite/primitives/group.mdx) · Selection shared by identified Buttons.

Group provides context without adding a layout box. Use a Surface for the row or grid. Set `selection` to enable selection. A nested Group starts a new scope.

| Mode | Behavior |
| --- | --- |
| `"single"` | Select one Button. Pressing it again leaves it selected without another change event. |
| `"multiple"` | Toggle each pressed ID independently. |
| `"tabs"` | Select one Button and associate it with a panel. Focus and activation are separate. |

- Use stable, unique strings for `Button itemId`. A React `key` identifies a rendered sibling. A form `value` is submitted data. Neither supplies `itemId`.
- Pass an array even for one selected ID. Choose `defaultValue={["design"]}` for local state or `value={ids}` with `onValueChange={setIds}` for controlled state. The callback receives the next `string[]`.
- In tabs mode, render one named `Surface role="tablist"` and one `Surface panelFor` per tab. Uncontrolled tabs fall back to the first enabled tab. For controlled tabs, repair the selection when a tab disappears or becomes disabled. Render an empty state if no tab remains.
- Arrow keys move focus among enabled tabs. Home and End jump to the ends. Enter or Space activates. For vertical tabs, set both `direction="column"` and `aria-orientation="vertical"` on the tablist. Inactive panels stay mounted and hidden.

See [tabs with panels](#tabs-with-panels) and [sortable saved views](#sortable-saved-views) for the two different keyboard models.

### Text

[Text reference](apps/web/content/docs/composite/primitives/text.mdx) · Document semantics and typography.

Choose the element with `as` (`span` by default, `p`, `h1` through `h6`, `label` or `output`). Choose appearance separately with `variant` (`body` by default, `title`, `subtitle`, `label`, `caption` or `metric`). Use `htmlFor` to connect a label or output to a control.

With `editable`, supply a single string child. A button opens a single-line editor. `editLabel` names it and `placeholder` represents an empty string. `onValueChange(draft)` reports typing and paste. Enter or blur calls `onCommit(value)`. Escape calls `onCancel()`. Update the child from the committed value so cancel can restore it. Rich children stay read-only. Editable text takes priority over Motion text effects. Keep this editor outside other buttons and links.

### Icon

[Icon reference](apps/web/content/docs/composite/primitives/icon.mdx) · A Fabricator Icons SVG component.

Pass the component itself, as in `<Icon icon={SearchIcon} size={20} />`. Outline glyphs come from `@fabricator-ui/icons`. Use the corresponding `/fill`, `/duotone` or `/animated` entry for another set. Default size is 16. Explicit `size` sets both dimensions and adjusts the optical stroke. Leave it unset inside a control to follow its density. `strokeWidth` overrides the automatic weight.

Icons are decorative by default. Give a standalone meaningful image a `label`. For an icon-only action, name the Button with `aria-label` and keep its icon decorative.

### Image

[Image reference](apps/web/content/docs/composite/primitives/image.mdx) · A responsive HTML image.

Supply `src` and required `alt` (`alt=""` for decoration). Reserve space using `width` and `height` or a CSS aspect `ratio` such as `"16 / 9"`. `fit` defaults to `"cover"`. Set `position` to control cropping and `shape` for local corners. Forward `srcSet`, `sizes` and `loading` as needed. Your image pipeline generates the candidates.

`onError` receives the image event. A supplied `fallback` replaces a failed image, so size and name the fallback too. Changing `src`, `srcSet` or `sizes` starts a fresh attempt. Set `draggable={false}` on images in a gesture region to avoid native image dragging.

### Button

[Button reference](apps/web/content/docs/composite/primitives/button.mdx) · Command, navigation or selectable item.

- The default is `type="button"`. Set `type="submit"` or `"reset"` for form actions. Supply `href` to render an anchor with optional `target`, `rel` and `download`. The `link` variant only changes appearance.
- `onClick(event)` runs first. If it calls `preventDefault()`, selection and `onPress()` are skipped. Otherwise the Button requests Group selection through `itemId`, then calls `onPress()` without arguments. Use the Group callback when you need the new selection.
- `variant` accepts `default`, `secondary`, `outline`, `ghost`, `link` or `destructive`. `size` accepts `xs`, `sm`, `default`, `lg`, `icon-xs`, `icon-sm`, `icon` or `icon-lg`. Use `disabled` to prevent activation. Keep interactive children outside a Button.

### Input

[Input reference](apps/web/content/docs/composite/primitives/input.mdx) · Choose the state shape from the field type.

Every Input requires a `label` for its accessible name. For visible text, connect `<Text as="label" htmlFor={id}>` to the editor's `id`. Use `name` for form data. Explain errors with visible text, `invalid` and `aria-describedby`. Pass `required` or `disabled` where appropriate.

| Type | Value and behavior |
| --- | --- |
| Text, search, email and other text editors | `value` or `defaultValue` is a string. `onValueChange(string)` receives the next value. `onChange(event)` can prevent that callback. Use `placeholder`, `autoComplete`, `maxLength` or `readOnly` as needed. |
| `number` | Keep a string while editing, including the empty string. Parse and validate at the application boundary. Built-in decrease and increase buttons respect `min`, `max` and `step`. With `step="any"` they change the value by one. |
| `password` | Includes a show/hide button. Set `autoComplete` for the intended credential. |
| `tel` | Free-form by default. A `mask` such as `"### ### ###"` formats digits. Add a country selector as described below. |
| `textarea` or `multiline` | Uses the same string callbacks. A bottom-right grip adjusts height with pointer or keyboard. Double-click restores automatic sizing. Set `resizable={false}` to remove it. |
| `switch`, `checkbox` | Use `checked` or `defaultChecked` and `onCheckedChange(boolean)`. A string `value` is the form payload. |
| `radio` | Pass `options` as an array of `{ label, value, disabled? }`. Use a single string `value` or `defaultValue` and `onValueChange(string)`. |

**Phone numbers.** Pass `countryCodes={[{ code: "+351", label: "Portugal", mask: "### ### ###" }]}` with unique codes. Each option can override the field mask. Use `countryCode` with `onCountryCodeChange` or initialize with `defaultCountryCode`. The first option is the fallback. The editor returns the formatted national number. Set `countryCodeName` to submit the prefix separately. Changing the code can reformat the value. Excess digits remain visible for validation.

**Addons.** Put icons and actions in `start` and `end` on editors. They align with the first line. Passive content focuses the editor and actions retain their own focus. `className` styles the outer input group. See [search with a clear action](#search-with-a-clear-action).

## Traits

A Trait can act on its own wrapper, provide context to descendants, or ask you to render each item. Check the child contract before combining Traits. In particular, Sort takes a render function, Fade stands on its own, and Drag acts on its entire child region.

### Float

[Float reference](apps/web/content/docs/composite/traits/float.mdx) · Position a layer.

| `relativeTo` | How placement works |
| --- | --- |
| `"parent"` (default) | Absolutely positioned inside the nearest positioned ancestor. Give the intended Surface `style={{ position: "relative" }}` and real dimensions. |
| `"viewport"` | A fixed layer portalled to the document body after mount. Useful for screen-relative content. |
| An `HTMLElement` | A portal positioned against the element. It follows movement, flips or shifts near edges and hides when the reference is clipped out of view. Render it only once the element exists. |

`placement` defaults to `"bottom"` and also accepts `"top"`, `"left"`, `"right"` and `"center"`. Center is for containers. It maps to bottom for an element anchor. `align` is `"start"`, `"center"` (default) or `"end"` along the edge. `gap` is a pixel offset, default 0. Use `className` on the positioning wrapper.

Put a Surface **inside** Float to paint the layer. Choose its level explicitly. A body portal sits outside the ancestor's CSS scope, so check local theme overrides there. Float handles geometry. The feature still decides when to open, how to label the content and where focus goes.

### Motion

[Motion reference](apps/web/content/docs/composite/traits/motion.mdx) · Set a shared speed, animate a wrapper or reveal text.

| Prop | Behavior |
| --- | --- |
| `speed` | `"smooth"`, `"default"`, `"snappy"` or `"instant"`. An omitted speed inherits the surrounding scope. |
| `visible` | Defaults to true. Set false to make the subtree inert and unmount it after its exit. Keep Motion itself mounted. |
| `enter`, `exit` | Entry accepts `fade`, `slide`, `left`, `right`, `up` or `down`. Directions describe travel. Exit accepts `fade` or `slide`. |
| `effect` | For descendant Text with string content. Combine `fade`, `blur`, `rise`, `fall`, `slide`, `scale`, `flip`, `mask` and `scramble` in an array, or pass one. Use `"type"` alone. |
| `by` | Split text by `character`, `word`, `line` or `text`. |
| `className` | Constrain the transition wrapper. With no entry or exit, the speed and text scope uses `display: contents`. |

For example, `<Motion effect={["fade", "rise"]} by="word"><Text>Ready for review</Text></Motion>` animates the text on mount. A nearer scope can override inherited text settings. Use a changing React key only when remounting is intentional, such as a new slide. Remounting a form also resets its local state. Keep every action usable with reduced motion.

### Drag

[Drag reference](apps/web/content/docs/composite/traits/drag.mdx) · Move one piece. The presence of `id` changes the contract.

| Mode | Position and completion |
| --- | --- |
| Omit `id` | Free movement. Defaults to `bounds="parent"`. Drag keeps the local offset and calls `onMove({ x, y })` on a changed position after release or a keyboard move. Give it a `label`. Arrows move by 10 px and Home resets the offset. |
| Set `id` | Transfer that string to a Drop. Defaults to `bounds="none"`. The preview returns to its origin on release. The receiving callback owns the data change. Provide a button or menu action for the same operation. |

Omit `axis` to move in both directions. Set `axis="x"` or `"y"` for one direction. Set `bounds` independently to `parent` or `none`. For bounded movement, leave space around the piece in its parent. Use `disabled` to prevent dragging.

Use `className` and `style` for the resting wrapper. Add `draggingClassName`, `draggingStyle` or CSS targeting `[data-dragging]` for active feedback. Drag owns CSS `translate`. Use a function child receiving `{ dragging, point }` for live content. The wrapper skips starts on controls such as buttons, links and editors. Give it a draggable area outside those controls. Escape cancels an active pointer gesture.

### Drop

[Drop reference](apps/web/content/docs/composite/traits/drop.mdx) · Choose one of two APIs.

**Item transfer.** Supply `onDrop(id, position)`. Omit `accept` to allow every ID, or pass one ID or an array. An empty array rejects everything. Use `onReject(id)` for a rejected release. Keep a target mounted with a stable size while the pointer moves.

| `indicator` | Feedback and callback position |
| --- | --- |
| `"none"` (default) | Draw custom feedback. Position is `"inside"`. |
| `"target"` | Highlight the entire target. Position is `"inside"`. |
| `"line"` | Mark the nearer edge. Position is `"before"` or `"after"`. Use `axis="y"` for stacked rows (default) or `"x"` for a strip. |

A function child receives `{ active, accepted, id, position }`. Check `active` before using the optional ID and position. Both accepted and rejected drags can be active. Style the target with `className`, `activeClassName` and `indicatorClassName` or read `data-drop-state` and `data-drop-position`. Capture the destination ID in the row's callback. The first argument is the **source** ID.

**Local files.** Supply `onFiles(files)` to enable file picking and file drops. Here `accept` is a file filter such as `"image/*,.pdf"`. Use `multiple`, `maxSize` in bytes, `maxFiles` and `onFileReject(rejections)`. A function child receives `{ active, files }`. A single selection replaces the previous file. Multiple selections can accumulate. Both APIs accept `disabled` and `className`. File selection stays local until the app uploads it. Handle progress, server rejection and retry in the app.

### Sort

[Sort reference](apps/web/content/docs/composite/traits/sort.mdx) · Reorder an existing collection.

Pass unique, stable string IDs to `items` and store the array received by `onMove(nextIds)`. Render a child function `(id, state) => …`. The state contains `id`, zero-based `index`, `axis` and `dragging`. Look up the current record by ID. Keep selection separate from ordering.

| Prop | Default | Use |
| --- | --- | --- |
| `axis`, `columns` | `"y"`, 3 | Vertical list, `"x"` strip or `"grid"` with a positive column count. Use the same column count for layout and keyboard movement. |
| `trigger` | `"handle"` | Set `"item"` for a whole-item drag. Prefer a separate grip when the row has actions or a long-press menu. |
| `handle` | `"outside"` | Use `"inside"` to overlay the grip at the trailing edge. Reserve space so it cannot cover content. |
| `getLabel(id)` | ID | Supply a human-readable name for the grip and move announcement. |
| `renderHandle(state)` | Directional icon | Return the grip's contents, such as a changing Icon. Sort owns the focusable button. |
| `bounds` | `"none"` | `"parent"` confines the moving preview to the list. |
| `lockAxis` | true | Set false for off-axis preview movement. Grids allow both directions. |
| `fixed` | `[]` | Pin IDs in place. Items cannot move onto or across a pinned slot. |
| `className`, `handleClassName` | unset | Style the collection and grip separately. |

Focus a grip and press an arrow to move the item. On touch, hold the grip briefly before moving. A grid arrow moves to the adjacent cell without wrapping into the next row. Use `fixed` for order constraints and `bounds` for preview geometry. Apply the same restrictions to custom menu actions that also change order.

### Scroll

[Scroll reference](apps/web/content/docs/composite/traits/scroll.mdx) · A scrollable viewport with optional edge fading.

The axis defaults to `"y"`. Set a height or max height for a vertical list. For `axis="x"`, constrain the outer width and let the contents keep their natural width. In a flexible parent, check that the scrolling child can shrink. A named viewport (`aria-label` or `aria-labelledby`) defaults to a focusable region. Scroll forwards div props and a ref.

`fade` defaults to false. Use `true` or `"both"`, `"start"` or `"end"`. `fadeSize` defaults to 40 px. The mask softens as each edge approaches and disappears where nothing remains hidden. `data-fade-start` and `data-fade-end` expose the active edges. Keep persistent controls outside the mask.

### Fade

[Fade reference](apps/web/content/docs/composite/traits/fade.mdx) · A visual backdrop.

Place `<Fade color="midnightblue" strength={0.4} blur={8} />` after the background and before the foreground in a positioned parent. The overlay fills that parent, follows its corners and ignores pointer input. Clip the parent if necessary. Fade takes no children. `color` defaults to black, `strength` to 0.35 (range 0–1) and `blur` to 0 px. Use zero strength for clear blur. `className` can adjust stacking.

**Migration.** Existing `<Fade backdrop />` still works. Replace the former `<Fade edges="both" size={40}><Scroll>…</Scroll></Fade>` with `<Scroll fade="both" fadeSize={40}>…</Scroll>`. Use `<Motion enter="fade">` for an opacity transition.

### Resize

[Resize reference](apps/web/content/docs/composite/traits/resize.mdx) · Resize a panel or widget within limits.

| Mode | Dimensions in pixels | Handle |
| --- | --- | --- |
| `axis="x"` (default) | Numeric width. The parent supplies height. | Right edge by default. Use `position="left"` to pull the other side. |
| `axis="y"` | Numeric height. The parent supplies width. | Bottom edge by default. Use `position="top"` for a bottom panel. |
| `axis="both"` | Objects with `width` and `height`. | A corner grip, initially bottom right. |

- Supply `min` and `max`. Use `initial` (defaults to the minimum) for local state or `value` with `onValueChange` for controlled state. Use the same dimension shape for all of them. Changes commit on release or keyboard adjustment.
- Single-axis resizing accepts `handle="edge"` or `"corner"`. `reverse` selects the opposite edge when no position is given. A corner position selects a curved grip. Choose `top-left`, `top-right`, `bottom-left` or `bottom-right`. Align the frame in its parent so the opposite edge or corner stays fixed.
- `snapPoints` takes a list for one axis or an object with optional `width` and `height` lists for both. Arrow keys move the grip by `step` (10 px by default) or to a snap point. Home and End take it to its limits. Escape cancels a pointer resize.
- Name the grip with `label`, style the frame and grip through `className` and `handleClassName`, and use `disabled` to remove the grip. Make the inner Surface fill the frame.

### Swipe

[Swipe reference](apps/web/content/docs/composite/traits/swipe.mdx) · Detect a directional gesture on release.

Set `axis="x"` (default) or `"y"`. `onSwipe(direction)` receives `left`, `right`, `up` or `down` when movement reaches `threshold` (40 px by default) and dominates the perpendicular axis. That perpendicular axis remains available for page scrolling. `cursor` takes a CSS cursor such as `"grab"`. It inherits by default. `disabled` turns off the gesture and its cursor. Size the region with `className`.

Decide in the feature whether to clamp or wrap the index. Use Motion for the visual change. Give keyboard users equivalent previous and next actions. Avoid putting a Swipe region and a Scroll viewport on the same axis for the same content.

### ContextMenu

[ContextMenu reference](apps/web/content/docs/composite/traits/context-menu.mdx) · Share actions across several items.

Wrap the intended region once. Pass `actions`, each with a unique `label`, `onPress(id)` and optional `icon` (a React node), `disabled` and `destructive`. `onOpenChange(open, id)` reports the menu and target. Open by right-click, long press, the context menu key or Shift+F10. Escape dismisses the menu and returns focus to the trigger when available.

Set `itemId` on each target Button. The callback receives the ID of the item that opened the menu, even if a different item is selected. An unnamed target can yield an empty string. Check that the ID still exists before acting. A destructive appearance only changes presentation. The app decides whether an operation requires confirmation or undo.

## Recipes

Each recipe below uses public imports and the package stylesheet from [Set up](#set-up). The snippets use plain layout props and CSS so they also work in apps without Tailwind.

[Search](#search-with-a-clear-action) · [Tabs](#tabs-with-panels) · [Sortable views](#sortable-saved-views) · [Item transfer](#transfer-an-item) · [Photo inspector](#a-resizable-photo-inspector) · [Swipe navigation](#swipe-through-a-collection)

### Search with a clear action

Keep the query in the feature. Remove the clear action when the field is empty. A disappearing addon returns focus to the editor.

```tsx
"use client"

import { useState } from "react"
import { Button, Icon, Input, Surface, Text } from "@fabricator-ui/composite"
import { SearchIcon, XIcon } from "@fabricator-ui/icons"

export function ProjectSearch() {
  const [query, setQuery] = useState("")
  const matches = ["Lisbon", "Porto", "Sintra"].filter((name) =>
    name.toLowerCase().includes(query.trim().toLowerCase())
  )

  return (
    <Surface gap={2}>
      <Input
        label="Search projects"
        placeholder="Search projects"
        value={query}
        onValueChange={setQuery}
        start={<Icon icon={SearchIcon} />}
        end={
          query && (
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label="Clear search"
              onPress={() => setQuery("")}
            >
              <Icon icon={XIcon} />
            </Button>
          )
        }
      />
      <Text as="output">{matches.join(", ") || "No matching projects"}</Text>
    </Surface>
  )
}
```

### Tabs with panels

Use this pattern when the buttons select associated content panels. Group supplies the IDs, roles, focus order and panel visibility. Keep the track and panels in the same Group.

```tsx
import { Button, Group, Surface, Text } from "@fabricator-ui/composite"

export function ProjectTabs() {
  return (
    <Group selection="tabs" defaultValue={["design"]}>
      <Surface
        role="tablist"
        aria-label="Project"
        direction="row"
        level={2}
        padding={1}
      >
        <Button itemId="design" variant="ghost">
          Design
        </Button>
        <Button itemId="code" variant="ghost">
          Code
        </Button>
      </Surface>
      <Surface panelFor="design" padding={3}>
        <Text>12 screens ready for review</Text>
      </Surface>
      <Surface panelFor="code" padding={3}>
        <Text>3 branches in progress</Text>
      </Surface>
    </Group>
  )
}
```

### Sortable saved views

This strip is a single-select filter. The grip receives the reorder keys and the Button selects the view. Keep additional grip buttons outside a semantic tablist. To add reordering to actual tabs, keep the tablist pattern above and offer move actions through ContextMenu or a separate toolbar.

```tsx
"use client"

import { useState } from "react"
import {
  Button,
  ContextMenu,
  Group,
  Scroll,
  Sort,
  Surface,
  Text,
} from "@fabricator-ui/composite"

const names: Record<string, string> = {
  all: "All",
  mine: "Assigned to me",
  later: "Later",
}
const label = (id: string) => names[id] ?? id

export function SavedViews() {
  const [order, setOrder] = useState(["all", "mine", "later"])
  const [active, setActive] = useState(["mine"])

  function moveFirst(id: string) {
    setOrder((ids) =>
      ids.includes(id) ? [id, ...ids.filter((item) => item !== id)] : ids
    )
  }

  return (
    <Surface gap={2}>
      <Scroll axis="x" aria-label="Saved views" fade>
        <Group selection="single" value={active} onValueChange={setActive}>
          <ContextMenu
            actions={[{ label: "Move to front", onPress: moveFirst }]}
          >
            <Sort axis="x" items={order} getLabel={label} onMove={setOrder}>
              {(id) => (
                <Button itemId={id} variant="ghost">
                  {label(id)}
                </Button>
              )}
            </Sort>
          </ContextMenu>
        </Group>
      </Scroll>
      <Text as="output">{active.map(label).join(", ")}</Text>
    </Surface>
  )
}
```

Try moving Later to the front while Assigned to me is selected. Only `order` changes. If a server stores the order, send stable IDs and keep the last acknowledged order available for recovery.

### Transfer an item

Use a shared operation for pointer and keyboard paths. This example moves a draft into review. The feature renders the result of the transfer. Drag supplies the payload and Drop checks it.

```tsx
"use client"

import { useState } from "react"
import { Button, Drag, Drop, Surface, Text } from "@fabricator-ui/composite"

export function ReviewQueue() {
  const [review, setReview] = useState(false)
  const submit = () => setReview(true)
  return (
    <Surface gap={3}>
      {!review && (
        <Drag id="cover" draggingStyle={{ opacity: 0.8, rotate: "-3deg" }}>
          <Surface level={3} padding={3}>
            <Text>Cover photo</Text>
          </Surface>
        </Drag>
      )}
      <Drop accept="cover" indicator="target" disabled={review} onDrop={submit}>
        {({ active, accepted }) => (
          <Surface level={active && accepted ? 4 : 2} padding={4}>
            <Text as="output">
              {review
                ? "Cover photo in review"
                : active && accepted
                  ? "Release to submit"
                  : "Review"}
            </Text>
          </Surface>
        )}
      </Drop>
      <Button onPress={review ? () => setReview(false) : submit}>
        {review ? "Return to drafts" : "Move to review"}
      </Button>
    </Surface>
  )
}
```

For insertion between rows, render one Drop per row with `indicator="line"`. In `onDrop(sourceId, position)`, remove the source first, locate the destination by its stable ID in the remaining list, then insert before or after it. Reject self-drops and missing IDs. Prefer Sort when all you need is reordering within one list.

### A resizable photo inspector

This is a non-modal preview. The toggle stays outside the dimmed area and remains reachable. The absolutely positioned Float anchors the panel at the bottom right. The opposite corner carries the resize grip. Use a photo URL from your app.

```tsx
"use client"

import { useState } from "react"
import {
  Button,
  Fade,
  Float,
  Image,
  Motion,
  Resize,
  Surface,
  Text,
} from "@fabricator-ui/composite"

export function PhotoInspector({ src, alt }: { src: string; alt: string }) {
  const [open, setOpen] = useState(true)
  return (
    <Surface gap={2}>
      <Button
        variant="outline"
        aria-expanded={open}
        onPress={() => setOpen(!open)}
      >
        Photo details
      </Button>
      <Surface
        style={{ position: "relative", height: 320, overflow: "hidden" }}
      >
        <Image src={src} alt={alt} style={{ width: "100%", height: "100%" }} />
        {open && <Fade blur={6} strength={0.3} />}
        <Float placement="bottom" align="end" gap={12}>
          <Motion visible={open} enter="slide" exit="fade">
            <Resize
              axis="both"
              position="top-left"
              label="Resize photo details"
              initial={{ width: 220, height: 148 }}
              min={{ width: 160, height: 120 }}
              max={{ width: 280, height: 260 }}
            >
              <Surface
                level={3}
                padding={4}
                justify="end"
                style={{ height: "100%", boxSizing: "border-box" }}
              >
                <Text variant="subtitle">Coastal study</Text>
                <Text variant="caption">12 photos</Text>
              </Surface>
            </Resize>
          </Motion>
        </Float>
      </Surface>
    </Surface>
  )
}
```

### Swipe through a collection

Keep the controls outside the keyed transition so the focused button survives a slide change. This collection stops at both ends.

```tsx
"use client"

import { useState } from "react"
import { Button, Motion, Surface, Swipe, Text } from "@fabricator-ui/composite"

const stops = ["Lisbon", "Sintra", "Porto"]

export function Itinerary() {
  const [index, setIndex] = useState(0)
  const last = stops.length - 1
  function move(delta: number) {
    setIndex((current) => Math.max(0, Math.min(last, current + delta)))
  }
  return (
    <Surface gap={3}>
      <Swipe
        cursor="grab"
        onSwipe={(direction) => move(direction === "left" ? 1 : -1)}
      >
        <Motion key={index} enter="fade">
          <Surface level={2} padding={6} align="center">
            <Text variant="title">{stops[index]}</Text>
          </Surface>
        </Motion>
      </Swipe>
      <Surface direction="row" align="center" justify="space-between">
        <Button disabled={index === 0} onPress={() => move(-1)}>
          Previous
        </Button>
        <Text as="output">
          {index + 1} of {stops.length}
        </Text>
        <Button disabled={index === last} onPress={() => move(1)}>
          Next
        </Button>
      </Surface>
    </Surface>
  )
}
```

### Existing examples

The [eight live examples](https://fabricator.sharphaw.com/composite/docs/examples) compare the composition with its original component. The links below open the authored examples in this checkout.

| Example | What to reuse |
| --- | --- |
| [Avatar](apps/web/examples/base/composite-avatar.tsx) | Keep a photo and initials fallback at the same size and shape. |
| [Card](apps/web/examples/base/composite-card.tsx) | Separate a clipped cover from padded content and a named save action. |
| [Search input](apps/web/examples/base/composite-search-input.tsx) | Compose an icon and conditional clear button with an editor. |
| [Tooltip](apps/web/examples/base/composite-tooltip.tsx) | Anchor a hint to a real element and connect it with `aria-describedby`. |
| [Tab strip](apps/web/examples/base/composite-tab-strip.tsx) | Combine independent selection, ordering and menu actions. |
| [Drawer](apps/web/examples/base/composite-drawer.tsx) | Follow the [six stages](https://fabricator.sharphaw.com/composite?example=drawer#examples) from a Surface to an animated, resizable panel. |
| [Carousel](apps/web/examples/base/composite-carousel.tsx) | Share a bounded index between swipe and visible arrow buttons. |
| [Kanban](apps/web/examples/base/composite-kanban.tsx) | Move a record between lanes with a button alternative and a locked destination. |

## Verify a feature

| Check | Expected result |
| --- | --- |
| Identity | Renaming or moving an inactive item leaves the active item alone. Removing the active item selects a valid successor or shows an empty state. A menu action on a stale target is safe. |
| Keyboard | All actions have names and a keyboard path. Focus stays visible. Tab arrows navigate, grip arrows reorder, and Escape discards an edit or cancels an active drag without also dismissing the parent. |
| Pointer and touch | A tap on an action does not start a drag. A long press for a menu has a separate target from a reorder grip. A swipe still permits perpendicular scrolling. |
| Layout | Test the narrowest parent and a wide viewport, long labels, empty values, light and dark themes, inherited density and reduced motion. Check clipping, nested radii, focus rings and portalled layers. |
| Forms and data | Exercise empty, invalid, disabled, read-only and reset states. Keep an unsaved draft recoverable on failure. Prevent duplicate writes while pending. Explain errors and offer retry. |
| Transfers | Test accepted and rejected items, both sides of an insertion line, pinned boundaries and cancellation. A rejected or cancelled operation leaves the original data intact. |
| Accessibility | Verify labels, selected state, announcements and focus return by keyboard. Check contrast and run axe on the composed page. |

### Troubleshooting

| Symptom | First thing to check |
| --- | --- |
| Controls look unstyled | Confirm the package stylesheet is loaded once, or verify the local Fabricator setup for copied source. Example-specific Tailwind classes require Tailwind or equivalent CSS. |
| A tab changes focus but its panel stays put | Activate it with Enter or Space. Then check matching `itemId` and `panelFor`, array state, the named tablist and the nearest Group. |
| A menu acts on the wrong item | Read the target ID passed to the action. Keep it separate from selection and from the item's array index. |
| Sorted items snap back | Apply the array from `onMove` to `items`. Check for a crossed `fixed` ID and for effects rebuilding the old order. |
| A moved piece returns to its start | Check whether `id` enabled transfer mode and whether the destination accepted it. |
| No edge mask appears | Check for actual overflow, a bounded viewport and `fade` on Scroll. |
| An overlay covers the page or escapes its card | Verify `relativeTo`, the nearest positioned ancestor and which element clips the layer. |
| A closing panel disappears instantly | Keep Motion mounted, toggle `visible`, provide `exit` and check for reduced motion or `speed="instant"`. |
| A resize grip moves the wrong side | Match `position` to the axis and anchor the opposite side through the parent layout. Ensure the content fills the resize frame. |

## Maintain Composite

Use this section when changing Fabricator UI itself. For app code, the public package or the installed copy is enough. Check the installed version's declarations if it differs from this checkout.

| Task | Authored source |
| --- | --- |
| Confirm names and public exports, change Sort or ContextMenu | [composite.tsx](apps/web/registry/fabricator/shared/lib/composite.tsx) |
| Change a Primitive or the selection and shape contexts | [composite-primitives.tsx](apps/web/registry/fabricator/shared/lib/composite-primitives.tsx), [editor controls](apps/web/registry/fabricator/shared/lib/composite-input.tsx) |
| Change floating, motion, scrolling or backdrops | [composite-layers.tsx](apps/web/registry/fabricator/shared/lib/composite-layers.tsx) |
| Change Drag, Drop, Swipe or Resize | [composite-gestures.tsx](apps/web/registry/fabricator/shared/lib/composite-gestures.tsx), [pointer capture](apps/web/registry/fabricator/shared/lib/composite-pointer.ts) |
| Change ordering sensors and movement constraints | [shared sortable adapter](apps/web/registry/fabricator/shared/lib/sortable.tsx) |
| Change selection, masks, positions or keyboard rules | [pure model](apps/web/registry/fabricator/shared/lib/composite-model.ts), [model tests](apps/web/registry/fabricator/shared/lib/composite-model.test.ts) |
| Change scoped tokens, files or dependencies | [Composite theme](apps/web/registry/fabricator/composite-theme.ts), [registry declaration](apps/web/registry/fabricator/registry.ts) |
| Change a lesson or example | [catalog and copied source](apps/web/lib/composite.ts), [defaults and copy](apps/web/lib/composite-lessons.ts), [preview imports](apps/web/components/composite/previews.tsx), [lesson controls](apps/web/components/composite/lesson-controls.tsx), [MDX](apps/web/content/docs/composite) |
| Check what ships | [package manifest](packages/composite/package.json), [consumer](packages/composite/consumer.tsx), [smoke test](packages/composite/smoke.mjs), [size baseline](packages/composite/size-baseline.json) |

### Change workflow

1. Read [AGENTS.md](AGENTS.md) and [COMPONENTS.md](COMPONENTS.md). Try composing existing exports before expanding the API. Write a failing behavior test for a new contract or regression. Keep pure calculations separate from DOM and event handling.
2. Edit the shared registry source. Composite is one web `registry:lib` item. Both the package and editable install derive from it. Keep helper files and namespaced dependencies in the same declaration. Follow [registry ownership and packaging](docs/REGISTRY.md#composite-library). Leave generated `styles/`, registry indexes and package `dist/` to the build.
3. Keep the playground and reference in sync. The authored lesson is `apps/web/examples/base/composite-<slug>.tsx`. Its second example is `composite-<slug>-example.tsx`. Use the generated library in site previews and the package in copied examples. Keep original Fabricator UI comparisons separate. See [website conventions](docs/WEBSITE.md#composite).
4. Update the matching MDX, examples, [unreleased notes](apps/web/content/docs/changelog/unreleased.mdx) and this guide when their contracts change. The public reference lives at `/composite/docs/primitives/<slug>` or `/composite/docs/traits/<slug>`. Append `.md` to read a Markdown export. Check [llms.txt](apps/web/public/llms.txt) when paths change.
5. For registry changes, run the following from the repository root with the [existing toolchain](CONTRIBUTING.md). Check the local copy-in path as described in [Registry](docs/REGISTRY.md#done-when). Review size changes before updating a baseline.

```sh
bun run registry:build
bun run --cwd apps/web composite:build
bun run --cwd apps/web composite:check
bun run --cwd apps/web composite:size
bun run check
bun run test
```

With the local site running, check [the playground](http://localhost:4000/composite) and [the docs](http://localhost:4000/composite/docs). Run the [browser suite](apps/web/registry/fabricator/__tests__/composite.browser.mjs) from the root with `node apps/web/registry/fabricator/__tests__/composite.browser.mjs`. Set `CAPTURE_URL` when the site uses a different origin.
