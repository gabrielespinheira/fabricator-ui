# The native tree

React Native versions of every published Fabricator item, under the same names. `@fabricator/button` installs this tree's `ui/button.tsx` when a project's registry URL is `/r/fabricator/native/{name}.json`. It is not a base: bases are DOM primitive libraries. The plan is `docs/plans/react-native.md`.

`demos/react-native` is a private example of this library. Nothing here imports from it.

## Porting a component

Read, in order: `registry/fabricator/shared/ui/<name>.tsx` (or, when it doesn't exist, `registry/bases/base/ui/<name>.tsx`), `registry/styles/fabricator/<name>.css`, and `examples/base/<name>-*.tsx`. Then read `ui/card.tsx` (plain views), `ui/input.tsx` (a form control), `ui/checkbox.tsx` (a stateful control), `ui/dialog.tsx` (an overlay) and `ui/button.tsx` (variants and sizes).

**The web component's API is the contract.** Same named exports, same `variant` and `size` values, same props it declares, same `data-slot`, same placeholder names. Base UI's API is the one to match (`value`, `onValueChange`, `multiple`, `render`). `onClick` becomes `onPress`. Native may add; it never renames. `bun run native:parity` compares them. A real exception goes in `parity-exceptions.json` with a reason and date, and is rare. An entire deferred component uses `kind: "component"` and its item name as `name`; strict parity reports it as deferred, never clean. Unlisted missing components still fail, and component exceptions do not waive API or import gaps once an implementation exists. `native:differences` publishes these deferrals in the React Native differences guide.

## Writing the source

- Plain function components, `ref` as a regular prop, one `export { … }` block at the bottom. `className` merges last through `cn()`, imported from `cn`.
- Imports between registry files use `@/registry/native/ui/<name>` and `@/registry/native/lib/<name>`. Icons come from `@fabricator-ui/icons-react-native`, by value (`<CheckIcon />`), never `IconPlaceholder`.
- **Text:** React Native draws text only inside `Text` and has no inheritance. `Text` sets Inter and the website's 1.5 line height; a text field's rule adds `font-sans` itself.
  - Use `Text` from `ui/text`, never React Native's.
  - A part that holds arbitrary children renders `{renderTextChildren(children)}`, so `<Button>Save</Button>` works.
  - A part that sets text style for its children wraps them in `<TextStyle className="cn-x-text">`. That also colours icons inside it.
  - Text in a horizontal scroller takes `numberOfLines={1}` unless it's given a width. Yoga measures it at a tiny width first, and the row keeps the height of text wrapped a word at a time: a 216pt row came out over 700pt.
  - A part whose text colour follows its state adds `eases`: `<TextStyle eases className={…}>`. The colour then moves on the feedback timing, as the website's `transition-colors` does. Leave it off text that never changes: each eased `Text` is an animated view.
- **Parent state:** `group-*`, `has-*`, `in-data-*` and `peer-*` don't exist. Pass state through React context (see `CardContext`) and set a `data-*` prop on each part.
- **Composition:** `render` and `asChild` both work: `renderSlot` for a plain part (see `Button`), `resolveRender` for a primitive with `asChild` (see `DialogTrigger`).
- **Primitives:** `@rn-primitives/*` for overlays and anything with real behaviour (dialog, alert-dialog, dropdown-menu, context-menu, popover, hover-card, tooltip, select, navigation-menu, accordion, collapsible, tabs). Plain views for the rest. Hold state with `useControllableState` from `@rn-primitives/hooks`.
- **Pure logic** (filtering, positions, date grids) goes in `lib/*.ts` with no React Native imports and a colocated `*.test.ts`, written first. `bun run --cwd apps/web test` runs them.

## Placeholders and style maps

Rules go in `registry/styles/native/<name>.css`, under `/* MARK: <Component> */`, keeping the web file's reasoning in its comments.

- Same placeholder names as web. Add `-text` placeholders where a rule has text classes: `text-*` and `font-*` do nothing on a `View`, so `cn-button-variant-default` holds the fill and `cn-button-text-variant-default` the text colour.
- **Structure stays inline in source:** `flex-row`, `absolute`, `items-center`.
- **Placeholders compile only as string literals** in `className`, `cn(...)` or `cva(...)`. Not in a ternary or a variable. Put states behind `data-[x=y]:` in the rule. A placeholder used in both a `cva` and a `className` compiles only once, so give each use its own name.
- **What works:** Tailwind utilities, `active:`, `focus:` (inputs), `disabled:`, `dark:`, `ios:`, `android:`, `sm:` and up, `data-[prop=value]:` on the component's own prop, equality only.
- **What doesn't:** `hover:`, `group-*`, `has-*`, `in-*`, `peer-*`, `before:`, `after:`, `backdrop-*`, `grid`, `[&_svg]:`, `data-open:` (write `data-[state=open]:`), `shadow-*` from Tailwind's defaults (use `shadow-surface-N`), and `truncate` (set `numberOfLines`).
- Colours are the website's tokens: `bg-primary`, `bg-surface-3`, `bg-hover`, `bg-active`, `text-muted-foreground`, `text-destructive-text`, `bg-info-surface-2`. Hover states become `active:`.
- Sizes come from the density: `h-(--density-36)`, `px-(--density-16)`, and the type scale: `text-(length:--type-base-size)`, never fixed pixels for controls. `FabricatorRoot` sizes each density for the device (`lib/density-scale`): phones use 36/40/44pt controls with 15/16/17pt text at Compact, Default and Spacious. Tablets use 34/38/42pt controls with 14/15/16pt text. Action icons start at 16pt and reach 18pt at Spacious. `size` goes through `useControlSize`, as `Button` does. Small and large controls step down and up from the current region. Where a part's layout should differ on a tablet, write `md:` in its rule (768pt, where the App Shell changes layout too). A control's own `hitSlop` comes from `getTouchSlop(height)`, so it reaches 44pt whatever the density. `DensityScope` drops its wrapper when it has no density, which remounts what's inside: fine on a leaf, never around an app.

## Motion

By role, never milliseconds: `useMotion("move")` for your own `withTiming` calls, `useSurfaceAnimation("popup", { side, align })` for `entering`, `exiting` and the `origin` a popup grows from, `usePress()` for the press. They read the theme and go to zero when motion is off or the system asks for Reduce Motion, live. A loading indicator checks `isLoaderOff` instead of `isOff`, so it keeps turning under Reduce Motion. A `withTiming` that a role times passes `ReduceMotion.Never`, because the role has already decided. What moves for as long as it's on screen (a spinner, a placeholder's pulse) takes its clock from `useNativeLoop` and draws on React Native's own `Animated.View` (`Pulse` in `ui/skeleton.tsx` is one): a Reanimated loop commits the layout tree on every frame, which holds an idle screen near a full core. A gesture that follows the finger runs as a worklet: no `.runOnJS(true)`, and `runOnJS` only on start, on a threshold and on the end. What it calls back goes through `useReleasedCallbacks`: the UI thread keeps a worklet's callbacks after the screen is gone, and with them everything they close over. Use the role's curve: `moveEasing` for what travels, `enterEasing` for what appears, `feedbackEasing` for colour and the press, `drawerEasing` for sheets.

