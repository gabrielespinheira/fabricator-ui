# App Shell: one base layer

Status: built and checked on 2026-12-29, uncommitted (approved with "build it all")

The web fix came first, from reproducing the bug. This plan covers what it needed to ship, and the same change on React Native.

## Goal and scope

The App Shell is one base with cards on it. The sidebar, the titlebar and the status bar are the base. The main column and the side panels are layers on top. Changing the surface colour must look like one window changing colour, glass or solid.

- **In:** the web shell (browser, Electron, Tauri), the React Native shell, a browser test that catches this kind of bug, and the docs that own the rule.
- **Out:**
  - Any change to how the shell looks at rest. Colours, corners, shadows and spacing stay.
  - A shell without a sidebar. Its main column stays full-bleed and covers the base, as documented.
  - The surfaces of a `Sidebar` outside a shell, or inside a shell's page with its own `SidebarProvider`. It only stops fading its colour.

## What was wrong

Reproduced in headless Chrome and Relay's browser. The shell's root and the sidebar each painted the same colour. The sidebar also had a 250ms `background-color` transition, meant for the hover peek, so it ran on every theme change too. After one surface change the two differed on 17 of 29 frames, for about 240ms. The base shows around the main card's rounded corners, so the difference drew a vertical line there.

Glass windows had no mismatch: there the sidebar was already see-through and only the root painted.

## The layers

| Layer       | Parts                                                                      | Who paints it                                                                               |
| ----------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1. Base     | Sidebar, titlebar, status bar, the 8px around the cards                    | The shell's root, once: `--app-shell-frame`, or `--app-shell-glass` in a translucent window |
| 2. Cards    | Main column, left and right panels                                         | Each its own: `--app-shell-main`, `--app-shell-panel`, with the card shadow                 |
| 3. Floating | A peeking sidebar, a phone's sidebar sheet, the bottom bar, menus, dialogs | Each its own surface, because the page is under it                                          |

Two rules follow, and the tests hold them:

- **Nothing in layer 1 paints a background except the root.**
- **A theme colour on a large surface never transitions.** A state that needs a fade rests at transparent, so a theme change has nothing to animate.

## Expected behavior

- **Changing the surface colour:** base, main column and panels change in the same frame, in light, dark, solid and glass.
- **Hover peek:** the card is solid the whole time it is over the page, sliding in, pinning and leaving. Pinned, it blends into the base once the page has moved out from under it.
- **Collapsing, resizing, fullscreen, Reduce Motion:** as today.
- **A sidebar inside the page:** one with its own `SidebarProvider`, in a card, isn't on the base. It paints itself, as before.
- **Phones:** the sidebar revealed behind the page shows the base. The sidebar as a sheet keeps its own surface.

## Technical approach

**Web.** Only the style map changed; no component code, props, tokens or `data-slot` values.

- [`app-shell.css`](../../apps/web/registry/styles/fabricator/app-shell.css): the sidebar and the titlebar lose their background. While it isn't peeking, the sidebar holds its old surface for the exit duration, then fades it. Making it transparent without that hold let the page show through on 8 frames sliding in, 8 pinning and 2 leaving.
- Only the shell's own sidebar is cleared (`>[data-slot=sidebar-wrapper]>[data-slot=sidebar]`). The first version matched every sidebar in the shell, so one inside the page turned see-through over its card.
- [`sidebar.css`](../../apps/web/registry/styles/fabricator/sidebar.css): `background-color` leaves the transition.

**React Native.** Three views paint the base: the root (`cn-app-shell`), the titlebar (`cn-app-shell-titlebar`) and the sidebar (`cn-sidebar-inner`, through a `--sidebar` value that [`app-shell.tsx`](../../apps/web/registry/native/ui/app-shell.tsx) reads in JavaScript). Nothing transitions there, and reading Uniwind's source, one change should reach all three in one render. So this is the same structure for both platforms, not a fix for a lag anyone has seen.

