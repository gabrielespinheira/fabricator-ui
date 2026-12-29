# Code Editor performance: free until you look at it, fast at any size

Status: plan, written on 29 December 2026. Nothing here is built. It follows [`code-editor.md`](./code-editor.md), whose phases are done.

## The answer in short

**Typing is already fast. Opening is what hurts a page.**

- A key in a 5,000-line file costs 3.9 ms of CPU. CodeMirror's own basic setup costs 2.9 and a bare engine 1.9, and there are no long tasks. Work there would buy little.
- Ten small editors on one page block it for about 0.2 s, and for 0.7 to 0.8 s on a processor four times slower. Three quarters of that is the browser working out styles, because each engine restyles all of its elements five times as it starts.
- Four things grow with the file and shouldn't: find, a merge conflict, a controlled `value` and the word list.
- A page downloads 87 KB before the engine starts to load. 37 KB of it is a second highlighter, used only for the first paint and for languages the engine lacks.

A throwaway prototype of phase 1's changes took ten editors from 196 to 72 ms. **If only one phase gets built, build phase 1.**

## Goal and scope

A Code Editor that costs a page nothing until it's about to be seen, opens without a dropped frame, and takes the same time per key at 50,000 lines as at 500.

**In scope:** the web component, what it downloads, and the same engine inside the React Native page.

**Out of scope:** another engine, new features, and any change to how it looks. Nothing here removes a prop, an export or a `data-slot`.

## Today, and the targets

CPU time on the main thread (script, style and layout), median of 2 or 3 rounds, in headless Chrome 159 on an Apple silicon Mac. "Slow" is Chrome's 4x CPU throttle. Gzipped sizes come from the built package.

| What someone does                                 | Today                             | Target                   | Prototype                 |
| ------------------------------------------------- | --------------------------------- | ------------------------ | ------------------------- |
| Opens one 60-line editor, code already loaded     | 19 ms, 2,627 elements restyled    | 8 ms, under 950          | **7.4 ms, 918**           |
| Opens a page with ten                             | 196 ms, in one block              | 75 ms                    | **72 ms**                 |
| The same, with three of the ten in sight          | 196 ms                            | 40 ms                    | **38 ms**, by mounting 3  |
| 9 ms, block of 451                                |
| Types in 5,000 lines                              | 3.9 ms a key                      | Never slower             |                           |
| Types in 50,000 lines with one conflict           | 12.1 ms a key, 6.8 MB of garbage  | 5 ms, under 1.5 MB       |                           |
| Types in the find bar over 50,000 lines           | 139 ms a key, 9 long tasks        | 15 ms, no long task      |                           |
| Watches an agent's proposal arrive in 5,000 lines | 7.0 ms an update, worst 23        | 3 ms, worst 10           |                           |
| Types in a diff of 5,000 lines                    | 5.6 ms a key, worst task 17 to 27 | 4.5 ms, worst 12         |                           |
| Flings through a file, a new screen every frame   | 7.7 ms a frame                    | 4.5 ms                   | **6.1 ms**, one line only |
| Scrolls with the minimap on                       | 2.2 ms a frame, 1.5 without       | 1.8 ms                   |                           |
| Downloads the page's part, then the engine        | 87 KB, then 212 KB                | 50 KB, then under 175 KB | **50 and 175**, by build  |

## What costs, and why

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

### What is fine, so leave it alone

- **The optional features.** Folding, guides, bracket colours, sticky lines, overview marks, bracket closing and suggestions cost 5% of a key together. Turning them off by default would lose features and gain nothing.
- **React.** It commits nothing while someone types. A parent that renders again costs ten editors 0.02 ms.
- **Idle.** Ten editors do no work while nobody touches them.
- **The parser's long tasks.** Opening 50,000 lines gives one or two tasks of 50 to 75 ms. That's CodeMirror reading ahead, in idle time, and in Chrome it stops for a waiting key. The slice length is fixed in its source.
- **A long `value` that is streamed in.** 2.3 ms an update at 5,000 lines.

## Phases

Each one ships by itself. Phase 0 comes first; after phase 1 the order can change.

### 0. Make it measurable

The bench (`bun run perf code-editor`) only covers opening and typing in one uncontrolled editor.

- [ ] Add scenes: ten editors, a conflict, `original`, both diffs, a growing proposal, a controlled `value`, find, a fling, and the minimap on and off.
- [ ] Gate on what a busy machine can't change: elements restyled, passes over 40 elements, allocated bytes, and instructions per action. Print milliseconds, but don't fail on them. During this work the same code gave 5.5 and then 9.8 ms a key within minutes.
- [ ] Give the fixture the same parts at HEAD and now. The minimap and the status labels have new defaults.

### 1. Open once, and only when needed

- [ ] **One pass instead of five.** Build the engine outside the page and put it in finished. Give the overview marks a box of their own that is there from the start. Cover the engine with the preview instead of hiding it.
- [ ] **Skip the preview** when the engine is already loaded.
- [ ] **A tag of our own for tokens.** CodeMirror's marks take a `tagName`, so tokens become `<code-token>` and the page's `span` rules stop being tried on them. Class and `data-token` stay. This one line gives a third off the style time of a fling.
- [ ] **Start near the viewport.** The preview stands in, at the right height, until the editor is within a screen of being seen. Focus, a pointer, `actionsRef`, find and `autoFocus` start it at once. A prop starts it straight away.
- [ ] **One engine per task.** Editors that come into sight together start one after another, so no block is longer than one engine.
- [ ] **Count lines once** and hand the result on.

**Gate:** the first three rows of the table, and the page still doesn't move when the engine arrives (the first-paint tests in `code-editor.browser.mjs`).

