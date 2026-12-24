# AI chat guide

Status: built (2026-12-19), uncommitted. Open: several Threads on one page share the "Conversation" region label (axe landmark-unique), on the Thread docs page.

## Problem

The AI group lists 24 components with one page each. No page says which to start from or how they fit, so the library reads as a kit to assemble by hand. A full chat is already `<Thread controller={thread} />`; the docs don't lead there.

## Outcome

A page at `/ai`, "AI chat, part by part": a whole AI app built from Fabricator UI that explains its own structure. It fills the window in App Shell, without the site's header (a `(view)` route, like the App Shell playground):

- **Sidebar:** Fabricator AI's chats in three groups (Conversations, Agent work, Your UI), each playing a run that shows one lesson's parts. No links to blocks: the page is one app, not a gallery.
- **Content:** one composed Thread with every lesson's options applied, and a composer with files, a search tool, dictation, the model picker and the context meter.
- **Side panel (the inspector):** Structure (the live part tree, read from the page's `data-slot`s, and every AI component by layer), Props (the selected part's path, role, docs and its lesson's options) and Code (the lesson's code, changed lines marked).
- **Inspect:** in the sidebar's footer (or I), with replay and a link back to the site. App Shell's own header keeps the chat's title and the panel trigger. Landmarks get outlines and names; pointing names any part; clicking selects it instead of using it.

## Lessons

A part's lesson decides its props and code.

| Lesson     | Parts                                                                | Options                                                                    | Chat                                                                                                        |
| ---------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| App Shell  | AppShell, Sidebar, AppNav, panels                                    | none                                                                       | all                                                                                                         |
| Thread     | Thread, ThreadViewport, ThreadEmpty, ThreadSuggestions, Message Text | Greeting placement, starters, size                                         | New chat, Do I need cash?, Check my itinerary (long message folds), Planning the trip (six-message history) |
| Replies    | Message, Message Response, Reasoning, Citation, Message Actions      | Assistant author, thinking, sources                                        | Where to stay, Three-day guide (long markdown: headings, list, table, quote)                                |
| Composer   | Thread Composer, Chat Input, Attachment, Model Picker                | Default or your own, files, search, dictation, model picker, context meter | all                                                                                                         |
| Work       | Chain of Thought, Tool Call, File Diff, Todo List, Trace             | Steps, narration                                                           | Fix the museum day, Is my flight on time? (failed tool, Retry, branch 2/2)                                  |
| Requests   | Tool Approval, Questionnaire (`askUser`)                             | Approval or question, where it waits                                       | Book dinner                                                                                                 |
| Your UI    | Chat Component, Artifact                                             | Inline or panel                                                            | Walk through Alfama, Pick a hotel (Choose sends a message), Weather this week                               |
| Your model | `useAiSdkThread`, `useLocalThread`, adapters                         | Backend                                                                    | Best day trip                                                                                               |

## Decisions

- **A site page, not an MDX page.** It needs the whole window. Component pages stay at `/docs/components/<name>` (contract 10) and link here.
- **The structure is read, not written.** The inspector reads the live page by `data-slot` (`_lib/anatomy.ts`), so the tree always matches what renders.
- **Code comes from options, in a pure module** (`_lib/lesson-code.ts`) with tests, drawn by the registry's own Syntax Highlight.
- **Real components, scripted runs.** The real Thread on `useLocalThread` and a stand-in model on a clock, like the blocks. A chat plays when opened, and again when an option its run reads changes.

## Done when

- Every chat plays; every option changes the chat or its code; Inspect names and selects every listed part.
- Light and dark, phone and desktop widths, keyboard only, axe clean.
- `bun run check` and `bun run test` pass; the changelog has a section.
