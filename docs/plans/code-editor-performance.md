# Code Editor performance: free until you look at it, fast at any size

Status: built on 29 December 2026, all phases, on web and React Native. What's left needs real phones. It follows [`code-editor.md`](./code-editor.md), whose phases are done. Where this plan and the code differ, the code is right.

## The answer in short

**An editor costs a page nothing until it's about to be seen, and work no longer grows with the file.**

- Ten small editors take 50 ms to open instead of 213, and hold the page for 19 ms at most instead of 218. On a processor four times slower it's 229 ms instead of 787. The first visit, which also runs the engine's code, is 74 ms instead of 251.
- Find in 50,000 lines takes 9 ms a key instead of 104. A merge conflict takes 4.8 instead of 14.7, and an agent's proposal 2.9 instead of 38.
- A page downloads 49 KB before the engine instead of 87, and the engine is 175 KB instead of 211.
- Typing in plain code was already fast. It's the same or slightly faster.
- One target was missed: a fling costs 5.0 ms a frame, down from 7.7, where the plan asked for 4.5.
- The work turned up a bug of its own: a split diff with a fixed height never scrolled. Its panes grew to the whole file and were cut off, so the end couldn't be reached and the browser laid all of it out. Fixed.

## Goal and scope

A Code Editor that costs a page nothing until it's about to be seen, opens without a dropped frame, and takes the same time per key at 50,000 lines as at 500.

**In scope:** the web component, what it downloads, and the same engine inside the React Native page.

**Out of scope:** another engine, new features, and any change to how it looks. Nothing here removes a prop, an export or a `data-slot`.

## Before, targets and after

CPU time on the main thread (script, style and layout), median of 2 or 3 rounds, in headless Chrome 159 on an Apple silicon Mac. "Before" is the commit this work started from, measured again beside the new code. Rows marked † come from the repo's bench, `bun run perf code-editor --compare`; the rest from the scratch one.

| What someone does                                          | Before                           | Target                | After                                |
| ---------------------------------------------------------- | -------------------------------- | --------------------- | ------------------------------------ |
| Opens one 60-line editor, code already loaded              | 22 ms, 2,627 elements restyled   | 8 ms, under 950       | **5.2 ms, 515**                      |
| Opens a page with ten, all at once                         | 213 ms, longest block 218        | 75 ms                 | **57 ms, longest block 16**          |
| The same with the default: only those near the screen      | 213 ms                           | 40 ms with 3 in sight | **50 ms** with 6 near                |
| The same, 4x slower processor                              | 787 ms, longest block 811        |                       | **229 ms**, 294 all at once          |
| Types in 5,000 lines                                       | 4.2 ms a key                     | Never slower          | **4.0 ms**                           |
| Types in 50,000 lines with one conflict †                  | 14.7 ms a key, 5.1 MB of garbage | 5 ms, under 1.5 MB    | **4.8 ms, 0.9 MB**                   |
| Types in the find bar over 50,000 lines †                  | 104 ms a key, 36 MB              | 15 ms, no long task   | **9.0 ms, 4.3 MB, no long task**     |
| Watches a proposal arrive in 5,000 lines †                 | 12.1 ms an update                | 3 ms                  | **2.9 ms**, and 2.9 in 50,000 (38.2) |
| Types in a split diff of 5,000 lines †                     | 6.2 ms a key                     | 4.5 ms                | **4.8 ms**, and 5.8 in 50,000 (8.7)  |
| Jumps to a far change in a one-column diff of 50,000 lines | 380 ms before anything shows     |                       | **38 ms**                            |
| Flings through a file, a new screen every frame            | 7.7 ms a frame                   | 4.5 ms                | **5.0 ms**, missed                   |
| Scrolls with the minimap on                                | 2.2 ms a frame, 1.5 without      | 1.8 ms                | **1.4 ms**, 1.1 without              |
| Downloads the page's part, then the engine                 | 87 KB, then 211 KB               | 50 KB, then under 175 | **49 KB, then 175**                  |
| Native: the page is ready to draw, 4x slower               | 503 ms                           |                       | **398 ms**                           |

The other engines gain at least as much. Ten editors at once, and the longest block:

| Browser     | Before               | After            |
| ----------- | -------------------- | ---------------- |
| WebKit 27.2 | 486 ms, block of 387 | 146 ms, block 41 |
| Firefox 157 | 577 ms, block of 381 | 374 ms, block 92 |

