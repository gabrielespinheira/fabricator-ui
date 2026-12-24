# Component Composition

## Contents

- Items always inside their Group component
- Callouts use Alert
- Empty states use Empty component
- Toast notifications use `toast`
- Dialog, Sheet, and Drawer always need a Title
- Card structure
- Button takes `loading`
- Tabs and short single choices
- Avatar always has a fallback: `alt` (initials) or `fallback`
- AppNav and other links
- Use existing components instead of custom markup

---

## Items always inside their Group component

Never render items directly inside the content container.

**Incorrect:**

```tsx
<SelectContent>
  <SelectItem value="apple">Apple</SelectItem>
  <SelectItem value="banana">Banana</SelectItem>
</SelectContent>
```

**Correct:**

```tsx
<SelectContent>
  <SelectGroup>
    <SelectItem value="apple">Apple</SelectItem>
    <SelectItem value="banana">Banana</SelectItem>
  </SelectGroup>
</SelectContent>
```

`ItemGroup` is a list, and `Item` is not a list item by itself. A static row is `<Item role="listitem">`; a row that is a link or a button goes inside `<div role="listitem">`.

This applies to all group-based components:

| Item                                                       | Group                    |
| ---------------------------------------------------------- | ------------------------ |
| `SelectItem`, `SelectLabel`                                | `SelectGroup`            |
| `DropdownMenuItem`, `DropdownMenuLabel`, `DropdownMenuSub` | `DropdownMenuGroup`      |
| `ContextMenuItem`                                          | `ContextMenuGroup`       |
| `CommandItem`                                              | `CommandGroup`           |
| `MessageScrollerItem`                                      | `MessageScrollerContent` |
| `Message` (consecutive, same sender)                       | `MessageGroup`           |
| `MessageBubble` (stacked)                                  | `MessageBubbleGroup`     |
| `Attachment` (in a row)                                    | `AttachmentGroup`        |

Chat components nest in a fixed order (`MessageScrollerProvider` → `MessageScroller` → `MessageScrollerViewport` → `MessageScrollerContent` → `MessageScrollerItem`). See [chat.md](./chat.md).

---

## Callouts use Alert

The icon is a direct child; the action sits at the end. `variant` is `default`, `info`, `success`, `warning`, `error` or `destructive`; `contrast="high"` is for the one that must be dealt with.

```tsx
<Alert variant="warning">
  <TriangleAlertIcon />
  <AlertTitle>Your trial ends on Friday</AlertTitle>
  <AlertDescription>Add a card to keep sending.</AlertDescription>
  <AlertAction>
    <Button variant="outline" size="sm">
      Add card
    </Button>
  </AlertAction>
</Alert>
```

---

## Empty states use Empty component

```tsx
<Empty>
  <EmptyHeader>
    <EmptyMedia variant="icon">
      <FolderIcon />
    </EmptyMedia>
    <EmptyTitle>No projects yet</EmptyTitle>
    <EmptyDescription>Get started by creating a new project.</EmptyDescription>
  </EmptyHeader>
  <EmptyContent>
    <Button>Create Project</Button>
  </EmptyContent>
</Empty>
```

---

## Toast notifications use `toast`

Use the `toast` component on web:

```tsx
import { toast } from "@/components/ui/toast"

toast.add({ title: "Changes saved" })
toast.add({
  type: "error",
  title: "Changes weren't saved",
  description: "The server didn't answer.",
})

const id = toast.add({
  title: "File deleted",
  actionProps: {
    children: "Undo",
    onClick() {
      undoDelete()
      toast.close(id)
    },
  },
})
```

Code already written against Sonner's `toast()` can keep it with the `sonner` item, which runs on the same engine.

---

## Dialog, Sheet, and Drawer always need a Title

`DialogTitle`, `SheetTitle`, `DrawerTitle` are required for accessibility. Use `className="sr-only"` if visually hidden.

```tsx
<DialogContent>
  <DialogHeader>
    <DialogTitle>Edit Profile</DialogTitle>
    <DialogDescription>Update your profile.</DialogDescription>
  </DialogHeader>
  ...
</DialogContent>
```

