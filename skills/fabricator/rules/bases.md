# Bases

Web components build on one of two bases. `components.json` names it in `style` (`base-nova`, `ui-sdk-nova`), and `npx fabricator-ui@latest info` shows it as `config.base`:

- `base`: Base UI (`@base-ui/react`), the default.
- `ui-sdk`: UI SDK (`@ui-sdk/react` and `@ui-sdk/core`, pinned to `0.1.0-beta.24`), a permanent beta. Start a project on it with `npx fabricator-ui@latest init -b ui-sdk`.

Both bases take Base UI's API: the same item names, exports, props, variants and change callbacks. Write every component as this file shows, whichever the base. [On UI SDK](#on-ui-sdk) lists what differs in a UI SDK project.

A web project whose `style` names any other base was set up before 0.12.0, and the CLI stops on it. Move it to Base UI with the guide at `/docs/installation/migrate-to-base-ui` before adding anything.

## Contents

- Triggers and links use `render`
- Controlled values
- Select
- Combobox
- ToggleGroup
- Slider
- Accordion
- On UI SDK

---

## Triggers and links use `render`

`render` replaces a part's element. Don't wrap triggers in extra elements.

**Incorrect:**

```tsx
<DialogTrigger>
  <div>
    <Button>Open</Button>
  </div>
</DialogTrigger>
```

**Correct:**

```tsx
<DialogTrigger render={<Button />}>Open</DialogTrigger>
```

This applies to all trigger and close components: `DialogTrigger`, `SheetTrigger`, `AlertDialogTrigger`, `DropdownMenuTrigger`, `PopoverTrigger`, `TooltipTrigger`, `CollapsibleTrigger`, `DialogClose`, `SheetClose`, `NavigationMenuLink`, `BreadcrumbLink`, `SidebarMenuButton`, `CardLink`, `Badge`, `Item`.

When `render` changes an element to a non-button (`<a>`, `<span>`), add `nativeButton={false}`.

**Incorrect:** missing `nativeButton={false}`.

```tsx
<Button render={<a href="/docs" />}>Read the docs</Button>
```

**Correct:**

```tsx
<Button render={<a href="/docs" />} nativeButton={false}>
  Read the docs
</Button>
```

Same for triggers whose `render` is not a `Button`:

```tsx
<PopoverTrigger render={<InputGroupAddon />} nativeButton={false}>
  Pick date
</PopoverTrigger>
```

A router's link goes in `render` too: `<CardLink render={<Link href="/projects/1" />}>`.

---

## Controlled values

A root with a value takes the value and its change callback: `value` and `onValueChange`, `open` and `onOpenChange`, `checked` and `onCheckedChange`. A form library binds through its controller with the same pair.

```tsx
<Tabs value={tab} onValueChange={setTab}>
<Dialog open={open} onOpenChange={setOpen}>
<Switch checked={enabled} onCheckedChange={setEnabled} />
```

`ToggleGroup`, `Accordion`, a `multiple` Select and a range `Slider` hold arrays; their sections below show how.

---

## Select

Pass `items` on the root, so the trigger shows the chosen item's label before the list has opened. The placeholder goes on `SelectValue`.

**Incorrect:** no `items`, so the trigger shows `apple` until the list opens.

```tsx
<Select defaultValue="apple">
  <SelectTrigger>
    <SelectValue />
  </SelectTrigger>
  ...
</Select>
```

**Correct:**

```tsx
const items = [
  { label: "Apple", value: "apple" },
  { label: "Banana", value: "banana" },
]

<Select items={items}>
  <SelectTrigger>
    <SelectValue placeholder="Select a fruit" />
  </SelectTrigger>
  <SelectContent>
    <SelectGroup>
      {items.map((item) => (
        <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
      ))}
    </SelectGroup>
  </SelectContent>
</Select>
```

**Content positioning.** By default the list opens with the selected item over the trigger. `alignItemWithTrigger={false}` opens it below, like a menu.

```tsx
<SelectContent alignItemWithTrigger={false} side="bottom">
```

**Multiple selection.** `multiple` makes the value an array; `SelectValue` takes a function of it.

```tsx
<Select items={items} multiple defaultValue={[]}>
  <SelectTrigger>
    <SelectValue>
      {(value: string[]) => value.length === 0 ? "Select fruits" : `${value.length} selected`}
    </SelectValue>
  </SelectTrigger>
  ...
</Select>
```

**Object values.** Pass `itemToStringValue`, and render the label from the value.

```tsx
<Select defaultValue={plans[0]} itemToStringValue={(plan) => plan.name}>
  <SelectTrigger>
    <SelectValue>{(value) => value.name}</SelectValue>
  </SelectTrigger>
  ...
</Select>
```

---

## Combobox

The root takes `items`, and `ComboboxList` takes a function that renders each one. An item's `value` is the item itself; objects need `itemToStringValue`. Annotate the function's parameter.

```tsx
<Combobox items={frameworks} itemToStringValue={(framework) => framework.label}>
  <ComboboxInput placeholder="Select a framework" />
  <ComboboxContent>
    <ComboboxEmpty>No frameworks found.</ComboboxEmpty>
    <ComboboxList>
      {(framework: Framework) => (
        <ComboboxItem key={framework.value} value={framework}>
          {framework.label}
        </ComboboxItem>
      )}
    </ComboboxList>
  </ComboboxContent>
</Combobox>
```