## What cost, and why

This is the state the work started from.

### Opening

One editor restyles its elements in five full passes (802, 447, 447, 445 and 450 elements). Something changes the page, then something else reads from it, five times over:

1. The engine reads the selection while its first-paint preview is still new.
2. The engine puts the lines in and measures.
3. The overview marks go in beside the engine, which invalidates all of it (`code-editor-overview.ts`, `parent.append(svg)`).
4. `invisible` comes off the host, and visibility is inherited, so every element changes (`code-editor-surface.tsx`).
5. The engine measures again a frame later. This one is needed.

Each pass is expensive because of the page's CSS. Six editors restyle in 16 ms with the site's 12,356 rules and in 2 ms with none. No single rule is to blame. The largest avoidable group is rules that end in a tag, such as `& > span`: they cost a third, and every coloured token is a `<span>`.

Three more things add up:

- Every editor starts its engine at once, on screen or not.
- The preview is drawn even when the engine is loaded and about to replace it in the same frame.
- A long file's lines are counted three times and split once before the engine has it (about 6 ms at 50,000 lines).

### Work that grows with the file

| What                             | Why                                                                                                                                                                                  | Where                                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| Find                             | Counts every match in the file, up to 19,999, when the search changes, again when the caret lands on the match, and again 120 ms later. The overview then searches for its own marks | `getSearchResult`, `useSearchResult`, the overview |
| A conflict                       | While one exists, every key reads the whole file as one string for the parser (5 MB) and scans every line for markers                                                                | `readPastMarkers`, the `conflicts` field           |
| A controlled `value`             | Every key turns the whole file into a string (1.9 MB at 50,000 lines). That's what `value` means, so it can be avoided but not removed                                               | `code-document.ts`, `get text`                     |
| Word completion                  | Rebuilds and filters the file's word list at the start of each word: 2.5 ms a key on average, 0.9 MB                                                                                 | `completeWords`                                    |
| A proposal that is still growing | Every update splits both files and compares them from the first line                                                                                                                 | `completeText`, `Chunk.build`                      |
| A one-column diff                | The removed lines are built again on every key, unchanged or not                                                                                                                     | `removedLines`                                     |
| Languages the engine lacks       | Read from the first line on every key under 20,000 characters, and 200 ms after it above that. Each scrolled frame then filters every token in the file                              | `prismTokens`                                      |

### What was fine, and was left alone

- **The optional features.** Folding, guides, bracket colours, sticky lines, overview marks, bracket closing and suggestions cost 5% of a key together. Turning them off by default would lose features and gain nothing.
- **React.** It commits nothing while someone types. A parent that renders again costs ten editors 0.02 ms.
- **Idle.** Ten editors do no work while nobody touches them.
- **The parser's long tasks.** Opening 50,000 lines gives one or two tasks of 50 to 75 ms. That's CodeMirror reading ahead, in idle time, and in Chrome it stops for a waiting key. The slice length is fixed in its source.
- **A long `value` that is streamed in.** 2.3 ms an update at 5,000 lines.

## Phases

### 0. Make it measurable

- [x] Scenes for one and ten editors, a conflict, `original`, both diffs, a growing proposal, find, a scroll, a fling and the minimap, each in 5,000 and 50,000 lines.
- [x] Gates on what a busy machine can't change: elements restyled, and memory allocated in the long file against the short one. Milliseconds are printed next to HEAD's and never fail.
- [x] About 45 s alone, 80 with `--compare`.

### 1. Open once, and only when needed

- [x] **One pass instead of five.** The engine is built outside the page and put in finished. The overview marks have a box of their own from the start.
- [x] **No preview** when the engine is already loaded.
- [x] **A tag of our own for tokens:** `<code-token>`, with the same class and `data-token`.
- [x] **Start near the viewport**, a screen ahead. Focus and `actionsRef` start it too, and `loading="eager"` starts it at once.
- [x] **One engine per task.**
- [x] **Count lines once.**

### 2. The same time at any size

- [x] **Conflicts:** only the touched lines are searched for markers, and only those in sight are drawn.
- [x] **Find:** slices of 8 ms, one list of matches for the count, the bar and the overview.
- [x] **Words:** nearest the caret first, at most 2,000, kept per piece of text.
- [x] **Proposals:** compared from the last lines both sides agreed on.
- [x] **Diffs:** the marks and removed lines of untouched changes are moved, not made again. Far into a file, removed lines are drawn plain and take their colours when the grammar gets there.
- [x] **Split diffs** scroll in their own height.
- [x] **The Prism fallback** finds the visible tokens by binary search.
- [x] **`value`:** the docs send large files to `createCodeDocument`.

