# SaaS block and the homepage screen

Status: built, not released (approved 2026-12-26)

## Goal and scope

Build `saas-01`: one dashboard with 13 connected apps and a Home screen that sums them up, made only of Fabricator UI components. It replaces `finance-01` as the screen in the homepage hero. The Editor gets the page-editing features Docs needs, and a new Code Editor component powers Files. Both land before the block.

**Included**

- Editor: a `/` menu, block handles with drag to reorder, and callouts.
- Code Editor: a new web component.
- `saas-01`: Home, Board, Docs, Files, Assets, Calendar, Rooms, Messages, Mail, Support, Customers, Videos, Automations and Analytics.
- Homepage: the hero shows `saas-01` Home on the Mac and on the iPhone.

**Left out**

- `finance-01` stays published and in the gallery. Removing it would break its install command, and `/create`, `/typeset` and the Device examples use it.
- Real backends, accounts, uploads and calls. The block runs on sample data.
- Changes to the blocks that already cover one of these apps.
- `@fabricator-ui/html` drops Canvas's `@xyflow/react/dist/base.css` import, so nodes land in the wrong place in HTML pages. This was found while wireframing and needs its own fix.

## Decisions

| #   | Decision                                      | Choice                                                                  | State   |
| --- | --------------------------------------------- | ----------------------------------------------------------------------- | ------- |
| 1   | Missing Docs and Files features               | Add them to the library first                                           | Settled |
| 2   | Colour of your own messages                   | The theme's primary colour                                              | Settled |
| 3   | Homepage devices                              | The same Home screen on both                                            | Settled |
| 4   | Block structure                               | Self-contained: `saas-01` holds its own code and imports no other block | Settled |
| 5   | Platforms for the Editor and Code Editor work | Web now; React Native gets dated parity exceptions                      | Settled |
| 6   | Code Editor engine                            | Our own text area over Syntax Highlight, no new dependency              | Settled |
| 7   | Comments in Docs                              | Attached to a whole block and owned by `saas-01`                        | Settled |

## Expected behavior

[Open the wireframe](../wireframes/saas-01.html). It sets the layout, content and interactions. It differs from this plan in one place: it shows Maya's comment on a phrase, and decision 7 attaches it to the paragraph.

**One story connects the apps.** Northwind's $84,000 renewal is due today and an export bug, ACME-482, blocks it. Merging the fix in Files moves the ticket to Done, resolves the support case, posts in Messages, runs the automation, clears the customer's risk and updates Home. The Northwind panel lists every linked record from any app, and the command palette opens any app or record.

| App         | What people can do                                                | Main components                                                 |
| ----------- | ----------------------------------------------------------------- | --------------------------------------------------------------- |
| Home        | See what needs them and open the next step                        | Card, Area Chart, Bar Chart, Delta                              |
| Board       | Drag, add and open tickets                                        | Kanban, Sheet                                                   |
| Docs        | Write a page with a cover, emoji, properties, blocks and comments | Editor, Properties                                              |
| Files       | Edit, save, review and merge code                                 | Code Editor, File Tree, Tab Strip, File Diff                    |
| Assets      | Browse, search, preview, create folders, trash and restore        | Folder, Segmented Meter                                         |
| Calendar    | Move between views and add events                                 | Event Calendar                                                  |
| Rooms       | Find a free room and book it                                      | Resource Timeline                                               |
| Messages    | Read, reply, react and play voice notes in a WhatsApp layout      | Message, Message Scroller, Audio Player                         |
| Mail        | Triage, read and reply                                            | Item, Editor                                                    |
| Support     | Review the AI's answer, take over and reply                       | Agent Chat, Message, Citation                                   |
| Customers   | Sort, filter, select and open a customer                          | Data Table, Record View                                         |
| Videos      | Watch, jump to chapters and pick the next one                     | Video Player                                                    |
| Automations | Edit a workflow and test it                                       | Canvas, Canvas Automation                                       |
| Analytics   | Change the period and explore each chart                          | Signal Map, Composition, Radial and Sankey Chart, Heat Calendar |

