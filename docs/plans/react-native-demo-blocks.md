# React Native demo: Blocks

Status: in progress. Since 2026-12-29 the ported blocks are registry items: they moved from `demos/react-native/src/blocks/` to `apps/web/registry/native/blocks/`, `fabcli add <block>` installs them in an Expo app, and the demo runs those files. What follows describes the first version, where they were demo code; [the native registry's README](../../apps/web/registry/native/README.md#blocks) has the current rules. Left to port: `onboarding-01`, `board-01`, `agent-01`, `copilot-01`, `studio-01`, `resource-timeline-01` and `saas-01`.

## Goal and scope

Give the React Native demo (`demos/react-native`) a **Blocks** menu with all 14 Fabricator screen blocks. Opening one runs it full screen, as if the demo were that app: its own App Shell, navigation, sheets, toasts and sample data. Each block is designed for iPhone and Android phones, and gets its own iPad layout, close to the web block at the same width.

- **In:** the 14 screen blocks the site's gallery lists (`fabricatorBlocks` in `apps/web/registry/fabricator/blocks.ts`): `sign-in-01`, `sign-up-01`, `forgot-password-01`, `finance-01`, `assistant-01`, `messenger-01`, `mail-01`, `board-01`, `automation-01`, `calendar-app-01`, `settings-01`, `members-01`, `billing-01`, `onboarding-01`. Also in scope: a Blocks menu, a full-screen block viewer, and screen-check coverage on iOS and Android.
- **Out:** publishing these as native registry items. They stay demo code, so their dated entries in `registry/native/parity-exceptions.json` and the React Native differences guide don't change, and nothing in `apps/web/registry/native/` changes. The older blocks (`login-*`, `signup-*`, `sidebar-*`, `app-shell-*`) stay out of the menu.

## Decisions

| Decision                     | Choice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | State                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Which blocks                 | All 14 Fabricator screen blocks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Settled (user)                   |
| Where they live              | The registry, since 2026-12-29; the demo runs them                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Settled (user)                   |
| What the menu lists          | Fabricator screen blocks only, in the site gallery's order and categories                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Settled (user)                   |
| How to leave a block         | A floating, draggable bubble whose menu has Back to Blocks, Light/Dark and Restart block                                                                                                                                                                                                                                                                                                                                                                                                                                     | Settled (user)                   |
| iPad                         | Its own design per block, close to the web block at the same width                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Settled (user)                   |
| Devices a block must pass on | iPhone, iPad and an Android phone                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Settled (user)                   |
| What "the iPad design" is    | The web block's layout at the iPad's width. The App Shell's sizes decide it (`getShellSize`: tablet from 768pt, desktop from 1024pt), so an 11" iPad in portrait (820pt) gets the tablet layout and in landscape (1180pt) the desktop one. Split View under 768pt gets the phone layout. The Relay iPad is a 13" (1032pt portrait, 1376pt landscape: desktop both ways), so it is compared with the web at those widths, and the tablet layout is checked on the Android emulator at a lowered display density (853dp wide). | Default, from the iPad choice    |
| Android hardware             | Phones, on the local `Pixel_10_Pro` emulator. Android tablets get the same tablet and desktop layouts but are not checked.                                                                                                                                                                                                                                                                                                                                                                                                   | Default, from the devices choice |
| Menu placement               | A bottom tab, **Blocks**, between Components and Icons; a sidebar row on iPad                                                                                                                                                                                                                                                                                                                                                                                                                                                | Default                          |
| New native dependencies      | None. Sharing uses React Native's `Share`, copying uses `expo-clipboard` (already installed), and pictures and files come from sample sheets                                                                                                                                                                                                                                                                                                                                                                                 | Default                          |

## What exists today

Observed on 2026-12-18 at `4d1421a7`, with the working tree as it stood:

- The demo had block screens until `50469013` (2026-11-10, "Remove … mobile block screens"). That change deleted the `NATIVE_BLOCKS` index and the `BlockList` / `BlockScreen` screens. Since then `fabricator-ui://blocks/...` goes to `/` (`demos/react-native/src/components/component-model.ts`, asserted in `explorer-routing.test.ts`).
- `bun run native:parity` shows 32 of 46 blocks on native and 14 deferred: exactly the 14 above.
- Every component the 14 blocks depend on has a native version (checked against `registry/native/{ui,components,lib,hooks}`), except `canvas-layout` and `keyboard`, which only `automation-01` uses.
- The web blocks split into logic (`lib/`, `hooks/`, about 13.8k lines in all) and UI (`components/`, `page.tsx`, about 30k lines). The logic is nearly all platform-neutral and uses shared models in `registry/fabricator/shared/lib/` (`canvas-model`, `kanban-model`, `property-model`, `event-calendar-model`).
- **The web blocks already change layout with width.**
  - Most use `AppShellPanel` for a side panel: assistant, messenger, mail, automation, calendar-app and members.
  - Some use container-query grids: finance (`@lg:grid-cols-3`, `@2xl:grid-cols-12`) and billing (`@2xl`, `@3xl`, `@4xl`).
  - Some show parts only from a width: calendar-app, billing and finance (`xl:`), and onboarding (`md:block` for its preview).
  - All the app blocks have a `Sidebar` with `AppNav`.

  The native `AppShell` uses the same breakpoints (`SHELL_BREAKPOINTS` in `app-shell-model.ts`) and exposes the current size through `useAppShell()`.

- **Web-only code in block logic that would break on native.** React Native defines `window` as the global object (`react-native/Libraries/Core/setUpGlobals.js`), so `window.setTimeout` works, but:
  - `window.location` is undefined, which crashes `settings-01/lib/settings-api.ts` and `billing-01/hooks/use-billing-view.ts`.
  - `navigator.onLine` is undefined, so `settings-api.ts` and `messenger-01/hooks/use-messenger.ts` would treat the app as offline.
  - `URL.createObjectURL` and `document.createElement` are used by `use-messenger.ts` (attachments) and `assistant-01/lib/assistant-download.ts`.
  - `navigator.clipboard` is used by `use-assistant-copy.ts`.
  - `mail-01/hooks/use-mail-shortcuts.ts` handles keyboard shortcuts only.
- Four logic files import `@fabricator-ui/icons/brands`, the web icons. All 18 brand icons they name exist in `@fabricator-ui/icons-react-native/brands`, which also exports `BrandIconComponent`.
- The site gallery's order, categories and one-line summaries live in `apps/web/app/(app)/blocks/_lib/blocks.ts`, which has no imports. Seven site files import from it.
- The demo already replaces its whole shell with one full-screen view: `EditorNativeSpike` in `src/app.tsx` (`isSpikeOpen`). The block viewer follows the same pattern.
- Metro resolves `@/registry/fabricator/*` to source and `@/registry/native/*` to the compiled registry. It has no mapping for `@/registry/bases/__base__/*`, the import path the shared block logic uses. `tsconfig.json` maps only that path's `ui`, `lib` and `hooks`.
- **The screen check is iOS-only.**
  - `scripts/check-screens.mjs` drives simulators with `xcrun simctl`, opens `fabricator-ui://screen-check?report=http://localhost:<port>`, and the app posts its reports to that local server.
  - `screen-check-report.mjs` parses the iOS device log.
  - The Android app registers the same `fabricator-ui` scheme (`android/app/src/main/AndroidManifest.xml`, package `app.fabricator_ui.mobile`).
  - `adb` is at `~/Library/Android/sdk/platform-tools/adb`, and the `Pixel_10_Pro` emulator is set up.
  - Relay drives iOS simulators only, so Android runs on the local emulator.
- `docs/PLATFORMS.md`: "Never write a colour or size by hand in `demos/react-native`." Demo blocks use tokens and the library's classes only.

## Expected behavior

### Blocks menu

- On a phone, a bottom tab, **Blocks**, between Components and Icons, opens `/blocks`. On iPad, it is a row in the sidebar's pages next to Components and Icons.
- The page has the title "Blocks", one line ("Fabricator's screen blocks, each running as its own app") and the gallery's sections in its order:
  1. Dashboards
  2. Chat
  3. Email
  4. Calendar
  5. Projects
  6. Automation
  7. Settings and team
  8. Onboarding
  9. Authentication
- Each block is one row: its category icon, its title and the gallery's one-line summary. A section with no blocks isn't shown.
- On iPad the rows form a grid of cards, as the Components overview's group cards do.
- Tapping a row opens the block (below).

### Running a block

- The block replaces the demo's shell. Its first screen fills the display, with the status bar matching the theme. Its own sidebar, header, bottom bar, panels, sheets and toasts work as the web block's do at the same width.
- The block's sample data starts fresh on every open. Actions that would reach a server (Send, Approve, Invite, Save) behave as the web block's sample does, with the same toasts and Undo.
- **The bubble.** A 44pt circle sits at the trailing edge above the block's bottom bar, at half opacity while idle. Dragging moves it, and it snaps to the nearest side, staying out of the safe areas. On rotation it keeps its side and its relative height. Tapping it opens a small menu:
  - **Back to Blocks** returns to the Blocks menu, scrolled where you left it.
  - **Light / Dark** switches the theme in place, and the block keeps its state.
  - **Restart block** remounts the block with fresh data.
- **Rotation and resizing.** Rotating an iPad, or resizing it in Split View or Stage Manager, switches between the phone, tablet and desktop layouts without losing state (the open thread, a draft, the selected ticket).
- **Android back.** The block's own back handling wins (a thread goes back to its list, and a sheet closes). At the block's first screen, back returns to the Blocks menu.
- **Deep links.**
  - `fabricator-ui://blocks` opens the menu.
  - `fabricator-ui://blocks/<name>` opens that block.
  - An unknown name opens the menu.
- **Failure.** If a block throws, the screen boundary shows its error and the bubble stays, so Back to Blocks still works.

### Each block

The phone layout matches the web block at 390px. The iPad layouts match it at 820px (tablet) and 1180px (desktop) in content, order and flows. Measure the web block at those widths before building, and treat the iPad column below as the expected starting point.

| Block                | Phone (390)                                                                                                                                           | iPad: tablet 820, desktop 1180                                                                                                | Reused logic                                                                                                                          | Native replacements                                                                                                           | Web UI lines |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `sign-in-01`         | One column: mark, email, password with show toggle, Google and Apple (last used marked), in-form error, link to sign up                               | The same 384pt column, centered on `surface-0`                                                                                | `sign-in-form-model`                                                                                                                  | None                                                                                                                          | 608          |
| `sign-up-01`         | Name, work email, password rules that update as you type, providers, then the check-your-email screen with resend                                     | The same, centered                                                                                                            | `sign-up-form-model`, `use-sign-up-resend`                                                                                            | None                                                                                                                          | 834          |
| `forgot-password-01` | Email, then the six-digit code that submits itself, then a new password, then back to sign in                                                         | The same, centered                                                                                                            | `forgot-password-model`, `use-reset-resend`                                                                                           | None                                                                                                                          | 897          |
| `finance-01`         | KPI row, cash line with the accounts, payments to approve (Undo toast), spending, transactions                                                        | Sidebar shown; KPIs three across; on desktop the 12-column grid puts cash beside the accounts and the transactions as a table | `finance-model`, `finance-ledger`, `finance-data`                                                                                     | Brand icons from the native package                                                                                           | 1,512        |
| `messenger-01`       | Conversation list, then the conversation (transcript and composer), then details as a sheet; people list                                              | List and conversation side by side; on desktop the details panel beside them                                                  | `messenger-model`, `messenger-data`                                                                                                   | Demo `use-messenger`: online state is always true; attachments come from a sample-file sheet instead of `URL.createObjectURL` | 3,049        |
| `assistant-01`       | Chats in the sidebar (pin, search), then the transcript with steps and sources, the artifact panel as a sheet, and the composer with the model picker | Chats sidebar shown; the conversation centered; the artifact panel beside it on desktop, over it on tablet                    | `assistant-chat-model`, `assistant-replies`, `assistant-chats`, `assistant-artifact-model`, `assistant-models`, `use-assistant-chats` | Export through `Share`; copy through `expo-clipboard`                                                                         | 2,558        |
| `mail-01`            | Folders in the sidebar, then the thread list (filters, selection bar), then the thread with back, and compose as a sheet                              | Tablet: list and thread side by side. Desktop: folders, list and thread. Compose as a dialog                                  | `mail-model`, `mail-data`                                                                                                             | Keyboard shortcuts left out                                                                                                   | 3,834        |
| `calendar-app-01`    | Week strip and agenda, the event panel as a sheet, a new event with the Date Picker and Time Input                                                    | Sidebar with the mini month; week view; the event panel beside it on desktop                                                  | `calendar-app-model`, `calendar-app-events`, `use-calendar-app-now`                                                                   | None expected                                                                                                                 | 2,160        |
| `settings-01`        | Section index, then one page per section (general, look, region, notifications, access, data, danger zone)                                            | Sections in the sidebar, with the open section beside them                                                                    | `settings-model`, `settings-color-model`, `settings-format-model`, `settings-address-model`, `settings-data`                          | Demo `settings-api` without `window.location` or `navigator.onLine`; the workspace mark picked from sample marks              | 2,787        |
| `members-01`         | Seat strip, members as rows, a member's detail as a sheet, the invite dialog, role changes                                                            | Members as a table; a member's detail in the side panel                                                                       | `members-model`, `members-api`, `members-data`, `use-members`                                                                         | None expected                                                                                                                 | 3,375        |
| `billing-01`         | Plan, usage, next invoice, payment card, invoices; the plan picker; the invoice and card dialogs; the details sheet                                   | Cards in the web's grid (three across, then 12 columns); plan comparison side by side                                         | `billing-model`, `billing-card-model`, `billing-data`, `use-billing`                                                                  | Demo `use-billing-view` holds the plans view in state; an invoice opens in `Share`                                            | 3,518        |
| `onboarding-01`      | Steps (workspace, use, team, connect, invite, review, ready) with the preview below the form                                                          | The form beside the live preview                                                                                              | `onboarding-model`, `onboarding-data`, `use-onboarding`, `use-onboarding-sources`                                                     | The draft is kept in memory                                                                                                   | 2,018        |
| `board-01`           | Projects in the sidebar, saved views, the board one column at a time, a ticket as a sheet, the new-ticket form                                        | Projects sidebar shown; columns side by side; the ticket as a dialog                                                          | `board-model`, `board-data`, `use-board`, `use-board-now`                                                                             | The native Kanban, Properties and Record View parts                                                                           | 1,603        |
| `automation-01`      | The canvas of steps full screen, with the step library and the inspector as sheets                                                                    | The canvas with the library and the inspector as side panels                                                                  | `automation-model`, `automation-data`, `use-automation-run`                                                                           | Native `Canvas` without `canvas-layout`; keyboard hints left out                                                              | 1,376        |

Reuse is confirmed per file by the native-safety test below. A file that fails it gets a demo replacement, listed in the block's folder.

## Technical approach

**Folder.** Everything lives under `demos/react-native/src/blocks/`:

- `catalog.ts`: the menu's data, from `fabricatorBlocks` and the gallery helpers.
- `block-screens.ts`: block name → lazy `require` of its screen, so one broken block can't break the menu, and `PENDING_BLOCKS` for blocks not ported yet.
- `blocks-page.tsx`: the menu.
- `block-viewer.tsx`: the full-screen host, Toaster and back handling.
- `block-bubble.tsx`: the bubble and its menu; `bubble-model.ts`: its edge snapping, pure and tested.
- `README.md`: the porting guide every block follows.
- `<name>/`: one folder per block, mirroring the web block's file names (`<name>-screen.tsx`, `components/`, `hooks/` for demo replacements only).

Matching file names keep web-to-native comparison easy and make a later move into the registry mechanical.

**Layouts.**

- A block reads its layout from `useAppShell().size` (`phone`, `tablet`, `desktop`), never from the device type, so iPad Split View, Stage Manager and Android tablets follow the same rules.
- Where the web uses `AppShellPanel`, the native block uses the native `AppShellPanel`, which already moves between beside and over the content by size.
- Where the web uses a container-query grid, the native block lays out its columns from the content's measured width (`onLayout`), with the same thresholds as the web's `@lg`, `@2xl` and so on. It doesn't use the window width, because a sidebar takes part of it.
- Rotation keeps state because layout is derived from size. State lives above the layout switch, never inside one layout's tree.

**Shared logic, imported rather than copied.** Changes in `demos/react-native/metro.config.js` and `tsconfig.json`:

- `@/registry/bases/__base__/blocks/*` resolves to `apps/web/registry/fabricator/shared/blocks/*`.
- `@/registry/bases/__base__/lib/*` and `hooks/*` resolve to `registry/fabricator/shared/{lib,hooks}/*` in Metro too (`tsconfig` already maps them).
- `@fabricator-ui/icons/brands` resolves to `@fabricator-ui/icons-react-native/brands`.

`registry/fabricator/` is already a Metro watch folder, so edits to web logic reload the demo.

**Native-safety test.** A Vitest test in `demos/react-native/src/blocks/` walks the import graph of every shared module the demo blocks import. It fails on `window.location`, `history.`, `document.`, `navigator.`, `URL.createObjectURL`, `localStorage`, `sessionStorage`, `HashChangeEvent` and any `@/registry/bases/__base__/ui/` import. A web edit that would crash a demo block then fails `bun run demo check`, not a device.

**Gallery helpers.** Move the gallery's categories, order and summaries (`BLOCK_CATEGORIES`, `filterBlocks`, `orderBlocks`, `getBlockSummary` and their types) from `apps/web/app/(app)/blocks/_lib/blocks.ts` to `apps/web/lib/block-gallery.ts`. `_lib/blocks.ts` re-exports them and keeps its site-only parts (`getCliCommand`, package managers), so none of its seven importers change. Add the new file to Metro's `SHARED_LIB` and to `tsconfig` paths, as `@/lib/component-explorer` is.

**Navigation** (`nav-model.ts`, `nav.ts`, `components/component-model.ts`, `app.tsx`):

- `getMobilePages` adds `{ id: "blocks", label: "Blocks", href: "/blocks", mobile: "tab" }`, and `getMobileActiveId` selects it for `/blocks`.
- `getPathFromUrl` returns `/blocks` or `/blocks/<name>` for known names, `/blocks` otherwise. The existing test that asserts `/` changes with it.
- In `Shell`, `/blocks/<name>` sets the open block, and `BlockViewer` renders in place of the shell, as `EditorNativeSpike` does. `/blocks` renders `BlocksPage` in the tab.

**Viewer.**

- It renders `<ScreenBoundary key={restartKey}><Block /></ScreenBoundary>`, then a `Toaster` (the shell's isn't mounted), then the bubble in the portal's top layer. The theme toggle uses the demo's `ThemeProvider` (`src/theme.tsx`).
- The bubble drags with `react-native-gesture-handler` and Reanimated (both installed), springs to an edge, keeps its side on rotation and respects Reduce Motion.
- Android back: React Native calls the most recently added `BackHandler` listener first (`BackHandler.android.js` walks its list from the end), and a parent's effects run after its children's. So the viewer adds its listener before the block mounts, through a wrapper that mounts first, and the block's own listeners take precedence.

**Screen check on three platforms.**

- `scripts/check-screens.mjs` gains `--scope blocks` (and `all` includes blocks) and `--platform ios|android`.
- **iOS** keeps `simctl` and adds one more screen per block, through `fabricator-ui://blocks/<name>`.
- **Android:**
  - It finds a running emulator or boots `Pixel_10_Pro` through `adb`.
  - `adb reverse tcp:<port> tcp:<port>` lets the app reach the report server.
  - It opens the screen-check link with `adb shell am start -W -a android.intent.action.VIEW -d <link> app.fabricator_ui.mobile`.
  - It reads `adb logcat` for `ReactNativeJS` and `AndroidRuntime` errors through a new parser in `screen-check-report.mjs`, with tests beside the iOS one.
- The in-app part (`src/screen-check/`) is shared. It opens each block in turn and reports render and console errors as it does for components.
- `getAndroidEnvironment` (`scripts/android-environment.mjs`) supplies the SDK paths for `adb`.

**Execution constraints** (from this repo's experience):

- One sub-agent at a time.
- At most two agent simulators (an iPhone and an iPad).
- The Android emulator runs locally, outside Relay.
- If the shared Metro on 8081 is busy or runs with `CI=1`, run Metro on 8082 with a copied `.app`.
- Measure the web block at 390, 820 and 1180px before choosing a native layout rule.

```mermaid
flowchart LR
  Tab["Blocks tab /blocks"] --> Menu["BlocksPage<br/>catalog.ts ← fabricatorBlocks + lib/block-gallery"]
  Link["fabricator-ui://blocks/name"] --> Viewer
  Menu -->|tap| Viewer["BlockViewer<br/>replaces Shell"]
  Viewer --> Screen["src/blocks/name/name-screen.tsx<br/>layout from useAppShell().size"]
  Screen --> Logic["registry/fabricator/shared/blocks/name/lib<br/>shared with the website"]
  Viewer --> Bubble["Bubble: Back · Light/Dark · Restart"]
  Bubble -->|Back| Menu
```

## Implementation

A block is done when:

- On an iPhone and the Android emulator, it matches the web block at 390px in content, order and its main flows.
- On an iPad, portrait matches the web at 820px and landscape at 1180px, and rotating mid-flow keeps its state.
- It works in light and dark on all three.
- Android back goes inside the block first.
- Every control has an accessibility label (checked in the iOS simulator's accessibility tree).
- Nothing is a hand-written colour or size.
- Its demo replacements have Vitest coverage where they hold logic.
- `react-native:check --scope blocks` passes for it on iOS and on Android.

- [x] Move the gallery helpers to `apps/web/lib/block-gallery.ts`, re-exported from `_lib/blocks.ts`, with `blocks.test.ts` still passing. Check that `/blocks` on the site is unchanged.
  - `vitest run "app/(app)/blocks"`: 16 passed. The committed `_lib/blocks.ts` and the new one export the same 15 names, and their categories, filters, order, summaries and per-filter results are deep-equal for every gallery block, so the site's `/blocks` can't change.
- [x] Add the Metro and `tsconfig` aliases (`__base__/blocks`, `__base__/lib`, `__base__/hooks`, `@fabricator-ui/icons/brands`, `@/lib/block-gallery`).
- [x] Write the native-safety test, failing first against `settings-api.ts`, `use-billing-view.ts` and `use-messenger.ts`, then scoped to the modules the demo imports.
- [x] Write the routing tests first: the `/blocks` tab, the active tab, deep links for a known name, an unknown name and the bare `blocks`. Update `explorer-routing.test.ts`.
- [x] Add the Blocks tab and sidebar row, `catalog.ts`, `block-screens.ts` (with a `PENDING_BLOCKS` list) and `BlocksPage` with its sections, phone rows and iPad cards.
- [x] Build `BlockViewer` (it replaces the shell, mounts a Toaster, restarts by key, adds the Android back listener first) and `BlockBubble` (drag, edge snap, rotation, idle opacity, the menu, Reduce Motion).
- [x] Add a coverage test: every name in `fabricatorBlocks` is in `block-screens.ts` or `PENDING_BLOCKS`, and no name is in both.
- [x] Write the Android log parser's tests first, from captured `adb logcat` lines: a JS error, a fatal crash, a warning and noise.
- [x] Extend `check-screens.mjs` with `--scope blocks` and `--platform android`, and `src/screen-check/` with blocks (the menu is a screen too). Run it once with the menu only, on all three devices.
  - `--platform android --scope blocks` on `Pixel_10_Pro`: 0 failures. With a planted `console.error` in sign-in-01 it fails with `Pixel_10_Pro /blocks/sign-in-01 Planted screen-check error`.
  - `--scope blocks` on the Relay iPhone and iPad: 8 screens (the menu and the three auth blocks), 0 failures. Later, with mail-01: 8 screens on a second iPhone 18 Pro Max (the shared one was leased by another session), 0 failures.
- [x] Port `sign-in-01`.
  - iPhone matches the web at 390 (empty submit, errors without shift, Google "Last used" wraps as on the web); iPad portrait and landscape keep the centered column; bubble menu and dark theme keep the form. Android phone (dark) matches; Android back leaves it for the Blocks menu. The bubble now measures itself: Android's density draws it at 55dp, not 48.
- [x] Port `sign-up-01`.
  - iPhone, iPad (13": portrait, landscape, rotated mid-flow) and Android: every flow in the web sample (errors without shift, live password rules, taken email with its Sign in link, check-email with Continue, 30-second resend and Change), light and dark. Known gaps: the native h1 is 30pt where the web's is 24px from 640 up, and the Caps Lock hint is left out.
- [x] Port `forgot-password-01`.
  - iPhone, iPad and Android: email → self-submitting code (wrong code clears, resend, `expired-1` sends back to the code) → new password → done, light and dark. The code uses the native `InputOTP`, whose digits can't take the web's larger size.
- [x] Port `finance-01`, with a content-width hook in its own folder (blocks stay self-contained).
  - iPhone (light, dark), iPad 13" (portrait, landscape, rotated mid-flow, icon rail) against the web at 390, 1032 and 1376; Android phone, and Android at 853dp against the web at 820 (icon rail, full trail, two-column cards, three KPIs). Approve with Undo, Restart, Retry, periods, comparison off, Sign out to the menu. Known gaps: native text is larger, so iPad portrait wraps more than the web; Android draws no chart lines (a library bug in `chart-line-plot.tsx`).
- [x] Port `messenger-01`, with the demo `use-messenger`.
  - iPhone against web 390 (list → conversation → details sheet, people, new conversation, send with reply and receipts, reply-to, sample attachments, reactions, delete with Undo, Retry, block), iPad 13" both ways (docked and floating list, details panel, voice playback, photo dialog), rotation and theme keeping the open conversation and draft. Android phone; Android back goes conversation → list → Blocks; Android at 853dp matches web 820.
  - The shared models of six blocks use ES2023's `toSorted`, `toReversed` and `toSpliced`, which this Hermes lacks: `src/blocks/array-copy-methods.ts` installs them, imported first by the viewer. Known gaps: no hover toolbar (long press opens the message menu), no voice recording (the web has none), the phone list slides over the conversation instead of the native panel's sheet.
- [x] Port `assistant-01`, with export through `Share` and copy through `expo-clipboard`.
  - iPhone against web 390 (streaming replies, steps, sources, connect, stop, retry, artifact sheet, chat menu with pin, rename, copy link, export through Share, delete; search; model picker; sample attachments), iPad both ways (artifact panel over the chat in portrait, beside it in landscape), theme and rotation keeping a streaming reply and a draft. Android phone; Android back closes the chats drawer and stays in the block; Android at 853dp matches web 820.
  - Hermes ignores `Intl.NumberFormat`'s compact notation, so the block overrides the shared money formatter (`lib/assistant-artifact-model.ts`). Known gaps: reply actions always show (the web shows them on hover), tooltips on long press, and exported Markdown keeps long-form money.
- [x] Port `mail-01`.
  - iPhone (list, thread, reply, compose, selection with archive and Undo, snooze, forward, reply all, spam, starred, landscape, dark), iPad 13" both ways (folders, list and thread; reply draft and file kept through rotation and the theme switch). Android phone; Android back goes thread → list → Blocks; Android at 853dp matches web 820 (rail, list and thread). Known gaps: no swipe actions (the library has no swipeable row), no keyboard shortcuts, the offline path dropped, Android compose uses a plain Textarea (the Editor is iOS only).
- [x] Port `calendar-app-01`.
  - iPhone against web 390 (week strip and day, month bars to a day, agenda, the event sheet, quick create and the full form, save, delete with Undo, drag, the sidebar, landscape, dark), iPad 13" both ways against web 1032 and 1376 (sidebar with the mini month, week view matching the web's events, the event panel beside the week, create). Android phone matches web 390; Android back closes the event sheet and stays in the block. Known gaps: Android at 853dp opens the week one week ahead and scrolled to 4 AM, and the plain Event Calendar example is blank there too: an Android pager bug in `@super-calendar/native` 2.23.1's `TimeGrid`, not the port. Android's larger text truncates the phone title to "D…".
- [ ] Re-port `assistant-01` onto the shared assistant model another branch of work is rewriting (it removed `getChatInputStatus` and `AssistantChat.send`/`stop`/`retry`, and four components the port mirrors). Until then its typecheck, Vitest and screen check fail.
- [x] Port `settings-01`, with the demo `settings-api` and sample marks.
  - iPhone (section list, then one page per section with unsaved marks; sample logo with Undo; name, address and domain errors; Look's colour and density change only the preview; region with time zone search; access with Undo and domain chips; export running while away; delete only after typing the name; Copy workspace ID), light and dark. iPad 13" both ways (sections in the sidebar beside the open one; an unsaved name and a running export kept through rotation). Android phone saves with "Saved" and no "You are offline."; Android back goes section → list; Android at 853dp shows the sidebar's sections beside the open one, as the web at 820 does. Hermes formats no `GMT+hh:mm`, so the block sorts time zones with its own offset (`lib/zone-offset.ts`, tested against the web model). Known gaps: one section at a time instead of the web's long page (the plan's layout); sample marks instead of upload; text fields get a Discard link (no Escape); the failed-save path can't be reached; the native AlertDialog's two buttons wrap in 400pt.
  - Also fixed: `mail-01` used `--density-44`, which neither platform defines (the web block has the same bug, ignored by the browser): the native port warned. The three classes are gone, matching the web's rendering; the Android mail list and selection bar were rechecked.
- [x] Port `members-01`.
  - iPhone (invite with problem rows, seats short and Add 1 seat, partial send and Try again; role change with Undo; remove and bulk remove with an heir; revoke, resend, Fix address; search, Role filter, Invited, empty state; only-owner and demote dialogs; session sign-out), light and dark. iPad 13" both ways (table with the detail in the side panel; an open detail and an unsent invite kept through rotation; the floating detail waits for the invite dialog to close). Android phone matches web 390 (the Role filter wraps under the search, Android's text being larger); Android back closes the member sheet; an invalid address shows its problem row; logcat had no JS warnings; Android at 853dp matches web 820. The block copies `use-members` because the web hook imports `notifyMembers` from the web's controls. Known gaps: no loading or error states (no `?state=`), chips above a one-line field instead of inside it, problem chips marked by colour only, a visible row-actions column on touch.
- [ ] Port `billing-01`, with the demo `use-billing-view`.
- [ ] Port `onboarding-01`.
- [ ] Port `board-01`.
- [x] Port `automation-01`: on phones the canvas full screen with the library and inspector as sheets; on iPad as side panels. Built with `diagram-01`, `whiteboard-01` and `wireframe-01` in [Canvas 2](canvas-2.md), which holds the evidence.
- [ ] Empty `PENDING_BLOCKS`, and make the coverage test require every block.
- [x] Update `docs/PLATFORMS.md` (the demo runs the screen blocks; `--scope blocks`; `--platform android`) and `demos/README.md` (the react-native row).
- [ ] Run the checks in the Definition of Done and record the evidence under each item above.

## Acceptance Criteria

| Observable outcome                                                     | Verification                                                                                                                                                                                                   |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Blocks tab lists the 14 blocks in the gallery's order and sections | iPhone and Android: tap Blocks. Compare the sections and titles with the site's `/blocks`.                                                                                                                     |
| The menu holds only Fabricator screen blocks                           | The same screen: no login, signup, sidebar or app-shell rows. The coverage test passes.                                                                                                                        |
| The menu on iPad                                                       | iPad: the Blocks row in the sidebar opens a grid of cards in the same order.                                                                                                                                   |
| A block opens full screen without the demo's shell                     | Tap Finance. There is no demo header, bottom bar or Details panel, and the block's own header and sidebar work.                                                                                                |
| Phones match the web at 390px                                          | For each block, screenshot `/view/base-fabricator/<name>` at 390px, the iPhone and the Android emulator. The content, order and main flow match.                                                               |
| iPad matches the web at 820 and 1180                                   | For each block, screenshot the web at 820px and 1180px, and the iPad in portrait and landscape. The panes, grids and panels match.                                                                             |
| Rotation keeps state                                                   | iPad, Mail: open a thread in portrait and start a reply, then rotate. The same thread and draft show in the desktop layout. The same holds for Board's open ticket and Messenger's draft.                      |
| Split View falls back to the phone layout                              | iPad, Messenger in Split View under 768pt: the phone layout shows, and widening restores the tablet layout with the same conversation.                                                                         |
| The bubble never blocks a control                                      | In each block, on each device, drag the bubble to every edge. It snaps to the nearest side, stays outside the safe areas and keeps its side on rotation. Every control under its old spot can still be tapped. |
| Back to Blocks returns to the menu where you left it                   | Scroll the menu, open Mail, then Back to Blocks. The same scroll position shows.                                                                                                                               |
| Light/Dark keeps the block's state                                     | Open a Messenger conversation, type a draft and switch the theme. The draft and the open conversation stay.                                                                                                    |
| Restart resets the sample data                                         | Approve a payment in Finance, then Restart block. The payment is pending again.                                                                                                                                |
| Android back goes inside the block first                               | Android, Mail: open a thread and press back. The list shows; back again shows the Blocks menu. Repeat with an open sheet in Board.                                                                             |
| Deep links open the right place                                        | `xcrun simctl openurl booted fabricator-ui://blocks/board-01`, and the same link through `adb shell am start`, open Board. `…/blocks/nope` and `…/blocks` open the menu. Unit tests cover parsing.             |
| A broken block can be left                                             | Make a block throw in development. The error boundary shows and Back to Blocks works.                                                                                                                          |
| No web-only API reaches the demo                                       | The native-safety test passes. Adding `window.location` to a shared block lib makes it fail.                                                                                                                   |
| Settings doesn't report offline                                        | Save in Settings on iOS and Android. It saves, and no "You are offline." appears.                                                                                                                              |
| Messenger attachments work without the DOM                             | Attach a sample file. It shows in the composer and the sent message.                                                                                                                                           |
| Assistant export and copy                                              | Export a chat: the system share sheet opens with the Markdown on iOS and Android. Copy a reply: the clipboard holds it, and VoiceOver announces the copy.                                                      |
| Light and dark                                                         | On each device, every block's first screen and one deeper screen, in both themes, show no hand-written colours and readable text.                                                                              |
| The Android screen check catches errors                                | Make a block call `console.error` in development. `react-native:check --platform android --scope blocks` fails and names that block.                                                                           |
| Screen check                                                           | `bun run demo react-native:check --scope blocks` passes on one iPhone and one iPad, and with `--platform android` on `Pixel_10_Pro`.                                                                           |
| The site's gallery is unchanged                                        | `/blocks` on the site before and after the move has the same order, sections and summaries.                                                                                                                    |

## Out of scope and follow-ups

- **Publishing native screen blocks.** That needs a multi-file native block format (`registry/native/README.md` allows one file per block today), declarations in `items/blocks.ts`, the 14 parity exceptions removed and the differences guide regenerated. This plan's folder layout keeps that a move.
- **Stale deferral reasons.** `parity-exceptions.json` and the differences guide say Chat Input, Model Picker and Time Input have no native versions. All three now exist in `registry/native/ui/`. That is a separate, small docs fix.
- **Android tablets.** They get the tablet and desktop layouts through `useAppShell().size` but aren't checked.
- **Hardware keyboards on iPad.** Mail's shortcuts and the web's keyboard hints are left out.
- **ES2023 array methods.** Publishing the blocks natively would need their shared models to avoid `toSorted`, `toReversed` and `toSpliced`, or the native install to ship the polyfill the demo uses.
- **Real attachments and logos.** They would need `expo-image-picker` or `expo-document-picker`, which are new dependencies.

## Definition of Done

- Every implementation item is complete and every acceptance criterion verified, with screenshots or check output recorded against it.
- `bun run demo check` passes (typecheck, format, Vitest, React Native types).
- `bun run demo react-native:check --scope blocks` passes on an iPhone and an iPad simulator, and with `--platform android` on the `Pixel_10_Pro` emulator.
- `bun run check` and `bun run test` pass, because the gallery helper move touches `apps/web`.
- No registry source, generated file or changelog changes. If any registry file changed, the plan was wrong; stop and revise it.
- `docs/PLATFORMS.md` and `demos/README.md` describe the demo's Blocks and the Android screen check.
