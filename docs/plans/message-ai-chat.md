# Message for AI chat

Status: built, in review (2026-12-18).

## Goal and scope

Make Message the transcript an AI chat product ships with: readable text, an unframed assistant reply that renders Markdown as it streams, and file, skill, artifact and card mentions drawn as the same chips the composer draws. A turn should hold a long, complex reply (headings, lists, code, tables, citations, tool calls) and still look finished.

In scope: Message on web and React Native, a new `message-response` item, a mention hook in Markdown, a shared mention model that Chat Input also uses, the docs pages, the `assistant-01` block, and the skill and design guides. Chat Input changes only its field size and where its mention splitting lives; Message Scroller only its turn gap. Out of scope: a new reasoning component (Tool Call's `thinking` kind and Tool Call Group already cover it), linkifying URLs in user text, a queued-message state, selection actions, and message search.

## Decisions

Chosen by the user on 2026-12-17.

| #   | Decision              | Choice                                                                                                   | Not chosen                                                           |
| --- | --------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1   | Reading size          | 16px on every density, with `size`: `sm` 14, `default` 16, `lg` 18                                      | 15px fixed; follow density at 15/16/17                               |
| 2   | Where the reply lives | `MessageResponse` in a new `message-response` item (Message + Markdown), so `add message` stays lean     | Inside `message` (every install pulls the parser); composition only |
| 3   | Where mentions render | Sent text and replies: replies chip `@file`, `/skill` and inline-code paths the app's resolver knows     | Sent text only                                                       |
| 4   | Extras                | Chat Input at 16px on desktop, long message fold, edit-in-place example                                 | Queued-message example                                               |

## Today

Observed in the code and on the docs page (light and dark, `localhost:4000/docs/components/message`, `/view/base-fabricator/assistant-01`):

- **Text is interface-sized.** `.cn-message` and `.cn-message-bubble-content` use `--type-body-size`: 14px on a 20px line, 13px in compact density (`registry/styles/fabricator/message.css:4`, `:54`). Markdown defaults to 16px and keeps its size in every density, so a Markdown reply beside a user bubble is a size apart. `assistant-01` forces it down with `<Markdown size="sm">` (`assistant-message.tsx:88`).
- **The reply has no part of its own.** It's `MessageBubble variant="ghost"`, whose content keeps a transparent 1px border and indents the text a pixel from the steps and actions: `assistant-01` patches it with `className="border-0"` (`assistant-message.tsx:87`). Streaming, citations and "Thinking…" are wired by hand in every app (`assistant-message.tsx:98` hand-builds the Thinking line).
- **Mentions stop at the composer.** Chat Input tints `@` files, `/` skills, `$` artifacts and `#` cards while typing, draws picked ones as chips and hands `onSubmit` structured `parts`. Nothing renders those parts or sigils once sent: a sent message shows `@checkout.ts` as plain text.
- **The docs lead with a messenger.** The page's demo is a two-person chat with a typing marker. The only AI guidance is one sentence; `message-markdown` exists in `examples/base/` but no page shows it.
- **Long user messages grow without limit.** A pasted log or spec fills the screen; the fold is only an example (`message-bubble-collapsible`).
- **The composer and the transcript disagree.** Chat Input's field is 14px from `md` up and 16px below, and its comment says "as the transcript" (`chat-input.css:68`), so it would drift once Message changes.

## Expected behavior

### A turn

```text
MessageScroller
├── Message align="end"                      the person
│   └── MessageContent
│       ├── Attachment…                      files they sent
│       ├── MessageBubble
│       │   └── MessageBubbleContent
│       │       └── MessageText              text + mention chips, folds past 12 lines
│       └── MessageFooter reveal="hover"     Edit, Copy, time
└── Message                                   the assistant
    └── MessageContent
        ├── ToolCallGroup                    "Read 2 files, ran 1 command", thinking included
        ├── MessageResponse streaming        Markdown, mentions, citations, unframed
        └── MessageFooter                    MessageActions: copy, retry, rate, 2 / 2
```

### Reading size

- Text in bubbles and replies is 16px on every density, or the base type where that's larger (`max(1rem, var(--type-base-size))`, so phones and spacious grow it). Bubbles use a 24px line, replies Markdown's 1.65. Headers, footers and reactions stay caption-sized.
- `size` on `Message` picks `sm` 14px for side panels and inspectors, `default` 16px, or `lg` 18px for a reading mode. `MessageResponse` follows the message's size unless it sets its own.
- A one-line bubble is 46px tall: the 24px line, 10px block and 16px inline padding, and the 1px border every variant keeps for `outline`, so it reads as a capsule in Pill and Squircle and a soft card in Rounded. Bubbles keep the 80% cap; ghost and replies span the row.
- Message Scroller's gap between turns grows from 20px to 24px; messages from one sender keep MessageGroup's 4px.

### The person's message

- `MessageText` renders the sent text with its line breaks. Given Chat Input's `parts`, each mention part is a `MessageMention` chip. Given plain text (what most apps store), it finds mentions by `mentions` sigils and `isKnownMention`, the same props and boundary rules as `ChatInputTextarea`, so what was typed is what shows.
- A chip has the composer's tint for its sigil or kind: files `@` info, skills `/` violet, artifacts `$` warning, cards `#` success, anything else the primary role. It shows its icon (when given) and its name. `renderMention` turns a chip into a link or button, such as opening the file; without it the chip is text.
- Past 12 lines a bubble folds: its last line fades out and Show more sits under it. Show more expands in place and becomes Show less. The fold is decided before paint, so nothing jumps. `maxLines={false}` turns it off.
- Edit (example): the footer's Edit swaps the bubble for a Chat Input holding the text and its chips. Esc or Cancel puts the bubble back; Send starts a new branch, and the user message's footer shows the `MessageBranch` "2 / 2" pager.

### The assistant's reply

- `MessageResponse` is the reply's text: unframed, start-aligned, the row's full width, no stray border. It renders its Markdown string with Markdown's headings, lists, tasks, quotes, code blocks (Syntax Highlight with Copy), tables that scroll sideways, images and links.
- `streaming` repairs the unfinished end, fades in the last words and shows a caret, as Markdown does today. While streaming with no text yet it shows "Thinking…" with the shimmer (`placeholder` changes it), in a `role="status"` line. Finished and empty, it shows "No response" in muted text.
- With `mentions` and `isKnownMention`, `@`, `/`, `$` and `#` tokens in text, and inline code whose whole text the resolver knows (`src/checkout.ts`), render as `MessageMention` chips. Code blocks, links, URLs and email addresses are never scanned. While streaming, a token at the very end waits until a boundary follows it, so a chip appears once, whole.
- `components` passes through to Markdown, so `cite` (Citation's `CitationGroup`), `a` and `img` work as they do on Markdown.
- Reduced motion: the word fade and the shimmer stop; the caret stays.

### Docs

- The Message page leads with an AI conversation: a user bubble with a file chip, a skill chip and an attachment; a reply with a short paragraph, a list, a file chip, a code block and its actions; then a second question with a reply that streams behind a Replay button. The messenger conversation moves to a "Messaging" section further down.
- New sections: Text size, AI replies (pointing to Message Response), Mentions and skills, Long messages, Edit a message. New API rows for `size`, `MessageText` and `MessageMention`.
- A new Message Response page shows streaming, Thinking, empty, mentions, citations, code and tables, and maps AI SDK `UIMessage` parts: `text` → `MessageResponse`, `reasoning` → `ToolCall kind="thinking"`, `tool-*` → `ToolCall`, `file` → `Attachment`, `source-*` → Citation.

### React Native

Same parts and props. A mention is nested Text: its colour in medium weight with the icon joined to the name by a word joiner, and no wash, because a nested Text's background takes no padding or corners and stops short of an inline icon (dated `mention-chip` exception; checked on a device). The fold uses `numberOfLines` and a hidden measuring Text to decide whether Show more appears, and stops at the last line. `MessageResponse` uses the native Markdown, which gains the same mention hook, and pulses its Thinking line. Sizes are fixed 14, 16 and 18 points, as cva size classes on the TextStyle (a `data-[size]` variant there is resolved by dropping its prefix, and Uniwind never generates a class that only appears behind one).

## Technical approach

### `message` (additive, contract 1)

- `Message` gains `size` (`data-size`), which sets `--message-text-size` and `--message-text-leading`. `.cn-message`, `.cn-message-bubble-content` and the new parts read those variables instead of `--type-body-size`, with `text-sm`, `text-base` and `text-lg` as Markdown uses (they pass `density-usage.test.ts`, which flags `text-[Npx]`).
- New parts: `MessageText` (`data-slot="message-text"`) and `MessageMention` (`data-slot="message-mention"`, `useRender` for links and buttons, as `MessageBubbleContent` does).
- Bubble padding moves to `py-(--density-10) px-(--density-16)`; the ghost variant drops its transparent border, so `assistant-01`'s `border-0` goes. The header and footer inset stays 4px for bubbles and 0 for unframed content.
- The avatar's `-translate-y-6` lift and the ghost header/footer inset use `group-has-*`, an ancestor `:has()`. `page.perf.mjs` already inserts `data-slot=message` nodes; if the trace shows those rules restyling beyond the message once replies stream, replace them with sibling selectors (`[data-variant=ghost] ~ [data-slot=message-footer]`) and a context-set attribute, as the native tree's `MessageContext` does.
- The fold measures `scrollHeight` against the clamp in a layout effect with a `ResizeObserver`, so the decision lands before paint. The fade is one mask on one bubble (not per line or per row).

### Mentions, shared

- New `lib/mention-model.ts`: `splitMentions(text, sigils, isKnown)` with Chat Input's boundary rules (start or after whitespace or an opening bracket; ends at whitespace or closing punctuation), and `getMentionTone({ sigil, kind })` mapping to `info | skill | warning | success | primary`.
- `splitChatInputMentions` in `chat-input-model.ts` delegates to it and keeps its export and behavior. The file ships in `chat-input`, `message` and `markdown`, as `lib/citation-model.ts` already ships in more than one item.
- `.cn-message-mention` repeats `.cn-chat-input-mention`'s tints by tone (the composer chip can't add padding because it sits over a textarea; the sent chip can add 2px inline padding and the icon). A style test fails if the two tint lists drift.

### Markdown (additive)

- Same port pattern as `cite`, so Markdown never imports Message: `mentions` (sigils), `isKnownMention(label, { code })` and `components.mention`. Text runs split by `splitMentions`. Inline code is offered as a sigil-less token only when `components.mention` is set. Code blocks, link text, autolinks and emails are skipped.
- Streaming: `prepareStreamingMarkdown` already trims unfinished marks; the mention split leaves the last token as text while `streaming` and no boundary follows it.
- The native Markdown gets the same props.

### `message-response` (new item)

- `registry:ui`, files `ui/message-response.tsx`, style `registry/styles/fabricator/message-response.css`, `registryDependencies` on `message` and `markdown` (namespaced on build, contract 3).
- `MessageResponse` renders `Markdown` with the message's size (read from a `MessageContext` the web `Message` gains for this, or `size`), `streaming`, `components` and the mention props, defaulting `components.mention` to `MessageMention`. Thinking and empty states live here.
- One source for every base: it composes only Message and Markdown (contract 5 holds; no base primitive of its own).
- Registered in `GROUP_BY_SLUG` under AI, the homepage catalog, `skills/fabricator/components.md`, `meta.json`, with a native demo `examples/native/message-response-example.tsx`.

### Chat Input (decision 4)

`.cn-chat-input-textarea` keeps `text-base leading-6` at every width instead of switching to `--type-input-size` from `md`. The pill's one-line height grows 4px; `nextChatInputStacked` and the overlay chips are measured against the field, so they follow. The native field goes to 16 points.

### Performance

`markdown.perf.mjs` gains a pass that streams the 20,000-character reply through `MessageResponse` with mentions on. Budget, from the chat expansion plan: no long task over 16ms at 60 tokens a second, and the last 2,000 characters cost within 10% of plain Markdown. `page.perf.mjs` must show no new restyle growth for inserts inside a message. Judge in a production build.

### Blocks and guides

- `assistant-01`: questions use `MessageText` with chips; replies use `MessageResponse` (drops `border-0`, `size="sm"` and the hand-made Thinking line). `messenger-01`: checked at the new size.
- `DESIGN.md`, "Small and precise" and "AI and chat": interface text stays 14px; reading text in a transcript or document is 16px; replies are `MessageResponse`; sent mentions are chips.
- `skills/fabricator/components.md`: `message` and the new `message-response` rows.

## Implementation

- [x] Before screenshots: the Message docs page (every preview), `assistant-01` and `messenger-01`, light and dark, phone and desktop widths, saved under `tmp/message-ai/before/`.
- [x] Write `lib/mention-model.test.ts`: boundaries, sigils, unknown labels, brackets and punctuation, emails and URLs, and parity with `splitChatInputMentions` on the existing Chat Input cases. Then add `lib/mention-model.ts` and point `splitChatInputMentions` at it; Chat Input's tests stay green.
- [x] Write Message tests (`__tests__/message.test.tsx`): `size` default and values, `MessageText` with `parts`, with sigils and `isKnownMention`, unknown mentions as text, `renderMention`, line breaks, and the fold decision from measured heights. Then build `size`, `MessageText`, `MessageMention`, the fold and the CSS (padding, ghost border, tones, tint parity test).
- [x] Write Markdown mention tests (paragraphs, lists, table cells, inline code, never code blocks, links or emails, streaming tail). Then add the hook to web and native Markdown.
- [x] Write `message-response` tests: Thinking in a status line while streaming and empty, "No response" when done and empty, `aria-busy` while streaming, default mention chips, `components.cite` passed through. Then build the item, its style map entry and registry declaration.
- [x] Trace style recalc while a reply streams inside a Message with a footer and an avatar; replace the `group-has-*` rules if they restyle beyond the message.
- [x] Message Scroller turn gap to 24px.
- [x] Chat Input field at 16px on every width, web and native (decision 4); check the stacking and chips.
- [x] Native: `size`, `MessageText`, `MessageMention` (inline `View` chip, checked on a device for baseline and wrapping, or tinted text with a dated parity exception), fold, `MessageResponse`; `examples/native/message-example.tsx` and the new `message-response-example.tsx`; `bun run registry:native`.
- [x] Examples: rewrite `message-demo` as the AI conversation; add `message-mentions`, `message-long`, `message-edit`, `message-size`, and `message-response-demo`, `-streaming`, `-states`, `-mentions`, `-citations`; keep the messenger demo as `message-messaging`.
- [x] Docs: rewrite `message.mdx` as above; add `message-response.mdx`; add the mention section to `markdown.mdx`; point `chat-input.mdx`'s parts section at `MessageText`; regenerate the React Native differences guide with `bun run --cwd apps/web native:differences`.
- [x] Migrate `assistant-01`; check `messenger-01`.
- [x] Group entry, homepage catalog card (re-measure its height at 16px), skill catalogue, `DESIGN.md`, and `docs/STYLES.md` if it lists density-exempt text.
- [x] Changelog: `unreleased.mdx` sections for Message, Message Response (new), Markdown and Chat Input; `new: [message-response]`, `updated: [message, markdown, chat-input, message-scroller]`.
- [x] Perf: the `MessageResponse` streaming pass in `markdown.perf.mjs`; run `bun run perf`.
- [x] Full `bun run registry:build`; `bun run check`; `bun run test`; `bun run --cwd apps/web native:parity --strict`; `bun run demo check`; `bun run rebrand --check`.
- [x] After screenshots at the same viewports and themes; compare with the before set; keyboard-only pass and axe on the Message, Message Response, Markdown and Chat Input pages and `assistant-01`.
- [x] React Native: the Message and Message Response demos on a simulator, light and dark.

### Deviations from the plan

- No `--message-text-size` variables: `size` on `Message` and `useMessageSize()` carry it; web sizes use `max()` with the type scale.
- Web chips are padded (`px-[0.2em]`, `box-decoration-clone`) instead of ringed: a ring reached past the line box and chips on neighbouring lines met. The tint test ignores ring classes.
- Native chips are coloured text with an icon (see React Native). Native fold has no fade.
- Shared libs ship as Fabricator `registry:lib` items `mention-model` and `message-model`; a base item listing a shared lib file compiled its import to `@/lib/…`.
- The edit example's version pager sits under the reply, since its labels say "reply".
- `isKnownMention` must be stable: an inline arrow makes the end of a 20,000-character stream cost 72ms of script against 22ms at its start. The docs and the chat rule say so; the memo stays keyed on the function so a known set that loads late redraws old replies.

### Verification (2026-12-18)

- Perf: `MessageResponse` with mentions streams the last 2,000 characters in 16.4ms of script, plain Markdown 17.3ms, its start 16.7ms. `page.perf` fails at HEAD too (835 elements restyled per insert with HEAD's globals; 837 at HEAD's source) and this change doesn't move it.
- `bun run check`: passes (31 of 31 tasks).
- `bun run test`: 5,927 pass; 7 fail outside this change (`calendar` on today's date, `markdown-corpus` reading a gitignored `tmp/relay-review/.cache`, `sounds` only under load).
- `native:parity --strict`: Message and Message Response clean; `text` (typography) open.
- `react:size --update` recorded once both this and the typography change were final: Message JS +6.5KB minified (+2.2KB gzip), Markdown +1KB gzip for mentions, Message Response 77KB gzip with Markdown; CSS grew across the board with the type scale.
- Axe: previews, `assistant-01` and `messenger-01` clean; the docs shell's `region` rule fires on every page.
- Simulator: Relay iPhone, light and dark: chips, sizes (24 and 28pt lines), fold and Show less, streaming caret, Thinking and No response.

## Acceptance Criteria

| Observable outcome                         | Verification                                                                                                                                                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Reading size                               | On the Message page at default density, a bubble's and a reply's computed `font-size` is 16px. Set `data-density="compact"` on the preview: still 16px. `size="sm"` gives 14px, `lg` 18px.                    |
| One-line bubble shape                      | Measure a one-line bubble: 46px tall at default size, in Rounded, Squircle and Pill. Screenshot each.                                                                                                        |
| Reply is unframed and aligned              | In `assistant-01`, the reply's first glyph, the steps' icon column and the first action icon share one left edge (measured within 0.5px); no `border-0` in the block.                                        |
| Sent mentions from parts                   | Submit "Fix @checkout.ts with /review" from the Chat Input demo into the transcript example: two chips, blue file with its icon, violet skill. Unit test covers the same parts.                              |
| Sent mentions from plain text              | `MessageText mentions={["@","/"]} isKnownMention` on stored text renders the same chips; `@unknown` and `a@b.com` stay text (unit test).                                                                      |
| Chip opens                                 | With `renderMention` returning a link, Tab reaches the chip, Enter follows it, and its name reads as the link's name (keyboard pass + axe).                                                                     |
| Reply mentions                             | A reply containing `` `src/checkout.ts` `` and `/review` with a resolver renders chips; the same text in a fenced code block or a link stays as code and link (Markdown unit test).                           |
| Streaming tail                             | Stream "Open @checkout.ts now" token by token: the chip appears once, after the space, and never flashes as text-then-chip-then-text (unit test on the split + manual replay).                                 |
| Thinking and empty                         | `MessageResponse streaming` with "" shows "Thinking…" with `role="status"`; `streaming={false}` with "" shows "No response" (unit tests); reduced motion stops the shimmer (manual, emulated).               |
| Long message fold                          | Paste a 40-line log as a user message: it shows 12 lines with a fading last line and Show more, with no layout shift on load (Performance panel CLS 0); Show more expands, Show less folds; a 5-line message has no button. |
| Edit in place                              | In the edit example, Edit opens Chat Input with the text and chips, Esc restores the bubble, Send adds the reply and the "2 / 2" pager steps between versions (manual, keyboard only).                        |
| Composer matches transcript                | At 1280px, Chat Input's field and a sent bubble both compute 16px; the pill still stacks only when the draft wraps (Chat Input tests + manual).                                                               |
| Tint parity                                | The style test compares `.cn-message-mention` and `.cn-chat-input-mention` tints and fails if they differ.                                                                                                    |
| Streaming cost                             | `bun run perf`: the `MessageResponse` pass has no long task over 16ms and its last 2,000 characters within 10% of plain Markdown; `page.perf` restyle counts don't grow.                                     |
| Contract and registry                      | `bun run registry:build` passes; `component-page-set.test.ts` finds the `message-response` page; `explorer-coverage.test.ts` finds its group and native demo; existing exports and `data-slot` values unchanged. |
| React Native parity                        | `native:parity --strict` passes; the simulator shows chips on the text baseline (wrapping mid-sentence), the fold and a streamed reply at 16pt in light and dark.                                             |
| Visual quality                             | Before and after screenshots at matching viewports, light and dark, phone and desktop, attached to the PR; axe clean on the touched pages.                                                                   |

## Definition of Done

Every implementation item checked and every criterion verified, with these passing on the final tree: `bun run registry:build`, `bun run check`, `bun run test`, `bun run perf`, `bun run --cwd apps/web native:parity --strict`, `bun run demo check` and the React Native typecheck it runs, and `bun run rebrand --check`. The changelog, docs pages, `DESIGN.md` and the skill catalogue describe what shipped. A failed, skipped or unverified check keeps this plan open.