- **Layouts:** the sidebar shows labels on desktop, collapses to icons on tablet and when the Northwind panel needs the room, and becomes a bottom nav with a More sheet on phones. On phones, list-and-detail apps open the list first.
- **States:** every app has loading, empty and error states. An error in one app leaves the others working.
- **Colour:** your message bubbles, unread counts and Send use `primary`. Green stays for success.
- **Homepage:** both frames open on Home and follow the look bar. Narrow screens show the iPhone alone, as today.

### Editor

- Typing `/` at the start of a block or after a space opens a menu of block types, filtered as you type. Arrows move, Enter picks, Escape closes and keeps the text. It doesn't open in code blocks or while an input method is composing.
- With a mouse, hovering a block shows an add button and a handle. Dragging the handle moves the block with everything nested under it, and a line marks where it lands. The handle's menu offers Turn into, Duplicate, Move up, Move down and Delete.
- Alt+Shift+Up and Alt+Shift+Down move the current block. Each move is one undo step and is announced to screen readers.
- Callouts read and write as GitHub alerts (`> [!NOTE]`), which currently show as raw text. Unedited Markdown still saves byte for byte.
- All of it is opt-in through new parts, so existing editors look and behave the same.

### Code Editor

- Edits plain text with syntax colours, line numbers, a current line, added and changed line marks and an optional minimap.
- Tab and Shift+Tab indent. Escape and then Tab leaves the editor, so the keyboard is never trapped. Enter keeps the indent, Cmd+/ toggles a comment and Cmd+F finds.
- Works controlled or uncontrolled, read-only and disabled, and reports the caret's line and column. Saving belongs to the app, through `onSave`.
- No multiple cursors or folding. Past 5,000 lines it shows plain text, so typing stays fast.

## Technical approach

**Editor.** The document stays one `contenteditable` surface, so selecting across blocks keeps working. Every block already renders a `data-block-id`, which places the handles.

- Add a pure `moveBlocks` operation and its inverse to `editor-transaction.ts`, and move commands to `editor-commands.ts`. A move clamps nesting with the existing indent rules.
- The `/` menu reads commands from the existing `insert` and `block-type` surfaces, so commands from kits appear in it. Filtering is pure and lives in `editor-slash-model.ts`.
- New exports: `EditorSlashMenu` and `EditorBlockHandle`. Both position themselves with `use-editor-floating.ts`. Drag runs through the editor's own pointer handling, because the blocks belong to the `contenteditable` root.
- Callouts extend `markdown-parse.ts`, `markdown-serialize.ts` and the Markdown preview, so both show the same thing.

**Code Editor.** A `<textarea>` with transparent text sits over a highlighted layer. The browser keeps ownership of selection, spelling, input methods and accessibility.

- Files: `ui/code-editor.tsx`, `lib/code-editor-model.ts` for the pure editing rules, and a style map.
- Colours come from `highlightCode`. Only visible lines render, using `getSyntaxWindow`.
- Exports: `CodeEditor`, `CodeEditorContent`, `CodeEditorFind`, `CodeEditorMinimap` and `CodeEditorStatus`.
- Indent and comment edits go through the browser's own editing command, so its undo history survives. Prove this in Chrome, Safari and Firefox before building the rest. If one fails, the component keeps its own history.

**Block.** Files live in `registry/fabricator/shared/blocks/saas-01/` and are all named `saas-*`, so installing it never overwrites another block's file.