An `active:` class snaps, and so does a `data-[state=on]:bg-*` fill. Where a pressed fill should ease, take `const press = usePress()`, give the animated Pressable its `style`, `onPressIn` and `onPressOut`, and render `<PressEffect press={press} className="cn-x-wash" />` as its first child. Both are set up by the first touch, because they're most of what a control costs to mount and few controls on a screen are ever pressed. A control that always moves, or reads the press itself, takes `usePressScale` and `PressWash`. Where a state's fill should ease (on, checked, selected), render `<StateFill isOn={isOn} className="cn-x-fill" />` there instead. `usePress({ isHeld })` keeps the wash on while a trigger's popup is open. A text field's frame goes through `useFieldFrame`.

## Fluid Hover

`lib/fluid-hover.tsx`. A finger takes the pointer's place: a press lights the row, another press before it fades glides there, and where `track` is set a drag moves the highlight and letting go activates the lit row.

- A list or a menu: `FluidHoverList`, or `FluidHoverScrollList` when it sits in a scroll view. Rows call `useFluidRow({ disabled, onActivate, ...handlers })` and spread `rowProps` on their Pressable. `onActivate` does what a press does, feedback and closing included.
- A strip with a selection: `useFluidHover({ selected, axis: "x", track: "drag" })`, with `FluidHoverProvider`, `FluidHoverArea` and `ref={fluid.attach}` on the container. See `ui/tabs.tsx`.
- `track`: `drag` for strips and lists that fit, `hold` for lists that scroll, `none` for what a long press already means something on. Rows in anything but `drag` wait 90ms to light, as iOS tables do, so starting a scroll doesn't flash the row it landed on.
- `previewsSelection`, on a strip whose highlight previews the next selection, as tabs': the selection dims while another row is lit, and the highlight hides over the selected row.
- Rows drop their own `active:bg-*`. A lit row's text turns foreground and its icon stroke 2, from `isLit`, through a `cva` variant on its text placeholder.

