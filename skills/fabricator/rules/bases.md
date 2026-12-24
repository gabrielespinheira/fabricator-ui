# Base UI

Fabricator UI web components use Base UI (`@base-ui/react`). A project records its style in `components.json`, for example `base-nova`. Run `npx fabcli@latest info` to check `config.base`.

A web project whose `style` names any other base was set up before 0.12.0, and the CLI stops on it. Move it to Base UI with the guide at `/docs/installation/migrate-to-base-ui` before adding anything.

## Contents

- Triggers and links use `render`
- Controlled values
- Select
- Combobox
- ToggleGroup
- Slider
- Accordion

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
      {(value: string[]) =>
        value.length === 0 ? "Select fruits" : `${value.length} selected`
      }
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