An overlay opened from a menu item, a toast or a header action has no trigger, so focus would fall to the page. Pass `finalFocus` on the content pointing at the button that led there, or at the neighbouring row after a delete.

---

## Card structure

Use the parts that match the content: headings in `CardHeader`, body in `CardContent`, actions in `CardFooter`. Omit parts with no content.

```tsx
<Card>
  <CardHeader>
    <CardTitle>Team Members</CardTitle>
    <CardDescription>Manage your team.</CardDescription>
  </CardHeader>
  <CardContent>...</CardContent>
  <CardFooter>
    <Button>Invite</Button>
  </CardFooter>
</Card>
```

---

## Button takes `loading`

Never swap a button's label for a spinner or a longer word: the button changes width and what stands beside it moves under the pointer.

**Incorrect:**

```tsx
<Button disabled={isSaving}>
  {isSaving && <Spinner data-icon="inline-start" />}
  {isSaving ? "Saving…" : "Save changes"}
</Button>
```

**Correct:**

```tsx
<Button loading={isSaving}>Save changes</Button>
```

The label hides in place and the spinner sits over it, so the button is one size before, during and after. It ignores presses and keeps its focus while it loads; `disabled` is only for a button that can't be used yet. With `render`, the label is the `Button`'s child, not the rendered element's.

---

## Tabs and short single choices

Use `Tabs` when a choice switches content panels, including React and React Native docs, Preview and Code, or install commands for different package managers. Give the default `TabsList` an accessible name. Match each enabled `TabsTrigger` to a `TabsContent` by value. Never substitute a `ToggleGroup` or a row of buttons for tabs.

```tsx
<Tabs defaultValue="account">
  <TabsList aria-label="Account settings">
    <TabsTrigger value="account">Account</TabsTrigger>
    <TabsTrigger value="password">Password</TabsTrigger>
  </TabsList>
  <TabsContent value="account">...</TabsContent>
  <TabsContent value="password">...</TabsContent>
</Tabs>
```

Use a single-select `ToggleGroup` when a choice updates a setting or filter in the current panel. If the setting always needs a value, ignore an empty selection.

```tsx
<ToggleGroup
  aria-label="Layout"
  value={[layout]}
  onValueChange={([next]) => {
    if (next) setLayout(next)
  }}
>
  <ToggleGroupItem value="inset">Inset</ToggleGroupItem>
  <ToggleGroupItem value="flush">Flush</ToggleGroupItem>
  <ToggleGroupItem value="floating">Floating</ToggleGroupItem>
</ToggleGroup>
```

Use `Select` for five or more options or where the full labels would wrap, clip or crowd nearby controls. If the control changes with available width, keep the same selected value.

---

## Avatar always has a fallback

Give an avatar `alt`: it names the person and its initials show until the image loads, or when it fails. Pass `fallback` for other text or a node, and `alt=""` beside the name it shows.

```tsx
<Avatar src="/avatar.png" alt="Jane Doe" />
<Avatar src={user.avatar} alt="" fallback={user.initials} />
```

Compose `AvatarImage` and `AvatarFallback` by hand only to style the fallback (a hue per person) or to pass Base UI's own props.

---

## AppNav and other links

The rest of the frame is in [app-shell.md](../app-shell.md).

Pass `renderLink` to `AppNav`, `AppNavBottomBar` and `AppShellBreadcrumb`, returning the router's link without children. It gives client navigation, and `AppNav` rows keep their icon and badge.

```tsx
<AppNav
  groups={groups}
  pathname={pathname}
  renderLink={(item) => <Link href={item.href ?? "/"} />}
/>
```

A link that looks like a button uses `buttonVariants` on the router's link, which works in every base.

---

## Use existing components instead of custom markup

| Instead of                                                               | Use                                                                         |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `<hr>`, `<div className="border-t">` or `<Separator />` between sections | More space (`gap`), a heading, or a `Card`; a menu keeps its own separators |
| `<div className="animate-pulse">` with styled divs                       | `<Skeleton className="h-40" />` filling the card's content area             |
| `<span className="rounded-full bg-green-100 ...">`                       | `<Badge variant="secondary">`                                               |