## Feedback

Controls call `useFeedback()` with the same names as the website’s sounds. For tabs, call `const request = useChangeFeedback(value)`, then `request(next)` before changing the value. Only a committed change plays `note`. Set `trackFeedback: false` on the strip to keep movement quiet. Content that renders only while open calls `useMountFeedback("popup")`, and a surface that stays mounted `useSurfaceFeedback("panel", open)`. Surfaces only sound within a second of a touch, which `FabricatorRoot` notes, so one that opens by itself stays quiet. They do nothing until the app mounts `<SoundEffects />`, and they work inside portals. Which control plays what is in `registry/fabricator/shared/components/sound-effects.tsx`.

## Overlays

- Portal through the primitive, and let `FabricatorRoot`'s host render it.
- Read `useDensity()` before the portal and wrap the content in `DensityScope`: portals leave the React tree. Your own context is lost the same way: a provider that a side panel, drawer or dialog reads goes inside it, not around the App Shell.
- The outermost portalled view takes `aria-modal`, so screen readers skip the page.
- Android back and outside press come from the primitive; custom surfaces handle both.
- A root that renders nothing on the website takes no slot here either: `style={NO_LAYOUT}` (`lib/overlay-model`), so a closed dialog adds no gap to its parent.
- A menu near a screen edge goes through `getFittedSide`: the primitives only clamp, which lays it over its own trigger. On a tablet `getMenuMaxHeight` stops at 480pt and `getMenuMinWidth` at 360pt, so a stretched trigger doesn't make a stretched menu. A sheet on a top or bottom edge stops at `max-w-xl`, centred.

## Accessibility

`role`, `aria-checked`, `aria-disabled`, `aria-expanded` and friends on every part, from the matching WAI-ARIA pattern. A `Pressable` with no text takes `accessibilityLabel`. Small controls keep a 44pt target through `hitSlop`, from `getTouchSlop` (`lib/density-scale.ts`). React Native only hit-tests past a parent's edge if something overflows that parent and it doesn't clip, so a control inside a `ScrollView` or `overflow-hidden` reaches no further than that parent: size such a row itself (the Tab Strip's tabs take the row's height).

## Declaring the item

Add it to `items/content.ts`, `overlays.ts` or `navigation.ts`, with every package and registry item its source imports: `bun run native:parity` fails an item that imports what it doesn't install. `react` and `react-native` are implicit. Keep `@fabricator-ui/icons-react-native` in `dependencies` when it uses icons, and `@fabricator/text`, `@fabricator/motion`, `@fabricator/render` and `@fabricator/density` in `registryDependencies` when it uses them.

## The demo

`examples/native/<name>-example.tsx` exports `function <Name>Example` and uses `Example` and `ExampleWrapper` from `@/examples/native/example`. It shows every `variant` and `size` value and every state: disabled, invalid, controlled, open from state. Demo content uses the Fabricator identity (`gabs@fabricator.dev`, `Acme Inc`).

