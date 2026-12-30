# Code Editor 2: a professional editor on every platform

Status: phases 0 to 5 were built on 29 December 2026. What's left needs a person or a real device: VoiceOver, TalkBack, Japanese input, and touch on a real iPhone, iPad and Android phone. Moving Relay is its own piece of work. The page readers use is [Code Editor](../../apps/web/content/docs/components/code-editor.mdx); where this plan and the code differ, the code is right. What was done about its speed is in [code-editor-performance.md](./code-editor-performance.md).

## Goal and scope

Make Code Editor good enough to be the editor inside a product like Relay: the editing a person knows from VS Code, drawn with Fabricator's tokens and components, on web, desktop, iOS and Android.

**The answer in short:** it makes sense, with CodeMirror 6 as the engine behind our own component. The current text area can't get there, and writing an engine ourselves would spend years on browser input bugs that CodeMirror has already fixed.

**In scope:** the editing core, a diff editor, marks and actions inside the code, one document shared by several views, display settings, 143 languages and any VS Code grammar, agent proposals, and hooks for a language server.

**Out of scope:** what VS Code is around its editor: extensions, a debugger, tasks, a terminal, search across files. IntelliSense needs a language server that the app runs; we supply the client side (phase 5).

## What is wrong today

Checked on 29 December 2026 against `packages/react/dist` (0.14.0). _Reproduced_ means a scratch page in headless Chrome showed it. _Read_ means the code says so. The first four rows and the dimmed line are fixed: the font by [code-typography.md](./code-typography.md), the rest by phase 0.

| What someone hits                                                                                                                      | Cause                                                                                                                                                                   | Proof      |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| **npm package: code shows in Inter.** Syntax Highlight's tokens too, not only the editor                                               | `baseRules` in [package-styles.ts](../../apps/web/scripts/package-styles.ts) sets the sans font on every element with a `fab:` class, so nothing inherits the mono font | Reproduced |
| **npm package without Tailwind: code sits 13px below its numbers and caret,** so typing lands on a different line than the caret shows | The package never resets the browser's margin on `<pre>`; the site's Tailwind does                                                                                      | Reproduced |
| **npm package without Tailwind: the editor's scroll fade is missing,** and probably every component's                                  | The fade utilities use `--spacing`, which `styles.css` doesn't define. Defining it brought the editor's back                                                            | Reproduced |
| **One keystroke rewrites a whole CRLF file to LF,** and marks nearly every line as changed                                             | A `<textarea>` only returns `\n`                                                                                                                                        | Reproduced |
| **Undo is gone after an outside change:** format on save, or an agent editing the open file                                            | [code-editor.tsx](../../apps/web/registry/fabricator/shared/ui/code-editor.tsx) assigns `input.value`, which clears the browser's history                               | Reproduced |
| The line being typed is dimmed at the bottom edge                                                                                      | `scroll-fade-y` on the scroller; the caret is kept 1.5 lines from the edge, inside the fade                                                                             | Reproduced |
| No colours past 5,000 lines, or for Vue, Svelte, Astro, Prisma, Less and fish                                                          | Prism reads the whole file each time, so [code-editor-model.ts](../../apps/web/registry/fabricator/shared/lib/code-editor-model.ts) stops at a limit                    | Read       |
| No multiple carets, folding, word wrap, code between lines, or editable diff                                                           | A text area has one selection and draws all of its text at one height. No amount of work on this approach adds them                                                     | Read       |

Relay's feedback was right on every point. The shift and the missing fade weren't on its list, and neither stops at the editor: without Tailwind, 68 of the 146 component demos that could be compared had wrong margins, indents, bullets, text sizes, underlines or fades on our own elements.

## Decisions

### 1. The engine