- The titlebar drops its background in the [native style map](../../apps/web/registry/styles/native/app-shell.css).
- `SidebarProvider` in [`sidebar.tsx`](../../apps/web/registry/native/ui/sidebar.tsx) knows whether it is the shell's own: `SidebarFrameContext` is set, and no provider above it has the same frame. Its `SidebarInner` then says `data-on-frame`, and the style map makes it transparent. Any other sidebar keeps its surface.
- The phone sheet leaves the shell's tree and already paints the base colour on `SheetSurface`, so it stays solid.
- `--sidebar` and `--muted-foreground` stay scoped for whatever an app draws in the sidebar.

**The test.** `app-shell-frame.browser.mjs`, on the repo's fixture bundler, so it needs no dev server. It mounts a small shell of its own (`app-shell-frame.browser.fixture.tsx`) with the real stylesheet and checks computed colours, running transitions and pixels. `--head` runs it on the committed styles and `--installed` on the built registry items. The assertions added to `native-theme.test.ts` only read the class list, so they can't see a new transition added somewhere else.

**Alternatives turned down.** Removing the sidebar's transition alone fixes the timing but keeps two layers, so any later difference brings the line back. Turning transitions off while a theme is applied, as `next-themes` does for light and dark, only covers changes made through our own code.

### What could break for someone

| Who                                                      | What changes                                                                                                                                                           | What we do                                                                                        |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| An app that sets `--app-shell-frame` on the `Sidebar`    | It coloured the sidebar alone. Now it does nothing; the token belongs on `AppShell`, as the docs show                                                                  | Say so in the changelog. No block, example or demo here does it                                   |
| An app with a background class on a `Sidebar` in a shell | The shell's own colour covered it. Now it shows                                                                                                                        | Same changelog line. None found here                                                              |
| Relay, when it upgrades                                  | Its glass override keeps working. `tests/e2e/desktop-appearance.spec.ts:61` expects a painted sidebar in a solid window and will fail: it should read the shell's root | A one-line change in Relay's repo with its upgrade. Outside this plan, and it needs your go-ahead |

No data, API or token changes, so reverting the commit undoes it.

## Implementation

- [x] Reproduce the line in dark and light, and measure it.
- [x] Web: the root alone paints the base; the sidebar's colour stops transitioning; the peek stays solid over the page.
- [x] Web: class-list assertion in `native-theme.test.ts`, a line in the App Shell docs' Surfaces section, a changelog entry.
- [x] Write `app-shell-frame.browser.mjs`. Against the style map at `HEAD` 8 of its first 11 checks fail; the working tree and the built registry items pass all 12.
- [x] Native: assert in `native-theme.test.ts` that only `cn-app-shell` paints `bg-app-shell-frame` and that a sidebar in a shell is transparent. See it fail.
- [x] Native: drop the titlebar's background and make the sidebar transparent inside a shell.
- [x] Both: clear only the shell's own sidebar, found while checking the iPad demo, with a browser check that failed first.
- [x] Docs: the no-transition rule in `COMPONENTS.md` (Motion), the three layers in `skills/fabricator/app-shell.md` (Look), and the two compatibility notes in the changelog's App Shell and Sidebar entry.
- [x] Rebuild generated output: `bun run registry:build`, `bun run --cwd apps/web native:differences`, `bun run html-package`, `bun run build-component-packages`.
- [x] Restart the site's dev server on port 4000, which accepts connections and never answers. Check the shell there, including the settings menu's surface colours.
- [x] Check a real Electron window and the iPhone and iPad demos.
- [x] Run the project checks. The unfinished code editor work in this checkout fails lint, types and five web tests, so if it is still there, run them in a clean copy of `HEAD` with only this change's files.
- [x] Bring the App Shell docs, the changelog and this plan in line with what was built.

## Acceptance Criteria