### 2. The same time at any size

- [ ] **Conflicts.** Find markers in the changed lines only and move the rest with the edit. Give the parser its gaps from that list, so it never reads the file as a string.
- [ ] **Find.** One count per search, in slices of 8 ms that a new key cancels. Keep the matches, so "3 of 120" is a lookup and a caret move counts nothing. The overview takes its marks from the same list.
- [ ] **Words.** Collect them once in idle time, starting near the caret, and update them from edits.
- [ ] **Proposals.** While one grows, compare only from the last line both sides agreed on.
- [ ] **One-column diffs.** Keep the removed lines whose text and place didn't change.
- [ ] **The Prism fallback.** Find the visible tokens by binary search instead of a filter.
- [ ] **`value`.** Document `createCodeDocument` as the way to hold a large file. Don't delay `onValueChange`: a controlled input that lags is a bug.

**Gate:** each action costs at most 1.3 times as much at 50,000 lines as at 5,000.

### 3. Download less

- [ ] **Take Prism out of the first load.** 87 to 50 KB. It loads only when a file is in a language the engine lacks, which also takes the engine from 212 to 175 KB.
- [ ] **Load what is asked for:** completion and bracket closing when the editor takes focus, search when find opens, problems when there are some. They're about 13, 6 and 6 KB.
- [ ] **Load ahead on intent.** Hovering a file's tab, or a page that knows it will show code, calls `preloadCodeEditor()`. It exists; the docs should say when to use it.

**Gate:** `react:size` budgets set to the new numbers.

### 4. Every frame

- [ ] **Fewer elements per line.** Each line number is two elements and can be one. Join neighbouring tokens of a colour across the space between them.
- [ ] **The minimap** draws only the lines that came into it and moves the rest of its picture. Today it draws all of them on every frame.
- [ ] **1x screens.** There, scrolling redraws the code's picture, about 1 ms a frame off the main thread, where the bare engine doesn't. An opaque background and square corners didn't fix it. Find the cause before changing anything.

### 5. React Native

The page is 2,544 KB (851 KB gzipped) with every language inside, read from the app rather than downloaded. **Nothing about its speed has been measured,** so start there: time from mount to first code on a mid-range Android phone and an iPhone 12, memory, and a key's delay. Phases 1 and 2 reach it for free because it runs the same source. Split the languages out only if reading the script turns out to matter.

## Two bets

Both could make the editor faster than anything else on the web. Both can fail, so each is a prototype of its own with a rule for stopping.

**A. The code in a shadow root.** The page's CSS would never be tried on the code. Ten bare engines went from 62 to 11 ms of style time. The app's CSS also couldn't break the editor.

- What can go wrong: `data-slot` elements inside it can't be selected from outside (contract 1), labels can't point across the edge, widgets need slots, and selection in a shadow root differs between browsers.
- Stop if phase 1 already meets its targets, or if a public `data-slot` would have to go.

**B. Colours without elements.** The browser's Custom Highlight API colours ranges of text, so most of a line's elements would disappear.

- What can go wrong: it can set colour and background but not weight or slant, so comments and bold text keep their elements. MDN lists `::highlight()` as widely new only since March 2026, so older browsers need today's way too. The cost of thousands of ranges is unknown.
- Stop if a fling isn't 30% cheaper than after phase 4.

I'd try A first. It has a measured gain; B has only a reason to expect one.

## Decisions for you

1. **Should the first paint lose its colours?** Taking Prism out means that on a first visit the code shows plain until the engine arrives, then takes its colours in place. Nothing moves. I recommend yes: it's 37 KB less for every page with an editor, and the wait only happens once.
2. **Should an editor wait until it's near the viewport by default?** I recommend yes, with a prop to start at once. An app that counts on `onValueChange` or the engine being there before anyone scrolls to it would notice.

## Risks

| Risk                                                   | What we do                                                                                                             |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| An editor that waits is blank when it scrolls in fast  | The preview is real text at the final size. Start a screen ahead. Test with a fling                                    |
| The browser's own find misses text in a waiting editor | The preview holds the first lines only. It's already so for lines out of sight in a running engine. Say so in the docs |
| Someone styles or tests `span[data-token]`             | Not a public slot, but a changelog entry says it's `[data-token]` now                                                  |
| An engine built outside the page measures zero         | It measures again when it goes in, as in the prototype. Check a hidden tab, a dialog and a resizable panel             |
| Fixing a conflict's cost breaks its colours            | The tests for conflicts at the top, at the end and nested inside other code stay, plus one that types inside a marker  |
| The numbers are from one Mac, in headless Chrome       | Repeat phase 1's before and after in Safari and Firefox, and on a real slow laptop, before calling it done             |

## How this was measured

- **Machine:** shared with other sessions, load average 9 to 60. Times are main-thread CPU time, checked against instructions retired by the page's process. Scenes were compared inside one run.
- **Scenes:** the registry's own source in a production build, with the site's stylesheet, on 60, 5,000 and 50,000 lines of real TypeScript.
- **The prototype** patched the source inside the bench's bundle only. The slow row was tried without the token tag, and without the queue that is meant to break up its block. It covers the first three items of phase 1. It hasn't been through the browser tests.
- **Scripts:** `tmp/code-editor-ui/perf/` (gitignored). Phase 0 moves the useful ones into the repo.
- **Read, not measured:** the Prism fallback at size, the minimap's incremental drawing, and everything about React Native.
- Two runs of the bench stopped partway and one repo bench run lost its browser. 18 later rounds, half of them on HEAD, all finished, so I put it down to the shared machine.
