# Fabricator UI Composite

Composite is a set of **seven Primitives** and **ten Traits** for React web. A Primitive gives content its structure or meaning. A Trait adds a specific capability, such as reordering or positioning. Your feature owns the data and decides what an interaction changes.

In a [strip of saved views](#sortable-saved-views), `Group` tracks which view is open, `Sort` changes the order, and `ContextMenu` acts on the view that opened the menu. Moving an inactive view should leave the open view alone. A stable ID for each view keeps these operations independent.

[Choose a composition](#choose-a-composition) · [Set up](#set-up) · [Primitives](#primitives) · [Traits](#traits) · [Recipes](#recipes) · [Verify a feature](#verify-a-feature) · [Maintain Composite](#maintain-composite)

[Playground](https://fabricator.sharphaw.com/composite) · [Live reference](https://fabricator.sharphaw.com/composite/docs) · [Package](packages/react/README.md) · [Public exports](apps/web/registry/fabricator/shared/lib/composite.tsx)

## Choose a composition

Use an existing Fabricator UI component when it covers the interaction. Reach for Composite when a feature needs a different arrangement, several independent interactions, or its own visual treatment. You can use both in the same app. For instance, put a custom sorting surface **inside** a standard Dialog when the task needs modal focus.

Start with the smallest working version. Pick the element that carries the meaning, then lay it out with a Surface. Identify what the app stores, such as a selected ID or an ordered list. Add each Trait around the smallest region it should affect. Verify that removing that Trait leaves the other actions usable.

| If the user needs to…                     | Start with                                          | What the app decides                              |
| ----------------------------------------- | --------------------------------------------------- | ------------------------------------------------- |
| Arrange a row, stack, grid or raised card | [Surface](#surface)                                 | Layout and which layers need elevation            |
| Rename a title in place                   | [Text](#text) with `editable`                       | Validation and when to persist the new string     |
| Show a glyph or photograph                | [Icon](#icon) or [Image](#image)                    | Accessible name, crop and fallback                |
| Run a command or follow a URL             | [Button](#button)                                   | `onPress` for the action or `href` for navigation |
| Collect a value                           | [Input](#input)                                     | Field type, validation and submission             |
| Select filters or switch panels           | [Group](#group) with Buttons                        | Selected IDs and whether each ID has a panel      |
| Reorder one collection                    | [Sort](#sort)                                       | Ordered IDs, allowed moves and persistence        |
| Move a marker or transfer an item         | [Drag](#drag), plus [Drop](#drop) for a destination | Local position or a transfer between records      |
| Choose files                              | [Drop](#drop) with `onFiles`                        | Allowed files, upload, retry and removal          |
| Place a hint or a panel                   | [Float](#float)                                     | Reference, visibility, focus and dismissal        |
| Animate content or dim what is behind it  | [Motion](#motion) or [Fade](#fade)                  | Transition, text effect or backdrop               |
| Reveal overflowing content                | [Scroll](#scroll)                                   | Axis, available space and edge masks              |
| Let someone resize a widget               | [Resize](#resize)                                   | Anchored side, size limits and snap points        |
| Advance through cards                     | [Swipe](#swipe) with Buttons                        | Index, end conditions and keyboard alternative    |
| Act on the item that opened a menu        | [ContextMenu](#contextmenu)                         | Permitted actions and target ID                   |

The eight [example compositions](#existing-examples) are UI studies. Float can close on Escape and trap focus, but the page behind a Float and Fade drawer stays available to assistive technology. Use the full Drawer or Dialog when the background must be isolated. Follow [DESIGN.md](DESIGN.md) for screen and component choices.

## Set up

Composite requires React and React DOM 19 or newer and targets the web. See [platform scope](docs/REGISTRY.md#composite-library) before planning an Expo feature. Choose the import path already used by the app. Keep a composition on one implementation so its providers and consumers share the same React contexts.

### Package

Composite is part of the React package, so an app that uses `@fab-js/react` already has it. In any other Next.js or Vite app, the CLI installs the package and sets up the theme.

```sh
npx fabcli@latest init
```

Use named imports from `@fab-js/react/composite`. Each part brings its own styles and follows the theme in `FabricatorRoot`, with or without Tailwind, so there is no stylesheet to load. If you also use the library's own component of the same name, alias one at the import, for example `Button as CompositeButton`. Add `@fab-js/icons` as a direct dependency when importing glyphs. `@fab-js/composite` is a shorter name for the same exports.

| Public exports   | Names                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------- |
| Primitives       | `Surface`, `Group`, `Text`, `Icon`, `Image`, `Button`, `Input`                                |
| Traits           | `Float`, `Motion`, `Drag`, `Drop`, `Sort`, `Scroll`, `Fade`, `Resize`, `Swipe`, `ContextMenu` |
| With ContextMenu | `Menu` opens the same actions from a button.                                                  |
| Provider         | `CompositeProvider` and the `CompositeMessages` type.                                         |

For links use `Button href` or `Surface href`, for corners use `shape`, and for tab panels use `Group selection="tabs"`. Wrap the app in `<CompositeProvider link={Link}>` so links go through your router, and pass `messages` to translate built-in labels and screen reader announcements. To build an Avatar, Drawer or Carousel with Composite, copy the relevant [example](#existing-examples). Those names are outside Composite's exports.

### Editable source

In a project that copies components in, `npx fabcli@latest add composite` copies the library and its registry dependencies. Import the same names from `@/lib/composite` with the default aliases. Use the project's Fabricator styles. In an app that uses the package, `eject` copies single components and doesn't cover Composite. Keep the website's `@/styles/base-fabricator/…` imports out of app code.

### First composition

This example uses only the package and React. The parent owns the saved title. The editor owns the temporary draft. Press Escape to discard the draft or Enter to commit it.

```tsx
"use client"

import { useState } from "react"
import { Button, Surface, Text } from "@fab-js/react/composite"

export function ProjectTitle() {
  const [title, setTitle] = useState("Coastal study")
  return (
    <Surface
      level={2}
      direction="row"
      justify="space-between"
      padding={4}
      gap={3}
    >
      <Text
        as="h2"
        variant="h4"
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

A part passes `className`, `style`, `ref`, `id`, `data-*`, ARIA attributes and events on to its element. In a Drag, `id` starts a [transfer](#drag) instead. Tabs and their panels take the ids that link them, and a checkbox or switch gives its `id` to the input a label points at. Icon takes no `ref`, and Group, ContextMenu and Menu draw nothing of their own to put attributes on.

In a framework with Server Components, the parts render from either side. Put hooks, event callbacks, render functions and DOM references in a client component. Pass serializable records across the server boundary. The examples below are separate modules.

## Primitives

### Surface

[Surface reference](apps/web/content/docs/composite/primitives/surface.mdx) · Layout, elevation and local theme.

A Surface renders a `div`, or the element named by `as` (`section`, `article`, `nav`, `ul`, `li`, `form` and others). It is positioned, so a parent-relative Float places against the nearest Surface. Omit `level` for a transparent layout container. A level chooses a matched background, text color and shadow. The shadow already defines the edge. Raise the level when one layer sits above another.

| Prop                                     | Meaning                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `direction`, `wrap`                      | Flex `"column"` by default, or `"row"`. `wrap` lets a row break onto new lines.                                                                                                                                                                                                                                                                |
| `columns`, `minColumnWidth`              | A positive integer switches to that many equal grid tracks. `"auto"` fits as many tracks of at least `minColumnWidth` spacing units (48 by default) as the width allows. Columns take precedence over `direction`.                                                                                                                             |
| `span`, `rowSpan`                        | Grid tracks this Surface covers inside a grid Surface.                                                                                                                                                                                                                                                                                         |
| `align`, `justify`                       | `align` takes `start`, `center`, `end`, `stretch` or `baseline`. Unset, a row centers its parts and a column stretches them. Set `stretch` for lanes or cards that share one height, and `start` beside words that take several lines. `justify` takes `start`, `center`, `end`, `stretch`, `space-between`, `space-around` or `space-evenly`. |
| `padding`, `paddingX`, `paddingY`, `gap` | Numbers in theme spacing units. Padding also informs nested corner geometry.                                                                                                                                                                                                                                                                   |
| `clip`, `grow`, `fill`, `divide`         | Clip children to the corners, take the remaining flex space, fill the parent, or draw a hairline between children. A clipped Surface without padding leaves edge-to-edge children such as a cover Image square. Hairlines stay straight: the first and the last part share the list's corners.                                                 |
| `href`, `onPress`, `disabled`            | Render a link or a button with Surface styling, for clickable cards and rows. `onPress` receives `itemId`. Selected in a Group, a card shows a ring, and a row, which has padding and no level, fills.                                                                                                                                         |
| `itemId`                                 | Identify the Surface for Group selection and ContextMenu targets.                                                                                                                                                                                                                                                                              |
| `level`                                  | Integer 0 through 8. Level 0 has no shadow. Typical choices are 2 for a card, 3 for a raised panel and 5 for a dialog surface. Leave it out of the Surface that fills the page, which has its color already. A level there adds an edge and corners at the sides of the window.                                                                |
| `invert`                                 | Switch the local palette to the opposite mode. With no explicit level, inversion uses 1. Inverting again restores the original mode.                                                                                                                                                                                                           |
| `shape`                                  | The theme's shape by default. `"rounded"`, `"squircle"` or `"pill"` changes the corners of this Surface and its descendants.                                                                                                                                                                                                                   |
| `panelFor`, `keepMounted`                | ID of the corresponding Button inside a tabs Group. Inactive panels stay mounted unless `keepMounted={false}`.                                                                                                                                                                                                                                 |
| Other div props                          | Use `role`, `id`, ARIA attributes, `ref`, `className` and `style` where needed.                                                                                                                                                                                                                                                                |

Put `.dark` on the document root for dark mode. Use `invert` for a local contrast change, such as a tooltip. The inverted palette follows the theme's color seeds, such as `--primary-hue`, so a color your CSS sets by hand, such as `--primary: tomato`, doesn't reach it. The enclosing density, tint and motion settings still apply. Surface, Image, Button and the Input editor accept a `shape`. Prefer `padding` over unrelated CSS padding when nesting them, so that close corners share a centre. Where the gap is wider than the curve around it, the inner corner keeps its own size. Your classes win over the props, so `className="md:grid-cols-3"` changes `columns` from that breakpoint.

In a row short of width, a Text and a field give way first. Icons, icon Buttons, switches and an Image with a `width` never do. Surfaces and Traits side by side share the loss, so set `grow` on the one with the words, which then takes what the others leave. In a column with a set height, a Scroll gives way first. When it sits deeper, set `grow` on each Surface down to it.

### Group

[Group reference](apps/web/content/docs/composite/primitives/group.mdx) · Selection shared by identified Buttons.

Group provides context without adding a layout box. Use a Surface for the row or grid. Set `selection` to enable selection. A nested Group starts a new scope.

| Mode         | Behavior                                                                                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"single"`   | Select one Button. Pressing it again leaves it selected unless `allowEmpty` is set.                                                                               |
| `"multiple"` | Toggle each pressed ID independently, within optional `min` and `max` counts.                                                                                     |
| `"tabs"`     | Select one Button and associate it with a panel. A sliding indicator follows the selected tab. Focus and activation are separate unless `activation="automatic"`. |

- Use stable, unique strings for `Button itemId`. A React `key` identifies a rendered sibling. A form `value` is submitted data. Neither supplies `itemId`.
- A `"single"` or `"tabs"` Group takes and reports one ID, and `value={null}` means none. A `"multiple"` Group takes and reports an array. Choose `defaultValue="design"` for local state or `value` with `onValueChange` for controlled state. With `allowEmpty` the callback can receive `null`. The callback's IDs have the type of `value`. An ID stays selected while its item is off the page, so clear it from a controlled value when the item is deleted.
- In tabs mode, render one named `Surface role="tablist"` and one `Surface panelFor` per tab. Uncontrolled tabs fall back to the first enabled tab. Controlled tabs call `onValueChange` with the first enabled tab when the selected one disappears. Render an empty state if no tab remains.
- Buttons in a Group are `ghost` unless they set a `variant`, so the selected one stands out.
- Arrow keys move focus among enabled items with one tab stop. Turn this off for single and multiple Groups with `roving={false}`. Home and End jump to the ends. Enter or Space activates. A tablist with `direction="column"` is vertical for assistive technology too.

See [tabs with panels](#tabs-with-panels) and [sortable saved views](#sortable-saved-views) for the two different keyboard models.

### Text

[Text reference](apps/web/content/docs/composite/primitives/text.mdx) · Document semantics and typography.

Choose the look with `variant`, a step of the [type scale](docs/STYLES.md): `base` by default, `h1` through `h6`, `lg`, `sm` or `xs`. A heading variant renders its own tag and any other a `span`. Set `as` when the document outline needs another element (`p`, `div`, `h1` through `h6`, `label`, `legend`, `output`, `strong`, `em`, `small`, `time`, `code`, `li` or `figcaption`). `tone`, `weight`, `align`, `truncate`, `lines` and `tabular` cover color, weight, alignment, one-line truncation, line clamps and tabular numbers. Without a `tone`, text keeps the color around it. Use `htmlFor` to connect a label or output to a control.

With `editable`, supply a single string child. A button with a hover affordance opens the editor. `editLabel` names it and `placeholder` represents an empty string. Control the mode with `editing` and `onEditingChange`, for example from a Rename menu action. `multiline` uses a textarea where Shift+Enter adds a line. `maxLength` stops the typing at that length, and `validate(value)` returns an error that blocks the commit and shows below the editor. `onValueChange(draft)` reports typing and paste. Enter or blur calls `onCommit(value)` only when the value changed. Return a promise to keep the editor busy until it settles; a rejection keeps the draft. Escape calls `onCancel()`. Update the child from the committed value so cancel can restore it. Rich children stay read-only. With `truncate` or `lines`, the text is cut until the editor opens and shows it in full. Editable text takes priority over Motion text effects. Keep this editor outside other buttons and links.

### Icon

[Icon reference](apps/web/content/docs/composite/primitives/icon.mdx) · A Fabricator Icons SVG component.

Pass the component itself, as in `<Icon icon={SearchIcon} size={20} />`. Outline glyphs come from `@fab-js/icons`. Use the corresponding `/fill`, `/duotone` or `/animated` entry for another set. Default size is 16. A number sets both dimensions and adjusts the optical stroke. `"xs"`, `"sm"`, `"md"` and `"lg"` follow density. Leave it unset inside a control to follow the control. `strokeWidth` overrides the automatic weight and `tone` sets the color.

Icons are decorative by default. Give a standalone meaningful image a `label`. For an icon-only action, name the Button with `aria-label` and keep its icon decorative.

### Image

[Image reference](apps/web/content/docs/composite/primitives/image.mdx) · A responsive HTML image.

Supply `src` and required `alt` (`alt=""` for decoration). Reserve space using `width` and `height` or a CSS aspect `ratio` such as `"16 / 9"`. That frame holds whatever the photo's own shape, shrinks in proportion on a narrow page and gives way to your classes. In a row, an image with a `width` keeps it beside long words. One that only a class sizes needs `shrink-0`, and so does a Surface around an image. In a Surface with `columns`, it shrinks with its column. `fit` defaults to `"cover"`. Set `position` to control cropping and `shape` for local corners. Forward `srcSet`, `sizes` and `loading` as needed. Your image pipeline generates the candidates.

`onError` receives the image event. A supplied `fallback` replaces a failed or missing image inside a box with the same size, shape and name, so pass only its contents, such as initials. Without one, the `alt` text shows in the same box. A muted placeholder fills the box while the image loads, and a late image fades in. Changing `src`, `srcSet` or `sizes` starts a fresh attempt. Images inside Drag, Swipe and Sort are not natively draggable.

### Button

[Button reference](apps/web/content/docs/composite/primitives/button.mdx) · Command, navigation or selectable item.

- The default is `type="button"`. Set `type="submit"` or `"reset"` for form actions. Supply `href` to render an anchor with optional `target`, `rel` and `download`. The `link` variant only changes appearance.
- `onClick(event)` runs first. If it calls `preventDefault()`, selection and `onPress` are skipped. Otherwise the Button requests Group selection through `itemId`, then calls `onPress(itemId)`. Use the Group callback when you need the new selection.
- `pressed` shows a toggle state outside a Group. `loading` keeps the width, shows a spinner and ignores presses. `className` can be a function of the Base UI state.
- `variant` accepts `default`, `secondary`, `outline`, `ghost`, `link` or `destructive`. In a Group the default is `ghost`. `size` accepts `xs`, `sm`, `default`, `lg`, `icon-xs`, `icon-sm`, `icon` or `icon-lg`. Use `disabled` to prevent activation. Keep interactive children outside a Button.

### Input

[Input reference](apps/web/content/docs/composite/primitives/input.mdx) · Choose the state shape from the field type.

Every Input requires a `label`. It shows above the field, or beside a switch or a checkbox, and names it for assistive technology. Set `hideLabel` where the interface already names the field, as in a search bar, a toolbar or a table cell. To place the label somewhere else, hide it and connect `<Text as="label" htmlFor={id}>` to the Input's `id`. Use `name` for form data. `description` and `error` render linked text with the field, and `error` also marks it invalid. `className` and `style` place and size all of it, so `col-span-2` works in a grid. For a settings row with the switch at the end, use `className="w-full flex-row-reverse justify-between"`. `size` (`"sm"`, `"default"` or `"lg"`) matches neighboring Buttons. Pass `required` or `disabled` where appropriate. Resetting the form restores every default, including switches, radio buttons and selects.

| Type                                       | Value and behavior                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text, search, email and other text editors | `value` or `defaultValue` is a string. `onValueChange(string)` receives the next value. `onChange(event)` can prevent that callback. Use `placeholder`, `autoComplete`, `maxLength` or `readOnly` as needed.                                                                                                              |
| `number`                                   | Keep a string while editing, including the empty string. Parse and validate at the application boundary. Built-in decrease and increase buttons respect `min`, `max` and `step`, stop at the limits and repeat while held. With `step="any"` they change the value by one.                                                |
| `password`                                 | Includes a show/hide button. Set `autoComplete` for the intended credential.                                                                                                                                                                                                                                              |
| `tel`                                      | Free-form by default. A `mask` such as `"### ### ###"` formats digits. Add a country selector as described below.                                                                                                                                                                                                         |
| `textarea` or `multiline`                  | Uses the same string callbacks. A bottom-right grip adjusts height with pointer or keyboard. Double-click restores automatic sizing. Set `resizable={false}` to remove it. `rows` is the least it shows, so `rows={1}` with `className="max-h-40"` makes a message field that starts as one line, grows and then scrolls. |
| `switch`, `checkbox`                       | Use `checked` or `defaultChecked` and `onCheckedChange(boolean)`. A string `value` is the form payload. Checkboxes accept `indeterminate`.                                                                                                                                                                                |
| `radio`                                    | Pass `options` as strings or `{ label, value, disabled? }`. Use a single string `value` or `defaultValue` and `onValueChange(string)`. `orientation="horizontal"` lays options in a row.                                                                                                                                  |
| `select`                                   | Pass `options` like radio, with an optional `placeholder`. It opens the library Select popup.                                                                                                                                                                                                                             |

**Phone numbers.** Pass `countryCodes={[{ code: "+351", label: "Portugal", mask: "### ### ###" }]}`. Each option can override the field mask, and options that share a code, such as the United States and Canada, each need an `id`. A mask can also start with its calling code, as in `+1 (###) ###-####`. Use `countryCode` with `onCountryCodeChange`, or alone for a country that can't change, or initialize with `defaultCountryCode`. The first option is the fallback. Pass an empty list while the countries load, so that the field keeps its text and focus when they arrive. `onValueChange(value, { e164, countryCode })` returns the formatted national number and the E.164 form for storage.

A whole number that starts with `+` or `00`, typed, pasted or filled in by the browser, picks its own country. That also lets a stored E.164 number go back in as `value` or `defaultValue`. A number from a country that isn't listed stays whole, with no `countryCode` in the details and nothing under `countryCodeName` in the form. `e164` leaves out the digits people only dial at home, such as the 0 in a French number, and is empty while a part is missing. It doesn't say whether the number exists, so check it with a phone library or a text message before relying on it. Set `countryCodeName` to submit the country separately. Excess digits remain visible for validation.

**Addons.** Put icons and actions in `start` and `end` on editors. They align with the first line. Passive content focuses the editor and actions retain their own focus. See [search with a clear action](#search-with-a-clear-action).

## Traits

A Trait can act on its own wrapper, provide context to descendants, or ask you to render each item. Check the child contract before combining Traits. In particular, Sort takes a render function, Fade stands on its own, and Drag acts on its entire child region. An event handler you pass to a Trait runs first, and `event.preventDefault()` in it refuses the gesture. The wheel is the exception, because React can't cancel it: pass `wheel={false}` to a Scroll instead.

### Float

[Float reference](apps/web/content/docs/composite/traits/float.mdx) · Position a layer.

| `relativeTo`              | How placement works                                                                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"parent"` (default)      | Absolutely positioned inside the nearest positioned ancestor. Every Surface is one. Give it real dimensions.                                                                                |
| `"viewport"`              | A fixed layer portalled to the document body after mount. Useful for screen-relative content.                                                                                               |
| An `HTMLElement` or a ref | A portal positioned against the element. It follows movement, flips or shifts near edges and hides when the reference is clipped out of view. A ref object works before the element mounts. |

`placement` defaults to `"bottom"` and also accepts `"top"`, `"left"`, `"right"` and `"center"`. Center is for containers. It maps to bottom for an element anchor. `align` is `"start"`, `"center"` (default) or `"end"` along the edge. `gap` is a pixel offset, default 0. Inside a parent or the viewport the wrapper spans the boundary and places its content at the content's own size. To fill an edge, size the content, as in `<Motion className="w-full max-w-md">`.

Put a Surface **inside** Float to paint the layer. Choose its level explicitly. Portals keep the local shape and an inverted theme. Anchored layers take `arrow` to point at the reference, `matchWidth` to be at least as wide, and expose `--float-available-width`, `--float-available-height` and `--float-anchor-width` for sizing. A viewport layer sets the height too: give a long dialog's Surface `max-h-(--float-available-height)` and put its long part in a Scroll. `layer` sets the stacking order.

`onDismiss(reason)` reports Escape or a press outside the layer and its reference, while the layer shows something. Only the most recently opened layer answers Escape, and a dialog around it stays open. `trapFocus` keeps Tab inside the layer, focuses it on open and returns focus on close. When a Motion inside hides the content, leave `onDismiss` set, because a closed layer doesn't answer, and pass `trapFocus={open}`. The feature still decides when to open and how to label the content.

### Motion

[Motion reference](apps/web/content/docs/composite/traits/motion.mdx) · Set a shared speed, animate a wrapper or reveal text.

| Prop               | Behavior                                                                                                                                                                                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `speed`            | `"smooth"`, `"default"`, `"snappy"` or `"instant"`. An omitted speed inherits the surrounding scope.                                                                                                                                                                             |
| `visible`          | Defaults to true. Set false to make the subtree inert and unmount it after its exit. Keep Motion itself mounted. Content or a `swapKey` the app clears in the same change leaves as it was.                                                                                      |
| `enter`, `exit`    | Both accept `fade`, `slide`, `left`, `right`, `up`, `down` and `scale`. Entry also takes `expand` and exit `collapse` for height, which take the gap of a Surface along. Directions describe travel. Inside a Float, `slide` moves from the docked edge or away from the anchor. |
| `each`             | Each keyed child comes, goes and changes places on its own as the app adds, drops or moves it, and the space it takes follows. They make a column with the `gap` of `className`, which can also set a grid or a wrapping row. The first children are just there.                 |
| `delay`, `stagger` | Milliseconds before the entry, and between the entries of each child up to the twelfth. `stagger` is an `each` list that reveals its first children.                                                                                                                             |
| `swapKey`          | Changing it plays the exit on the old content and the entry on the new in the same place, such as a carousel slide. The wrapper resizes to new content of another size, such as the next step of a dialog.                                                                       |
| `effect`           | For descendant Text with string content. Combine `fade`, `blur`, `rise`, `fall`, `slide`, `scale`, `flip`, `mask` and `scramble` in an array, or pass one. Use `"type"` alone.                                                                                                   |
| `by`               | Split text by `character`, `word`, `line` or `text`.                                                                                                                                                                                                                             |
| `className`        | Constrain the transition wrapper. With no entry or exit, the speed and text scope uses `display: contents`.                                                                                                                                                                      |

For example, `<Motion effect={["fade", "rise"]} by="word"><Text>Ready for review</Text></Motion>` animates the text on mount. A nearer scope can override inherited text settings. Prefer `swapKey` to a changing React key for a new slide. For a list, prefer one `<Motion each>` around it to a Motion per item: filter or sort your data and render it, with no state for items on their way out. An item that a Swipe or a Drag sends away leaves from where it was let go. Each child sits in a plain `div`, so name the roles where a screen reader should count them: `role="list"` on the Motion, `role="listitem"` on the children. Remounting a form also resets its local state. Keep every action usable with reduced motion.

### Drag

[Drag reference](apps/web/content/docs/composite/traits/drag.mdx) · Move one piece. The presence of `id` changes the contract.

| Mode      | Position and completion                                                                                                                                                                                                                                                                                                                                                                                   |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Omit `id` | Free movement. Defaults to `bounds="parent"`. Use `defaultValue` or a controlled `value` for the offset. `onDrag` reports every frame of a drag and `onValueChange({ x, y })` the committed position after release or a keyboard move. Arrows move by `step` (10 px by default), `grid` snaps the resting offset and Home resets it.                                                                      |
| Set `id`  | Transfer that string, with an optional `type`, to a Drop. The piece lifts above clipping ancestors, scrolls its container near the edges and settles back on release. The receiving callback owns the data change. From the keyboard, Space picks the piece up, arrows cycle through accepting Drops and Space drops it. Escape cancels. On touch it starts after a short hold, so a swipe still scrolls. |

Omit `axis` to move in both directions. Set `axis="x"` or `"y"` for one direction. `bounds` takes `parent`, `none`, an element or a ref. For bounded movement, leave space around the piece in its parent. `label` names the piece for assistive technology, its text by default. Set `handle` and spread the render state's `handleProps` on the Button or Surface that starts a drag. It also takes the focus and the keys. Use `disabled` to prevent dragging.

Use `className` and `style` for the resting wrapper. Add `draggingClassName`, `draggingStyle` or CSS targeting `[data-dragging]` for active feedback. A change of `rotate`, `scale` or `opacity` eases in and out. Drag owns CSS `translate`. Use a function child receiving `{ dragging, point }` for live content. A press on a control inside, such as a Button, a link or an editor, keeps its own action. A Surface with `onPress` or `href` does both: a tap presses it and travel moves it. Escape cancels an active pointer gesture.

### Drop

[Drop reference](apps/web/content/docs/composite/traits/drop.mdx) · Choose one of two APIs.

**Item transfer.** Supply `onDrop(id, position, type)`. Omit `accept` to allow everything. A string or array matches an ID or a Drag `type`, and a function receives `{ id, type }`. An empty array rejects everything. Use `onReject(id)` for a rejected release and `onDragEnter` and `onDragLeave` for hover. `label` names the target for keyboard moves, its text by default. Keep a target mounted with a stable size while the pointer moves.

| `indicator`        | Feedback and callback position                                                                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"none"` (default) | Draw custom feedback. Position is `"inside"`.                                                                                                                                                                  |
| `"target"`         | Highlight the entire target. Position is `"inside"`.                                                                                                                                                           |
| `"line"`           | Mark the nearer edge, centered in the gap to the next row. Position is `"before"` or `"after"`, or `"inside"` for the middle half with `nest`. Use `axis="y"` for stacked rows (default) or `"x"` for a strip. |

A function child receives `{ active, accepted, available, id, type, position }`. `available` is true while an accepted item is being dragged anywhere, so empty lanes can show a hint. Check `active` before using the optional ID and position. Rejected drags only draw an indicator with `showRejected`. Style the target with `className`, `activeClassName` and `indicatorClassName`, or read `data-drop-state` (`available`, `accepted` or `rejected`) and `data-drop-position`. `render` replaces the wrapper element. Capture the destination ID in the row's callback. The first argument is the **source** ID.

**Local files.** Supply `onFiles(files)` to enable file picking and file drops. The zone holds the browser's own file picker, named by the zone's text or by `label`, so it takes the focus and answers the keyboard. Here `accept` is a file filter such as `"image/*,.pdf"`. Use `multiple`, `maxSize` in bytes, `maxFiles` and `onFileReject(rejections)`. A function child receives `{ active, files }`. A single selection replaces the previous file. Multiple selections accumulate. Pass `value` to hold the files yourself, for example to remove one. Buttons inside the zone keep their press. Both APIs accept `disabled` and `className`. File selection stays local until the app uploads it. Handle progress, server rejection and retry in the app.

### Sort

[Sort reference](apps/web/content/docs/composite/traits/sort.mdx) · Reorder an existing collection.

Pass unique, stable string IDs to `items` and store the array received by `onMove(nextIds, detail)`. The detail gives `id`, `from`, `to` and the neighboring `before` and `after` IDs for a server that stores positions. Render a child function `(id, state) => …`. The state contains `id`, zero-based `index`, `axis`, `dragging`, `grabbed` and, with `handle="custom"`, the grip as `handle`. Look up the current record by ID. Keep selection separate from ordering. Items the app adds, removes or sorts glide to their places too.

| Prop                           | Default      | Use                                                                                                                                                                                 |
| ------------------------------ | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `axis`, `columns`              | `"y"`, 3     | Vertical list, `"x"` strip or `"grid"`. Your own classes win over `columns`, such as `md:grid-cols-4` or `flex flex-wrap` for chips, and the arrow keys follow what is on the page. |
| `trigger`                      | `"handle"`   | Set `"item"` to drag the whole item. Controls inside it keep their press.                                                                                                           |
| `handle`                       | `"outside"`  | `"inside"` overlays the grip at the trailing edge. `"custom"` passes it to the child function to place. `"none"` drops it, leaving Alt+Shift+arrows on controls in the item.        |
| `getLabel(id)`                 | ID           | Supply a human-readable name for the grip and move announcement.                                                                                                                    |
| `renderHandle(state)`          | Grip icon    | Return the grip's contents, such as a changing Icon. Sort owns the focusable button.                                                                                                |
| `disabled`                     | false        | Turn off reordering for the whole list.                                                                                                                                             |
| `transfer`, `type`             | false, unset | Let an item leave the list for a Drop that accepts its type, such as another lane.                                                                                                  |
| `bounds`                       | `"none"`     | `"parent"` confines the moving preview to the list.                                                                                                                                 |
| `lockAxis`                     | true         | Set false for off-axis preview movement. Grids allow both directions.                                                                                                               |
| `fixed`                        | `[]`         | Pin IDs in place. Items cannot move onto or across a pinned slot. Pinned items have `data-fixed`.                                                                                   |
| `className`, `handleClassName` | unset        | Style the collection and grip separately.                                                                                                                                           |

Focus a grip and press Space or Enter to pick the item up, arrows to move it, and Space, Enter or Tab to put it down. Escape restores the original order. Alt+Shift+arrows move the item from any control inside it, except the arrows a text field needs for its own selection. A move blocked by a pinned item is announced. On touch a grip starts at once, and a whole item after a short hold, so a swipe still scrolls. An item takes its neighbor's place once it covers half of it. In a grid, Left and Right move along the line, and Up and Down go to the item drawn above or below, whatever the widths. Use `fixed` for order constraints and `bounds` for preview geometry. Apply the same restrictions to custom menu actions that also change order.

Set the new order inside `onMove`, before any request, because the item lands where that render puts it. An order that only changes once the server answers sends the item back first. [Save an order](#save-an-order) shows how to do both.

### Scroll

[Scroll reference](apps/web/content/docs/composite/traits/scroll.mdx) · A scrollable viewport with optional edge fading.

The axis defaults to `"y"`. Set a height or max height for a vertical list. For `axis="x"`, constrain the outer width. The children, or the items of one row inside, keep their width unless a class such as `shrink` lets them narrow. A vertical wheel scrolls a horizontal strip until an end when nothing around it scrolls vertically and it has no `snap`. `wheel` turns that on or off, and with `snap="mandatory"` a notch moves on to the next stop. In a flexible parent, check that the scrolling child can shrink. While it overflows, a viewport with a name (`aria-label` or `aria-labelledby`) or without focusable children takes the focus. `snap` (`"mandatory"` or `"proximity"`) snaps to children, `scrollbar` is `"thin"` by default, `"auto"` or `"hidden"`, and `onEdgeChange` reports which ends have hidden content. Scroll forwards div props and a ref. A viewport cuts shadows and focus rings that reach past it, so give them room with `className="-m-1 p-1"`.

`fade` defaults to false. Use `true` or `"both"`, `"start"` or `"end"`. A fade is 16% of the viewport, up to 56 px, unless `fadeSize` sets another length. The mask softens as each edge approaches and disappears where nothing remains hidden. Keep persistent controls outside the mask.

### Fade

[Fade reference](apps/web/content/docs/composite/traits/fade.mdx) · A visual backdrop.

Place `<Fade color="midnightblue" strength={0.4} blur={8} />` after the background and before the foreground in a positioned parent. The overlay fills that parent and follows its corners. Clip the parent if necessary. Fade takes no children. `color` defaults to black, `strength` to 0.35 (range 0–1) and `blur` to 0 px. Use zero strength for clear blur. `from` draws a gradient strongest at one edge, for text over a photo. Keep Fade mounted and toggle `visible` so it fades with the panel it covers. `onPress` makes it block pointers and receive presses, for example to close that panel. `className` can adjust stacking.

Reduce Transparency turns the blur off, so give a Fade behind text enough `strength` to read on its own. To soften the edges of a list, use `fade` on [Scroll](#scroll). For an opacity transition, use `<Motion enter="fade">`.

### Resize

[Resize reference](apps/web/content/docs/composite/traits/resize.mdx) · Resize a panel or widget within limits.

| Mode                 | Dimensions in pixels                       | Handle                                                                                                     |
| -------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `axis="x"` (default) | Numeric width. The parent supplies height. | Trailing edge by default, so it follows the text direction. `position="left"` or `"right"` fixes the side. |
| `axis="y"`           | Numeric height. The parent supplies width. | Bottom edge by default. Use `position="top"` for a bottom panel.                                           |
| `axis="both"`        | Objects with `width` and `height`.         | A corner grip, initially bottom right.                                                                     |

- Supply `min` and `max`. Use `defaultValue` (the minimum by default) for local state or `value` with `onValueChange` for controlled state. Use the same dimension shape for all of them. Changes commit on release or keyboard adjustment, and `onResize` reports every frame of a drag. The panel never grows past its container. Double-click the grip to return to the default size.
- Single-axis panels take `collapsedSize`. Dragging below the midpoint between it and `min` collapses the panel. Enter collapses it, and opens it again to the size it had. `snapDistance` limits how far snap points pull, so sizes between stops stay possible. `straddle` centers the edge grip on the border so it stays clear of a scrollbar.
- Single-axis resizing accepts `handle="edge"` or `"corner"`. `reverse` selects the opposite edge when no position is given. A corner position selects a curved grip. Choose `top-left`, `top-right`, `bottom-left` or `bottom-right`. Align the frame in its parent so the opposite edge or corner stays fixed.
- `snapPoints` takes a list for one axis or an object with optional `width` and `height` lists for both. Arrow keys move the grip by `step` (10 px by default) or to a snap point. Home and End take it to its limits. Escape cancels a pointer resize.
- Name the grip with `label`, style the frame and grip through `className` and `handleClassName`, and use `disabled` to remove the grip. Make the inner Surface fill the frame.

### Swipe

[Swipe reference](apps/web/content/docs/composite/traits/swipe.mdx) · Detect a directional gesture on release.

Set `axis="x"` (default) or `"y"`. `onSwipe(direction)` receives `left`, `right`, `up` or `down` when movement reaches `threshold` (40 px by default), or on a quick flick, and dominates the perpendicular axis. Flicking back before the release takes it back. `onSwipeStart`, `onSwipeMove(offset)` and `onSwipeCancel` report the gesture, and a function child receives `{ offset, swiping }`. `canSwipe(direction)` can refuse a direction, which then rubber-bands. `keyboard` with a `label` makes the region focusable and maps arrow keys to swipes, mirrored in right-to-left text. The perpendicular axis remains available for page scrolling. `cursor` takes a CSS cursor such as `"grab"`. It inherits by default. `disabled` turns off the gesture and its cursor. Size the region with `className`.

The content follows the pointer, unless `follow` is false, and keeps its speed on release. What stays springs back. What the app sends away in `onSwipe` leaves from where it was let go: a slide of a Motion with `swapKey`, or a Motion inside or around the region that hides. Swipe owns the region's CSS `translate` meanwhile.

Decide in the feature whether to clamp or wrap the index. Use Motion with `swapKey` for the visual change. Keep visible previous and next actions even with `keyboard`. Avoid putting a Swipe region and a Scroll viewport on the same axis for the same content.

### ContextMenu

[ContextMenu reference](apps/web/content/docs/composite/traits/context-menu.mdx) · Share actions across several items.

Wrap the intended region once. Pass `actions`, or a function of the target ID that returns them. Each action has a unique `label`, `onPress(id)` and optional `icon` (a node or an icon component), `shortcut` hint and `destructive`. `disabled`, `checked` and `hidden` take a boolean or a function of the ID. Add `{ type: "separator" }`, `{ type: "group", label, actions }` or a submenu `{ label, actions }`; both take `hidden` too. `onOpenChange(open, id)` reports the menu and target. `disabled` on the ContextMenu closes an open menu and leaves the region to the browser's own. Open by right-click, long press, the context menu key or Shift+F10. Escape dismisses the menu and returns focus to the trigger when available. With no visible action for a target, and in text fields, the browser's own menu opens instead. The menu is built when someone opens it, so wrap a whole list once.

Set `itemId` on each target Button or Surface. The target is the nearest element with that ID, so a press on a row's padding still counts. The callback receives the ID of the item that opened the menu, even if a different item is selected. `Menu` takes the same `actions` and `itemId` and opens them from a child button, so touch and keyboard users get a visible trigger. Check that the ID still exists before acting. A destructive appearance only changes presentation. The app decides whether an operation requires confirmation or undo.

## Recipes

Each recipe below uses the public imports from [Set up](#set-up). The snippets use plain layout props and CSS so they also work in apps without Tailwind.

[Search](#search-with-a-clear-action) · [Tabs](#tabs-with-panels) · [Sortable views](#sortable-saved-views) · [Saved order](#save-an-order) · [Item transfer](#transfer-an-item) · [Photo inspector](#a-resizable-photo-inspector) · [Swipe navigation](#swipe-through-a-collection)

### Search with a clear action

Keep the query in the feature. Remove the clear action when the field is empty. A disappearing addon returns focus to the editor.

```tsx
"use client"

import { useState } from "react"
import { SearchIcon, XIcon } from "@fab-js/icons"
import { Button, Icon, Input, Surface, Text } from "@fab-js/react/composite"

export function ProjectSearch() {
  const [query, setQuery] = useState("")
  const matches = ["Lisbon", "Porto", "Sintra"].filter((name) =>
    name.toLowerCase().includes(query.trim().toLowerCase())
  )

  return (
    <Surface gap={2}>
      <Input
        label="Search projects"
        hideLabel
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
import { Button, Group, Surface, Text } from "@fab-js/react/composite"

export function ProjectTabs() {
  return (
    <Group selection="tabs" defaultValue="design">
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

This strip is a single-select filter. The grip picks a view up for the arrow keys and the Button selects the view. Keep additional grip buttons outside a semantic tablist. To add reordering to actual tabs, keep the tablist pattern above and offer move actions through ContextMenu or a separate toolbar.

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
} from "@fab-js/react/composite"

const names: Record<string, string> = {
  all: "All",
  mine: "Assigned to me",
  later: "Later",
}
const label = (id: string) => names[id] ?? id

export function SavedViews() {
  const [order, setOrder] = useState(["all", "mine", "later"])
  const [active, setActive] = useState("mine")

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
      <Text as="output">{label(active)}</Text>
    </Surface>
  )
}
```

Try moving Later to the front while Assigned to me is selected. Only `order` changes.

### Save an order

`ids` is the order the server has. `onSave` sends a new one and resolves once `ids` has changed. React's `useOptimistic` shows the move at once and goes back to `ids` if the request fails. A second move before the first request ends stays too.

```tsx
"use client"

import { startTransition, useOptimistic, useState } from "react"
import { Sort, Surface, Text } from "@fab-js/react/composite"

export function SavedOrder({
  ids,
  onSave,
}: {
  ids: string[]
  onSave: (ids: string[]) => Promise<void>
}) {
  const [order, setOrder] = useOptimistic(ids)
  const [hasFailed, setFailed] = useState(false)

  function save(next: string[]) {
    setFailed(false)
    startTransition(async () => {
      setOrder(next)
      await onSave(next).catch(() => setFailed(true))
    })
  }

  return (
    <Surface gap={2}>
      <Sort aria-label="Stops" items={order} onMove={save}>
        {(id) => (
          <Surface level={2} padding={3}>
            <Text>{id}</Text>
          </Surface>
        )}
      </Sort>
      {hasFailed && (
        <Text role="alert" tone="destructive">
          The new order wasn't saved. Try again.
        </Text>
      )}
    </Surface>
  )
}
```

### Transfer an item

Use a shared operation for every path. This example moves a draft into review. The feature renders the result of the transfer. Drag supplies the payload and its type, and Drop checks it. Drag also moves from the keyboard, and the button gives the same operation a visible control.

```tsx
"use client"

import { useState } from "react"
import { Button, Drag, Drop, Surface, Text } from "@fab-js/react/composite"

export function ReviewQueue() {
  const [review, setReview] = useState(false)
  const submit = () => setReview(true)
  return (
    <Surface gap={3}>
      {!review && (
        <Drag
          id="cover"
          type="draft"
          label="Cover photo"
          draggingStyle={{ opacity: 0.8, rotate: "-3deg" }}
        >
          <Surface level={3} padding={3}>
            <Text>Cover photo</Text>
          </Surface>
        </Drag>
      )}
      <Drop
        accept="draft"
        label="Review"
        indicator="target"
        disabled={review}
        onDrop={submit}
      >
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

For a list that both reorders and passes items to another list, use Sort with `transfer`. For insertion between rows, render one Drop per row with `indicator="line"`. In `onDrop(sourceId, position)`, remove the source first, locate the destination by its stable ID in the remaining list, then insert before or after it. Reject self-drops and missing IDs. Prefer Sort when all you need is reordering within one list.

### A resizable photo inspector

This is a non-modal preview. The toggle stays outside the dimmed area and remains reachable. The parent Surface is positioned, so Float anchors the panel at its bottom right. The opposite corner carries the resize grip. Use a photo URL from your app.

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
} from "@fab-js/react/composite"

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
      <Surface clip style={{ height: 320 }}>
        <Image src={src} alt={alt} style={{ width: "100%", height: "100%" }} />
        <Fade visible={open} blur={6} strength={0.3} />
        <Float placement="bottom" align="end" gap={12}>
          <Motion visible={open} enter="slide" exit="fade">
            <Resize
              axis="both"
              position="top-left"
              label="Resize photo details"
              defaultValue={{ width: 220, height: 148 }}
              min={{ width: 160, height: 120 }}
              max={{ width: 280, height: 260 }}
            >
              <Surface level={3} padding={4} justify="end" fill>
                <Text variant="h4">Coastal study</Text>
                <Text variant="sm">12 photos</Text>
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

Keep the controls outside the transition so the focused button survives a slide change. `swapKey` lets the old stop leave while the new one arrives. This collection stops at both ends.

```tsx
"use client"

import { useState } from "react"
import { Button, Motion, Surface, Swipe, Text } from "@fab-js/react/composite"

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
        keyboard
        label="Itinerary"
        canSwipe={(direction) =>
          direction === "left" ? index < last : index > 0
        }
        onSwipe={(direction) => move(direction === "left" ? 1 : -1)}
      >
        <Motion swapKey={index} enter="fade" exit="fade">
          <Surface level={2} padding={6} align="center">
            <Text variant="h3">{stops[index]}</Text>
          </Surface>
        </Motion>
      </Swipe>
      <Surface direction="row" justify="space-between">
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

| Example                                                           | What to reuse                                                                                                                              |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [Avatar](apps/web/examples/base/composite-avatar.tsx)             | Keep a photo and initials fallback at the same size and shape.                                                                             |
| [Card](apps/web/examples/base/composite-card.tsx)                 | Separate a clipped cover from padded content and a named save action.                                                                      |
| [Search input](apps/web/examples/base/composite-search-input.tsx) | Compose an icon and conditional clear button with an editor.                                                                               |
| [Tooltip](apps/web/examples/base/composite-tooltip.tsx)           | Anchor a hint to the button through a ref, point an arrow at it and dismiss it on Escape.                                                  |
| [Tab strip](apps/web/examples/base/composite-tab-strip.tsx)       | Combine independent selection, ordering and menu actions.                                                                                  |
| [Drawer](apps/web/examples/base/composite-drawer.tsx)             | Follow the [six stages](https://fabricator.sharphaw.com/composite?example=drawer#examples) from a Surface to an animated, resizable panel. |
| [Carousel](apps/web/examples/base/composite-carousel.tsx)         | Share a bounded index between swipe and visible arrow buttons.                                                                             |
| [Kanban](apps/web/examples/base/composite-kanban.tsx)             | Move typed cards between lanes by pointer or keyboard, hint at accepting lanes and reject a locked destination.                            |

## Verify a feature

| Check             | Expected result                                                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Identity          | Renaming or moving an inactive item leaves the active item alone. Removing the active item selects a valid successor or shows an empty state. A menu action on a stale target is safe.                                               |
| Keyboard          | All actions have names and a keyboard path. Focus stays visible. Tab arrows navigate, a grip picks up with Space and reorders with arrows, and Escape discards an edit or cancels an active drag without also dismissing the parent. |
| Pointer and touch | A tap on an action does not start a drag. A long press for a menu has a separate target from a reorder grip. A swipe still permits perpendicular scrolling.                                                                          |
| Layout            | Test the narrowest parent and a wide viewport, long labels, empty values, light and dark themes, inherited density and reduced motion. Check clipping, nested radii, focus rings and portalled layers.                               |
| Forms and data    | Exercise empty, invalid, disabled, read-only and reset states. Keep an unsaved draft recoverable on failure. Prevent duplicate writes while pending. Explain errors and offer retry.                                                 |
| Transfers         | Test accepted and rejected items, both sides of an insertion line, pinned boundaries and cancellation. A rejected or cancelled operation leaves the original data intact.                                                            |
| Accessibility     | Verify labels, selected state, announcements and focus return by keyboard. Check contrast and run axe on the composed page.                                                                                                          |

### Troubleshooting

| Symptom                                        | First thing to check                                                                                                                                                                               |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Controls look unstyled                         | Confirm that the bundler loads the CSS that `@fab-js/react` imports, or verify the local Fabricator setup for copied source. Example-specific Tailwind classes require Tailwind or equivalent CSS. |
| A tab changes focus but its panel stays put    | Activate it with Enter or Space, or set `activation="automatic"`. Then check matching `itemId` and `panelFor`, the named tablist and the nearest Group.                                            |
| A menu acts on the wrong item                  | Read the target ID passed to the action. Keep it separate from selection and from the item's array index.                                                                                          |
| Sorted items snap back                         | Apply the array from `onMove` to `items` at once, before [saving it](#save-an-order). Check for a crossed `fixed` ID and for effects rebuilding the old order.                                     |
| A moved piece returns to its start             | Check whether `id` enabled transfer mode and whether the destination accepted it.                                                                                                                  |
| No edge mask appears                           | Check for actual overflow, a bounded viewport and `fade` on Scroll.                                                                                                                                |
| An overlay covers the page or escapes its card | Verify `relativeTo`, the nearest positioned ancestor and which element clips the layer.                                                                                                            |
| A closing panel disappears instantly           | Keep Motion mounted, toggle `visible`, provide `exit` and check for reduced motion or `speed="instant"`.                                                                                           |
| A removed item disappears instantly            | Put `each` and an `exit` on one Motion around the list, and give every child a stable `key`.                                                                                                       |
| A resize grip moves the wrong side             | Match `position` to the axis and anchor the opposite side through the parent layout. Ensure the content fills the resize frame.                                                                    |

## Maintain Composite

Use this section when changing Fabricator UI itself. For app code, the public package or the installed copy is enough. Check the installed version's declarations if it differs from this checkout.

| Task                                                                                                                                | Authored source                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Confirm names and public exports                                                                                                    | [composite.tsx](apps/web/registry/fabricator/shared/lib/composite.tsx), which only re-exports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Change a Primitive or a Trait                                                                                                       | Its own file in [shared/lib](apps/web/registry/fabricator/shared/lib/), `composite-<name>.tsx`. Input's steppers, switches and selects are in [composite-input-controls.tsx](apps/web/registry/fabricator/shared/lib/composite-input-controls.tsx), and Drop's files in [composite-drop-files.tsx](apps/web/registry/fabricator/shared/lib/composite-drop-files.tsx)                                                                                                                                                                                                                                                                                                       |
| Change built-in strings, the link component, announcements or development warnings                                                  | [composite-context.tsx](apps/web/registry/fabricator/shared/lib/composite-context.tsx)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Change nested corners, the inverted palette, what a portalled layer inherits or which attributes a Trait passes on (`ElementProps`) | [composite-frame.tsx](apps/web/registry/fabricator/shared/lib/composite-frame.tsx)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Change what a Group shares                                                                                                          | [composite-selection.tsx](apps/web/registry/fabricator/shared/lib/composite-selection.tsx)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Change how a press becomes a drag, the lifted piece or scrolling near an edge                                                       | [composite-pointer.tsx](apps/web/registry/fabricator/shared/lib/composite-pointer.tsx), [composite-lift.ts](apps/web/registry/fabricator/shared/lib/composite-lift.ts), [composite-auto-scroll.ts](apps/web/registry/fabricator/shared/lib/composite-auto-scroll.ts)                                                                                                                                                                                                                                                                                                                                                                                                       |
| Change how things enter, leave, swap or make room                                                                                   | [composite-motion-presence.tsx](apps/web/registry/fabricator/shared/lib/composite-motion-presence.tsx), [composite-motion-swap.tsx](apps/web/registry/fabricator/shared/lib/composite-motion-swap.tsx), [composite-motion-list.tsx](apps/web/registry/fabricator/shared/lib/composite-motion-list.tsx). [composite-motion-change.tsx](apps/web/registry/fabricator/shared/lib/composite-motion-change.tsx) follows a change from the layout right before it, [composite-rearrange.ts](apps/web/registry/fabricator/shared/lib/composite-rearrange.ts) glides items and [composite-spring.ts](apps/web/registry/fabricator/shared/lib/composite-spring.ts) runs the springs |
| Change which Drop takes an item                                                                                                     | [composite-destinations.ts](apps/web/registry/fabricator/shared/lib/composite-destinations.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Change selection, masks, positions or keyboard rules                                                                                | [pure model](apps/web/registry/fabricator/shared/lib/composite-model.ts), [model tests](apps/web/registry/fabricator/shared/lib/composite-model.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Change scoped tokens, files or dependencies                                                                                         | [Composite theme](apps/web/registry/fabricator/composite-theme.ts), [registry declaration](apps/web/registry/fabricator/registry.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Check behavior in a browser                                                                                                         | [scenarios](apps/web/registry/fabricator/__tests__/composite/scenarios.browser.mjs) and their [scenes](apps/web/registry/fabricator/__tests__/composite/scenes.tsx)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Check speed                                                                                                                         | [budgets](apps/web/registry/fabricator/__tests__/perf/composite.perf.mjs) and their [fixture](apps/web/registry/fabricator/__tests__/perf/composite.fixture.tsx)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Change a lesson or example                                                                                                          | [catalog and copied source](apps/web/lib/composite.ts), [defaults and copy](apps/web/lib/composite-lessons.ts), [preview imports](apps/web/components/composite/previews.tsx), [lesson controls](apps/web/components/composite/lesson-controls.tsx), [MDX](apps/web/content/docs/composite)                                                                                                                                                                                                                                                                                                                                                                                |
| Check what ships                                                                                                                    | [package catalog](apps/web/scripts/package-catalog.ts), [size baseline](packages/react/size-baseline.json), [the short name](packages/composite/package.json)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

### Change workflow

1. Read [AGENTS.md](AGENTS.md) and [COMPONENTS.md](COMPONENTS.md). Try composing existing exports before expanding the API. Write a failing behavior test for a new contract or regression. Keep pure calculations separate from DOM and event handling. Add a scenario for anything a person does, and a budget for anything that runs per frame, per key press or per item.
2. Edit the shared registry source. Composite is one web `registry:lib` item. Both `@fabricator-ui/react/composite` and the editable install derive from it. Keep helper files and namespaced dependencies in the same declaration. Follow [registry ownership and packaging](docs/REGISTRY.md#composite-library). Leave generated `styles/`, registry indexes and package `dist/` to the build.
3. Keep the playground and reference in sync. The authored lesson is `apps/web/examples/base/composite-<slug>.tsx`. Its second example is `composite-<slug>-example.tsx`. Use the generated library in site previews and `@fab-js/react/composite` in copied examples. Keep original Fabricator UI comparisons separate. See [website conventions](docs/WEBSITE.md#composite).
4. Update the matching MDX, examples, [unreleased notes](apps/web/content/docs/changelog/unreleased.mdx) and this guide when their contracts change. The public reference lives at `/composite/docs/primitives/<slug>` or `/composite/docs/traits/<slug>`. Append `.md` to read a Markdown export. Check [llms.txt](apps/web/public/llms.txt) when paths change.
5. For registry changes, run the following from the repository root with the [existing toolchain](CONTRIBUTING.md). Check the local copy-in path as described in [Registry](docs/REGISTRY.md#done-when). Review size changes before updating a baseline.

```sh
bun run registry:build
bun run --cwd apps/web react:build
bun run --cwd apps/web react:size
bun run --cwd apps/web composite:test
bun run --cwd apps/web composite:test --package
bun run --cwd apps/web perf composite
bun run check
bun run test
```

`composite:test` drives the parts in Chrome, without the site. Name scenarios to run only those, and add `--package` to run them against the built package. With the local site running, check [the playground](http://localhost:4000/composite) and [the docs](http://localhost:4000/composite/docs). Their [own suite](apps/web/registry/fabricator/__tests__/composite.browser.mjs) runs from the root with `node apps/web/registry/fabricator/__tests__/composite.browser.mjs`. Set `CAPTURE_URL` when the site uses a different origin.
