# App Shell revamp: fewer options, Bottom Nav first

Status: built 2026-12-18, revised 2026-12-19 (decision 5 reversed; the sidebar reveals from the left, no bottom drawer), uncommitted; open until the gaps in [As built](#as-built) are closed (approved 2026-12-18 with "build it", taking every recommended pick)

## Goal and scope

Get started and `/app-shell` stop asking people to design their App Shell. They install one well-tested shell, inset sidebar, a header with the page title, a Bottom Nav on phones whose More tab opens the sidebar as a drawer, and agents add the other parts (breadcrumb, header actions, panels, drag to reorder, another phone layout) when a product needs them. The parts stay published and documented; only the setup choices and the code paths nobody should need go.

In scope: the shared option model and both code generators, the App Shell's phone defaults on web and React Native, removal of the last bottom-bar style props on native, the inset-only shell, every site surface and demo that offers or shows these options, the docs, and the `fabricator` skill's guidance on phone navigation.

Out of scope: the Bottom Nav's look and motion (built 2026-12-14, [bottom-nav.md](bottom-nav.md)), the App Shell blocks (`app-shell-01` to `-05` stay as they are: they are the compositions that show the parts), the desktop window options and the standalone Sidebar's variants (decision 1).

Work lands on `release/v0.13.0`, which holds a lot of uncommitted work from other sessions (`DESIGN.md`, `COMPONENTS.md`, the changelog, foundations). Edit those files in place and keep every unrelated change.

## Decisions

"Build it" (2026-12-18) approved the plan with the recommended pick for every row.

| #   | Decision                             | Draft pick                                                                                                                                                                                                                                                                  | Status |
| --- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1   | How far Flush and Floating go        | **The shell is inset-only.** Inside `AppShell` the sidebar is always inset, whatever `variant` says; the shell drops its flush and floating CSS and native branches. The standalone `Sidebar` keeps all three for `sidebar-04` and its docs, so its API doesn't break.      | chosen |
| 2   | The Bottom nav switch in Get started | **Removed: always on.** Every installed shell renders `AppNavBottomBar`, and the phone section disappears. Agents switch layout from the skill.                                                                                                                             | chosen |
| 3   | Further cuts (scope expansion)       | **Status bar and Content width** go as setup choices; the parts stay. Tabs and Peek stay: titlebar tabs need window wiring the generator writes.                                                                                                                            | chosen |
| 4   | Which demos change                   | **Every phone-facing demo** uses the bar with the drawer: the Expo app, the React and Tauri explorer, the docs' App Shell demo, and the `/app-shell` and Get started previews. The Workbench example stays drawer-only, as the documented example of a phone without a bar. | chosen |
| 5   | Header toggle with a bar but no More | **Hidden on phones whenever a bottom bar shows.** Today `more={false}` still puts a sidebar toggle in the phone header, so "bar only" needs `trigger="never"`, which also hides it on desktop.                                                                              | chosen |

Settled by the request:

- **Drag to reorder, Pin, hide and customize** leave the options. `AppNav` keeps `reorderable` per group and `customizable`, both already off by default (`app-nav.tsx:329`, `:565`).
- **Breadcrumb and Header actions** leave the options. `AppShellBreadcrumb` and `AppShellHeaderActions` stay, with a recipe each for adding them.
- **Right panel and its phone behaviour** leave the options. `AppShellPanel` and its `mobile` prop stay.
- **Mobile sidebar** is a drawer by default with or without the bar, and leaves the options. `mobileSidebar` stays as a prop for agents. App Shell checks cover the drawer only; reveal and sheet stay Sidebar features with the Sidebar's own coverage.
- **Bottom bar styles:** the native `AppShellBottomNav` loses `variant` (`floating`, `flat`), `capsule` and `nativeTabs` (the system tab view, glass on iOS). Contract 1 makes this a breaking change with a changelog entry.
- **Old links keep working.** The endpoint's loader ignores keys it doesn't know, so `/init/app-shell?variant=floating&breadcrumb=true` and an older CLI's `--shell variant=floating` install today's default instead of failing.

## What exists today

Observed in the code and on `/create?step=shell` (2026-12-18):

- The Shell step offers up to 17 of the 19 keys in `ShellOptionValues` (Runs in and Fullscreen are preview-only; Glass needs a desktop app, Peek a pointer) (`registry/fabricator/app-shell-options.ts`), in All platforms, Desktop and Mobile sections. Defaults (`app/(view)/app-shell/_lib/options.ts:40`): inset, drag to reorder **on**, breadcrumb **on**, header actions **on**, panel off, bottom nav on, mobile sidebar drawer.
- One option model feeds six surfaces: Get started (`create/_components/shell-step.tsx`), the `/app-shell` playground, the desktop explorer (`app/(view)/desktop/_lib/explorer-options.ts`), the docs shell (`components/fabricator/docs-app-shell.tsx` through `OptionShell`), the Expo demo's options card (`demos/react-native/src/shell-options-model.ts`) and the generators behind `/init/app-shell` (`app-shell-source.ts`, `app-shell-source-native.ts`).
- `AppShell` picks the phone sidebar from `mobileNav`: drawer with the bar, reveal without (`shared/ui/app-shell.tsx:777`, `native/ui/app-shell.tsx:544`).
- The shell's stylesheet tests the sidebar's variant 47 times: 14 selectors for floating, 1 for flush and 32 for inset (`styles/fabricator/app-shell.css`), many through ancestor `:has()`.
- On native, `AppShellBottomNav` still accepts deprecated `variant` and `capsule` (ignored) and the `nativeTabs` escape hatch (`native/ui/app-shell.tsx:1773-1930`), with a `nativeTabs` branch in `native/lib/app-shell-layout-model.ts`.
- The Expo demo already defaults to the bar (`EXPLORER_DEFAULTS.bottomNav`) but offers Mobile options; the React and Tauri explorer renders the bar with `mobileSidebar="reveal"` (`demos/react/src/app.tsx:425`); the docs hero (`examples/base/app-shell-demo.tsx`) has a breadcrumb and header actions and no bar; `/features` offers a sidebar Style control (`features/_components/app-shell-preview.tsx:89`).
- The skill covers phones in one long bullet (`skills/fabricator/app-shell.md:151`) and never says when to drop More or the bar.

## Expected behavior

**Someone setting up a project** opens Get started's Shell step and sees: Workspaces, Account and Tabs for every platform; Collapse, Peek and, with a desktop app, Glass sidebar for wide screens. No phone section. The preview shows the inset shell with the page title in the header. The one command installs that shell.

**Someone opening an old link or running an old command** gets the same default shell. Removed keys are dropped from the URL, and the Reset count ignores them.

**A person on a phone** in an installed shell, the Expo app or a demo sees the Bottom Nav with three to five tabs and More. More opens the whole sidebar (switcher, every place, account) as a bottom drawer. The header has no sidebar toggle.

**An agent building a product** chooses one of three phone patterns from the skill, and adds parts on request:

| Pattern                | Choose it when                                                                                                                                   | What the agent writes                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Bar and More (default) | Five or more places, a workspace switcher, or groups from data (projects, channels)                                                              | `AppNavBottomBar` last in `AppShellMain`; the 3 to 5 most-used items get `mobile: "tab"`                              |
| Bar only               | Every place fits in 3 to 5 tabs, one workspace, the account reachable as a tab or a header control                                               | `AppNavBottomBar more={false}` with every top-level item a tab; with decision 5 the header drops its toggle on phones |
| Drawer only            | Navigation is a tree or a long list with no fixed top places (docs, files, threads), or a tool where a bar would cover the work (editor, canvas) | `mobileNav="sidebar"` and no bar; the header's toggle opens the drawer                                                |

| Asked for                     | Added with                                                                                               |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| A breadcrumb                  | `AppShellBreadcrumb` first in `AppShellHeader`, items from `getNavPath`, `renderLink`                    |
| Header actions                | `AppShellHeaderActions` with `actions`, one `primaryAction`, `menu`; the primary joins the bar on phones |
| A right panel                 | `AppShellPanel` after `AppShellMain`, its trigger last in the header, `mobile` per role                  |
| Drag to reorder, pin and hide | `reorderable` groups, `customizable`, `AppNavCustomize` in the footer, `preferences` stored per person   |
| A status bar                  | `AppShellStatusBar` last in `AppShell`                                                                   |
| Another phone sidebar         | `mobileSidebar="reveal"` or `"sheet"` on `AppShell`                                                      |

**Someone who passes `variant="floating"` to a Sidebar inside `AppShell`** gets the inset shell (decision 1). A standalone Sidebar still draws floating.

## Technical approach

**One smaller option model.** `ShellOptionValues` keeps `collapse`, `peek`, `switcher`, `account`, `tabs`, `window`, `fullscreen` and `glass` (plus `status` and `contentSize` if decision 3 keeps them). `SIDEBAR_VARIANT_CHOICES`, `WIDE_SCREEN_OPTIONS`, the `panelMobile` requirement and the Mobile section go; `getShellOptionSections` already drops empty groups and sections. `getTabsPlacement` loses its `row` case: with no breadcrumb or actions, tabs in the page are the header. The site parsers (`_lib/options.ts`) follow, so `PlaygroundOptions` shrinks with them.

**Install options apart from preview parts.** `OptionShell` (`app/(view)/app-shell/_components/option-shell.tsx`) draws the playground, the Get started preview, the desktop explorer, the docs shell and `/features`. Today it reads the panel, status bar, breadcrumb and actions from the install options. It gets a separate `parts` prop (`{ panel, statusBar }`, defaulting to none) so the explorer keeps its details panel and status bar and `/features` keeps its panel and status toggles as a showcase, without either being an install option. `EXPLORER_DEFAULTS` loses the keys that leave the model.

**Generators write the default and nothing else.** In `app-shell-source.ts` and `app-shell-source-native.ts`: no `variant` on `Sidebar`, no `reorderable`, `customizable`, `AppNavCustomize` or `EMPTY_NAV_PREFERENCES`, no breadcrumb or actions, no panel or its trigger, no `mobileNav` or `mobileSidebar`, and `AppNavBottomBar` always. `getShellMobileSidebar` and the `normalizeInstallOptions` branches for removed keys go. `getAppShellDependencies` drops what the file no longer imports. The CLI and `packages/setup` pass `--shell` keys through untouched, so they need only test fixtures moved off `variant=floating`.

**Phone defaults in the component.** `AppShell` defaults `mobileSidebar` to `"drawer"` on web and native, independent of `mobileNav`. With decision 5, `AppShellHeader`'s `auto` trigger hides on phones whenever a bottom bar is hosted (`selectIsHostReady` on the bottom-bar store), not only when it has More.

**The shell owns its sidebar's variant (decision 1).** `SidebarProvider` gains an internal `variant` that `AppShell` sets to `inset`; `Sidebar` uses it over its own prop. The shell's floating and flush rules in `app-shell.css` go, and selectors that test `[data-variant=inset]` through `:has()` become unconditional, which also removes ancestor `:has()` restyles the shell pays for today. Native mirrors it in `native/ui/sidebar.tsx` and `native/ui/app-shell.tsx` (`isCard` is always true off phones). `sidebar.css` and the standalone variants stay.

**Native bottom bar props.** Delete `variant`, `capsule` and `nativeTabs` from `AppShellBottomNav`, the `NativeTabsBar` path, `nativeTabsHeight` and the `nativeTabs` branch of `app-shell-layout-model.ts`, then regenerate the differences guide (`native/differences.ts`, `bun run --cwd apps/web native:differences`). `docs/PLATFORMS.md` drops its `nativeTabs` sentence.

**Docs, skill and the rules they share.** `content/docs/components/app-shell.mdx` gets a "Phone navigation" section with the three patterns as code, its Layout and Surfaces sections lose the flush and floating and reveal-by-default text, and "Header and breadcrumb" becomes "Add to the header". `DESIGN.md`'s app frame rules and the skill say the same thing, so they change together (docs/CLI.md). The skill's `app-shell.md` gets a sixth question in "Design the frame from the product" (how people move on a phone), a "Phone navigation" section with the pattern table, the add-on table, and loses the variant guidance; `recipes/app-shell.md` gets the add-on recipes; `platforms.md`, `components.md` and `evals/evals.json` follow.

## Implementation

- [x] Before screenshots at matching sizes: `/create?step=shell` and `/app-shell` at 1280, `/docs/components/app-shell` hero at 1440 and 390, `/features` App Shell section at 1280, the React explorer at 390 with More open, the Expo demo on an iPhone simulator with its options card. Save under `tmp/app-shell-revamp/`.
- [x] Tests first, failing:
  - [x] `registry/fabricator/app-shell-options.test.ts`: the sections and rows for web, desktop and native projects, with no Mobile section.
  - [x] `app/(view)/app-shell/_lib/install.test.ts` and `app-shell-source-native.test.ts`: the default file has `AppNavBottomBar` and none of `variant=`, `reorderable`, `AppNavCustomize`, `AppShellBreadcrumb`, `AppShellHeaderActions`, `AppShellPanel`, `mobileNav`, `mobileSidebar`; a legacy query with every removed key returns the default item.
  - [x] `options.test.ts`: removed keys don't count toward Reset; `getTabsPlacement` returns `header` for `main`.
  - [x] `registry/fabricator/__tests__/app-shell-first-paint.test.tsx`: `mobileNav="sidebar"` without `mobileSidebar` renders the drawer; a floating `Sidebar` inside `AppShell` renders `data-variant="inset"`; a standalone one stays floating; with decision 5, a phone shell with a bar and no More has no header toggle.
  - [x] `native/lib/app-shell-layout-model.test.ts` without the `nativeTabs` cases; `demos/react-native/src/shell-options-model.test.ts` with the new keys.
- [x] Option model: shrink `app-shell-options.ts`, `_lib/options.ts`, `explorer-options.ts`, `EXPLORER_DEFAULTS` and `demos/react-native/src/shell-options-model.ts`.
- [x] `OptionShell` `parts` prop; the desktop explorer and docs shell pass theirs; `/features` keeps panel and status as parts and loses its Style control.
- [x] Generators: `app-shell-source.ts`, `app-shell-source-native.ts`, `getAppShellDependencies`; move `packages/setup` and `packages/cli` fixtures from `variant=floating` to `switcher=command`.
- [x] Components, web and native together (contract 9): `mobileSidebar` defaults to drawer; the shell-owned inset variant in Sidebar; decision 5 in `AppShellHeader`; floating and flush rules out of `styles/fabricator/app-shell.css`; native `AppShellBottomNav` props and the `nativeTabs` path deleted.
- [x] Site copy: the Shell step's description (`shell-step.tsx`), the `/app-shell` page description (`page.tsx:8`, "sidebar styles … the right panel"), the `/features` caption if it names the style.
- [x] Demos: `demos/react/src/app.tsx` without `mobileSidebar="reveal"`; `demos/react-native/src/app.tsx` with the bar always, no `variant`, `mobileSidebar`, breadcrumb, actions or customize branches, and the panel and status bar as the explorer's own parts; `examples/native/app-shell-example.tsx` without the variant and mobile-sidebar showcases; `examples/base/app-shell-demo.tsx` as the default install with `AppNavBottomBar` (breadcrumb and actions live in their part examples); the Workbench stays drawer-only with a line saying why.
- [x] Docs: `app-shell.mdx` (Phone navigation, Layout, Surfaces, Add to the header, API defaults), `sidebar.mdx` (variants are for a standalone Sidebar), `app-shell/bottom-nav.mdx` (no `nativeTabs`), the App Nav page's reorder and customize as opt-in; `docs/CLI.md` (option layout), `docs/WEBSITE.md` (`/features` controls), `docs/PLATFORMS.md`; `public/llms.txt` if headings change.
- [x] Changelog: a section in `content/docs/changelog/unreleased.mdx` with App Shell under `updated` (fewer setup options, drawer default, inset-only shell, header toggle) and a Removed note for the native `AppShellBottomNav` props.
- [x] Skill and `DESIGN.md` together: `skills/fabricator/app-shell.md`, `recipes/app-shell.md` (render each new recipe at 390 and 1440 in both themes first), `platforms.md`, `components.md`, `evals/evals.json` with three prompts, one per phone pattern; `DESIGN.md` "The app frame".
- [x] Mark [app-shell.md](app-shell.md) and [bottom-nav.md](bottom-nav.md) with a line pointing here for what changed.
- [x] Generated output: `bun run registry:build`, `bun run --cwd apps/web native:differences`, `bun run html:build` (refreshes `skills/fabricator/wireframes/elements.md`).
- [x] Checks: `bun run check`, `bun run test`, `bun run demo check`, `bun run rebrand --check`.
- [x] After screenshots at the same sizes; browser checks (light, dark, keyboard, axe) and the simulator pass in the criteria below.

## Acceptance Criteria

| Observable outcome                        | Verification                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Get started offers only the kept options  | Open `/create?step=shell` for a web, a web plus desktop, and a React Native project. Rows are Workspaces, Account, Tabs, Collapse, Peek and (desktop) Glass sidebar; no phone section. Compare with the before shots at 1280. `app-shell-options.test.ts` passes.                                                     |
| The default install is the default shell  | `install.test.ts` and `app-shell-source-native.test.ts` pass. `curl localhost:4000/init/app-shell` and read the file: inset sidebar without a `variant`, title header, `AppNavBottomBar`, no panel.                                                                                                                   |
| Old links and commands still install      | `curl` `/init/app-shell?variant=floating&breadcrumb=true&panel=true&mobileSidebar=reveal&bottomNav=false&reorder=true` returns 200 and the same file as the defaults. `packages/setup` and CLI tests pass.                                                                                                            |
| Phones get the bar and the drawer         | The installed shell at 390: the bar shows, More opens a bottom drawer with the switcher, every place and the account, Escape closes it, focus returns to More, and the header has no toggle.                                                                                                                          |
| Drawer is the default without the bar     | First-paint test passes. In the React explorer with `mobileNav="sidebar"` temporarily set, the header toggle opens a drawer, not a reveal.                                                                                                                                                                            |
| Bar only has no stray toggle (decision 5) | First-paint test passes. A shell with `more={false}` at 390 shows no header toggle; at 1440 with the sidebar collapsed the toggle still shows.                                                                                                                                                                        |
| The shell is inset-only (decision 1)      | First-paint test passes. `/docs/components/sidebar`'s floating example still floats; `/app-shell` at 1440 in light and dark looks as before the change.                                                                                                                                                               |
| Native bottom bar takes no style          | `bun run demo check` typechecks the Expo app; `grep -r nativeTabs apps/web/registry` is empty; the differences guide no longer lists them.                                                                                                                                                                            |
| The Expo demo uses the bar                | On an iPhone simulator: the bar on launch, More opens the drawer, the options card has no phone section, and the details panel and status bar still work on an iPad. Screenshot each.                                                                                                                                 |
| Every demo on phones                      | The React explorer, the docs hero and the `/app-shell` preview at 390 show the bar; the Workbench at 390 shows the header toggle and drawer.                                                                                                                                                                          |
| `/features` lost the style control        | Open `/features` at 1280: Collapse, Right panel and Status bar controls only; resizing the panel and F6 still work.                                                                                                                                                                                                   |
| Agents pick a phone pattern               | `packages/cli/src/setup/skill.test.ts`, `apps/web/lib/skill-catalog.test.ts` and `apps/web/lib/skill-app-shell.test.ts` pass. Run the three new evals with a fresh agent: a habit tracker with four sections gets bar only, a CRM with workspaces gets bar and More, a docs reader with a page tree gets drawer only. |
| Accessible and themed                     | `/create?step=shell`, `/app-shell` and `/docs/components/app-shell` in light and dark, keyboard only, at 390 and 1440, axe clean.                                                                                                                                                                                     |

## As built

What differs from the approach above:

- **CSS.** Only the floating and flush rules left `app-shell.css` (web and native). Selectors keyed on `[data-variant=inset]` stay: they also mean "a sidebar is present", so a shell without a sidebar, or with `collapsible="none"`, keeps a full-bleed main. On native the layout's variant is still what a mounted Sidebar registers, for the same reason.
- **Decision 5** reads the bar store's scenes (`selectShowsTabs`: a host, a nav scene and no page scene), so a page's own `AppShellBottomBar` brings the toggle back. `hasMore` and `setHasMore` are gone on both platforms; native's `shouldShowHeaderTrigger` takes `hasBottomNavTabs`.
- **Docs hero** keeps an `AppShellPageTitle`: without an `h1` axe flags the page.
- **Workbench** sets `mobileNav="sidebar"`, so it is drawer-only on purpose rather than by omission.
- **`/features`** copy and `public/llms.txt` no longer describe flush and floating sidebars.
- **`packages/tests/src/e2e.ts`** installs `switcher=command&collapse=offcanvas&peek=hover&tabs=main` and expects `variant="command"`, `peek="hover"`, `<AppNavBottomBar` and `<TabStripNew />`; checked against the live endpoint, not run.

Evidence (2026-12-18):

- Get started, `/app-shell`, docs and `/features` before and after: `tmp/app-shell-revamp/{before,after}-*.png`, 1280, 1440 and 390, light and dark.
- `/init/app-shell` with `variant=floating&breadcrumb=true&panel=true&mobileSidebar=reveal&bottomNav=false&reorder=true` returns the default file byte for byte.
- Docs hero at 390 (`criteria-check.ts`, `phone-check.ts`): tabs Home, Inbox, Calendar and More; no header toggle; More from the keyboard opens the drawer with the switcher and account, focus inside; Escape closes it and focus returns to More; axe clean; light and dark. At 1440 the toggle is hidden while expanded and shows after ⌘B.
- `sidebar-floating` still renders `data-variant="floating"`; inside the shell a floating Sidebar renders inset (first-paint test).
- Expo demo on an iOS 27 iPhone simulator (its own Metro on 8082): bar with Overview, Components, Blocks, Icons and More; no header toggle; More raises the sidebar as a drawer; the options card shows only All platforms and its command carries only the new keys (`after-expo-*.jpg`).
- Checks: lint and typecheck pass everywhere, `bun run demo check` and `bun run rebrand --check` pass, setup and CLI tests pass. `format:check` fails only on two files other sessions are editing (`registry/native/lib/density-scale.test.ts`, `scripts/html-package/select-items.ts`); `bun run test` fails only `calendar.test.tsx` (its fixed date is today, so it reads "Today"), `markdown-corpus.test.ts` (it reads another session's `tmp/relay-review` cache) and `sounds.test.ts` under load (passes alone).

Open:

- The iPad pass (inset cards, details panel and status bar on a tablet): both agent simulators were leased by another session.
- The three new evals, run by a fresh agent.
- The `packages/tests` end-to-end run against real templates.
- The new recipe snippets in `recipes/app-shell.md`, rendered at 390 and 1440 in both themes.
- ~~Bar only (`more={false}`) at 390 in a browser~~: moot after the revision below.

### Revision 2026-12-19: the sidebar is independent of the bar

The user reversed decision 5 after trying it: on phones the header's toggle must open and close the sidebar, and the bottom bar must not be the way into it.

- `AppShellHeader`'s `auto` trigger always shows on phones, bar or not (web: `selectShowsTabs`, `isMoreOnPhones` and `data-bottom-nav` removed; native: `shouldShowHeaderTrigger` drops `hasBottomNavTabs`, and the 0.12.0 `hasBottomNavMore` rule went with it).
- `AppNavBottomBar`'s `more` defaults to `false` on both platforms, and overflow no longer forces More: `getBottomNavTabs` takes `more` and fills the fifth slot when there's no More. `AppShellBottomNavMore` stays, opt-in (contract 1). Breaking-change entry in the changelog.
- The "Bar only" pattern merged into the default ("Bar and drawer"); docs, skill, evals 38 and 39, `DESIGN.md`, site copy and demo comments say so.
- Evidence: docs demo at 390 shows the toggle beside Home, Inbox and Calendar with no More; Tab reaches the toggle, Enter opens the drawer with focus inside, Escape closes it and returns focus to the toggle; axe clean closed, open and dark; at 1440 the toggle stays hidden while expanded (`fix-hero-390*.png`, `fix-docs-1440.png`; before: `after-hero-390.png`). Expo demo on an iOS 27 iPhone: header toggle, bar of Overview, Components, Blocks and Icons, the toggle opens the drawer and closes it (`fix-expo-*.jpg`).
- Checks: affected tests, site and React Native typecheck, lint pass. `format:check` and `bun run test` fail only on other sessions' in-progress Thread, Chain of Thought and MCP App files and the `tmp/` markdown scan; `bun run demo check` fails only on another session's `agent-01` native block.

### Revision 2026-12-19: no bottom drawer for the sidebar

The user rejected the bottom drawer for the sidebar outright: on phones it must slide in from the left with part of the page still showing on the right, the same on web, the PWA and React Native.

- `mobileSidebar="drawer"` is removed from `Sidebar` on web and native (type, render path, `.cn-sidebar-drawer` styles, the web item's `drawer` dependency). `AppShell` defaults `mobileSidebar` to `"reveal"`; `"sheet"` remains. The bottom bar hides whenever the sidebar is open. Breaking-change entry in the changelog.
- Docs, skill (the patterns are now "Bar and sidebar" and "Sidebar only", plus a rule never to raise the sidebar from the bottom), evals 38 and 39, `DESIGN.md`, `docs/CLI.md`, site copy and demo comments updated; `html:build` regenerated `wireframes/elements.md`.
- Evidence at 390: the docs demo, the site's own docs shell and the PWA reveal the sidebar from the left with the page pushed right; axe clean with it open; Escape closes it and returns focus to the toggle (`reveal-*-390*.png`; before: `fix-hero-390-open.png`). Expo demo on an iOS 27 iPhone reveals it from the left and closes it (`reveal-expo*.jpg`).
- Checks: lint, typecheck and format pass everywhere; `bun run demo check` and `rebrand --check` pass; `bun run test` fails only `markdown-corpus.test.ts`, which reads another session's `tmp/relay-review` cache.

## Definition of Done

Every implementation item is checked, every criterion above is verified with its evidence noted here, and these pass: `bun run check`, `bun run test`, `bun run demo check`, `bun run rebrand --check`, after a full `bun run registry:build`, `native:differences` and `html:build` with committed indexes updated and no gitignored output staged. Before and after screenshots at matching sizes are attached. The changelog section and the docs that own a changed convention (`docs/CLI.md`, `docs/WEBSITE.md`, `docs/PLATFORMS.md`, `DESIGN.md`, the skill) are updated. A failed, skipped or unverified check keeps this plan open.
