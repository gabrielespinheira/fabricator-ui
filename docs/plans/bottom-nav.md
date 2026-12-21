# Bottom Nav: plan

Status: built (2026-12-14), on web and React Native, with the picks in §12. What differs from this plan is in [As built](#as-built). Since 2026-12-18 the bar is always on in the App Shell's setup and React Native's `variant`, `capsule` and `nativeTabs` are gone: see [`app-shell-revamp.md`](app-shell-revamp.md).

Phones get one bottom bar, drawn by Fabricator UI, the same on iOS, Android and mobile web. It replaces the phone sidebar menu as the App Shell's default navigation, and it grows from a row of tabs into a bar that adapts to the page: tabs, a search that splits off, page actions that take the tabs' place, an accessory above it, all morphing on one floating plane.

References: WWDC25 sessions 219 (Meet Liquid Glass) and 356 (Get to know the new design system), and the three stills on the card (search left with a stepper and bag right; list left with like, share, add right; search left with add right). We take the behaviour and leave the material.

---

## 1. Where we are

Three bottom bars exist and none of them agree.

| Part                                                | Where                                                                               | Look                                                                                        | Motion                                                           | API                                        |
| --------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------ |
| `BottomNav`, `BottomNavItem`, `BottomNavLink`       | `registry/fabricator/shared/ui/bottom-nav.tsx`, `registry/native/ui/bottom-nav.tsx` | Floating pill on `surface-3`, the current tab opens its name                                | Sliding selection (Fluid Hover), icon pop, drag across on native | `active`, `icon` node, `label`             |
| `AppShellBottomNav`, `AppShellBottomNavItem` on web | `registry/fabricator/base/ui/app-shell.tsx:1728`                                    | Flat bar, top hairline, icon over 11px label                                                | Colour only                                                      | `isActive`, `icon` as `IconLike`, `render` |
| The same two on native                              | `registry/native/ui/app-shell.tsx:1664`                                             | `flat` or `floating`, a `capsule` slot for a glass view, `nativeTabs` for a system tab view | Selection, drag preview, page fade under the bar                 | `variant`, `capsule`, `nativeTabs`         |
| `AppNavBottomBar`                                   | `app-nav.tsx:1285` on both                                                          | Whatever the shell's bar draws                                                              | None of its own                                                  | Items marked `mobile: "tab"`               |

What follows from that:

- **The default on phones is the sidebar.** `mobileSidebar` is `reveal` or `sheet`, opened from a toggle in the header. The bottom nav is opt-in (`bottomNav: false` in the site's defaults).
- **The native demo defaults to iOS glass.** `bottomNavStyle: "glass"` renders `react-native-bottom-tabs` with `expo-glass-effect` (`demos/react-native/src/shell/native-bottom-nav.tsx`). Android and the web can't draw it, so one product ships three different bars.
- **The bar remounts with every page.** The skill tells each page to render `AppShellMain` with its own `AppNavBottomBar`, so nothing can morph across a navigation.
- **The primary action floats on its own.** The phone FAB is positioned around the bar with an ancestor `:has()` selector (`app-shell.css:188`) on web and with `bottomNavOverlap` state on native.
- **Only native can hand the bottom over.** `registry/native/lib/bottom-bar.tsx` lets the Editor claim the bar's place. Web has no equivalent.
- **No badge, no search, no page actions, no accessory, no hide on scroll** on any of them.

What already exists and gets reused: `spring-model` (rect springs, on rAF on web and as worklets on native), Fluid Hover, `morph-island-model` (a pill that keeps its volume as it resizes), the motion and density tokens, `useFeedback` haptics, `BottomNavFade`, `getFloatingNavMetrics`, the nav model's `mobile: "tab" | "menu" | "hidden"`.

## 2. Goals and non-goals

### Goals

- One Bottom Nav: `bottom-nav` owns the primitives, the App Shell composes them. Same names, props and pixels on web, iOS and Android.
- The App Shell uses it by default on phones. The sidebar stops being the phone's menu.
- Primitives that cover the app styles in §9 by composition, with data where the shell needs to fold or morph things.
- Motion that reads as one object changing shape: controls persist, move and resize between contexts, and nothing pops in from nowhere.
- A pure model shared by web and native, tested first.
- 120Hz-safe: no `backdrop-filter`, no ancestor `:has()`, layout work confined to the bar.

### Non-goals

- Glass, refraction, lensing or any system material as the default look. The `capsule` slot stays for apps that want one.
- Routing. Tabs take `href`, `render`, `onPress` and `active`, as today.
- A native `UITabBarController`. `nativeTabs` stays as an escape hatch (§12.3).
- Tablet and desktop navigation. From 768px the sidebar is the navigation, as today.

## 3. What we take from Liquid Glass, and what we leave

| Apple's rule                                                                                             | Ours                                                                                                    |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Controls sit on "a singular floating plane" and "dynamically morph between the controls in each context" | One persistent bar host per app. Pages describe their bar, and the host morphs to it (§6)               |
| Items grouped by function "share a background"; a primary action "stays separate and appears tinted"     | `BottomNavGroup` is one capsule. A single item is a circle. `prominent` tints one action                |
| A dedicated Search tab, split from the others                                                            | `BottomNavSearch`: its own circle at the trailing edge that opens into a field (§5.3)                   |
| Menus and sheets "spring from the action itself"                                                         | Menus and the More drawer open from the control's rect (§5.6)                                           |
| Accessory views for "persistent features", never for screen actions                                      | `BottomNavAccessory` (§5.5); page actions go in the bar itself                                          |
| Capsules near the screen edge, concentric radii inside containers                                        | Capsule radius is half the height; inner controls use radius minus padding                              |
| Scroll edge effect only under floating elements, one per view                                            | The page fades to the main column's colour under the bar. Native has `BottomNavFade`; web gets the same |
| Reduce Motion drops elastic behaviour; Increase Contrast adds a border                                   | §8                                                                                                      |
| "Avoid tinting all your elements"                                                                        | Tabs stay neutral. One prominent action per bar                                                         |

Left out: the material, tab bars that turn into sidebars (the shell already swaps at 768px), light and dark flipping from the content behind (our surface is opaque).

The two sessions never describe the bar minimizing on scroll or the search tab turning into a field. Those are iOS 26 system behaviours I know from the SDK (`tabBarMinimizeBehavior`, `Tab(role: .search)`, `tabViewBottomAccessory`), and I haven't re-read their docs for this plan. Check them when building §5.2 to §5.5.

## 4. Architecture

### 4.1 Layers

```text
bottom-nav-model (pure, shared, tested)     tabs and overflow, modes, layout, scene diff, metrics
bottom-nav (web, native)                    primitives: surface, groups, tabs, actions, search, accessory
app-shell (web, native)                     the host, phone-only rules, safe areas, claims, More
app-nav                                     AppNavBottomBar: the scene built from the nav model
```

Files:

- `registry/fabricator/shared/lib/bottom-nav-model.ts` and its test. Native imports it from `shared/lib`, as it does `app-shell-model`.
- `registry/fabricator/shared/ui/bottom-nav.tsx`, `registry/native/ui/bottom-nav.tsx`.
- `registry/styles/fabricator/bottom-nav.css`, `registry/styles/native/bottom-nav.css`. The `cn-app-shell-bottom-nav-*` rules shrink to the shell's own concerns (position, phone-only).
- `registry/fabricator/shared/lib/bottom-bar.tsx`: the claim slot moves to shared so web has it too; native re-exports.
- `app-shell` and `app-nav` declare `@fabricator/bottom-nav` in `registryDependencies` (contract 3).

Base UI and the native tree only. Radix and React Aria are on their way out and don't get this.

### 4.2 The host and scenes

The bar lives once, at the root. `AppShell` renders a `BottomNavHost` on phones, above the main column and below drawers and sheets. Everything else declares a **scene**: what the bar should hold right now.

- `AppShellBottomNav` and `AppNavBottomBar` become declarations. They keep working where people already put them (last in `AppShellMain`), and they also work in the root layout. The host draws; the declaration renders nothing in place.
- A page can declare its own scene with `<AppShellBottomBar>` or `useAppShellBottomBar(scene)`. The deepest mounted scene wins, and unmounting restores the one below.
- Scene items carry ids. The host diffs the old and new scene (`diffScenes`): the same id persists and travels to its new rect, a new id enters, a missing id leaves.
- Custom content (a mini player, a stepper) is an element in the scene. Web portals it into the host; native keeps the element in the host's store and renders it there, since React Native has no portal.

This is what makes the morph possible. A navigation no longer unmounts the bar, it only changes the scene.

### 4.3 The model

All of it pure, none of it touching the DOM or React Native:

| Function                                                                                   | Does                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resolveTabs(groups, { max })`                                                             | Items marked `mobile: "tab"`; with none marked, the first four top-level items that have an icon. More than `max` (5) folds the rest into More. Returns `{ tabs, overflow, hasMore }` |
| `getActiveTab(tabs, activeId, overflow)`                                                   | The tab to light. A page that lives under More lights More. No match keeps the last one                                                                                               |
| `stepMode(state, event)`                                                                   | The mode machine in §5.1                                                                                                                                                              |
| `getMinimizeIntent({ offset, delta, velocity, contentHeight, viewportHeight, barHeight })` | Whether a scroll should minimize or expand, with hysteresis; never on pages too short to need it, never on overscroll                                                                 |
| `layoutBar({ width, insets, direction, scene, measured, mode, labels })`                   | A rect for every group and item, with the shrink order in §5.7                                                                                                                        |
| `diffScenes(previous, next)`                                                               | `persisting`, `entering`, `leaving`, in stagger order                                                                                                                                 |
| `getBarMetrics(...)`                                                                       | `getFloatingNavMetrics` moves here: height, bottom offset, radius, the clearance a page leaves below its content                                                                      |
| `getBadgeLabel(count, max)`                                                                | `99+`, and the spoken form                                                                                                                                                            |

## 5. Primitives and behaviours

```text
BottomNav                     the plane: leading, centre and trailing clusters
├── BottomNavAccessory        optional strip above the bar
├── BottomNavGroup            a capsule; one item makes a circle
│   ├── BottomNavTabs         tabs with the sliding selection
│   │   └── BottomNavItem | BottomNavLink      icon, label, badge
│   └── BottomNavAction       a command: icon, optional label, badge, prominent
├── BottomNavSearch           a circle that opens into a field
└── BottomNavSpacer           pushes clusters apart
```

`BottomNav` gains `variant` (`floating` default, `docked`), `labels` (`active` default, `always`, `never`) and `minimize` (`never` default, `scroll`). With only tabs as children it renders what it renders today, so current uses don't change.

### 5.1 Modes

One machine, one mode at a time:

| Mode        | Shows                                                                                                | Enter                                                             | Leave                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| `expanded`  | The scene as declared                                                                                | Default                                                           |                                                                    |
| `minimized` | Tabs collapse to the current tab's circle; the accessory folds in beside it; actions and search stay | Scrolling down past the threshold, with `minimize="scroll"`       | Scrolling up, reaching the top, tapping the circle, a route change |
| `search`    | The field takes the row; tabs collapse to one circle that takes you back                             | Tapping search, or the shell's search shortcut                    | Cancel, Escape, Android back, submitting, the collapsed circle     |
| `claimed`   | Nothing of ours: another bar holds the bottom                                                        | An Editor or Chat Input claims it; a `swap` panel covers the page | The claim is released                                              |
| `hidden`    | Nothing                                                                                              | A scene with `hidden`, the keyboard opening outside search        | The reverse                                                        |

A page scene that replaces the tabs (a detail page, selection, a checkout step) isn't a mode. It is another scene in `expanded`.

### 5.2 Tabs

- Three to five. One tab renders no tab cluster. More than five folds into More.
- `labels="active"` is today's `BottomNav`: the current tab opens its name. `always` is icon over label for dense products. `never` is icons with a long-press label.
- Tapping the current tab calls `onReselect`, which the shell answers by scrolling the page to the top.
- Badges: a count or a dot on the icon's corner, entering with the pop spring. The App Shell's bar finally draws `badge` from the nav model.
- A finger dragged along the tabs moves the highlight and picks on release (native has this; web gets it for touch pointers).
- Disabled tabs are skipped by the drag and announced as disabled.

### 5.3 Search

- Closed: a circle of its own at the trailing edge, apart from the tabs.
- Opening: the circle's rect grows into the field along the row while the tab cluster collapses to one circle at the leading edge. Focus moves to the field. The keyboard lifts the whole bar.
- The field is `InputSearch`'s field inside the capsule, with clear and its own `role="search"`. Results are the page's business: `onQueryChange`, `onSubmit`, and the scene decides what the content shows.
- A scene can start in search (a Search tab's own page) and can drop search entirely.
- Without room for both (320pt wide, five tabs), search moves into More.

### 5.4 Page actions

The stills on the card are this: a page swaps the tabs for what it needs.

- A scene lists `leading`, `center` and `trailing` clusters of `BottomNavAction`s or custom content.
- The shell maps what pages already declare. `AppShellHeaderActions primaryAction` becomes the trailing prominent action in the bar, and the separate FAB and its positioning code go away. Other header actions stay in the header's More menu.
- Selection: an `inverted` scene with the count and the bulk actions, as `Toolbar variant="inverted"`.
- A flow (checkout, onboarding): back at the leading edge, one prominent Continue, no tabs.
- A symbol and a text button never share a capsule; a text button gets its own. One prominent action per bar.

### 5.5 Accessory

A strip above the bar for something true across pages: a mini player, an upload, a call, offline. It is as wide as the bar, concentric with it, and folds into the minimized row. Checkout buttons and other page actions don't belong in it. Height changes animate and report to the clearance so content never sits under it.

### 5.6 Menus, More and what springs out

- A `BottomNavAction` with a menu opens it from its own rect, upward, with the transform origin on the control.
- **More** is the last tab when items overflow. It opens a bottom Drawer that grows from the tab and holds the whole sidebar (workspace switcher, every group, the account), so nothing is unreachable on a phone. Rows already shown as tabs are left out of its list.
- With every destination in the tabs and no switcher or account to show, there is no More.

### 5.7 When it doesn't fit

`layoutBar` shrinks in this order, and the order is tested: labels close on inactive tabs, then on the active one; clusters tighten to the minimum gap; action labels drop to icons; trailing actions past the second fold into a `⋯` menu; search folds into More; tabs collapse to the current tab's circle. Nothing ever goes below a 44pt target or clips.

## 6. Motion

Springs come from the motion tokens, so `--motion-scale` and a project's speed retime everything.

| Moment                       | What moves                                                                                                                                                                                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tab change                   | The selection pill travels on the selection springs, leading edge stiff, trailing edge soft (as Fluid Hover). The label opens on the soft spring. The icon pops                                                                                                                                      |
| Scene change                 | Persisting items travel to their new rects on rect springs. Capsules resize as Morph Island does: width first, height after, keeping volume. Leaving items fade and scale to 0.9 in the feedback time. Entering items scale from 0.8 and fade in, 40ms apart, after the capsules are most of the way |
| A group splitting or merging | One capsule's rect becomes two, or two become one; never a cross-fade of whole bars                                                                                                                                                                                                                  |
| Search                       | The circle's rect is the field's first frame. Tabs collapse on the same spring, so the two read as one move                                                                                                                                                                                          |
| Minimize                     | A discrete spring fired at the threshold, interruptible mid-flight. Not scroll-linked: a half-collapsed bar is neither state                                                                                                                                                                         |
| Press                        | The capsule squashes to 0.96, the icon to 0.85, released on the pop spring                                                                                                                                                                                                                           |
| Menu and More                | Grow from the control's rect; close back into it                                                                                                                                                                                                                                                     |
| Keyboard                     | The bar rides the keyboard's own curve (`react-native-keyboard-controller` on native, `visualViewport` on web)                                                                                                                                                                                       |

Interruptions bend the motion and never restart it: springs keep their velocity when the target changes. Haptics on native: a tick on tab change, a notch at minimize and at search open, through `useFeedback`. Sounds stay off unless the project turned them on.

Web runs the springs on rAF over `spring-model`, writing transforms and, for capsule sizes, width and height on an element with `contain: layout`, as Morph Island does. Native steps them as worklets on the UI thread. No new dependency on either side; client bundle cost is the model, about the size of `morph-island-model`.

## 7. Platforms

|                 | iOS                                                                                              | Android                                                      | Mobile web                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Bottom inset    | Home indicator; the bar sits `max(inset - gap, gap)` from the edge                               | Gesture bar or three-button nav, edge to edge                | `env(safe-area-inset-bottom)`; needs `viewport-fit=cover`, which the docs and `init` set |
| Keyboard        | The bar rides it in search, hides otherwise                                                      | The same, with `adjustResize` handled by keyboard-controller | `visualViewport`; `interactive-widget=resizes-content` where supported                   |
| Back            | Edge swipe is the navigator's                                                                    | System back closes search, then More, then leaves the page   | Escape and browser back close search and More before navigating                          |
| Gestures        | A vertical drag starting on the bar goes to the system (home), a horizontal one to the tabs      | The same; predictive back isn't blocked                      | The same; touch pointers only for the drag                                               |
| Press           | Squash and haptic                                                                                | Squash and haptic, no ripple, so it matches                  | Squash                                                                                   |
| Large text      | The row grows with Dynamic Type up to a cap, then labels drop to `never` with a long-press label | Font scale, the same                                         | Follows `rem`                                                                            |
| Width           | Phone widths of the shell, including iPad Split View and Slide Over                              | The same, and foldables when folded                          | The shell's own width under 768px, so a narrow desktop window gets it too                |
| Landscape phone | Compact height, `labels="never"`, side insets respected                                          | The same                                                     | The same                                                                                 |

The look is the same on all three: `surface-3` with its shadow, opaque, capsule radius, with the page fading under it. Docked is a full-width bar on the main column's colour with a top hairline.

## 8. Accessibility

- The bar is a `nav` landmark with a name (`"Main"` by default). Page-action scenes are a `toolbar`. Search is a `search` landmark.
- Tabs that navigate are links with `aria-current="page"`. Tabs that switch a view in place keep the tab role on native and `aria-pressed` on web.
- A closed label is still the control's name. A badge is part of it: "Inbox, 3 unread".
- Scene changes don't steal focus. If the focused control leaves, focus goes to the control that took its place, else to the bar's first control.
- Mode changes are announced politely: "Search", "Tabs".
- Targets are 44pt with `hitSlop` where the drawing is smaller (WCAG 2.5.8).
- The content gets `scroll-padding-bottom` equal to the clearance, so a focused field is never under the bar (WCAG 2.4.11).
- F6 and the skip link include the bar as a region. Arrow keys move along a cluster; Tab moves between clusters.
- Reduce Motion: no travel, no squash, no stagger. Selection and scenes cross-fade; minimize is off.
- `prefers-contrast: more`: a border on every capsule, the current tab on `foreground` with inverted ink.
- RTL: clusters, the selection's stretch direction and the search growth mirror.
- Nothing depends on a drag: every drag has a tap (WCAG 2.5.7).

## 9. App styles it has to carry

Each is an example on the docs page and a recipe in the skill. The first five are also what the App Shell blocks use.

| Product               | Scene                                                                |
| --------------------- | -------------------------------------------------------------------- |
| SaaS, dashboard       | Three to five tabs, More for the rest                                |
| Content, catalogue    | Tabs with search split off                                           |
| Social, tasks, notes  | Tabs with one prominent create action                                |
| Commerce product page | Search leading; a quantity stepper and the bag trailing (still 1)    |
| Reader, detail page   | Contents leading; like, share, add in one trailing capsule (still 2) |
| Media                 | Tabs, a mini player accessory, `minimize="scroll"`                   |
| Chat, assistant       | The Chat Input claims the bottom; tabs return when it lets go        |
| Editor                | The formatting bar claims the bottom, as on native today             |
| Lists with selection  | An inverted scene with the count and bulk actions                    |
| Checkout, onboarding  | Back and one prominent Continue; no tabs                             |
| Map, full-bleed media | Floating clusters over the content, no fade band                     |
| Dense, enterprise     | `variant="docked"`, `labels="always"`                                |

## 10. Scenarios beyond the main one

**States**

- Navigation still loading: skeleton circles of the final size, in the final capsule. No layout shift when the tabs arrive.
- Tabs change at runtime (role, plan, feature flag): items enter and leave by id; the selection stays on the same id or falls back to the first tab.
- Counts change: the badge pops; from 0 it enters, to 0 it leaves.
- Offline, sync, upload: an accessory, with its error state and a retry action in it.
- A scene's action is `disabled` or `pending` (a spinner in place of its icon, same size).
- An empty scene: the host hides and the clearance goes to the safe area.

**Navigation**

- A deep page under a tab keeps the tab lit through `match.prefixes`.
- A page under More lights More and names the page in the header.
- A page that isn't in the navigation at all keeps the last tab.
- Tapping the current tab scrolls to the top; at the top it calls `onReselect` for the app (pop to the root).
- Route change while minimized, in search or with More open: back to `expanded`, More closes, search closes unless the next scene starts in search.
- Back and forward in the browser restore the scene, not the mode.

**Layout**

- 320pt wide with five tabs and search; 430pt; landscape; the 767 to 768px crossing (the bar leaves, the sidebar arrives, no double navigation in between).
- Very long labels truncate inside the open tab, never widening the bar past the screen.
- Short pages and pages that don't scroll never minimize. Rubber-band overscroll and pull to refresh don't trigger it.
- Nested scrollers: only `AppShellContent` drives minimize. A page that takes over scrolling passes its scroller.
- Rotation and split-view resize re-run `layoutBar` without replaying enter animations.
- Drawers, sheets and dialogs sit above the bar with their scrim over it. A `swap` panel claims the bottom and brings its own back control. A panel `drawer` leaves the bar under the scrim.
- Toasts stack above the bar's clearance, including the accessory.
- The keyboard: hidden bar, except in search and when a scene sets `keyboard="ride"`.
- Print: hidden.

**Web specifics**

- Server render and first paint: the bar is shown by container query, the current tab is styled by `aria-current` before the selection pill is measured, so there is no flash and no shift at hydration.
- iOS Safari's collapsing toolbar: the shell is `dvh`-sized, so the bar stays on the visible edge.
- An installed PWA and an in-app browser, where the safe area differs.
- Electron and Tauri mobile: the same tree, the window's insets.

**Failure**

- A scene declared outside an `AppShell`: `BottomNav` still renders in place as a standalone bar.
- Two declarations at the same depth: the later one wins, and development logs the ids.
- Duplicate ids in a scene: a development error, since the morph depends on them.
- A project that never marked a tab: the automatic tabs from §4.3, so the default is useful with no changes.

## 11. App Shell changes

- **Default.** `AppShell` gains `mobileNav`: `"bottom"` (default) or `"sidebar"`. With `bottom`, the phone header drops the sidebar toggle and the sidebar is reached through More. `"sidebar"` is today's behaviour, with `mobileSidebar` unchanged.
- **Host.** `AppShell` renders the host on phones and provides the claim slot on web.
- **Primary action.** Joins the bar (§5.4). `.cn-app-shell-fab` and its `:has()` rule, `hasFab`, `hasBottomNav` and `bottomNavOverlap` are replaced by the one clearance from `getBarMetrics`.
- **Native.** `variant="flat"` stays as an alias of `docked`. `capsule` stays. `nativeTabs` stays and leaves the options (§12.3).
- **Options.** `bottomNav` defaults to on. `bottomNavStyle` becomes `floating` (default) and `docked`; `glass` goes. `mobileNav` joins the phone section. This touches `registry/fabricator/app-shell-options.ts`, `/app-shell` and `/create` on the site, `build-instructions.ts`, the generated `app-shell-layout.tsx`, and `demos/react-native/src/shell-options-model.ts`.
- **Blocks.** `app-shell-01` to `-05` on web and native move to the new default; `-05` shows search and a page scene.
- **Skill.** `skills/fabricator/app-shell.md` (structure, the "what breaks it" row about `AppNavBottomBar` placement, the phones paragraph), `recipes/app-shell.md`, `components.md`, `platforms.md`, `probe.js`, the wireframe element in `packages/html`.
- **Docs.** The Bottom Nav page with every primitive and the examples from §9, the two App Shell pages, `react-native-differences`, `DESIGN.md`, `docs/STYLES.md`, `docs/PLATFORMS.md`, and a section in `changelog/unreleased.mdx` that names the default change as breaking.

Existing exports and props all keep working. What changes for a project that updates: phones show tabs and More where they showed a sidebar toggle, the FAB moves into the bar, and the App Shell's web bar goes from flat to floating. `mobileNav="sidebar"` and `variant="docked"` give the old behaviour back.

## 12. Decisions

1. **What More opens.** Pick: a bottom Drawer holding the whole sidebar, growing from the tab, since it is in thumb reach and keeps the switcher and account reachable. Alternative: the existing `reveal` sidebar, which keeps one code path and puts the content at the top of the screen.
2. **Default look in the shell.** Pick: `floating` with `labels="active"`, since it is the look that already exists in `BottomNav` and the one that morphs. Alternative: `docked` with `labels="always"`, which is safer for dense products and reads as generic.
3. **The iOS system tab bar.** Pick: keep the `nativeTabs` prop, remove `glass` from the options and from the native demo's default, since a project can still wire it and we stop presenting a look only one platform has. Alternative: remove the prop, which breaks the demo's path for little gain.
4. **Minimize on scroll.** Pick: off by default, since short and mixed pages make it restless and it costs a relayout per trigger. Alternative: on for the floating variant, closer to iOS 26.
5. **Automatic tabs.** Pick: the first four top-level items with icons when nothing is marked `mobile: "tab"`, so the new default works untouched. Alternative: no tabs until marked, which leaves a phone with only More.
6. **Old placement.** Pick: `AppNavBottomBar` inside `AppShellMain` keeps working as a declaration, with the root layout as the documented place. Alternative: require the move, which is cleaner and breaks every generated layout.
7. **Component name for page scenes.** Pick: `AppShellBottomBar` with `useAppShellBottomBar`, matching the existing "bottom bar" claim. Alternative: `AppShellBottomNavScene`.

## 13. Order of work

One run, tests first for the model and behaviour, styling after. Progress goes on the card at each step.

1. **Baseline.** Screenshots of the three bars at 390 on web, an iOS simulator and an Android emulator, light and dark. Perf numbers from `__tests__/perf/app-shell.perf.mjs` with a bar mounted.
2. **Model.** `bottom-nav-model` with tests for every function in §4.3, the shrink order, the mode machine and the scenarios in §10 that are pure (automatic tabs, active tab, minimize intent, diff).
3. **Web primitives.** Groups, actions, badge, search, accessory, variants and labels in `bottom-nav`, with component tests for the markup contract and focus.
4. **Native primitives.** The same exports and props; springs as worklets; haptics; keyboard.
5. **Host and scenes.** The host in `AppShell` on both platforms, declarations, the claim slot on web, the clearance replacing the FAB code.
6. **Default.** `mobileNav`, More, automatic tabs, header changes, options, generated layout, CLI instructions.
7. **Behaviours.** Scene morph, search, minimize, menus from the control.
8. **Everything around it.** Blocks, examples, docs, skill, wireframes, changelog, `differences.ts`, `registry:build`.
9. **Check.** §14.

## 14. Done when

- `bun run check`, `bun run test` and `bun run demo check` pass; `registry:build` is clean.
- The same scene is compared side by side on web at 390, iOS and Android, in light and dark: same sizes, radii, gaps and order, within a point.
- Every row of §9 runs as an example on web and in the native demo.
- Every scenario in §10 is covered by a test or was checked by hand, with the ones only checked by hand named.
- Keyboard only, VoiceOver on iOS, TalkBack on Android, axe clean on the touched pages.
- Reduce Motion, increased contrast, RTL and the largest text size were each looked at.
- Scene change, search and minimize hold the frame rate in a production build on a mid-range Android phone or emulator profile, and the web perf fixture shows no restyle outside the bar during a morph.
- The docs, the skill and the changelog say what changed, with before and after screenshots on the card.

## 15. Risks

- **Width animation is layout.** Capsules resize by width. Confined with `contain`, as Morph Island, and measured in the perf fixture; if it costs frames on Android web, fall back to a scaled background with counter-scaled content.
- **Declarations through a store on native.** Elements held in the host's state re-render with the host, so scenes must be memoized by the caller or the host diffed by id. The model's diff is the guard.
- **The default changes what existing phones show.** Accepted on 0.x; one prop restores it and the changelog says so.
- **Keyboard and safe areas on mobile web** differ by browser. `visualViewport` covers Safari and Chrome; in-app browsers get the plain fallback of hiding the bar while a field has focus.
- **Simulators.** Two agent simulators at most, and this needs iOS and Android together, so native checks are planned as one sitting.
- **iOS 26 behaviours quoted from memory** (§3). Read the current SDK docs before fixing thresholds.

---

## As built

Built on 2026-12-14 with every pick in §12. Where the result differs from the sections above:

- **Page scenes.** `AppShellBottomBar` declares a page's scene, and the shell's host draws the newest one over the tabs. There is no `useAppShellBottomBar` hook and no web claim consumer: the Editor's keyboard bar keeps the native claim it already had, and the host hides while a claim holds.
- **Fit.** When the bar runs short of room, `getBottomNavFit` only collapses the tabs to the current one. Search isn't folded into More.
- **More.** The drawer holds the whole sidebar, every row, not only the places the tabs leave out.
- **Morph.** Clusters arrive and leave (scale and fade, a spring layout move for the ones that stay). An item doesn't morph by id from one cluster into another.
- **Search.** Browser back doesn't close an open search; Escape and the close button do, and focus returns to the trigger.
- **Accessory.** The minimized move is a FLIP translate on web.
- **Native layout.** `getFloatingNavMetrics`, `getFabBottom` and `getFabClearance` are replaced by `getBottomBarFrame`. Native `useBottomNavScroll` returns an `onScroll` to pass to the list, where the web watches the scroller itself (a documented difference).
- **`capsule`.** Deprecated and ignored, not kept as a material slot. Native `variant` is deprecated too and ignored, `flat` included.
- **Options.** `mobileNav` isn't a separate option: the layouts derive it from `bottomNav` (`"sidebar"` when off), and `mobileSidebar` follows (`"drawer"` with the bar, `"reveal"` without).
- **Native demo.** The glass and `nativeTabs` path is removed from `app.tsx`. `src/shell/native-bottom-nav.tsx` and `src/shell/glass.ts` are deleted, with the `react-native-bottom-tabs` and `expo-glass-effect` dependencies.
- **Blocks.** `app-shell-01`, `-02`, `-03` and `-05` place `AppNavBottomBar` on web and native; `-02` gained icons on its two top-level items so it has tabs. `-04` is a desktop window whose nav has no icons, so it keeps the header toggle. `-05` adds search and a selection scene (Done, Mark as read, Archive). A scene declared inside a swap panel doesn't show: the web bar slides away while a swap panel covers the page, and React Native opens the swap panel as a modal sheet, so the selection lives on the list.
- **Native, found in the simulator.** An open search rises only by as much as the keyboard covers, measured from where the bar sits (`useKeyboardLift`), so a bar mid-screen stays put; `KeyboardStickyView` lifted it by the keyboard's full height. An open search stretches to its container, minimized moves the accessory inline between the folded tab and the rest, and the More drawer has a set height (85% of the window) so the sidebar's rows have room to scroll.
- **Skill.** `probe.js` no longer requires the bottom nav inside `AppShellMain`, since the shell draws the bar; it flags a second bar instead.
- **No docked variant.** The docked bar was built and then removed (2026-12-14): it didn't read as the same component. `variant` is gone from `BottomNav`, `AppShellBottomNav`, `AppShellBottomBar` and `AppNavBottomBar`, and `bottomNavStyle` from the App Shell options. `labels="always"` still sets every name under its icon on the floating bar.
- **Sizing.** Items and actions are 40px (`--density-40`) around the 18px icon (`--density-icon-18`, its density stroke), the capsule inset is 4px so a capsule stands 48px, names use the label type and action text the action type, as Button and Tabs do. Native keeps 44pt touch through `getTouchSlop`.
- **Motion pass.** Clusters arrive and leave from 90%, native exits on the exit curve, badges pop from half size and again on a new count (native too), the search close button opens by width, and Reduce Motion keeps the fades.
- **Composition.** A wrapper of a part declares it with a static `bottomNavPart`, and `useBottomNav()` returns `labels` as well as `mode` and `expand`.
- **Docs.** Bottom Nav moved from Layout to Advanced, with a reference page per part under `/docs/advanced/bottom-nav/` (tabs, search, actions, accessory, minimize, scenes, custom parts) and a scenes example on web and native.
- **Shape.** The bar draws no pills: corners follow the look's shape (`--bottom-nav-radius`, the control corner worked out for 40px controls, and the capsule's corner that plus its inset), so Squircle draws superellipses, Rounded rounded corners and Pill exact capsules. Native scales `--radius-control` by `--density-40 / --density-36` with `corner-curve`. Badges stay round. Both scale that corner by 1.3 for a softer floating bar; the web caps it at half the item with `min()`, native leaves it to the view's own radius limit.
- **Accessory morph.** Minimized, the accessory stays in the column and moves on its margins (start: folded capsule plus gap; end: measured from the trailing clusters' layout offsets; bottom: minus the capsule plus gap), so its frame reshapes and its content reflows instead of a translate. Web transitions the margin longhands with per-property delays (lanes in `--bottom-nav-across-delay` and `--bottom-nav-down-delay`, since the motion test bans literal times). Native drives the side margins from a Reanimated spring and drops on `translateY`, keeping the bar's height: any change to the nav's height, even one at the end, makes the row's clusters run their `LinearTransition` (they dipped 20 to 60pt in recordings), so the minimized bar keeps an empty line that passes presses through (`pointerEvents="box-none"`). It narrows a beat (the feedback exit time, 100ms at normal speed: `--bottom-nav-beat`, `useAccessoryBeat`) before it drops and lifts a beat before it widens; the tabs hold their fold for that beat on the way back (web `data-unfolding` for one commit, native `useHeldFold`). The row passes presses through to it. Non-current tabs fold from a 40px `max-width`, not 192px, so the fold keeps pace.
- **Badges.** Overlap the icon 6px across and 8px down. Web cuts a 2px gap out of the icon with a radial `mask-image` around the badge's near cap (independent of the badge's width); native draws a 2pt ring in the colour under it (surface, highlight wash or primary), inside a wide anchor so counts aren't clipped to the icon's width. The name starts 4px past a count: web through an invisible copy of the count in the label, native from the badge's measured width.
- **Icons only.** `labels="never"`, with `bottom-nav-icons` as its example.
- **Search over the accessory.** Search fades the accessory in place (web keys its margins on `data-minimized`, the prop, not the mode; native keeps it mounted and fades it), so the bar's height never changes with search. The minimized end offset is measured only at rest: never while search is open, and on web not while a trailing cluster still has a layout transition running; it is measured again on `transitionend` and on resize. Measuring a closing field squeezed the accessory to 16px.
- **Every name.** `labels="always"` sets `--bottom-nav-item` to 48px on the nav, so the bar stands 56px and search, actions, the accessory and the corners follow; tabs get 4px between icon and name, 8px sides and a 72px minimum. Native passes `data-labels` to every capsule and control and reads `--density-48` for touch slop and the accessory's drop.
