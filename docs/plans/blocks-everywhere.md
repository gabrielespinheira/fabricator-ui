# Blocks everywhere

Status: built 2026-12-30, waiting for review. Nothing is committed.

One order for two pieces of work: finishing the blocks we have on every platform, and seven new apps for an **Applications** tab. [application-blocks.md](application-blocks.md) keeps each new app's design, and [the native registry's README](../../apps/web/registry/native/README.md#blocks) keeps the porting rules. This file owns the order, the decisions and what counts as done.

## Goal and scope

Every app block runs on the web, in a desktop window, on iPhone, iPad and Android, and installs with one command. A person choosing a block can tell in one line which one they need.

- **In:** native versions of the 7 blocks that lack one, 7 new apps on every platform, the component work both need, Blocks in the desktop app, blocks in new Expo projects, and the docs.
- **Out:** backends, real accounts and uploads, native landing pages, and right-to-left layouts.

## Where things stand

Checked on 2026-12-30 at `18c672a87`.

| Where                         | Today                                               | At the end                   |
| ----------------------------- | --------------------------------------------------- | ---------------------------- |
| Web                           | 20 app blocks, 3 landing pages                      | 27 app blocks, 3 landings    |
| React Native, `fabcli add`    | 13 of 20                                            | 27 of 27                     |
| React Native demo             | 13 run, 7 say "Soon"                                | 27 run, no "Soon"            |
| Desktop app (Electron, Tauri) | No Blocks page                                      | All 27                       |
| New Expo project              | `create --blocks` drops the choice for mobile       | Blocks install into Expo too |
| Gallery                       | Two tabs. Mail and a whiteboard are in "Dashboards" | Three tabs                   |

What checking changed in the two earlier plans:

| They said                                        | What is true now                                                                                                                                                                              |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Right-to-left is broken in Calendar and Canvas   | It's out of scope by policy: Fabricator is left to right only (`COMPONENTS.md`, and the docs' introduction). The shared iPhone simulator is stuck in right-to-left, which is why it showed up |
| The code workspace waits for Code Editor 2       | Built, on React Native too. So `ide-01` moves up, and `saas-01`'s Files app is no longer blocked                                                                                              |
| Start once the native blocks are in the registry | Done, in `9316e6d16`                                                                                                                                                                          |
| `studio-01`'s floating video can't work natively | True today, and it's the same missing part as `video-01`'s mini player: a player that keeps playing while it changes place. Built once, both get it                                           |
| Boards needs no new component work               | Holds. Kanban already has covers and list editing on both platforms                                                                                                                           |

## Decisions

The three questions #2095 left open are settled here with its recommendations. Each can still change until a release publishes the names.

| #   | Decision              | Choice                                                                                                                                              |
| --- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | What Applications has | Whole apps, old and new. The 12 that aren't dashboards move in, so the tab opens full                                                               |
| 2   | Names                 | What the app is: `team-chat-01`. The product that inspired it is named once, on its card and page                                                   |
| 3   | Pens on a phone       | Yes: one finger draws, two move the board. It replaces that part of decision 3 in [canvas-2.md](canvas-2.md), and `whiteboard-01` gets it too       |
| 4   | Order                 | By family. A block that lacks a native version is ported beside the new app that shares its components, so each component is learned and fixed once |
| 5   | Shared logic          | `lib/` and `hooks/` are written once, for both platforms, from the first commit of a new app. A native file holds layout only                       |
| 6   | Native in one change  | No new "native later" entry. The 7 old ones are deleted as each port lands                                                                          |
| 7   | A block stands alone  | It never imports another block. When two need the same part, the part becomes a component                                                           |
| 8   | `saas-01` on native   | Last. It's 8,173 lines of screens over thirteen apps, so it reuses what the earlier ports teach, and its phone version opens one app at a time      |

## Order

Each step leaves the checks green and could ship by itself.

### 1. The gallery

What every later step plugs into.

- [x] Topics name their category. Applications sits between Dashboards and Marketing, with 12 blocks.
- [x] A block's gallery entry (`apps/web/lib/block-gallery.ts`) can say what inspired it and suggest a theme. Card, page, preview and the React Native demo read both.
- [x] Blocks in the desktop app: a page in its sidebar, and each block in a tab.
- [x] Docs that still say Assistant, Messenger and Calendar wait for native parts.

### 2. Small ports

They prove the recipe on the least code.

- [x] `copilot-01` (437 lines of screens)
- [x] `resource-timeline-01` (552)

### 3. Chat

- [x] **Emoji Picker**, web and native. It also replaces the hand-made menu in `saas-01`.
- [x] `team-chat-01`, the first new app. `messenger-01`, its relative, is already native.

### 4. Projects

- [x] `board-01` on native (1,603)
- [x] `boards-01`, over the same native Kanban

### 5. Video

- [x] **Video Player:** read and set the time, and keep playing while it moves to another place on the screen.
- [x] `studio-01` on native (332), with its floating player
- [x] `video-01`

### 6. Code

- [x] `agent-01` on native (1,228)
- [x] `ide-01`, over Code Editor 2

### 7. Social

- [x] **Media Grid**, web and native. It also replaces the photo dialog in `messenger-01`.
- [x] `social-01`

### 8. Drawing

- [x] **Canvas:** the hand-drawn look, on both platforms and in exports.
- [x] **Canvas:** pens on phones, in `whiteboard-01` too.
- [x] `sketch-01`

### 9. The last three

- [x] `onboarding-01` on native (2,011)
- [x] `browser-01`, whose tabs open the others
- [x] `saas-01` on native (8,173)

### 10. Getting them

- [x] `create --blocks` and `/create` offer blocks for Expo projects.
- [x] Every new or ported block installs into a fresh Vite, Next.js and Expo app, and each one builds.
- [x] Gallery pictures, the changelog, `skills/fabricator` and the React Native differences guide.
- [x] Android, an iPad on its side and dark mode, for all 27.

## A block is done when

1. Its main action works by pointer, touch and keyboard, and a test covers the rule behind it.
2. It has been opened and looked at: web at 390, 820, 1180 and 1440px, iPhone, iPad, light and dark. Android and the desktop window are looked at in step 10.
3. Loading, empty, error and long-name states can be reached in its sample.
4. `blocks:check`, `native:parity --strict`, `check`, `test` and the demo's own checks pass.
5. Its one-line summary says when to pick it over its relative.
6. A new app's files hold no product name or logo, and it stays under 5,000 lines of web and shared code.

## Risks

- **27 blocks to keep working.** Every component change now has 27 screens behind it. Shared rules and `blocks:check` are what keep that affordable, which is why decision 5 isn't optional.
- **Looking like a copy.** The rules in decision 2 are design rules, not legal advice. Get a lawyer's view before paid promotion uses these.
- **Moving a playing video.** Browsers restart some media when its element moves in the page. If keeping one element in place under a moving frame doesn't hold on Safari and Android, the mini player resumes from the same second instead.
- **Typing code by touch** hasn't been tried on a real phone. If it's poor, `ide-01` on a phone reads and commits, and says so.