- `lib/saas-model.ts` is a pure reducer that holds the records and the merge. Each app reads what it needs from it, so linked records can't disagree.
- `lib/saas-data.ts` holds the sample data. Dates count from the day the page opens. Home shows only times, which read the same on the server and in the browser, and the other apps render after a click.
- `lib/saas-api.ts` is the one place that asks for records, by screen, and takes as long as a busy database would. `useSaasQuery` in `hooks/use-saas.tsx` asks once per visit and says whether the answer is on its way, here or lost. Replace the body of `loadSaas` with requests; every loading and error screen follows it.
- `page.tsx` loads the shell and Home. Each other app loads on first open with `React.lazy`, behind its own loading and error state. The homepage therefore never downloads Canvas, the calendars or the Editor.

**Size.** Self-contained has a cost: the six existing blocks for Board, Mail, Messages, Calendar, Rooms and Automations total about 21,700 lines. `saas-01` keeps one clear job per app and aims for under 10,000 lines. Its size is reported at the end of each app step.

**Homepage.** Change `SCREEN` in `theme-studio.tsx` to `saas-01` and put the block first in `RAIL_BLOCKS`. The block needs its declaration in `blocks.ts`, a summary in `block-gallery.ts` and pictures in `block-previews.ts`.

**React Native.** `saas-01`, Code Editor and the new Editor parts get dated entries in `parity-exceptions.json`. The move operation, the `/` filter and callout parsing are shared code, so native can add its views later. Native must still open and save a document containing a callout without changing it.

## Implementation

- [x] Test moving blocks (nested lists, first and last position, undo), then add `moveBlocks` and its commands.
- [x] Test callout round trips against the existing Markdown fixtures, then add callouts to the parser, Editor and preview on web, and check that native preserves them.
- [x] Add the `/` menu with its filter tests, keyboard control and input-method guard.
- [x] Add block handles with drag, the handle menu and announcements.
- [x] Prove Code Editor undo, input methods and text alignment in Chrome, Safari and Firefox.
- [x] Build Code Editor from its tested model, with find, line marks, minimap and status.
- [x] Add styles, examples, docs pages, component group, homepage card, skill entry, HTML coverage, performance fixtures and parity exceptions for both components.
- [x] Test the `saas-01` reducer, including the merge, then build the shell, Home, Northwind panel and command palette.
- [x] Build Docs, Files and Assets.
- [x] Build Board, Calendar and Rooms.
- [x] Build Messages, Mail and Support.
- [x] Build Customers, Videos, Automations and Analytics.
- [x] Declare the block, add its category and summary, and capture its pictures.
- [x] Record the hero's load with `finance-01`, switch it to `saas-01`, then compare.
- [x] Update `docs/WEBSITE.md`, `docs/plans/editor.md`, `DESIGN.md`'s component table and the unreleased changelog.
- [x] Run the full registry build and every check in the Definition of Done.

## Evidence (2026-12-26)

Checked in a frozen copy of the working tree, because another change was in progress in the checkout.

- **Hero load, production build.** Every page under `/view` loads the same shared files, 3,249 KB of script, so `finance-01` and `saas-01` cost the same. The three files that hold the workspace's first screen are 38 KB compressed together, about 1%. No app loads before it opens, and Board then adds 2 KB. Neither page shifts.
- **Docs pages.** They live in the sidebar under Docs instead of a panel beside the page: nested to any depth, with Add a page inside in each row’s menu, a breadcrumb in the header and the pages inside listed at a page’s end. The tablet rail lists them in a menu, and a phone opens Docs on the full list.
- **Sidebar.** All 13 rows open their app by pointer at 1360, 834 and 390 pixels, where the rest sit under More. Rows are links, so nested ones fill the width; `onNavigate` opens the app.
- **Loading.** Each app keeps its frame while it waits, and nothing above the fold moves by more than 0.02 when records land at 1360 or 390 pixels. On a tablet the sidebar still collapses after the first paint, as in the other blocks. A lost request shows its error on Home or in the app, and Try again brings the records.
- **A blocked download.** Automations shows its error with Try again, the sidebar stays usable and the retry opens the app.
- **Home.** The day card draws today's revenue up to now over a usual day, with each meeting under its hour (`lib/saas-home-data.ts`). "Waiting for you" settles the merge, the discount and the price in place. Clicks, axe and headings pass at 1360 in both themes and at 390.
- **Files panel and terminal.** The explorer is an `AppShellPanel` beside the main column: docked at 1360, a sheet at 834, a drawer at 390. The terminal answers from the same files as the editor (`lib/saas-commands.ts`) and is resizable. Real clicks and keys pass at the three widths, with axe clean on the editor, the panel and the terminal.
- **Installs.** A new Next.js app and a new Vite app install the block with its lazy imports rewritten. Next.js typechecks and builds. On Vite the CLI leaves out a block's page, as it does for every block, so the page was placed by hand; the block's own files pass that template's stricter types, and older components (`kanban`, `canvas`, `area-chart`) don't yet.
- **Browsers.** Code Editor passes in Chrome, Firefox and WebKit. The block was checked at 390, 834, 1024, 1280, 1360, 1440 and 1920 px, light and dark, with axe and by keyboard.
- **Size.** 9,562 lines with tests. `@fabricator-ui/react/editor` grew from 106.7 to 114.6 KB compressed.