| Option                     | Verdict                                                                                                                                                                                                                                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CodeMirror 6**           | **Chosen.** MIT, small independent modules, takes colours from CSS variables, works on touch, and Relay's phone app already ships it. Weak spots: no built-in minimap, sticky scroll, indent guides or rulers, and a rougher word diff                                                                                       |
| Monaco                     | The most complete, and VS Code's own. [Its README](https://github.com/microsoft/monaco-editor#faq) answers "No" to mobile browsers. Its theme is a JavaScript object of hex colours shared by every editor on the page, and its panels are its own DOM, so it never becomes a Fabricator component: Relay patches both today |
| `@pierre/diffs` 1.7        | A strong diff viewer that gained an editor this year. The parts of [its docs](https://diffs.com/llms-full.txt) read for this plan mention no folding or language server, and it draws in Shadow DOM. Worth watching                                                                                                          |
| Our own engine             | What the rich text [Editor](./editor.md) did. For code it means virtual lines, input methods, bidirectional text, selection painting and touch handles on every browser. No product gain over CodeMirror                                                                                                                     |
| Grow the current text area | Not possible, see above                                                                                                                                                                                                                                                                                                      |

This breaks today's "no dependencies" line on the docs page. The precedent is FullCalendar behind Event Calendar and React Flow behind Canvas: one engine file, our parts and our look around it. The written reason [COMPONENTS.md](../../COMPONENTS.md#dependencies) asks for is this section.

### 2. Colours in Relay

**Chosen: Fabricator's `--syntax-*` colours**, over keeping Cursor Dark. Code looks the same in the editor, in chat and in diffs, and follows the app's theme. What follows from it:

- The engine's own grammars cover nearly every file, so Shiki loads only for Svelte, Astro, Prisma and fish.
- The TextMate adapter turns a grammar's scopes into our token kinds. It takes no VS Code themes.
- The 95% colour gate in phase 1 now protects Relay too: its chat and its editor show the same file side by side.
- Every file changes colour the day the editor moves, so Relay's step 2 ships with its own before and after.

### 3. React Native

**Chosen: the same engine in a WebView,** packaged as one offline page behind a native component, as [mcp-app.tsx](../../apps/web/registry/native/ui/mcp-app.tsx) and Relay's phone app do. Every feature lands on iOS and Android together. A native text view, like the rich text Editor's, has a better system feel, but it's iOS only today, and folding, multiple carets, diffs and marks would each be written again per platform.

## Evidence

The prototype is in the gitignored `tmp/code-editor-spike` (`node serve.mjs`, then `http://127.0.0.1:4391`). It has a file, an editable side-by-side diff that shares the file's document, a merge conflict and an agent edit, all with package Buttons, Tabs and Toggles.

**Speed.** Median of three rounds in headless Chrome on a busy Mac (load average 34 to 40), typing in the middle of real TSX. CPU is main-thread time per key, background work included. At 50,000 lines the current editor shows no colours; the others do.

| Editor                         | Lines  | Opens in | CPU per key | Key to paint | JS heap |
| ------------------------------ | ------ | -------- | ----------- | ------------ | ------- |
| Current (text area)            | 5,000  | 158 ms   | 14.5 ms     | 9.5 ms       | 8 MB    |
| CodeMirror, its own grammars   | 5,000  | 41 ms    | 5.0 ms      | 13.1 ms      | 5 MB    |
| CodeMirror, Shiki's grammars   | 5,000  | 233 ms   | 4.1 ms      | 10.7 ms      | 9 MB    |
| Monaco with Shiki, as in Relay | 5,000  | 93 ms    | 57.7 ms     | 18.0 ms      | 19 MB   |
| Current (text area)            | 50,000 | 369 ms   | 85.1 ms     | 85.9 ms      | 21 MB   |
| CodeMirror, its own grammars   | 50,000 | 48 ms    | 8.6 ms      | 9.2 ms       | 10 MB   |
| CodeMirror, Shiki's grammars   | 50,000 | 217 ms   | 61.0 ms     | 9.3 ms       | 22 MB   |
| Monaco with Shiki, as in Relay | 50,000 | 126 ms   | 79.2 ms     | 15.0 ms      | 29 MB   |

Typing in Monaco and in CodeMirror feels the same: both paint within about a frame. CodeMirror uses less processor. The 61 ms is the first colouring pass still running in the background.

**Size, gzipped.** Engine with search, autocomplete and lint: 129 KB. With diff: 139 KB. With the language-server client too: 160 KB. TypeScript's grammar adds 43 KB. Monaco as Relay builds it: 1,018 KB and a 100 KB worker. The engine loads when an editor mounts, so nothing else in the package grows.

**Behaviour that worked in the prototype**

- A CRLF file keeps its endings after an edit.
- Formatting from outside keeps the caret's line. Undo takes back the format, then the typing.
- A file view, the editable side of a diff and an inline diff share one buffer and one undo history. Undo in either view is seen in the others.
- "Use main", "Use feature/decimals" and "Keep both" are Fabricator Buttons between two lines, and one undo restores the conflict.
- Changing the theme or a colour role repaints the code through CSS, with no script.
- Vue through the TextMate adapter shows colours at line 8,500 of 9,000.
- **The code type carries over.** With `font-mono type-code` on the element around it and `inherit` in the engine theme, it draws Geist Mono Code at 14/24, 15/26 and 16/28, weight 500, with the real italic. Every character of the line tested is within 0.08px of today's editor and of Syntax Highlight, and the caret is on the character. Changing the density on a live page moves all of it, and a project's own `--font-mono` wins.

**Traps it exposed**

1. **The engine's CSS isn't in a cascade layer, so it beats every Fabricator class.** "Keep" came out white on white. The engine theme carries our look as `var(--…)` values, and hands components inside the code back to us with `revert-layer`.
2. **A tree parser loses its place at conflict markers,** and the rest of the file goes plain. Giving the parser only the ranges around the markers fixes it.
3. **The engine's word diff is fragmented.** It accepts a replacement; File Diff's `diffWords` is better and already ours.
4. **Its grammars and Prism disagree on some colours,** so a snippet in chat and the same file in the editor would differ. On one real file each, before any tuning, they gave 94% of characters the same colour in TypeScript, 88% in TSX, 78% in Swift, 76% in JSON, 70% in shell, 62% in Markdown and 48% in a Tailwind-heavy CSS file.

## Design

### The document

The piece that makes Relay possible. A document holds the text, its line endings and the undo history, outside React. Views show it.

```ts
const file = createCodeDocument({ text, filename })

file.text // with the file's own line endings
file.isDirty // false again after undoing back to the saved text
file.markSaved()
file.edit([{ from, to, insert }]) // one undo step
file.replaceText(formatted) // the smallest edits: undo and carets survive
file.undo()
file.redo()
file.subscribe(listener) // fits useSyncExternalStore
```

- Each view sends its edits to the document, which passes them to the others. Undo always runs on the document.
- Line endings are read on open and written back. The status bar shows them when `items` asks for them. A file with both kinds takes its most common one, as Monaco does.
- `value` and `onValueChange` keep working: the component makes a document and applies outside changes with `replaceText`.

### The parts

```tsx
<CodeEditor document={file} original={saved} settings={settings} actionsRef={editor}>
  <CodeEditorContent aria-label={name}>
    <CodeEditorFind />
    <CodeEditorMinimap />
    <CodeEditorConflicts current="main" incoming="feature/decimals" />
    <CodeEditorMark lines={[80, 84]} tone="warning" />
    <CodeEditorWidget line={80}>
      <Button size="xs">Explain</Button>
    </CodeEditorWidget>
  </CodeEditorContent>
  <CodeEditorStatus />
</CodeEditor>

<CodeEditor document={file} original={head}>
  <CodeEditorDiff view="split" />
</CodeEditor>
```

- **Marks and widgets are React children,** rendered into the engine by portal. Their positions follow edits.
- **`actionsRef` controls it from code:** `focus()`, `reveal({ line, column, endColumn }, { select, align, flash })`, `getViewState()`, `setViewState()` and `run(command)`, with `nextChange` and `previousChange` among the commands.
- **`settings` takes VS Code's meaning for each key:** `fontFamily`, `fontSize`, `fontWeight`, `fontLigatures`, `fontVariations`, `lineHeight`, `tabSize`, `insertSpaces`, `detectIndentation`, `rulers`, `lineHighlight`, `wordWrap`, `accessibilitySupport`, plus `stickyScroll`, `indentGuides`, `whitespace` and `scrollPastEnd`. Unset ones follow the theme: the type is `font-mono type-code` on the root, which the engine inherits, so its size is never written twice.
- **`highlighter`** swaps the grammars. Default: the engine's own, each language loaded on first use. `createTextMateHighlighter(shiki)` covers Svelte, Astro, Prisma and fish, which the engine lacks, in the same `--syntax-*` colours.
- **`extensions`** (web only) passes engine extensions straight in, for Vim keys or live collaboration. It's the one place the engine shows in our API, documented as such.

### Files

The web's are in `registry/fabricator/shared/`, and React Native uses the same `lib/`.

| Files                                                                           | Hold                                                                                                         |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `ui/code-editor.tsx`, `ui/code-editor-*.tsx`, `hooks/use-code-editor-root.ts`   | The parts. They import no engine module, so server rendering and the first paint stay light                  |
| `lib/code-editor-engine.ts`                                                     | Builds the view; loaded when an editor mounts, with what draws beside it (`-display`, `-drawn`, `-marks`, …) |
| `lib/code-editor-merge.ts`, `-proposals.ts`, `-suggestions.ts`, `-conflicts.ts` | What only some editors need. The first three load with their part                                            |
| `lib/code-document.ts`                                                          | The document, on the engine's state module                                                                   |
| `lib/code-editor-model.ts`, `lib/code-editor-types.ts`                          | Pure rules and plain types: line endings, smallest edits, conflicts, settings, minimap                       |
| `lib/code-editor-languages.ts`, `-highlight.ts`, `-tokens.ts`                   | File name to language, lazy grammars, token kinds                                                            |
| `lib/code-editor-textmate.ts`, `lib/code-editor-lsp.ts`                         | Items of their own: Shiki's grammars, and a language server                                                  |
| `registry/styles/fabricator/code-editor.css`                                    | Variables the engine's theme (`lib/code-editor-theme.ts`) reads, and our own bars and panels                 |
| `registry/native/ui/code-editor*.tsx`, `registry/native/lib/code-editor-*.ts`   | The native parts, and the typed bridge to the page                                                           |
| `scripts/code-editor-page/`, `packages/code-editor-native`                      | The page the native editor draws in, built from the web's parts, and the package that ships it               |

- **First paint:** the server and the first frame draw the visible lines as plain text at the final metrics. The engine takes their place, then colours arrive. Nothing moves.
- **Compatibility:** item name, exports and props stay. `data-slot` values stay where an element still carries them; six had none left. `code-editor-input` is a `contenteditable` element, which breaks code that reads its `.value`. Both are breaking entries in the changelog.
- **Accessibility changes hands.** The text area gave screen readers the whole file. The engine puts only the lines near the screen in the page, as VS Code does. Escape then Tab still leaves. VoiceOver is a gate for phase 1, not a polish item.

### What a professional editor does, and where it comes from

| From the engine                                                                                                                                                                                                                                                                                           | Ours to write                                                                                                                                                                                                                                   | Needs a server from the app                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Multiple carets, column selection, select next match, move, copy and delete lines, folding, bracket matching and closing, comments, indenting, go to line, find and replace with regex and whole word, word wrap, drag and drop, snippets, word completion, long files, input methods, right-to-left text | The find bar, minimap, status bar, gutter marks, conflicts, marks and widgets, rulers, indent guides, sticky scroll, bracket pair colours, overview marks on the scrollbar, suggestions from an agent, command menu, settings, shared documents | Completion by type, hover, go to definition, references, rename, signature help, diagnostics, formatting |

### Beyond VS Code: editing with an agent

This is where Fabricator can lead, since it already has Thread, Tool Approval and File Diff. The prototype's "Agent edit" tab shows the start.

- **Proposals.** An agent's change appears inside the open file, each part with Keep and Undo. It isn't in the text until kept, and keeping is one undo step.
- **Live edits.** An agent writing to the open file shows its caret and name. The person keeps typing, and undo doesn't mix the two.
- **Suggestions.** Grey text at the caret, Tab to take it, from any model.
- **Ask about this.** Select code, press ⌘L or its button, and it lands in Chat Input as a reference with file and lines.

## Phases

Each phase ships by itself and ends with the checks in [COMPONENTS.md](../../COMPONENTS.md) and the area docs.

### 0. Fix what people have now (done)

A patch release that doesn't wait for the engine.

- [x] Package fonts: elements inside a `font-mono` element inherit it (with the code typography change).
- [x] Package reset: the package's own elements lose the browser's margins, bullets, heading sizes and link underlines, as Tailwind's preflight does for a page. An app's own elements keep theirs.
- [x] Package spacing: Fabricator's utilities read the package's `--fab-spacing`. `--spacing` belongs to the app's Tailwind, so defining it would have overridden theirs. The scroll fades are back, and so are the HTML kit's.
- [x] The editor keeps a file's line endings, and compares with `original` without counting them.
- [x] No fade on the editor's scroller.

Lost undo waited for phase 1. Saving the browser's history from outside changes is work that phase deletes.

### 1. The engine and the editing core

- [x] The document, with the prototype's behaviours as its first tests.
- [x] The engine file and theme; every existing prop, part and example works on it.
- [x] Multiple carets, folding, closing brackets, moving lines, word wrap, replace, regex and whole word; keys as in VS Code on macOS, Windows and Linux.
- [x] The minimap reads the engine's lines. The status bar adds line endings.
- [x] Token kinds mapped per language, and a test that compares them with Syntax Highlight on real files. **Gate: 95% of characters get the same colour** in TypeScript, TSX, JSON, CSS, Markdown, Python, Rust, Go, Swift and shell. Met, in `code-editor-tokens.test.ts`.
- [x] **Gate: speed** at 50,000 lines: at most 12 ms of CPU per key once the first colouring pass is done, and no slower than today's editor at 5,000 lines on `bun run perf code-editor --compare`. Measured: 6.4 ms at 50,000 lines, and 5.4 ms against 6.0 at 5,000.
- [x] Typing, selecting and undo in WebKit and Firefox, and by touch in the iOS simulator and the Android emulator.
- [x] Installed in new apps: copied into Vite and Next.js, and from the packages into Next.js and Expo. Each type-checks and builds, and the web ones were used in Chrome.
- [ ] **Gate: reach.** VoiceOver reads and edits; Japanese input; typing, selecting and pasting by touch on a real iPhone and iPad.

### 2. Diffs, marks and control from code

- [x] `CodeEditorDiff`: side by side or inline by width, editable, next and previous change, folded unchanged lines, File Diff's word rule.
- [x] `CodeEditorMark`, `CodeEditorWidget` and `CodeEditorConflicts`, with colours that survive the markers.
- [x] `actionsRef`: focus, reveal, view state, commands.

### 3. Settings and languages

- [x] Every key in `settings`, each tested against its VS Code meaning.
- [x] Rulers, indent guides, sticky scroll, bracket pair colours, overview marks.
- [x] The TextMate adapter: scopes to our token kinds, with Svelte, Astro, Prisma and fish in its tests.

### 4. React Native

- [x] `packages/code-editor-native`: the page, the bridge (edits go across as changes, never the whole text) and theme variables.
- [x] A key bar over the keyboard: Tab, brackets, undo, find, line up and down. Find and status are native parts.
- [x] iPad with a hardware keyboard; Android; file, diff and conflict on a phone.
- [x] The differences that remain are dated entries in `parity-exceptions.json`: `extensions`, `highlighter`, `CodeEditorWidget`, the language server, a mark's `className`, custom code fonts and column selection by pointer.

### 5. Agents and language servers

- [x] Proposals, live edits, suggestions and "Ask about this".
- [x] Diagnostics as props: squiggles, gutter, a problems list.
- [x] A language-server item on `@codemirror/lsp-client`; the app gives the connection.

## Moving Relay

**It's possible now, and nothing that Relay uses would be lost.** Relay runs no language server, so Monaco's biggest advantage isn't in play. Its plan (`docs/features/workspace/plans/files.md`) picked Monaco because the diff, the options and the keys "would all be approximations" on CodeMirror. Phases 2 and 3 answer the diff and the options; key-by-key parity is a test in phase 1.

**Is it worth it?** For the desktop alone, only just: Monaco works, and typing feels the same. The case is the whole product:

- One editor instead of two. The phone's is CodeMirror already, in its own 391-line file with its own theme.
- 2,028 lines in `files/monaco/` shrink to a thin layer over documents: saving, conflicts with the disk and file events, which stay Relay's.
- The surface tint, find bar and buttons are the app's own, with no hex theme rebuilt when a colour changes.
- Agent proposals inside the open file, which Monaco has no part for.

| Relay today                                              | Becomes                                                     |
| -------------------------------------------------------- | ----------------------------------------------------------- |
| `ITextModel` in `buffers.ts`, `replaceText`, version ids | `createCodeDocument`, `replaceText`, `isDirty`, `markSaved` |
| `monaco/code-editor.tsx`, view states                    | `<CodeEditor document>`, `getViewState`, `setViewState`     |
| `monaco/diff-editor.tsx`, scratch models, `goToDiff`     | `<CodeEditorDiff>`, `nextChange`, `previousChange`          |
| `editor-reveal.ts`                                       | `reveal`; the queue for editors that aren't open yet stays  |
| `conflict-actions.ts` and its CSS                        | `<CodeEditorConflicts>`                                     |
| `git-gutter*.ts` and their CSS                           | `original`, plus overview marks                             |
| `options.ts`, 14 keys                                    | `settings`, one to one                                      |
| `setup.ts`, `theme.ts`, `language-config.ts`, the worker | Gone: the built-in grammars and `--syntax-*`, no worker     |
| Secrets view reading and replacing the model             | The same document                                           |
| `apps/mobile/editor/editor.ts`                           | The native Code Editor                                      |

**Order, each step behind a setting and reversible until the last:**

1. After phase 1, the settings JSON editor and the bot Markdown editor. Small, separate from files, used daily.
2. After phase 3, files, then diffs, then conflicts, then secrets.
3. Two weeks with it as the default. Then remove Monaco, `@shikijs/monaco` and the worker build. 45 files name Monaco today, tests included; three end-to-end specs select its classes.
4. After phase 4, the phone.

**What would change for a person:** code takes Fabricator's syntax colours instead of Cursor Dark's. Diffs won't always group lines as VS Code does, because the algorithm differs. `CodeEditorCommands` takes the place of Monaco's F1 list.

## Risks

| Risk                                                    | What we do                                                                                                                                                                                                                                                          |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Touch editing in a WebView isn't good enough on a phone | It's a phase 1 gate on real devices, before the native package exists. Relay's phone editor is the reference                                                                                                                                                        |
| The engine becomes our API                              | One engine file, our own types everywhere, one documented `extensions` prop                                                                                                                                                                                         |
| CodeMirror is mostly one maintainer's work              | MIT, chosen by [Replit](https://replit.com/blog/codemirror) and [Sourcegraph](https://sourcegraph.com/blog/migrating-monaco-codemirror), and released every month from August to December. The document and parts are ours, so the engine file is what we'd replace |
| "Fully featured" never ends                             | The three-column table above is the scope. Anything else goes through `extensions`                                                                                                                                                                                  |
| Apps that only want a small field pay for an engine     | It loads on mount. A read-only snippet stays Syntax Highlight                                                                                                                                                                                                       |

## Not checked

- VoiceOver and TalkBack, by a person who uses them.
- Japanese and other composed input.
- Real devices. The simulator and the emulator don't show how a keyboard, a loupe or a drag feels.
- A diff of two very large files.
- Relay itself: nothing there has moved.
