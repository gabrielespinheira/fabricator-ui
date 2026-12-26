# Demo blocks

The Blocks tab runs Fabricator's screen blocks full screen, as the app each one would be. Apart from `auth-01`, which runs the registry's own native block, they are demo code, not registry items: nothing here is published, and nothing in `apps/web/registry/` changes to make a block run. The plan is [`docs/plans/react-native-demo-blocks.md`](../../../../docs/plans/react-native-demo-blocks.md).

## Files

| File                                  | What                                                                                                                                                            |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `catalog.ts`                          | The menu's blocks, in the site gallery's order and categories (`@/lib/block-gallery`)                                                                           |
| `block-screens.ts`                    | Block name → its screen, loaded on open; `PENDING_BLOCKS` lists the ones not ported yet                                                                         |
| `blocks-page.tsx`                     | The Blocks menu                                                                                                                                                 |
| `block-viewer.tsx`                    | Runs one block in place of the demo's shell, with a Toaster, Restart and Android back                                                                           |
| `block-bubble.tsx`, `bubble-model.ts` | The draggable bubble: Back to Blocks, Light/Dark, Restart block                                                                                                 |
| `native-safety.test.ts`               | Fails when a shared module a block imports uses a browser-only API                                                                                              |
| `array-copy-methods.ts`               | Installs the ES2023 array copy methods Hermes lacks (`toSorted`, `toReversed`, `toSpliced`), which several shared block models use; the viewer imports it first |
| `<name>/`                             | One block, mirroring the web block's files                                                                                                                      |

## Porting a block

The web block is `apps/web/registry/fabricator/shared/blocks/<name>/`. Its `lib/` and most of its `hooks/` are platform-neutral and are imported, never copied. Its `page.tsx` and `components/` are rewritten with native components.

1. **Read the web block whole** and run it at `/view/base-fabricator/<name>` at 390, 820 and 1180px wide, light and dark. Note what each width shows and hides, its sample answers, toasts and flows.
2. **Mirror its files.** `page.tsx` becomes `<name>/<name>-screen.tsx`, exporting `<Pascal>Screen` (`Finance01Screen`). `components/<file>.tsx` keeps its name. A web hook that can't run on native gets a demo replacement in `<name>/hooks/` with the same name and API, and a Vitest test if it holds logic.
3. **Register it** in `BLOCK_SCREENS` and remove it from `PENDING_BLOCKS`.
4. **Verify it** (below) before calling it done.

### Imports

- Native components: `@/registry/native/{ui,components,lib,hooks}/*`. Check `apps/web/registry/native/` for each web component the block uses before building anything by hand.
- Shared logic: `@/registry/bases/__base__/blocks/<name>/{lib,hooks}/*` and `@/registry/bases/__base__/{lib,hooks}/*`, the same paths the web block uses.
- Icons: `@fabricator-ui/icons-react-native`, and brand marks from `@fabricator-ui/icons-react-native/brands` with `color="brand"`. A shared module that imports `@fabricator-ui/icons/brands` gets the native icons through Metro.
- Never `@/registry/bases/__base__/ui/*` (web components), `react-dom`, another block's folder, or anything outside the demo and the registry. Blocks are self-contained, as on the website, so a later move into the registry is a move.

### Layout

- The phone layout is the web block at 390px; the iPad's are the web at 820px (portrait, App Shell `tablet`) and 1180px (landscape, `desktop`).
- App blocks use the native `AppShell` and read `useAppShell().size` (`phone`, `tablet`, `desktop`), never the device type, so Split View and Android tablets follow the same rules. Where the web uses `AppShellPanel`, use the native one: it docks beside the content or floats over it by size.
- Where the web uses a container query (`@lg:`, `@2xl:`), measure the content's width with `onLayout` and use the same threshold, not the window's width.
- Auth blocks have no App Shell: use the web's `sm:` (640) against `useWindowDimensions().width`.
- Keep state above any layout switch, so rotating keeps the open item, drafts and selection.
- Fill the screen and respect the safe areas (`pt-safe`, `pb-safe`, `px-safe`, or the App Shell's own handling). The bubble floats above everything; leave nothing important under the trailing edge's lower third.

### Look

- Tokens and the library's classes only; never a hand-written colour or size (`docs/PLATFORMS.md`). Spacing uses density variables (`gap-(--density-16)`), type uses `Text` variants, tones and weights.
- Icons take their colour from a surrounding `TextStyle className="text-…"`, not a `className`.
- Flex traps: `flex-none` gives zero width, `w-full` overflows padded cards, and auto-basis rows overflow. Use `shrink-0`, `min-w-0 flex-1` and `self-stretch`.

### Behaviour

- Use the web block's sample data, answers, waits, toasts and Undo. Anything that would leave the app (a help page, a download) shows the toast the web shows, or opens React Native's `Share`.
- Links to another screen block call `onOpenBlock(name)`; signing out calls `onExit()`.
- Copy uses `expo-clipboard`. Pictures and files come from a sample sheet; there is no picker dependency.
- Every pressable has a role; every icon-only control has an `accessibilityLabel`; small targets get `hitSlop` to reach 44pt.

## Verifying a block

- `cd demos && bunx --bun vitest run react-native/src/blocks` passes, including `native-safety.test.ts` and the coverage test.
- `cd demos/react-native && bun run typecheck` passes.
- Format the files you changed with `node_modules/.bin/vp fmt <files>` from the repository root. Never run Prettier.
- Open it with `fabricator-ui://blocks/<name>` (`xcrun simctl openurl <udid> …` on iOS, `adb shell am start -a android.intent.action.VIEW -d … app.fabricator_ui.mobile` on Android) and compare screenshots with the web's at the same widths: iPhone, iPad portrait and landscape (rotating mid-flow), Android phone, light and dark.
- `bun run demo react-native:check --scope blocks` reports no render or console errors.
