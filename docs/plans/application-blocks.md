# Application blocks

Status: in progress. This file keeps each app's design. [blocks-everywhere.md](blocks-everywhere.md) owns the order, the decisions and what counts as done, and its choices win where the two differ.

## Goal and scope

An **Applications** tab on `/blocks` with whole apps people already know how to use, rebuilt from Fabricator components. Each one installs on the web, in an Electron or Tauri window, and in an Expo app, with one command.

- **In:** seven new blocks, inspired by Slack, YouTube, X, Trello, Excalidraw, VS Code and Arc; the tab; the component work they need.
- **Out:** backends, accounts, real uploads, and anything that copies a product's name, logo or artwork.

## Decisions

| #   | Decision                   | Choice                                                                                                                                                                                          |
| --- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | What the tab holds         | Whole apps, old and new. Twelve existing blocks move in, so the tab opens full (see [The tab](#the-tab))                                                                                        |
| 2   | Names                      | What the app is, never whose it is: `team-chat-01`, not `slack-01`. An item name is public for good (contract 1), and another company's trademark can't be ours to publish                      |
| 3   | Where the famous name goes | One line on the card and the block's page: "Inspired by Slack". No product name in code, commands, file names or the interface, and no logos                                                    |
| 4   | What we copy               | How it's laid out and how it behaves. The look is Fabricator's                                                                                                                                  |
| 5   | Colour and shape           | Each block has a suggested theme (`primary=violet,density=compact`), applied at the root of its preview. Installed, it takes the project's theme, and the block's page gives the string to copy |
| 6   | Platforms                  | Web, desktop and React Native ship in the same change. No new "native later" entry in `parity-exceptions.json`                                                                                  |
| 7   | Sample people              | Ada and her colleagues at Acme, as in every other block                                                                                                                                         |
| 8   | Close relatives            | `messenger-01`, `board-01`, `whiteboard-01` and `agent-01` stay. A new block has to do something its relative can't, named below                                                                |

Decision 5 differs from the landing pages, which scope their colours to a wrapper. An app is full of menus and dialogs, and those open outside the wrapper, so they'd come up in the project's colours.

## The tab

"Dashboards" fits finance and settings. It doesn't fit Mail, a whiteboard or a coding agent, and once Applications sits beside it people will look for those there. The gallery already has the topics to split on:

| Tab              | Topics                                                                     | Blocks today                                                                                                                                                                               |
| ---------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Dashboards**   | Dashboards, Automation, Settings and team, Onboarding, Authentication      | 8: `saas-01`, `finance-01`, `automation-01`, `settings-01`, `members-01`, `billing-01`, `onboarding-01`, `auth-01`                                                                         |
| **Applications** | Chat, Email, Calendar, Projects, Canvas, then Social, Video, Code, Browser | 12: `assistant-01`, `agent-01`, `copilot-01`, `studio-01`, `messenger-01`, `mail-01`, `calendar-app-01`, `resource-timeline-01`, `board-01`, `diagram-01`, `whiteboard-01`, `wireframe-01` |
| **Marketing**    | Marketing                                                                  | 3 landing pages                                                                                                                                                                            |

The tab goes between the other two. Each topic in `BLOCK_TOPICS` names its category, which replaces the check for `"marketing"` in `getBlockCategory`. The React Native demo groups by topic, so it only gains sections.

## How one app reaches every platform

```text
registry/fabricator/shared/blocks/team-chat-01/
  lib/         rules, sample data, one sample API file    shared by all platforms, tested
  hooks/       state over the rules                       shared by all platforms
  components/  page.tsx                                   web, Electron, Tauri
registry/native/blocks/team-chat-01.tsx, team-chat-01/    iPhone, iPad, Android
```

- **The rules are written once.** `native-safety.test.ts` already fails when a shared file uses something React Native lacks.
- **The layout follows the App Shell's size,** on every platform: phone below 768, tablet, desktop from 1024. An iPad and a narrow browser window get the same screen.
- **One file to replace.** `lib/<name>-api.ts` answers every request with sample data, as `saas-01` does. Point it at your server and the loading and error states follow.
- **Desktop is the web block** in a window. Team chat, Code workspace and Browser also draw their own title bar.

This rests on the native screen blocks moving into the registry, which is under way in this checkout today. Start after it lands.

## The apps

### 1. Team chat: `team-chat-01`, inspired by Slack

**What `messenger-01` can't do:** channels, threads beside the conversation, and an inbox of what you missed.

```text
Desktop                                              Phone
[A]| Acme Inc      v | # launch         Ada +6  (i)| Thread     x |   Acme Inc          (A)
[N]| Threads       3 | Maya  9:41                  | Maya         |   Search or jump to...
[+]| Later           |  Moved it to Thursday.      |  Moved it to |   Threads            3
   | Channels        |  (eyes 3) (+1 5)            |  Thursday.   |   # launch           2
   |  # launch     2 |  4 replies, last 9:52    >  | Daniel       |   # design
   |  # design       | ---- New ----               |  Works.      |   Maya Chen
   | Direct messages | Daniel  9:52                |              |
   |  Maya Chen      |  Export is fixed.           | [Reply...  ] |  [Home  DMs  Activity  You]
   |                 | [ Message #launch        ]  |              |
```

- **Signature:** catching up. Open a channel and it starts at the New line; the unread count falls as you read, and a reply in the thread updates the channel's row.
- **Components:** App Shell, Sidebar, App Nav (sections, unread, reorder), Workspace Switcher, Message, Message Reactions, Message Scroller, Editor as the composer, App Shell Panel for the thread, Command for ⌘K, Hover Card for profiles, Attachment, Audio Player, Bottom Nav.
- **New:** Emoji Picker.
- **Theme:** `primary=violet,density=compact`

### 2. Video: `video-01`, inspired by YouTube

**What the Videos app in `saas-01` can't do:** keep playing while you browse.

```text
Desktop, watching                                    Phone, browsing
= | [ Search                    ]        + (A)       [All|Design|Music|Live]
--+--------------------------------+--------------   +----------------------+
  | +----------------------------+ | Up next         | picture        12:04 |
  | |                            | | [pic] Title     +----------------------+
  | |           video            | |       Channel   Title of the video
  | |                            | | [pic] Title     Channel, 48K views
  | +----------------------------+ |       Channel   ........................
  | Title                          | [pic] Title     [pic] Title      (||) (x)
  | (A) Channel [Subscribe] 12K  > |       Channel   [Home  Shorts  Subs  You]
```

- **Signature:** the mini player. Leave the page and the video shrinks into the corner, or into the bar over the tabs on a phone, without missing a frame. Dragging it down does the same.
- **Components:** Video Player (chapters, captions, compact), Aspect Ratio, Tabs, Item, Avatar, Bottom Nav with its Accessory, Dropdown Menu, Collapsible for the description, Skeleton, Carousel for shorts.
- **New:** the Video Player reports its time and can be moved to one, so a "2:14" in a comment jumps there. Today it reports only playing and ended.
- **Theme:** `primary=red,radius=large`
- **Media:** the Sintel trailer we already credit, plus posters made for it. One film can't look like a channel, so this block also needs three or four short clips we have the rights to.

### 3. Social: `social-01`, inspired by X

**Nothing like it today.** It's the library's first long feed.

```text
Desktop                                              Phone
Home       | [For you | Following]     | Search      (A)   For you | Following
Explore    | (A) What's happening?     |             (M) Maya Chen  2h
Alerts   3 |     [img][poll]    [Post] | Trending        Shipped the export fix.
Messages   | ------------------------- | #launch         +--------+--------+
Saved      | (M) Maya Chen  @maya  2h  | 2,481 posts     |  img   |  img   |
Profile    |     Shipped the export    |                 +--------+--------+
           |     fix. [img][img]       | Who to follow   12  4  86  1.2K   ^
[Post]     |     12   4   86   1.2K  ^ | (D) Daniel [+]  [Home Search Alerts Mail] (+)
```

- **Signature:** the feed holds its place. New posts wait behind "4 new posts" without moving what you're reading, and going back from a post returns to the same line.
- **Components:** App Shell, App Nav, Tabs, Item, Avatar, Textarea, Hover Card, Dropdown Menu, Drawer for the phone's composer, Progress for polls, Text Motion for counts, Video Player (compact), Bottom Nav.
- **New:** Media Grid, one to four pictures or videos that open full screen and swipe.
- **Feed length:** `@tanstack/react-virtual` on the web and `@legendapp/list` on native, both already dependencies.
- **Theme:** `primary=blue,radius=xlarge`

### 4. Boards: `boards-01`, inspired by Trello

**What `board-01` can't do:** it works like Linear, with one team's tickets, states and properties. This one is boards for anything: a home of boards, pictures behind them, and cards with covers and checklists.

```text
Desktop                                              Phone
Boards     | Office move   * | (A)(M)(D)  Share      <  Office move            ...
* Office   |=================(photo)==============   ==========(photo)===========
  Launch   | To do       2 | Doing     1 | Done  4   | Doing                 1 |
  Reading  | +-----------+ | +---------+ | +-----+   | +--------------------+ |
           | |  cover    | | | Quotes  | | |     |   | |  cover             | |
[+ Board]  | | Movers    | | | 2/5  2d | | |     |   | | Quotes   2/5   2d  | |
           | +-----------+ | +---------+ | +-----+   | +--------------------+ |
           | + Add a card  | + Add       | + Add     | + Add a card      . o .|
```

- **Signature:** a card opens over the board as its own page: cover, checklist, dates, people and comments. Ticking an item moves the count on the card behind it.
- **Components:** Kanban (add, rename, limit and move lists; covers; drag; keyboard moves), Record View, Todo List, Properties, Date Picker, Attachment, Editor, Avatar, Popover, Carousel for a phone's lists.
- **New:** nothing expected. Check that lists stay readable over a photo in both themes.
- **Theme:** `primary=blue,radius=small`

### 5. Sketch: `sketch-01`, inspired by Excalidraw

**What `whiteboard-01` can't do:** look drawn by hand, and draw on a phone.

```text
Desktop                                              Phone
[=]      [ hand  box  oval  arrow  pen  T  img ]     [=]                  [Share]
+--------+                             (A)(M) Share
| Stroke |         .-~-~-.                                .-~-~-.
| o o o  |        (  Idea  )----> [~Plan~]               (  Idea  )
| Fill   |         '-~-~-'                                '-~-~-'
| // xx  |
+--------+                                           [undo]             [redo]
[- 100% +] [undo redo]                      [?]      [hand box arrow pen T  ...]
```

- **Signature:** the hand-drawn line. Shapes, arrows and text wobble the same way every time, because each keeps the seed it was drawn from.
- **Components:** Canvas, Canvas Whiteboard, Canvas Export, Canvas Live, Toolbar, Popover, Color Picker, Dropdown Menu.
- **New, in Canvas:**
  - A sketch look for the whiteboard kit: rough outlines, hatched fills and a handwritten font, on web, native and in exports.
  - Pens on phones: one finger draws, two pan and zoom. This reverses decision 3 of [canvas-2.md](canvas-2.md), which starts pens at tablet width. `whiteboard-01` gets it too.
- **Theme:** `primary=violet,radius=large`

### 6. Code workspace: `ide-01`, inspired by VS Code

**What its relatives can't do:** `agent-01` is about an agent's work, and Files in `saas-01` shows one file at a time and can only merge its one sample change. This one is for writing code: files side by side, search across the project, and changes to stage and commit.

```text
Desktop                                              Phone
o o o        [ Search files and commands     ]       <  format.ts  *        ...
[F]| Explorer      | format.ts *| cart.tsx |  [||]   12  export function
[S]| v src         | 12  export function   | 12      13    formatPrice(
[G]|   cart.tsx  M | 13    formatPrice(    | 13      14    cents: number
   |   format.ts M | 14    cents: number   | 14  ~~  15  ) {
   | > tests       | 15  ) {               | 15      16    return ...
   |   package.json|-----------------------+----
   |               | Problems 1 | Terminal | x       [Tab] [{] [}] [undo] [find]
---+---------------+----------------------------     [Files  Search  Changes 2  Run]
 main*   1 problem                Ln 14, Col 9  TypeScript
```

- **Signature:** one file, seen everywhere. Edit it and the other half of the split, its diff, the change marks, the dot on its tab and the count in Changes all move together. Undo works from any of them.
- **Components:** Code Editor (find, minimap, status, marks, diff), File Tree, Tab Strip, App Shell with its title bar, panel and status bar, Resizable, Command for files and commands, Test Results, Context Menu, Breadcrumb, Empty, Bottom Nav.
- **Panels:** Explorer; Search, with replace across files; Changes, with a diff, stage, discard and commit; Problems, where a press goes to the line.
- **On a phone:** one file at a time, with a key bar over the keyboard. Its best job there is reading a change and committing it.
- **Left out:** extensions, a debugger and a language server. The terminal answers sample commands, as the one in `saas-01` does. A real one needs a shell behind it, so the app brings that.
- **New:** nothing beyond [Code Editor 2](code-editor.md). It needs phase 1 (the engine and shared documents), phase 2 (diffs, marks, going to a line) and phase 4 (React Native).
- **Theme:** `primary=blue,radius=small,density=compact,motion=snappy`

### 7. Browser: `browser-01`, inspired by Arc

**Nothing like it today,** and the one that shows the rest: its tabs open the other six apps, live.

```text
Desktop                                              Phone
o o o  <  >  |  +--------------------------------+   +------------------------+
[ acme.com ] |  |                                |   |                        |
[#] [>] [o]  |  |                                |   |                        |
Work         |  |     the page, in a frame       |   |     the page           |
 v Launch    |  |                                |   |                        |
   Team chat |  |                                |   |                        |
   Boards    |  |                                |   +------------------------+
 ----------- |  |                                |   [ acme.com             ]
 + New tab   |  |                                |   (o Work)  o  o      (+)
 (o) o  o    |  +--------------------------------+
```

- **Signature:** spaces. Swipe the sidebar and the whole window takes the next space's colour, with its own pinned tabs and folders.
- **Components:** App Shell with its title bar, Sidebar, App Nav (pinned, folders, drag), Command as the address bar, Resizable for split view, Color Picker, Dropdown Menu, Bottom Nav, Morph Island for downloads.
- **Pages:** an `<iframe>` on the web, a WebView on native. Most sites refuse to load inside another page, so the sample tabs open our own published previews, which allow it. In Electron, pass a real web view.
- **Theme:** `radius=xlarge,motion=smooth`; each space sets its own colour.

## Component work

Components come before the app that needs them, each with its docs page, native version and tests. All of it is useful without the blocks.

| Component                        | For                 | Also replaces                                                                           | Size   |
| -------------------------------- | ------------------- | --------------------------------------------------------------------------------------- | ------ |
| Emoji Picker                     | Team chat, then all | The hand-made emoji menu in `saas-01`. Our 1,914 drawings already exist                 | Medium |
| Video Player time and seek       | Video               | Nothing                                                                                 | Small  |
| Media Grid                       | Social, Team chat   | The photo dialog in `messenger-01`                                                      | Medium |
| Canvas sketch look, phone pens   | Sketch              | Nothing                                                                                 | Large  |
| Code Editor 2, phases 1, 2 and 4 | Code workspace      | The text area behind Code Editor. Planned and started in [its own plan](code-editor.md) | Large  |

## Order

Each step ships on its own.

- [x] Rename the Application tab to Dashboards.
- [x] **The tab.** Give topics a category, move the twelve blocks, add "Inspired by" and the suggested theme to a block's declaration, card, page, preview and the native demo. Add the change to the unreleased changelog.
- [x] **Team chat.** First, because it needs the least new component work and exercises the most of the App Shell, so it proves the recipe on every platform.
- [x] **Video.**
- [x] **Social.**
- [x] **Boards.**
- [x] **Sketch.** Late, because its Canvas work is the largest and it carries the most risk.
- [x] **Code workspace.** When Code Editor 2 has its React Native version (phase 4). If that lands early, it moves up.
- [x] **Browser.** Last, because its tabs show the others.

**After these:** Spotify's shape next (Audio Player, the Bottom Nav Accessory and Carousel carry it), then Notion's, once the native Editor can move blocks. Airbnb and Uber wait for a map component.

## An app is done when

1. Its signature works by pointer, touch and keyboard, and a test covers the rule behind it.
2. The web at 390, 820, 1180 and 1440px, an iPhone, an iPad both ways, an Android phone and an Electron window have each been opened and looked at, light and dark.
3. Loading, empty, error and long-name states can all be reached in the sample.
4. `blocks:check`, `native:parity --strict`, `demo react-native:check --scope blocks`, `check` and `test` pass.
5. It installs into a fresh Next.js, Vite and Expo app, and each one builds.
6. A search of its files finds no product name or logo, and its page says what inspired it.
7. It stays under 5,000 lines of web and shared code (`messenger-01` is 5,312 with tests). Past that, cut a feature.

## Risks

- **Looking like a copy.** Decisions 2 to 4 are a design rule, not legal advice. Get a lawyer's view before these are used in paid promotion.
- **Two chats, two boards, two whiteboards, two coding apps.** The gallery's one-line summary has to say which to pick. If a new block can't be told from its relative in one line, merge them.
- **Code workspace depends on Code Editor 2,** which has gates that can fail, touch typing on a real phone above all. If that one does, the phone version reads and commits but doesn't edit, and says so.
- **Seven apps is a lot to keep working.** Every component change now has seven more screens to check. Shared rules and `blocks:check` keep that automatic.