### 3. Download less

- [x] **Prism is out of the first load.** It loads for a language the engine lacks.
- [ ] **Completion, search and problems on demand: not done.** They would save at most 12, 6 and 7 KB, and most language packages import completion, so it would come back with the first file.
- [x] **Load ahead on intent.** The docs say when to call `preloadCodeEditor()`.

### 4. Every frame

- [x] **One element for each line number,** not two.
- [ ] **Joining neighbouring tokens: not done.** Only 5% of tokens have a neighbour of the same colour.
- [x] **The minimap** draws only the lines that came in.
- [x] **1x screens:** nothing to fix. The cost came from the bench, whose system font at weight 500 is drawn the slow way. With the code font it's 0.05 ms, as in the bare engine.
- [x] **Three rules elsewhere in the library** (App Shell, Questionnaire, Tool Call) made every line that came or went restyle its neighbours. They're rewritten, and `performance-usage.test.ts` fails on that shape.

### 5. React Native

- [x] **The languages run when they're needed.** They're over half of the page, which used to run all of them on each mount. They stay in it as text, so it needs no network.
- [x] Phases 1 and 2 arrive with the page, which starts its editor at once.
- [ ] **On real phones:** the time from mount to first code, memory and a key's delay. The numbers above are Chrome's 4x throttle. On an iPhone simulator it was looked at, typed in and switched between languages.

## Two bets

Each had a rule for stopping, and both stopped.

**A. The code in a shadow root: stopped, because phase 1 met its targets.** The page's CSS would never be tried on the code. Ten bare engines went from 62 to 11 ms of style time. The app's CSS also couldn't break the editor.

- What can go wrong: `data-slot` elements inside it can't be selected from outside (contract 1), labels can't point across the edge, widgets need slots, and selection in a shadow root differs between browsers.
- Stop if phase 1 already meets its targets, or if a public `data-slot` would have to go.

**B. Colours without elements: stopped after a prototype.** A fling took 5.2 ms instead of 5.5, 6% less, and the rule asked for 30%. The browser's Custom Highlight API colours ranges of text, so most of a line's elements would disappear.

- What can go wrong: it can set colour and background but not weight or slant, so comments and bold text keep their elements. MDN lists `::highlight()` as widely new only since March 2026, so older browsers need today's way too. The cost of thousands of ranges is unknown.
- Stop if a fling isn't 30% cheaper than after phase 4.

## Decided

On 29 December 2026:

1. **The first paint has no colours** until the engine is there. Nothing moves when they come, and it happens once a visit.
2. **An editor waits until it's near the screen,** with `loading="eager"` to start at once.

## Risks

| Risk                                                   | What we do                                                                                                             |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| An editor that waits is blank when it scrolls in fast  | The preview is real text at the final size. Start a screen ahead. Test with a fling                                    |
| The browser's own find misses text in a waiting editor | The preview holds the first lines only. It's already so for lines out of sight in a running engine. Say so in the docs |
| Someone styles or tests `span[data-token]`             | Not a public slot, but a changelog entry says it's `[data-token]` now                                                  |
| An engine built outside the page measures zero         | It measures again when it goes in, as in the prototype. Check a hidden tab, a dialog and a resizable panel             |
| Fixing a conflict's cost breaks its colours            | The tests for conflicts at the top, at the end and nested inside other code stay, plus one that types inside a marker  |
| The numbers are from one Mac                           | WebKit and Firefox were measured too. A real slow laptop and real phones weren't                                       |

## How this was measured

- **Machine:** shared with other sessions, load average 9 to 60. Times are main-thread CPU time, checked against instructions retired by the page's process. Scenes were compared inside one run.
- **Scenes:** the registry's own source in a production build, with the site's stylesheet, on 60, 5,000 and 50,000 lines of real TypeScript.
- **Scripts:** the repo's bench is `apps/web/registry/fabricator/__tests__/perf/code-editor.perf.mjs`. The scratch ones are in `tmp/code-editor-ui/perf/` (gitignored).
- **Other engines** were timed by how long the page couldn't answer a message it sent itself, so those numbers don't compare with Chrome's CPU time.