The demo app lists what `examples/native/__index__.ts` holds, and `registry:native` writes that catalog: one entry per example, each web component deferred with `kind: "component"` in `parity-exceptions.json` (shown as "Not on React Native yet" with its reason, so never write a placeholder example), and every title from its docs page's frontmatter. Groups come from `lib/component-groups.ts`. Tests fail when the committed catalog is stale, when a documented web component has neither an example nor a deferral, and when a deferral outlives its port. Porting a component is: the item, its example, and deleting its deferral.

## Blocks

A block is `blocks/<name>.tsx`, exporting `function <PascalName>` (`Finance01`), with its parts in `blocks/<name>/components/`, and `hooks/` and `lib/` for what can't be shared. It's a whole screen with no router. The demo's Blocks tab runs the same files an app installs.

1. **Read the web block whole** (`registry/fabricator/shared/blocks/<name>/`) and run it at `/view/base-fabricator/<name>` at 390, 820 and 1180px wide, light and dark. Note what each width shows and hides, its sample answers, toasts and flows.
2. **Mirror its files.** `page.tsx` becomes `<name>.tsx`; `components/<file>.tsx` keeps its name. Its `lib/` and most of its `hooks/` need no browser: import them through `@/registry/bases/__base__/blocks/<name>/`, never copy them. A hook that can't run on native gets a version with the same name and API in the native block's `hooks/`, and a test if it holds logic.
3. **Declare it** in `items/screen-blocks.ts`: its files, the shared files it imports, and every package and item it uses. `auth-01` and the App Shell and sidebar starters are in `items/blocks.ts`. Delete its deferral in `parity-exceptions.json`.
4. **Show it in the demo:** add it to `BLOCK_SCREENS` in `demos/react-native/src/blocks/block-screens.ts` and remove it from `PENDING_BLOCKS`.

**What it takes.** Callbacks for what leaves the screen, all optional: `onSignOut`, `onBack` (a full-screen editor's way out) and `onNavigate(href)` (a page of the sample app that isn't this block). Without one, the control does what the web's sample does. A block never imports another block: each installs alone.

**Layout.**

- The phone layout is the web block at 390px. A tablet's are the web at 820px (App Shell `tablet`) and 1180px (`desktop`). Read `useAppShell().size`, never the device type, so Split View and Android tablets follow the same rules.
- Where the web uses a container query (`@lg:`, `@2xl:`), use `useContentWidth` (`hooks/use-content-width.ts`), not the window's width: a sidebar takes part of it.
- Keep state above any layout switch, so rotating keeps the open item, drafts and selection.
- Fill the screen and respect the safe areas (`pt-safe`, `pb-safe`, or the App Shell's own handling).
- A `Thread` in a side panel takes `isFloating && "bg-transparent"` from `useShellPanel(id)`, so on a phone it sits on the drawer instead of painting the page's colour over it.
- `flex-none` gives zero width, `w-full` overflows padded cards, and auto-basis rows overflow. Use `shrink-0`, `min-w-0 flex-1` and `self-stretch`.

**Behaviour.** Use the web block's sample data, answers, waits, toasts and Undo. Copy uses `expo-clipboard`; an export uses React Native's `Share`; pictures and files come from a sample sheet, so no block needs a picker. `scripts/native-safety.test.ts` reads every file native items ship and fails on browser-only APIs and on what Hermes lacks (`toSorted`, `crypto.randomUUID`, `Intl.Segmenter`, compact numbers).

**Checking.** Beyond the list below: `bun run demo react-native:check --scope blocks` for render and console errors, then open `fabricator-ui://blocks/<name>` on an iPhone, an iPad both ways and an Android phone, light and dark, beside the web at the same widths.

## Checking

Run from `apps/web`:

- `bun run registry:native --check <name>,<name>`: compiles the items, and fails on a placeholder with no rule. Writes nothing, so it's safe alongside other work.
- `bun run native:parity`: the item should not appear as a gap.
- `bunx tsc --noEmit -p ../../demos/react-native`: types, with React Native's.
- `bun test registry/native`: pure logic.

The full `bun run registry:native` rewrites `styles/native`, waiting for any other registry build first. Metro's watcher runs it on every save while the demo app is open.
