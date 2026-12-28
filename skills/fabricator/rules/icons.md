# Fabricator Icons

## Select the package and verify the export

Read installed imports, package dependencies and the `@fabricator` registry config. If `config.registries["@fabricator"].params.icons` is `"fabricator"`, use `@fabricator-ui/icons` on web even when `iconLibrary` says `lucide` for compatibility. In React Native use `@fabricator-ui/icons-react-native` and its installed exports. If it is `"fabricator-themed"`, or the app uses `@fab-js/react`, import from `@fabricator-ui/icons/themed` (React Native: `@fabricator-ui/icons-react-native/themed/<name>`, a default import) so your icons draw the theme's `iconStyle` like the components' do. Otherwise preserve the configured library, for example `lucide-react` or `@tabler/icons-react`; adopting Fabricator UI does not imply an icon migration.

For a new project using Fabricator defaults, prefer Fabricator Icons. For an existing product, keep its choice unless a migration was requested. Use the installed exports or the Fabricator catalog to verify an unfamiliar name or alias. The catalog includes Fabricator originals and preserves names and aliases from the initial import. When nothing in the set fits a meaning, or the person wants an icon of the product's own, draw it with [custom-icons.md](../custom-icons.md) rather than taking one from another library.

Choose one metaphor for each meaning throughout the product. Use outline icons for actions/navigation, brand marks for companies and file icons for file types. Use labels for important or unfamiliar actions. A decorative icon beside text should be hidden from assistive technology.

## Outline, Fill or Duotone

One style per product, set as `iconStyle` in the theme; never mix styles by importing from `/fill` or `/duotone` beside themed icons. When a filled icon means on (a star, a bookmark, a thumb), put `data-icon-style="outline"` on the control (React Native: `<IconProvider variant="outline">` around the icon), so off still looks off in a Fill theme, and give the on state `variant="fill"` or `fill-current`.

## Placement and sizing

Components own icon size, spacing and colour. In labelled buttons, mark placement with `data-icon="inline-start"` or `"inline-end"`; omit manual margins and sizing classes. An icon before text names the action; an arrow after text indicates direction.

Size follows the icon's job. An icon that names an action or a thing takes the full step (`--density-icon-16`). An auxiliary icon is a step smaller: a trailing chevron or arrow, a reply's actions, a row's remove or close, open in new tab, a pager. A Button draws its `data-icon="inline-end"` icon at `--density-icon-14` by itself. For your own auxiliary parts, size with `--density-icon-14` beside a label and `--density-icon-12` in a caption-size header or row, always with the matching stroke:

```tsx
<button className="[&_svg]:size-(--density-icon-12) [&_svg]:[stroke-width:var(--density-icon-stroke-12)]">
  <ExternalLinkIcon />
</button>
```

A full-size icon on a secondary action outweighs its label and the main action; if a row looks loud, check its auxiliary icons first.

In `DropdownMenuItem` and `ContextMenuItem` (checkbox items and sub-menu triggers too), every action leads with its icon as the first child, without `data-icon` or size classes; the item sizes it and thickens its stroke on highlight. Use the icon the action has elsewhere in the product. An action with no fitting icon takes `inset` so its label stays on the others' edge; a sub-menu of plain values (intervals, sort orders) has no icons.

```tsx
import { ArrowRightIcon, PlusIcon } from "@fabricator-ui/icons"

<Button>
  <PlusIcon data-icon="inline-start" />
  Create project
</Button>
<Button variant="outline">
  Continue
  <ArrowRightIcon data-icon="inline-end" />
</Button>
```

For standalone icons outside a component's sizing contract, use the region's density-aware icon token. Pass component references to icon props (`icon={PlusIcon}`) when that API accepts a component, rather than inventing a string lookup map.

## Buttons without a clear label

Every icon-only button, and every button whose visible text doesn't say the action (a count, an avatar, a lone value), gets an accessible name and a `Tooltip` that shows it. Use the installed Button's icon size variant.

- **The name is the action,** one to three words in sentence case with no period: "Refresh", "Copy link", "Close panel". The tooltip and `aria-label` say the same words.
- **A shortcut follows the name** in `Kbd` (`KbdGroup` for several keys) whenever the action has one. For a key registered with `useShellShortcut`, print it with `useShortcutLabel({ keys })` so it reads right on each platform ("⌘K", "Ctrl+K").
- **Components that take `tooltip` or `shortcut`** (`SidebarMenuButton`, `AppShellHeaderActions` actions, `AvatarGroup`) draw the tooltip; pass the props instead of wrapping them.

```tsx
const searchShortcut = useShortcutLabel({ keys: "mod+k" })

<Tooltip>
  <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Search" />}>
    <SearchIcon />
  </TooltipTrigger>
  <TooltipContent>
    Search <Kbd>{searchShortcut}</Kbd>
  </TooltipContent>
</Tooltip>
```

## Web package entry points

Verify availability in the installed version; React Native exports must be checked separately.

| Need                       | Entry point                     | Selection                                                                    |
| -------------------------- | ------------------------------- | ---------------------------------------------------------------------------- |
| Static outline             | `@fabricator-ui/icons`          | Named imports for known actions                                              |
| Follows the theme's style  | `@fabricator-ui/icons/themed`   | Package apps and `fabricator-themed` projects; `variant` pins one            |
| Company mark               | `@fabricator-ui/icons/brands`   | Verified brand export; `color="brand"` only when brand colour is appropriate |
| File type                  | `@fabricator-ui/icons/files`    | `FileTypeIcon` resolves a filename; inspect its props before use             |
| Emoji                      | `@fabricator-ui/icons/emoji`    | `<Emoji emoji="👍" />` draws any character; read aloud unless `aria-hidden`  |
| Icon name from stored data | `@fabricator-ui/icons/dynamic`  | `DynamicIcon` with a fallback for unknown names                              |
| Icon picker/search         | `@fabricator-ui/icons/catalog`  | `searchIcons` searches names, aliases and tags                               |
| Meaningful icon animation  | `@fabricator-ui/icons/animated` | Optional Motion peer; web only                                               |

```tsx
import { FolderIcon } from "@fabricator-ui/icons"
import { GithubIcon } from "@fabricator-ui/icons/brands"
import { DynamicIcon } from "@fabricator-ui/icons/dynamic"

<Button variant="outline">
  <GithubIcon data-icon="inline-start" />
  Continue with GitHub
</Button>
<DynamicIcon name={project.icon} fallback={<FolderIcon />} />
```

Keep known UI actions as static imports. Reserve DynamicIcon for names that actually come from data; avoid loading the catalog just to render a few fixed icons. Use the official brand set rather than drawing logos. If a mark is unavailable, use a text label or a user-provided official asset. A brand set complements the configured action icon set; it does not require replacing that set.

## Animation

Use animated icons when they communicate feedback, such as a completed copy action. Keep ordinary navigation and dense lists quiet. Check the optional `motion` peer before introducing an animated import; adding it is a dependency decision.

Animated icons can expose an `AnimatedIconHandle` ref with `startAnimation` and `stopAnimation`. For an icon inside a button, the button's interaction can drive that ref so the whole target triggers it. Preserve existing handlers and reduced-motion behavior; verify the installed version's API. Interaction handlers require a client boundary in server-rendered web frameworks.
