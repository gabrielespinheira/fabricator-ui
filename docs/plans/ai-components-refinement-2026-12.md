# AI components refinement (December 2026)

The user asked for a second refinement pass over the AI and chat components, one sub-agent per component, with the main session as reviewer and orchestrator. The first pass is in [`component-refinement-2026-12.md`](component-refinement-2026-12.md).

## Decisions

- **Bubble is removed.** It duplicates Message. Removing an item is a breaking change (contract 1): its registry item, docs page, examples, native item and demo entries go, its users (`messenger-01`, `assistant-01`, examples) move to Message, and the changelog gets a breaking entry with the migration. The editor's bubble menu is unrelated and stays.
- **Attachment takes the Chat Input attachment look** and becomes the one attachment implementation: Chat Input renders Attachment, and Attachment gains a full preview (large view, zoom, keyboard navigation between attachments). Public exports stay unless a breaking entry says otherwise.
- **Message drops avatars from its default composition** (examples, blocks and docs show none); the avatar part stays available.
- **Tool Call takes Relay's session UI as its reference** (read-only: `/Users/gabs/Dev/app-ideas/relay/apps/client/src/features/session/`). Nothing in the Relay repository is edited.
- Changes stay additive unless stated. Base and native trees both change, or a dated parity exception explains why not. No new dependencies.

## Order and status

Dependencies set the order: Message before Message Scroller, Attachment before Chat Input, Chat Input before Model Picker and Questionnaire, the collapsible results before Tool Call.

| #   | Item                                                                                                                  | Status |
| --- | --------------------------------------------------------------------------------------------------------------------- | ------ |
| 1   | Bubble: remove, migrate users to Message                                                                              | done   |
| 2   | Message and Message Actions: squircle, colours, no avatars, hover time                                                | done   |
| 3   | Message Scroller: reuse components, UX, docs examples                                                                 | done   |
| 4   | Attachment: Chat Input look, full preview with zoom and keyboard                                                      | done   |
| 5   | Chat Input: squircle radius, balanced icons, configurable first example                                               | done   |
| 6   | Model Picker: alignment, effort animations, back navigation, keyboard                                                 | done   |
| 7   | Questionnaire: buttons, arrows and number keys, with Chat Input                                                       | done   |
| 8   | File Diff: stable radius while collapsing                                                                             | done   |
| 9   | Test Results: collapsed alignment, polish                                                                             | done   |
| 10  | Todo List: collapsed alignment, richer UI                                                                             | done   |
| 11  | Tool Call: Relay-grade variations, streaming, shimmer, composition                                                    | done   |
| 12  | Image Generation: alignment, interactive generation animation                                                         | done   |
| 13  | Dev logs: `bun run dev`, docs pages and native demo log nothing                                                       | done   |
| 14  | Model Picker: squircle popover, 2px row gap, effort at the bottom, trigger sizing, React and React Native performance | done   |
| 15  | Chat Input: optional + button, larger concentric radius, React and React Native performance                           | done   |

Round 4 (2026-12-13, after the user's review): Model Picker and Chat Input ship in Relay, so both are profiled on web and native (renders per keystroke, per hover and per open) and tuned before polish lands. Row 13 runs first so every later check reads a clean log.

## Done when

- Every row is `done`, each reviewed from its screenshots and checks.
- `bun run registry:build`, `bun run check`, `bun run test`, `native:parity --strict` and the React Native typecheck pass on the final tree, and `bun run perf` passes if any `:has()` rule changed.
- `apps/web/content/docs/changelog/unreleased.mdx` covers each change, with Bubble's removal marked breaking.