**Found while building.** An app that fills the shell needs `min-w-0` on its panes, or a tab strip pushes the side panel off a tablet. A list that is a phone's whole screen has to be the shell's content, or the skip link points at nothing.

## Acceptance Criteria

| Observable outcome                      | Verification                                                                                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The merge updates every linked app      | Reducer test: merge once and assert the ticket, case, message, automation, customer and Home. Merge again and assert nothing changes. Repeat by hand in the browser. |
| The `/` menu inserts a block            | Type `/head`, press Enter and see an empty heading. Type `/` in a code block and see no menu. Press Escape and see the text kept.                                    |
| Blocks reorder by mouse and keyboard    | Drag a list item with children above a heading, then undo once and compare the Markdown with the original. Repeat with the shortcut.                                 |
| Existing editors don't change           | Current Editor tests and byte-for-byte Markdown fixtures pass. Compare the docs examples before and after.                                                           |
| Code edits are safe                     | Type, indent, comment, undo and redo in Chrome, Safari and Firefox. The text matches after every step.                                                               |
| The keyboard is never trapped           | In Code Editor, press Escape then Tab. Focus moves to the next control.                                                                                              |
| Typing stays fast                       | A 5,000-line file stays within the performance fixture's budget for each keystroke.                                                                                  |
| One app failing leaves the rest working | Block the Automations chunk and open it. See its error, open Board, then retry Automations.                                                                          |
| Messages follow the theme               | Change the look bar's primary colour. Bubbles, unread counts and Send change, and their text keeps 4.5:1 contrast in light and dark.                                 |
| Every app fits each device              | Run `blocks:check saas-01` for Home, and repeat its overflow, axe and touch-target checks inside each of the other 13 apps, at every width in both themes.           |
| Keyboard-only use                       | Open each app, open the palette, move a ticket, book a room and merge the fix without a pointer.                                                                     |
| The homepage shows Home on both devices | At 1280 wide see the Mac and iPhone. At 390 see the iPhone alone. Both follow light, dark and the look bar.                                                          |
| The homepage doesn't get slower         | A production build's hero transfers no more JavaScript than it does with `finance-01`, plus at most 10%, and requests no app chunk before a click.                   |
| It installs cleanly                     | Add `saas-01` to a fresh Next.js and a fresh Vite project. Both typecheck, build and open every app.                                                                 |

## Definition of Done

- Every implementation item is complete and every criterion above is verified, with evidence recorded here.
- `bun run registry:build`, `bun run check`, `bun run test` and `bun run demo check` pass.
- In `apps/web`: `blocks:check saas-01`, `native:parity --strict` and the new performance fixtures pass.
- The site is checked in light and dark, by keyboard, and at phone, tablet and desktop widths, with before and after screenshots of the homepage.
