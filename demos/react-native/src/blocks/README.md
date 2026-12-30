# Demo blocks

The Blocks tab runs Fabricator's screen blocks full screen, as the app each one would be. They are the registry's own native blocks (`apps/web/registry/native/blocks/`), the files `fabcli add <block>` writes; this folder holds only the menu and the viewer. To port or change a block, read [Blocks](../../../../apps/web/registry/native/README.md#blocks) in the native registry's README.

| File                                  | What                                                                                                                                               |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `catalog.ts`                          | The menu's blocks, in the site gallery's order and categories (`@/lib/block-gallery`)                                                              |
| `block-screens.ts`                    | Block name → its screen, loaded on open; `PENDING_BLOCKS` would list any not ported yet, and is empty; `getPageBlock` links the sample app's pages |
| `blocks-page.tsx`                     | The Blocks menu                                                                                                                                    |
| `block-viewer.tsx`                    | Runs one block in place of the demo's shell, with a Toaster, Restart and Android back                                                              |
| `block-bubble.tsx`, `bubble-model.ts` | The draggable bubble: Back to Blocks, Light/Dark, Suggested theme, Restart block                                                                   |
| `auth-01/`                            | A stand-in for the backend `auth-01` takes as props                                                                                                |

A block with a suggested theme (`theme` in the site's `lib/block-gallery.ts`) opens in it, and the bubble turns it off. The viewer passes each block `onSignOut`, `onBack` and `onNavigate`: the first two return to the menu, and the last opens the block a page is, or says where it would go.

## Checking

- `bun run demo test` and `bun run --cwd demos/react-native typecheck` pass.
- `bun run demo react-native:check --scope blocks` reports no render or console errors.
- Open one block with `fabricator-ui://blocks/<name>` (`xcrun simctl openurl <udid> …` on iOS, `adb shell am start -a android.intent.action.VIEW -d … app.fabricator_ui.mobile` on Android).