`multiple` makes the value an array, shown with `ComboboxChips`, `ComboboxChip` and `ComboboxChipsInput`. For several of many, prefer `MultiSelect`.

---

## ToggleGroup

The value is always an array. One choice needs no prop; `multiple` allows several.

**Incorrect:**

```tsx
<ToggleGroup type="single" defaultValue="daily">
  <ToggleGroupItem value="daily">Daily</ToggleGroupItem>
</ToggleGroup>
```

**Correct:**

```tsx
// One choice.
<ToggleGroup defaultValue={["daily"]} spacing={2}>
  <ToggleGroupItem value="daily">Daily</ToggleGroupItem>
  <ToggleGroupItem value="weekly">Weekly</ToggleGroupItem>
</ToggleGroup>

// Several.
<ToggleGroup multiple>
  <ToggleGroupItem value="bold">Bold</ToggleGroupItem>
  <ToggleGroupItem value="italic">Italic</ToggleGroupItem>
</ToggleGroup>
```

**Controlled single value:** wrap and unwrap the array.

```tsx
const [value, setValue] = React.useState("normal")
<ToggleGroup value={[value]} onValueChange={(v) => setValue(v[0])}>
```

---

## Slider

One thumb takes a plain number; a range takes an array.

**Incorrect:**

```tsx
<Slider defaultValue={[50]} max={100} step={1} />
```

**Correct:**

```tsx
<Slider defaultValue={50} max={100} step={1} />
```

A controlled range may need a cast in `onValueChange`:

```tsx
const [value, setValue] = React.useState([0.3, 0.7])
<Slider value={value} onValueChange={(v) => setValue(v as number[])} />
```

---

## Accordion

There is no `type` prop. `defaultValue` is always an array, and `multiple` lets several items open at once.

**Incorrect:**

```tsx
<Accordion type="single" collapsible defaultValue="item-1">
  <AccordionItem value="item-1">...</AccordionItem>
</Accordion>
```

**Correct:**

```tsx
<Accordion defaultValue={["item-1"]}>
  <AccordionItem value="item-1">...</AccordionItem>
</Accordion>

// Several open.
<Accordion multiple defaultValue={["item-1", "item-2"]}>
  <AccordionItem value="item-1">...</AccordionItem>
  <AccordionItem value="item-2">...</AccordionItem>
</Accordion>
```

---

## On UI SDK

UI SDK components get Base UI's API from dialect modules, so the code above holds. A UI SDK project differs in these ways:

- **Stylesheet.** The main CSS file starts with `@layer ui-sdk;` as its first line, above every `@import`, followed by `@import "@ui-sdk/core/layer.css";`. `init -b ui-sdk` writes both lines and `fabricator-ui doctor` checks them. Keep them first.
- **Popups render in place,** in the browser's top layer: menus, popovers, selects, dialogs, tooltips and toasts. There are no portals and no `z-index`; the `*Portal` parts only render their children. A popup inherits the CSS variables of the element it opens from. Keep popups outside clickable cards and links, since one written inside is part of them.
- **Some parts keep UI SDK's `data-slot`.** Selectors and tests that name these use UI SDK's names:

  | Base UI                                         | UI SDK                   |
  | ----------------------------------------------- | ------------------------ |
  | `dropdown-menu-content`, `context-menu-content` | `menu-content`           |
  | `tabs-trigger`, `tabs-content`                  | `tabs-tab`, `tabs-panel` |
  | `radio-group-item`                              | `radio`                  |
  | `toggle-group-item`                             | `toggle`                 |
  | `slider-range`                                  | `slider-indicator`       |
  | `number-field-group`                            | `number-input-group`     |

- **State attributes have no value** (`data-selected=""`). Style them with the bracket form, `data-[selected]:`; the short `data-selected:` matches only `data-selected="true"`.
- **React 19** and `@types/react` 19.2.10 or newer. `init -b ui-sdk` refuses older versions.
- **Base UI-only items:** the inherited login, signup and sidebar blocks, and the `*-example` items. `add` names them and stops. Every Fabricator block works on both bases.

The full list of gaps is `registry/bases/ui-sdk/parity-exceptions.json` in the Fabricator UI repo; the guide for users is `/docs/installation/ui-sdk`.

### Agents that use the app

`npx fabricator-ui@latest add agent-bridge` adds `lib/agent.ts`. Its `getAgent()` returns the app's one `createAgent()` bridge: `snapshot()` lists the page's components with their labels, values and actions, `query()` finds them, and `act()` calls their actions, so the app's change callbacks run with `source: "agent"`. `add agent-webmcp` adds `registerAgentTools()`, which offers the same tools to a browser's own agent through WebMCP and refuses steps on marked controls; call it once on the client and keep the cleanup it returns. Both items are UI SDK only.

- **Label every control a person can name.** The label is how an agent finds it.
- **Mark what waits for the person.** Destructive Buttons, destructive menu items and Alert Dialog actions carry `data-agent-confirm` already; pass a sentence that says what they do (`data-agent-confirm="Deletes the project"`). A step on a marked control fails with "Needs a person".
- **Hide what an agent must not read:** `data-agent-secret` on a value, `data-agent-hidden` on a region.

### Components the library doesn't ship

Build them with UI SDK's own primitives. Follow UI SDK's skill at `node_modules/@ui-sdk/core/skills/ui-sdk/SKILL.md` and its docs at `node_modules/@ui-sdk/react/docs/llms.txt`.