| Outcome                                  | Verification                                                                                                                                                                                                                                                                                     | Result                                                                                                                                                                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The window changes colour as one         | Browser test. Dark and light, solid and glass: set `--surface-hue: 264` and `--surface-chroma: 0.045` on `<html>`. On every frame for 450ms the pixels left and right of the card's top-left and bottom-left corners match, and no element inside the shell runs a `background-color` transition | Passed. Browser test in all four cases, and the site's own surface menu on `/app-shell`: the root is the only thing that changes                                                                          |
| The base is painted once                 | Browser test: the computed background of the sidebar, titlebar and status bar is transparent, and the root's is not. The same with `collapsible="none"`                                                                                                                                          | Passed, `collapsible="none"` on the built items                                                                                                                                                           |
| The peek never shows the page through it | Browser test, solid and glass: peek, pin, then peek and leave. While the card overlaps the main column by more than 12px, its background is opaque on every frame                                                                                                                                | Passed, solid and glass                                                                                                                                                                                   |
| Nothing else moved                       | Pixel comparison at rest with only this change toggled, at 1100px and 390px, sidebar open and closed: no differences beyond what two captures of the same build show                                                                                                                             | Passed on the first version, down to capture noise. The later correction only narrows which sidebars it touches                                                                                           |
| Speeds and Reduce Motion                 | Browser test: with `data-motion="off"` and with reduced motion emulated, pinning a peek leaves a transparent sidebar on the next frame                                                                                                                                                           | Passed                                                                                                                                                                                                    |
| Real desktop glass                       | `bun run demo electron`: change the surface colour, switch glass off and on, collapse and peek. Screenshot the real window, since vibrancy shows nowhere else                                                                                                                                    | Passed in Electron. Filmed on 157 to 168 frames each: sidebar and frame differ by 0 in solid, at most 2 of 255 in glass. Collapse and peek checked in both                                                |
| React Native, tablet and desktop widths  | iPad demo, light and dark: change the surface colour with the theming bar and step through a recording. Sidebar, titlebar and base match on every frame. Collapse and expand: no page content shows through the sidebar                                                                          | Passed on a 13-inch iPad. Five points across sidebar and frame match on every filmed frame, through five colour and theme changes. The demo has no titlebar row, so that part rests on the style map test |
| React Native, phone                      | iPhone demo: the revealed sidebar shows the base. A scratch shell with `mobileSidebar="sheet"` (no example has one) is solid over the page                                                                                                                                                       | Passed: revealed in light, as a sheet in light and dark                                                                                                                                                   |
| A standalone sidebar still has a surface | `sidebar-demo` on web and the native Sidebar example outside a shell: painted `--sidebar`, and it changes in the same frame as the page                                                                                                                                                          | Passed. Alone in the browser test, and inside the shell's page on web and iPad                                                                                                                            |
| Keyboard and contrast hold               | Axe on `/docs/components/app-shell` in light and dark at 390px and 1440px, and a keyboard pass through the toggle, rows and panel                                                                                                                                                                | Passed: every stop has a focus ring, and no contrast finding. Axe's one finding, content outside landmarks, comes from the docs page's own markup                                                         |

## Definition of Done

- Every implementation item is checked and every criterion verified, with its result in the table.
- These pass: `bun run check`, `bun run test`, `bun run native:parity`, `bun run demo check`, `bun apps/web/registry/fabricator/__tests__/app-shell-frame.browser.mjs`, and `fabcli add --dry-run` of `app-shell` and `sidebar` against the local registry.
- What fails at `HEAD` without this change, from other work in progress, doesn't count against it: `blocks.test.ts` (types and 4 tests), one CLI test in `blocks.test.ts`, and the native demo's types (`use-content-width`).
- The committed generated files changed with their sources, and nothing gitignored is staged.
- Light and dark before/after screenshots are attached at matching sizes.
- The work stays uncommitted until you ask. Its pull request targets `next`.
