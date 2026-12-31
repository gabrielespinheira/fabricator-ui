# Changelog

## [0.15.2](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.15.1...fabricator-ui@0.15.2) (2026-12-31)

### Highlights

React Native apps do less work: spinners and skeletons use less of the processor, and an app opens sooner. The source also type-checks under the strictest TypeScript options, so its errors stop showing up in yours.

On a phone, a swipe from anywhere can open the sidebar. In a chat, Allow all no longer answers a risky call along with the safe ones.

### Upgrade notes

- **Thread.** Allow all leaves out calls marked `risk: "high"`, and is hidden when fewer than two calls may go together. Set `request.allowsTogether` on a call to decide for yourself.
- **Skeleton on React Native** draws React Native's own `Animated.View`. If you gave one a Reanimated style or `entering`, put it in a Reanimated view of your own.
- **Event Calendar.** `onNotice` gets the error of a change that failed. Return `false` from it and the calendar no longer reports that error to the page.

### Features

- **App Shell and Sidebar.** On React Native, `swipeOpen="page"` opens a phone's sidebar with a swipe from anywhere, and `useAppShellBottomClearance()` tells a floating bar how much room the bottom bar takes. ([70aa968](https://github.com/gabrielespinheira/fabricator-ui/commit/70aa9687abd4670cd9c74709dc7579fc8a7c5eb6))
- **Thread.** `liveText="whole"` shows a reply in the pieces it arrives in, with nothing shimmering while work runs. `mentions` and `isKnownMention` draw the files and skills a reply names as chips, and a reply can carry its own `changes` count. ([70aa968](https://github.com/gabrielespinheira/fabricator-ui/commit/70aa9687abd4670cd9c74709dc7579fc8a7c5eb6))
- **Tool Approval.** `approveAllLabel` names the button that answers several calls. ([70aa968](https://github.com/gabrielespinheira/fabricator-ui/commit/70aa9687abd4670cd9c74709dc7579fc8a7c5eb6))
- **Tab Strip and Tabs.** On React Native, `compactAs="count"` shrinks a phone's strip to its number of tabs, and `<TabsList scrolls>` is for a list wider than the screen. ([70aa968](https://github.com/gabrielespinheira/fabricator-ui/commit/70aa9687abd4670cd9c74709dc7579fc8a7c5eb6))
- **Properties.** `allowsLinks: false` keeps a files property to uploads. ([70aa968](https://github.com/gabrielespinheira/fabricator-ui/commit/70aa9687abd4670cd9c74709dc7579fc8a7c5eb6)) `renderValue` also draws the values people press to edit. ([89372e4](https://github.com/gabrielespinheira/fabricator-ui/commit/89372e45c93112641aea560d9c675531a09fbf27))
- **Event Calendar, Kanban and Properties** pass the `error` your app threw to `onNotice`. ([70aa968](https://github.com/gabrielespinheira/fabricator-ui/commit/70aa9687abd4670cd9c74709dc7579fc8a7c5eb6))
- **Data Table.** A column's `icon` can be `null`, which leaves the name on its own. ([89372e4](https://github.com/gabrielespinheira/fabricator-ui/commit/89372e45c93112641aea560d9c675531a09fbf27))

### Bug Fixes

- **React Native.** Spinner, Loading and Skeleton run on the system's animation driver, and `FabricatorRoot` no longer loads the keyboard at launch. Every component type-checks with `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals` and `noUnusedParameters`. ([70aa968](https://github.com/gabrielespinheira/fabricator-ui/commit/70aa9687abd4670cd9c74709dc7579fc8a7c5eb6))
- **React Native gestures.** A cancelled drag puts the item back, one swipe moves a Kanban board by one column, and a swipe that starts on a toggle group scrolls its Toolbar. ([70aa968](https://github.com/gabrielespinheira/fabricator-ui/commit/70aa9687abd4670cd9c74709dc7579fc8a7c5eb6))
- **Thread.** The line over the composer leaves no empty box between runs, and Reduce Motion skips the word-by-word reveal. ([70aa968](https://github.com/gabrielespinheira/fabricator-ui/commit/70aa9687abd4670cd9c74709dc7579fc8a7c5eb6))
- **Audio Player and Code Editor** follow the system's Reduce Motion setting. ([70aa968](https://github.com/gabrielespinheira/fabricator-ui/commit/70aa9687abd4670cd9c74709dc7579fc8a7c5eb6))
- **Data Table.** A hidden options button no longer cuts a column's name short, rows grouped by a missing column show without groups, editable values line up with their row, and a right-click on an icon opens the row's menu. ([89372e4](https://github.com/gabrielespinheira/fabricator-ui/commit/89372e45c93112641aea560d9c675531a09fbf27))
- **Kanban.** An open card drawn with `renderCard` keeps its top corner clear, and a folded column's name stays put when its count arrives. ([89372e4](https://github.com/gabrielespinheira/fabricator-ui/commit/89372e45c93112641aea560d9c675531a09fbf27))
- **Properties.** Typing a name no option has offers to create it. ([89372e4](https://github.com/gabrielespinheira/fabricator-ui/commit/89372e45c93112641aea560d9c675531a09fbf27))

## [0.15.1](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.15.0...fabricator-ui@0.15.1) (2026-12-31)

### Highlights

Choosing a value in a Data Table cell no longer opens the row as well. If your table has `onRowClick` and editable cells, update `data-table`.

### Bug Fixes

- **Data Table.** In a table whose rows open, a press in the panel a cell edits in stays in that panel. It used to reach the row and open it too. ([f57772f](https://github.com/gabrielespinheira/fabricator-ui/commit/f57772fea2e801e04283303fad6519210aaadbd2))

## [0.15.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.14.0...fabricator-ui@0.15.0) (2026-12-30)

### Highlights

Start from a whole app. Seven new blocks cover a team's chat, boards, a feed, videos, a code workspace, a sketchpad and a browser, and every block but the landing pages now installs in an Expo app.

Event Calendar, Resource Timeline, Data Table, Properties, Kanban and Record View still work from one line, and now come apart: change a word, a rule, a piece or the whole layout and keep the rest. Code Editor has a new engine and runs on React Native, and Thread covers agents that work for hours.

### ⚠ BREAKING CHANGES

- **Code Editor.** It now runs on CodeMirror 6. Update the whole component, not `code-editor.tsx` alone, and let `add` install its packages. In tests, type into `[data-slot=code-editor-input]` and read its text, because it's no longer a `<textarea>`. Six `data-slot` values and most exports of `lib/code-editor-model.ts` are gone, and `CodeEditorStatus` shows the language alone unless you pass `items`. See the [migration list](https://fabricator.sharphaw.com/docs/changelog/v0-15-0#breaking-changes). ([9249c5e](https://github.com/gabrielespinheira/fabricator-ui/commit/9249c5ea618489ce1e3f09447e318253f7f0fc8e))
- **Code type.** Code draws in Geist Mono at 15px on a 26px line in every component. `@fab-js/theme/fonts` exports `CODE_FONT_FAMILY` and `CODE_FONT_STACK` in place of `CODE_FAMILIES`, `CODE_FONTSOURCE` and `getCodeFontsourceUrl`. Remove `lineHeight` from Syntax Highlight's `viewport` so it follows the new size. ([b7ebd9f](https://github.com/gabrielespinheira/fabricator-ui/commit/b7ebd9f6e18e339612f5fda98134008c0e932245))
- **Direct helper imports.** On React Native, `moveEntry` is in `lib/property-list-model`. Three types and one helper that nothing documented are gone. The [migration list](https://fabricator.sharphaw.com/docs/changelog/v0-15-0#breaking-changes) names them. ([51373f0](https://github.com/gabrielespinheira/fabricator-ui/commit/51373f04eeab165d1efdb6e9c9ccb6475a7c4d70))

### Upgrade notes

- **Data Table and Kanban** sort empty values last in both directions. `emptyValues: "first"` brings the old order back.
- **Data Table** keeps a date without a time on its day in every time zone, and picking one saves `"2026-12-30"`, not an ISO moment. It also draws a column's own `header`, which it ignored before.
- **Event Calendar** reports `resize`, not `move`, when someone changes an event's length with the keyboard.
- **App Shell** paints its frame once. If you coloured the sidebar on its own, set `--app-shell-frame` on `AppShell`.
- **`@fab-js/react`** brings the code font. Remove `@fontsource-variable/geist-mono` or `@fontsource-variable/noto-sans-mono` and its import.
- **React Native** apps need the three code fonts in `app.json`, `--font-mono` in the stylesheet and a rebuild. Code Editor also needs `react-native-webview`. See [Upgrading code type](https://fabricator.sharphaw.com/docs/changelog/v0-15-0#upgrading-code-type).

### Features

- **Application blocks.** `team-chat-01`, `boards-01`, `social-01`, `video-01`, `ide-01`, `sketch-01` and `browser-01` work from the first install, with sample data to replace. The Blocks page sorts them into Dashboards, Applications and Marketing. ([4600fab](https://github.com/gabrielespinheira/fabricator-ui/commit/4600fab24766bedf9de0e06926b93f0842fab614), [c6296f4](https://github.com/gabrielespinheira/fabricator-ui/commit/c6296f4a4363f41b73c1c32cd426d6802a09736c))
- **Blocks in Expo apps.** `add`, `create --blocks` and `/create` install them, each as an Expo Router screen laid out for phones and tablets. ([1faa512](https://github.com/gabrielespinheira/fabricator-ui/commit/1faa5121d8c8da419d024bccfea3ef39681d257d), [452e7ed](https://github.com/gabrielespinheira/fabricator-ui/commit/452e7eda3f02f0d73a543df7398ae068fedc57cb))
- **Commands, labels and language.** One way to turn an action off, change it or add yours, and to replace any word. `FabricatorRoot` takes a `locale` that dates, numbers and the pickers follow. ([40881f3](https://github.com/gabrielespinheira/fabricator-ui/commit/40881f3d3a42c19cbb0c89665636963af61472cb))
- **Event Calendar and Resource Timeline.** Bring your own form, headers, menus and layout, and drag items in from outside by pointer or keyboard. ([70431c9](https://github.com/gabrielespinheira/fabricator-ui/commit/70431c9124e8a3cc62d0a126ed75dd8e484320c7))
- **Data Table.** Group rows, light the open one, build columns from properties, or draw a complete table with `<DataTable data columns />`. ([a6550a6](https://github.com/gabrielespinheira/fabricator-ui/commit/a6550a6282f8a86bc6100245924909e69852622a))
- **Kanban.** Archive with Undo, sort by several properties, go back through 50 changes and take your server's ids. ([343f91f](https://github.com/gabrielespinheira/fabricator-ui/commit/343f91ffeedd9fd38409c82e46a44ca02b754de5))
- **Record View.** Resize the side panel, show how a title's save went and put properties beside the content. ([a303a81](https://github.com/gabrielespinheira/fabricator-ui/commit/a303a817a5cd095933096d31a08238b44646fa50))
- **Filter Builder and Properties.** People build conditions that match all or any, with groups, and sort by several properties. Properties waits for your server and limits what people can create. ([c5d63e8](https://github.com/gabrielespinheira/fabricator-ui/commit/c5d63e89d80a0670ebf9c1adf0031a03cec97d68))
- **Code Editor.** Folding, several carets, diffs, merge conflicts, diagnostics and an agent's changes to keep or undo, in over a hundred languages with a menu to change them. ([9249c5e](https://github.com/gabrielespinheira/fabricator-ui/commit/9249c5ea618489ce1e3f09447e318253f7f0fc8e), [975f3d8](https://github.com/gabrielespinheira/fabricator-ui/commit/975f3d8c027158f9e6ca2523dc4965575561d48f))
- **Thread and Chat Input.** Add your own message actions, answer several questions at once, draw a tool's results your way and keep a draft until your server has it. ([3eea901](https://github.com/gabrielespinheira/fabricator-ui/commit/3eea9019b9d3005efc8e6429dd411eaa31ce9615))
- **Canvas Whiteboard.** `createWhiteboardKit({ look: "sketch" })` draws a board by hand, on the canvas and in exports. ([5a47794](https://github.com/gabrielespinheira/fabricator-ui/commit/5a477946c168a409935f786b52bccf62399553b4))
- **Emoji Picker and Media Grid.** Two new components, on the web and React Native. ([6686258](https://github.com/gabrielespinheira/fabricator-ui/commit/66862589eefc2bfdeab3f0ba26817fa6519520d6))

### Bug Fixes

- Code Editor keeps a file's Windows line endings, and `@fab-js/react` looks right in an app without Tailwind. ([759379f](https://github.com/gabrielespinheira/fabricator-ui/commit/759379fbd68de7228a7a7b203c4b48b5b832b36c))
- Code Editor starts as it comes near the screen, and long files open and scroll with less work. ([18c672a](https://github.com/gabrielespinheira/fabricator-ui/commit/18c672a87537d67ccbfdb6b8402655760a61cdcc))
- Classes kept in a condition or a constant reach installed copies, so Text cuts off at `lines` and Input OTP has its gaps. ([2cb2ce4](https://github.com/gabrielespinheira/fabricator-ui/commit/2cb2ce4be12b73227d89b5249a00f4bc1cc0699b))
- Copied components and blocks build in a new Vite app, whose type rules refused their unused imports. ([eae67fd](https://github.com/gabrielespinheira/fabricator-ui/commit/eae67fdbbfe30c7f4b8f3739b640c77f1aec87b8))
- App Shell keeps its scroll and "skip to content" when one page opens over another. ([fe3a0fc](https://github.com/gabrielespinheira/fabricator-ui/commit/fe3a0fc314a89946ca723c1e2f9a543d3afa245d))
- A new Kanban card's title stays above the keyboard on React Native. ([b80bb3a](https://github.com/gabrielespinheira/fabricator-ui/commit/b80bb3a8e0d92a249245c944ba6d36ddb3aa1fd8))

## [0.14.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.13.1...fabricator-ui@0.14.0) (2026-12-28)

### Highlights

Build a workflow, diagram, whiteboard or clickable wireframe on Canvas. Invite people to edit together or review an agent's proposed changes before applying them. Agent Chat connects a thread to a local coding agent and keeps the text you're reading in place while the reply grows.

The CLI now installs Fabricator UI components directly. New projects can start with working sign-in and whole pages, and existing apps can add a resource scheduler, a settings panel or a code editor.

### ⚠ BREAKING CHANGES

- **CLI and MCP.** Use Node.js 26.15.1 or later for the CLI. Split Fabricator UI items and third-party items into separate requests. For an external registry or `--upstream`, run the command the CLI or MCP server returns. Keep old CSS imports until you've migrated any utilities your app still uses. ([7dd785d](https://github.com/gabrielespinheira/fabricator-ui/commit/7dd785d545c04969b9a3c2ba3164b7e49243bb78))
- **Chat.** Thread shows approvals inline and leaves narration visible when steps fold. Use `approvals="composer"` and `chain={{ narration: "inside" }}` for the previous layout. To restore the old step behaviour, set `collapseOnComplete` and `liveEdge={3}` on Chain of Thought and `defaultOpen` on Tool Call. Update selectors for removed count and approval slots. ([ea78d65](https://github.com/gabrielespinheira/fabricator-ui/commit/ea78d65f1f371cd58f52b7d09befd3bde583371e))
- **Themes and blocks.** Replace `data-shape` with `data-radius` and use `radius` in themes. Review compact controls and colour contrast, especially marks on light fills. Install `auth-01` for new sign-in, sign-up and password reset screens. Existing copies stay in your app. ([af992ad](https://github.com/gabrielespinheira/fabricator-ui/commit/af992ade42ac95a5163c9813b51dc399bfc6b459))
- **File icons.** Move overrides of the retired file and folder colour variables to the ten shared colours in the [migration table](https://fabricator.sharphaw.com/docs/changelog/v0-14-0#breaking-changes). ([052ebaa](https://github.com/gabrielespinheira/fabricator-ui/commit/052ebaaf2164a27c27b4c9f7a9757853f9f8611d))
- **Direct helper imports.** BotFace keeps its component API. Custom drawings now use `createBotFaceMotion`, `stepBotFaceMotion` and `drawBotFace`. Read the Canvas graph with `useCanvas` in place of the old context imports. See the [migration guide](https://fabricator.sharphaw.com/docs/changelog/v0-14-0#breaking-changes) for removed chat, Canvas and BotFace helpers. ([fe2c9a1](https://github.com/gabrielespinheira/fabricator-ui/commit/fe2c9a1303bba23e8fa38c1d3e69650ee7a13386))

### Upgrade notes

- Apps using the AI SDK need `ai` 7.1.21+ and `@ai-sdk/react` 4.0.217+ within those majors. Optional Expo integrations require at least `expo` 58.1.5, `expo-blur` 58.0.7 and `expo-file-system` 58.0.18.
- Rebuild your React Native development client after adding Sweep. In an existing Tauri app, set `dragDropEnabled` to `false` on the window to let the page handle drops.

### Features

- **Canvas.** Combine four kits with a shared inspector, export tools and live collaboration. Try `diagram-01`, `whiteboard-01`, `wireframe-01` or `automation-01` for a complete editor. ([d35ddfe](https://github.com/gabrielespinheira/fabricator-ui/commit/d35ddfed3f810aa3b99c0187773a644e9ec6d75c))
- **Agent Chat.** Stream commands, changes and approval requests from a local agent. Reload to rejoin a running turn, or use recorded turns to preview a conversation. ([cb8afc5](https://github.com/gabrielespinheira/fabricator-ui/commit/cb8afc5f68bb04464da981adbafdcf2bfe8cc10e))
- **Scheduling and editing.** Share bookings and undo history between Resource Timeline and Event Calendar. Build settings panels with Controls and edit source files in the new web Code Editor. ([f253795](https://github.com/gabrielespinheira/fabricator-ui/commit/f25379599dec1a7fdabe3c4c05f6d1225b79b227))
- **Project setup.** Use `--auth` with Convex or Supabase and `--blocks` to add pages. Explore a connected SaaS workspace, three landing pages and resizable App Shell panels. ([9b81607](https://github.com/gabrielespinheira/fabricator-ui/commit/9b81607710d3aa665ab0cb000ae6e47011e967b9))
- **Themes and icons.** Set the spinner, icon style and fonts in your theme. Preview them on the site and in the native demo. Fabricator Emoji brings 1,914 drawings to messages, reactions and the searchable gallery. Animated icons respond to the controls that contain them. ([a8130b1](https://github.com/gabrielespinheira/fabricator-ui/commit/a8130b1ae643d475ea9f9592838ab159e0826cd8))
- **Motion and loading.** Sweep opens the next screen from the control you pressed. Components respect Reduce Motion, pause off screen and defer media on slow connections. ([8dd19d5](https://github.com/gabrielespinheira/fabricator-ui/commit/8dd19d58bc632c2289161866a4cf560a5b63ec32))

### Bug Fixes

- Loading components and citations keep their space as content arrives. ([bb2aa64](https://github.com/gabrielespinheira/fabricator-ui/commit/bb2aa64feb0ee1f0b1727136324a51ead5f1f75f))
- Select keeps the highlight aligned with its row as the list scrolls. ([8feefc0](https://github.com/gabrielespinheira/fabricator-ui/commit/8feefc05322657d02fd0bd5cda36e2348f850678))
- New Tauri apps let the page handle drag and drop. The homepage's phone previews respect iPhone safe areas. ([745fbd3](https://github.com/gabrielespinheira/fabricator-ui/commit/745fbd361bdfb9aa8a9479f5abafeb40db253bb4))
- New pnpm source workspaces use the packaged esbuild binary without prompting for script approval. ([9e5b70f](https://github.com/gabrielespinheira/fabricator-ui/commit/9e5b70fe79bc2fe2e2619795d47c0bbfcc4e2865))

## [0.13.1](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.12.0...fabricator-ui@0.13.1) (2026-12-22)

### Highlights

Chat components no longer run on the server, so a component that throws can't fail a Next.js or other static build. It shows its "Couldn't show" line in the browser instead.

### Bug Fixes

- **chat-component:** render chat components once the page hydrates, and draw the sized loading block on the server, so a component that throws can no longer stop a static build at prerendering ([5383f36](https://github.com/gabrielespinheira/fabricator-ui/commit/5383f361e2e49cb3d8c2df2c4ec493aa8006d899))

## [0.13.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.12.0...fabricator-ui@0.13.0) (2026-12-21)

### Highlights

Components now install as one package by default, `@fab-js/react` or `@fab-js/react-native`, themed by one `fabricator.theme.ts`, and `eject` copies out the one component you need to change. Thread is a whole AI chat in one component, with Chain of Thought, Reasoning, Trace, your own components in the chat and MCP servers' own UI. New monorepos run on Bun's own tooling, can start with a Convex, Supabase or Hono backend, and the CLI ships under the short name `fabcli`.

### ⚠ BREAKING CHANGES

- `create` and `init` install the package by default. Scripts that relied on copy-in add `--distribution source`.
- `--agents` and `agents add` drop `--no-mcp` and no longer write MCP config. Run `mcp init --client <client>` to add the server yourself.
- Package apps start with Squircle corners, and `--look` writes `fabricator.theme.ts` instead of `fabricator-theme.css`. An existing `fabricator-theme.css` keeps working.
- `@fab-js/react-native` requires `react-native-keyboard-controller`, `expo-font` and `@expo-google-fonts/inter` as peers. The CLI's Expo setup installs them.
- React Native's `AppShellBottomNav` drops `variant`, `capsule` and `nativeTabs`. Move system tabs into `AppShellBottomNav` or `AppNavBottomBar`.
- `AppNavBottomBar` no longer adds a More tab by default. Pass `more` to keep it.
- `mobileSidebar="drawer"` is gone on web and React Native. Use `"reveal"` (App Shell's default) or `"sheet"`.

### Upgrade notes

- New monorepos default to Bun's lint, format and task runner and need Bun 1.5 or later. Pass `--tooling vite-plus --runner vite-plus` for the previous default, or `--tooling biome --runner turborepo` to stay on npm, pnpm or Yarn.
- The `@fab-js/*` packages and `fabcli` are the same releases as `@fabricator-ui/*` and `fabricator-ui`. Apps on `@fabricator-ui` keep working as they are.

### Features

- One package and one theme: `FabricatorRoot` applies `fabricator.theme.ts` on web and React Native, `useTheme()` changes it at runtime, and `eject <component>` copies one component's source into a package app.
- Thread, Chain of Thought, Reasoning, Trace, Chat Component, Artifact, MCP App and Message Response for AI chat, with adapters for the AI SDK, the Agent Client Protocol, the Claude Agent SDK and the Codex SDK. New `agent-01`, `copilot-01` and `studio-01` blocks.
- One type scale with ten styles, 15px body text, iOS sizes on phones, a cross-platform Text component, four fonts with heading pairings and the Typeset page.
- `create --backend convex`, `supabase` or `hono` adds a backend the apps call, and `--agents` installs the official skills for the chosen stack.
- File Tree shows source control status and nests related files. App Shell starts from fewer options, with an inset sidebar and a bottom bar and sidebar on phones.
- Get started shows package installation first.

### Bug Fixes

- Faster Data Table sorting and Properties timestamp formatting on web and React Native.
- `apply --only font` changes only the fonts instead of rewriting the colour palette.
- Package installs type-check their Vite+ config, and generated projects pass their own lint.

See the [full release notes](https://fabricator.sharphaw.com/docs/changelog/v0-13-0) for component changes and upgrade examples.

## [0.12.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.11.0...fabricator-ui@0.12.0) (2026-12-14)

### Highlights

Fabricator UI now uses Base UI across React web. The React and React Native packages expand from 12 components to the full catalog, and package-based setup supports App Shell and sound effects. Navigation, typography, and rendering performance improve across platforms.

### Breaking changes

- Web projects using Radix UI, React Aria, or the `new-york`, `new-york-v4`, and `default` styles must [migrate to Base UI](https://fabricator.sharphaw.com/docs/installation/migrate-to-base-ui) before the CLI can install or update components.
- Replace `bubble` with `MessageBubble` and its companion parts from `message`. Update CSS and tests that target the old bubble slots.
- Replace `number-field` with `Input` using `type="number"`. Use `steppers`, `scrub`, and `startAddon` for the corresponding controls.
- App Shell defaults to Bottom Nav on phones. Place `AppNavBottomBar` after `AppShellContent` in custom layouts, or set `mobileNav="sidebar"` to keep the sidebar menu. The React Native in-app bar always floats. `nativeTabs` still renders system tabs.

### Features

- Add Bottom Nav search, badges, accessory and action clusters, and scroll-driven minimization. Give Command nested pages and Scroll configurable fade, blur, and smooth wheel scrolling.
- Add a shared typography scale, retune 32 sounds, and render Blueprint on one canvas. Refine drawers, resizing, tooltips, menus, and browser previews on web and React Native.
- Add unread counts and history loading to Message Scroller, fullscreen attachment previews, and shared code wells and streaming carets across the AI components.
- Expand native Data Table with pinned columns, editable cells, filters, and selection actions. Move Particle Chart animation to the UI thread, and add vertical drawer snap points and accessible form labels.
- Consolidate the docs into one page per component, with redirects for legacy URLs and a dedicated React Native differences guide.

### Performance and fixes

- Reparse only the unfinished tail of streaming Markdown and virtualize long option lists and file trees. Reduce rendering during App Shell resize, sidebar drag, and chat input.
- Include missing dependencies in standalone signup and sidebar blocks. Keep installed copy-in files out of the generated project's lint and formatter fixes.

See the [full release notes](https://fabricator.sharphaw.com/docs/changelog/v0-12-0) for component changes and upgrade examples.

## [0.11.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.10.0...fabricator-ui@0.11.0) (2026-12-09)

### Highlights

Toolbar, nine components for agent chat (tool calls, approvals, todo lists, file diffs, test results, citations, context window, image generation and more) and three new charts join the registry. `@fabricator-ui/html` turns the components into HTML elements for wireframes, and the CLI's new `update` command brings packages and copy-in components to the latest version. Fabricator Icons adds 161 UI icons, an AI category and 83 brand marks.

### ⚠ BREAKING CHANGES

- the CLI requires Node.js 22.12 or later; upgrade Node before running `npx fabricator-ui@latest` ([63a93d4](https://github.com/gabrielespinheira/fabricator-ui/commit/63a93d4d9e58b4c2d1888c6a6e98b21ff360bf37))

### Upgrade notes

- Items now install dependency ranges instead of exact versions, so `add` no longer downgrades packages your project already has newer.
- `upgrade` still works as an alias of `update`.

### Features

- add custom icon workflow to Fabricator skill ([b92af3a](https://github.com/gabrielespinheira/fabricator-ui/commit/b92af3a057c17165f2825ec1fa820559c75f92c4))
- align native explorer with website ([742afc7](https://github.com/gabrielespinheira/fabricator-ui/commit/742afc7da9e579844509018b389c59b6b7d2219c))
- animate image generation progress across platforms ([c226c91](https://github.com/gabrielespinheira/fabricator-ui/commit/c226c913b239676e264e7d9f25f5479880c23bda))
- improve file diff streaming and hunk display ([6f4a842](https://github.com/gabrielespinheira/fabricator-ui/commit/6f4a8422147af6ca6902dfc4ef3da81d9595752c))
- add image generation and expand chat input ([e8df634](https://github.com/gabrielespinheira/fabricator-ui/commit/e8df634c9636974e34925a7686e461c7778a7443))
- update defaults for new projects ([a9b06e5](https://github.com/gabrielespinheira/fabricator-ui/commit/a9b06e569e850733ec6a72675b97e48fb69a84ca))
- add HTML wireframes and enhance chat commands ([5b9899f](https://github.com/gabrielespinheira/fabricator-ui/commit/5b9899f675afcca7a22c736143d4927a81621059))
- add chat and agent interaction components ([3bb6b2c](https://github.com/gabrielespinheira/fabricator-ui/commit/3bb6b2c1f56bc056c4289af7904afd67a81ff323))
- add instrument dial, particle chart and signal map ([b202252](https://github.com/gabrielespinheira/fabricator-ui/commit/b20225231cd40016f35bbb703f7fb12bc8d1e032))
- improve component accessibility and interaction ([c7e9186](https://github.com/gabrielespinheira/fabricator-ui/commit/c7e91862ee6e74c2c903474891daf46c31aa1dca))
- add toolbar for web and React Native ([1922731](https://github.com/gabrielespinheira/fabricator-ui/commit/1922731644c81cbcb203687f8511d9e13c4886be))
- add AI provider brand marks ([8570b01](https://github.com/gabrielespinheira/fabricator-ui/commit/8570b01f97e8b0b85f9ded9c97a4a43a175094d5))
- expand and organize the AI icon collection ([8a48751](https://github.com/gabrielespinheira/fabricator-ui/commit/8a4875187109d085d7957a5c8c4791f64e56b16e))
- expand UI icon collection and refine duotone artwork ([e9b74c6](https://github.com/gabrielespinheira/fabricator-ui/commit/e9b74c6425e6d8d0f514a1f36792d6dfb01e2e48))
- show release badges for new icons ([4c31bf5](https://github.com/gabrielespinheira/fabricator-ui/commit/4c31bf59a5122d419ee3d08f6710c2b5836caf9e))
- add AI provider brand marks ([4c37008](https://github.com/gabrielespinheira/fabricator-ui/commit/4c37008dc6dbbfc8303cdd65bf341457cb358674))
- add brand marks and refine component icon styling ([d0dc928](https://github.com/gabrielespinheira/fabricator-ui/commit/d0dc9286a0f60a7d7512af8870f6e56816acebaa))
- expand the brand mark collection ([58775dd](https://github.com/gabrielespinheira/fabricator-ui/commit/58775ddd829b61cdb45ef208da1ee1341015eeaf))
- refine component icons and add brand marks ([dd35040](https://github.com/gabrielespinheira/fabricator-ui/commit/dd350402824a56490327d3ced628da2cfe8ef069))
- add a showcase skill for component films ([a10a2f9](https://github.com/gabrielespinheira/fabricator-ui/commit/a10a2f95bb041a74ac261d4e99851f608fc9097a))
- update packages and components with one command ([efee6c4](https://github.com/gabrielespinheira/fabricator-ui/commit/efee6c4345fc64cee7f5c7c50f4ba381ac220a81))
- record layout shifts during design reviews ([a630e0d](https://github.com/gabrielespinheira/fabricator-ui/commit/a630e0da5669aa752fe3a2beeb025ebffe4d4449))

### Bug Fixes

- declare the gesture handler the native Time Wheel imports ([a2d6eb0](https://github.com/gabrielespinheira/fabricator-ui/commit/a2d6eb0ce73821dd4b11d8d11e13faf699fa5e8d))
- bundle Image Generation in the HTML package ([659d18c](https://github.com/gabrielespinheira/fabricator-ui/commit/659d18c9009e270295e041d68f586bd3e04ab099))
- match upstream's current Input Group, Item and Sera Label styles ([46d3908](https://github.com/gabrielespinheira/fabricator-ui/commit/46d3908503d4d3f58bc96e357f41d818496d4c1a))
- refine Tab Strip selection and icons across platforms ([65d2ba9](https://github.com/gabrielespinheira/fabricator-ui/commit/65d2ba92d6eb9eead485fcc6d00a4af71ceb1e68))
- refine App Shell glass and Tab Strip styles ([ee489c9](https://github.com/gabrielespinheira/fabricator-ui/commit/ee489c9c38332f493aff20eb99dab3c7d506f6c0))
- settle time wheels on whole rows ([ba79536](https://github.com/gabrielespinheira/fabricator-ui/commit/ba795367965d39ab4b4463e735992032da819d8e))
- remove dark App Shell card hairline ([138e8d0](https://github.com/gabrielespinheira/fabricator-ui/commit/138e8d0248c761bc5841f60ecd794f75db0471c9))
- make new monorepos pass their checks ([c5e390c](https://github.com/gabrielespinheira/fabricator-ui/commit/c5e390cec54ebdb1678b72d06950bb32c6d8da57))
- include keyboard dependency in automation builder block ([f8c3511](https://github.com/gabrielespinheira/fabricator-ui/commit/f8c35118e3059e8693e2524a3df26245d522566a))
- refine framed letter alignment and shapes ([b42d7eb](https://github.com/gabrielespinheira/fabricator-ui/commit/b42d7ebbd18e16e30ab30ffe3753be9a957f004d))
- improve dot and status badge readability ([5a26e64](https://github.com/gabrielespinheira/fabricator-ui/commit/5a26e64a88f0738a3e69fa6d7821532bd37ab414))
- show add card action in empty kanban columns ([b773085](https://github.com/gabrielespinheira/fabricator-ui/commit/b773085e23e082b2471fd88cf1bfe7cd1395ce12))
- reduce sidebar action icon size ([de26a04](https://github.com/gabrielespinheira/fabricator-ui/commit/de26a04fdcd523ea9a850bef082b37d88458994d))
- show region focus rings for keyboard navigation ([70846df](https://github.com/gabrielespinheira/fabricator-ui/commit/70846df95e251d8d330c424204c91f9bb1b813ee))
- refine app shell, sidebar and kanban details ([748a647](https://github.com/gabrielespinheira/fabricator-ui/commit/748a647e7d3403c1d0b53e143935cf871af98562))
- open the docs overview at the top ([90b7a0b](https://github.com/gabrielespinheira/fabricator-ui/commit/90b7a0bb5321231bb4bfe9946aa7b2d491481b25))

## [0.10.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.9.0...fabricator-ui@0.10.0) (2026-12-01)

### Highlights

Build node editors with Canvas and boards with Kanban, Properties and Record View, and show any screen inside a Device frame. Lists and controls now move on springs, corners come in Rounded, Squircle and Pill, and Fabricator Icons gains Fill, Duotone and Animated variants with strokes that follow the icon's size. The site, docs and registry move to fabricator.sharphaw.com.

### Breaking changes

- Search is removed. Replace `<Search collapsible={false} label="…" />` with `<InputSearch aria-label="…" />` from Input Group.
- Menubar is removed from every base and from React Native. Projects that installed it keep their copy; pages use a Dropdown Menu.
- SwiftUI and Kotlin Compose previews are retired. The CLI and registry no longer install or update them; their source stays in the `fabricator-ui@0.9.0` release.

### Upgrade notes

- Sonner shows its close button by default. Pass `closeButton={false}` to hide it.
- A project on Pill runs `npx fabricator-ui@latest add radius-pill` again to get the new role-based corners.
- If you added App Nav or App Shell after November 18, update `app-nav` to get its icons back on Base UI.

### Features

- Add Canvas, an infinite surface of nodes and typed connections for workflow editors and diagrams, on React Flow for the web and Reanimated on React Native, with the `automation-01` block.
- Add Kanban, Properties and Record View over your own records, with the `board-01` project board block.
- Add Device, Text Motion, Blueprint, Folder, Delta, Hold Button, Slide to Confirm, Stepper, Morph Island, Password Strength, Segmented Meter and Bottom Nav, on web and React Native except where noted in the docs.
- Add `settings-01`, `members-01`, `billing-01` and `onboarding-01` blocks, redesign the application screens and give every block a shareable page with live previews.
- Move highlights, switches, checkboxes, sliders, menus and time wheels on named springs, with `--motion-spring-*` tokens and CSS utilities.
- Add Rounded, Squircle and Pill shapes with corners derived from each component's role and height, and a Loader foundation that switches placeholders between Skeleton and Blueprint.
- Expand Card with media, value, link and `muted` and `tray` variants; add `InputSearch`, minimal charts, Data Table column reordering, theme tabs in the User Menu and eased scroll fades for sticky content.
- Redraw Fabricator Icons with rounded Outline, Fill, Duotone and Animated variants, an optical sizing standard and strokes that follow the icon's size.
- Move the site, docs and default registry host to fabricator.sharphaw.com; existing `fabricator-ui.vercel.app` URLs keep working.
- Add Tauri mobile setup and package installation for web, mobile and desktop to the CLI, and rewrite the agent skill around product design, screen review and the App Shell.
- Redesign the homepage with an interactive theme studio, add a features page and a components gallery, and badge new and updated pages in the docs sidebar.

### Bug Fixes

- Keep Dropdown and Context Menu submenus open while the pointer moves diagonally toward them, the same on every base.
- Restore App Nav icons on Base UI, fix App Shell panel resizing, window dragging, resize lines beside cards and layout inside native tabs.
- Stop pinned Data Table columns from showing content through their edge, and stabilize Kanban loading and scrolling.
- Constrain top and bottom drawers and sheets on desktop, fit block previews and inputs on phones, and stop iOS Safari zooming into chat inputs.
- Smooth chart hover, fades and morphs, rest the Pie Chart as one disc and lay out overlapping Event Calendar events side by side.
- Give React Native full-screen video its controls, keep the overview scroll when switching tab bars and include missing native registry dependencies.

## [0.9.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.8.0...fabricator-ui@0.9.0) (2026-11-17)

### Highlights

Build from eight installable screens, fifteen charts and an event calendar. Explore SwiftUI and Kotlin Compose previews and try the React components in a Tauri mobile host.

### Breaking changes

- `create --mobile --no-web` now creates a monorepo with the Expo app in `apps/mobile`. Use `create -t expo` for a standalone project, or update scripts that expect the app at the repository root.

### Features

- Add sign-in, sign-up, password reset, finance, assistant, messenger, mail and calendar screens across Base UI, Radix and React Aria. The Blocks gallery previews them at desktop, tablet and phone widths.
- Add Event Calendar and fifteen charts with shared layout and interaction models across web and React Native.
- Add preview SwiftUI and Compose registries and CLI support for native-language projects, alongside a Tauri mobile explorer.
- Add ten BotFace expressions, avatar tooltips and parting, and responsive App Shell page menus.
- Expand the outline icon set to Lucide 1.73.0, preserving renamed icons as aliases.
- Add Biome and Vite+ tooling choices, a Vite+ task runner option and dashboard, form and loading guidance for new projects.

### Bug Fixes

- Preserve the remainder of a recurring event series when deleting only its first occurrence.
- Preserve time-only Date Picker edits and fit App Shell menus to their contents.
- Keep the home page headline centered as platform names rotate, and link the docs brand to the home page.

## [0.8.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui@0.7.0...fabricator-ui@0.8.0) (2026-11-13)

### Highlights

New data tables, multi-select, ratings, audio players, image comparisons and preview rails. Form controls gain motion and the date picker now selects months and years across platforms.

### Breaking changes

- The `month-input` registry item and its documentation are removed. Replace `MonthInput` with `DatePicker` using `granularity="month"`; adapt the value and change handler to the date picker's API. Existing copied source remains in your project until you replace it.

### Features

- Add data tables with typed columns, filters, sorting, editing, virtualization and server loading across web bases.
- Add multi-select, rating, audio player, image compare, preview rail and theme toggle components across web and native.
- Add month and year selection to the date picker.
- Animate accordion expansion, checkbox marks, radio selection and slider dragging; add slider sizes and steps.
- Add the Advanced component group and screen-design guidance to the Fabricator skill.

### Bug Fixes

- Complete theme-toggle integration and refine slider sizing and image-compare handles.
- Include the separately installed mobile example's package and Expo versions in release validation.
- Finish every chip exit when several Multi Select options are removed quickly.

## [0.7.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui%400.6.0...fabricator-ui%400.7.0) (2026-11-11)

### Highlights

A Rich Text Editor whose value is Markdown, and a Markdown component, on the web and React Native. React Native now covers every published web component, BotFace adds an animated assistant face, and the docs, desktop and mobile examples share one component explorer.

### Upgrade notes

- Components remain copy-in source: reinstall the items you want to update.
- The native `editor` item installs `@fabricator-ui/editor-native`, an iOS text view. The app needs a development build, and Android shows the document read-only for now.
- The docs' Library pages, docs tabs and right panel are removed; their old links return to the overview. Component groups are renamed to Basics, Forms, Overlays, Structure, Content and Chat; saved preferences keep working.
- Every package now shares one version, so `@fabricator-ui/editor-native` moves from 0.1.1 to 0.7.0 with no API change.
- `fabricator-ui@0.6.0` on npm was published from this release's code after the v0.7.0 version bump was missed; 0.7.0 is the same CLI with its version and notes in order.

### Features

- Rich Text Editor: `add editor` installs an editor with a toolbar, a selection bar, a keyboard bar on phones, keyboard and Markdown shortcuts, tables, code blocks with Syntax Highlight, and links. Its value is a Markdown string, and blocks the person didn't edit are saved exactly as they were.
- Markdown: `add markdown` renders headings, lists and tasks, quotes, code, tables, images and links in three sizes, with the editor's own parser and no dependencies. Anything it doesn't model is kept as its source text.
- React Native gains Chat Input (pill, send slot, attachments, mentions, the `/` menu, trays, context meter, `sticky` above the keyboard), Model Picker, Color Picker, File Tree, File Upload, Number Field, Time Input and Time Wheel, so the native registry covers every published web component. Browser-only interactions are documented as native differences.
- On React Native phones, the Tab Strip shows the active tab on a raised pill and opens a sheet with every tab as a card. With `mobileSidebar="reveal"` the sidebar leaves a 72px strip of the page on the web and React Native.
- BotFace: `add bot-face` installs an animated assistant face with fourteen silhouettes, palette colours, blinking, and eyes that follow the pointer or a touch.
- `ChatInputTrays` folds a Chat Input's trays into one front row with up to two edges peeking behind it.
- The Workspace Switcher's `command` variant shows and searches each workspace's description and marks the current one. `CommandDialog` is anchored 20% from the top, so it no longer jumps while results change.
- The docs run in the App Shell with the same component groups as the desktop and mobile examples, and `/create` previews the shell at the size of the app the project leads with.
- Faster components: the editor reuses document indexes, File Tree updates hover without re-rendering every file, Calendar keeps its days mounted, and native command menus cache item visibility.

### Bug Fixes

- `@fabricator-ui/editor-native` names its podspec in `expo-module.config.json`, so Expo registers the native view in `file:` and `link:` installs.
- A production deploy no longer fails on the symlinks `apps/mobile`'s typecheck leaves in the native registry folders.
- On React Native, Message Scroller with `defaultScrollPosition="start"` opens on the first message, tab content shows behind the translucent header, and a Button gives press feedback again after its variant changes.
- Icons used only by shared modules are included in site builds, and the docs' previous and next links follow the sidebar's order.
- Releases version every package together through `/release`, and the CLI's GitHub release takes its notes from `CHANGELOG.md`. Changesets and its "version packages" pull request are removed.

## [0.6.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui%400.5.1...fabricator-ui%400.6.0) (2026-11-09)

### Highlights

Build chat interfaces with Chat Input, Model Picker and chat questionnaires. Add file explorers, uploads, code highlighting and video playback, with new date, time, month and color controls.

### Upgrade notes

- Components remain copy-in source: reinstall the items you want to update. Native availability and differences are documented per component; several new web controls are not yet available on native.
- Native Video Player requires expo-video and a rebuilt development client. Syntax Highlight uses refractor; Chat Input uses voice-glow.
- The CLI accepts `--spinner` for create and init. The starter set now includes Spinner, and setup links preserve the selection.

### Features

- Chat Input supports attachments, mentions, voice visuals, context meters and send, queue and stop states. Model Picker groups providers and reasoning options; Questionnaire can replace the composer and advance on a single selection.
- File Tree supports keyboard navigation, range selection, folder guides and open/delete callbacks. The Icons Files pack adds 249 Charmed file and folder icons, filename lookup and light/dark palettes across React, React Native and static outputs. Gemini and Grok brand marks join the icons.
- File Upload offers drag-and-drop validation, previews, progress and a compact field.
- Date Picker, Month Input and Time Input support typed values, ranges and form values; Date Picker can include a time wheel. Color Picker supports HEX, RGB, HSL, OKLCH, alpha, swatches and an eyedropper.
- Syntax Highlight provides shared web/native tokenization, line numbers, diffs and copy controls. Video Player adds captions, chapters, seeking, speed, picture in picture and fullscreen on web and native, with documented platform differences.
- Add subtle tabs, animated aspect ratios and 22 spinner patterns. Sidebar demos now demonstrate App Shell navigation.

### Bug Fixes

- Render Files icon blend styles safely in React and avoid server/client hydration mismatches in loading spinners.

- Preserve the selected spinner through initialization, setup commands, shared links and App Shell installs.
- Correct Input OTP default values, placeholders and native states; align input frames and grouped controls.
- Align navigation menu chevrons, preserve palette tokens in chat demos and distinguish the composer from its enclosing card.

## [0.5.1](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui%400.5.0...fabricator-ui%400.5.1) (2026-11-06)

### Bug Fixes

- Tinted-surface installations now retain the background, card, popover and sidebar Tailwind utilities instead of failing with `Cannot apply unknown utility class bg-background`.

### Upgrade notes

- Deploy the updated registry before expecting new installations to receive the fix. Existing broken installations need their CSS repaired or their theme reapplied after deployment.
- Workspace and native version files are aligned to 0.5.1. The public CLI advances from 0.5.0; the icon packages advance from 0.1.0 without API changes.

### Tests

- Add 83 CSS regression cases covering all three bases, all 11 templates, neutral and tinted surfaces, custom colors, partial updates and repair of broken installations.
- Add a CLI end-to-end scenario that creates, extends and builds a tinted Next.js monorepo.

## [0.5.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui%400.4.0...fabricator-ui%400.5.0) (2026-11-06)

### Features

- [#12](https://github.com/gabrielespinheira/fabricator-ui/pull/12) [`49b22a4`](https://github.com/gabrielespinheira/fabricator-ui/commit/49b22a4d9755a7cdbe82ca09b7df8407e4f4edf8) Thanks [@gabrielespinheira](https://github.com/gabrielespinheira)! - Add `create`, one command for a project or a monorepo with mobile and desktop apps. It installs your look and components, wires the App Shell and sounds into your root layout and sets up your AI assistants. `init` takes the same flags for an existing project. Add `apps add`, `agents add` and `upgrade`, make `add` work at a monorepo's root with `--app`, let `mcp init --client` take a list and write Codex's project config, and have `doctor` check each app in a monorepo. Fix components with lib dependencies not building in a monorepo.

- [#12](https://github.com/gabrielespinheira/fabricator-ui/pull/12) [`8560c8f`](https://github.com/gabrielespinheira/fabricator-ui/commit/8560c8fcdb769531d4f609f6351dc60526505300) Thanks [@gabrielespinheira](https://github.com/gabrielespinheira)! - Add React Native. In an Expo project, `init` sets up Uniwind, the theme and the `@fabricator` registry for React Native, and `add` installs the native version of each component under the same name, then matches its packages to your Expo SDK. `init --platform` overrides the detection, and `doctor` checks a React Native project's setup.

- [#12](https://github.com/gabrielespinheira/fabricator-ui/pull/12) [`7a9a955`](https://github.com/gabrielespinheira/fabricator-ui/commit/7a9a955aa34f9697648974a425262651662bf385) Thanks [@gabrielespinheira](https://github.com/gabrielespinheira)! - Give React Native tablets their own sizes. `FabricatorRoot` picks them from the window's width: 40pt controls with the phone's 15pt text and 18pt icons, `sm` at 34pt, `lg` at 48pt and `xs` at 28pt, with touch targets staying at 44pt. Split View narrower than 768pt uses the phone's sizes, and a density picked on purpose stays. On tablets the App Shell gets a 288pt sidebar, a 32pt page title and a sidebar toggle that stays in the header, and row actions wait for the current row or a trackpad's hover. A calendar keeps its size unless it's given `w-full`, and inputs give way in a row instead of overflowing it.

## [0.4.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui%400.3.0...fabricator-ui%400.4.0) (2026-10-28)

### Features

- [#10](https://github.com/gabrielespinheira/fabricator-ui/pull/10) [`3e35d46`](https://github.com/gabrielespinheira/fabricator-ui/commit/3e35d460d7c95d40ccc1743dbdebde4dcc8e6a46) Thanks [@gabrielespinheira](https://github.com/gabrielespinheira)! - Add colour roles to the registry. Primary, secondary, info, success, warning and destructive are each set by `--<role>-hue` and `--<role>-chroma`, and every component takes its colours from them. Breaking: the `error-*` and `destructive-light` tokens are removed; use `destructive-*` (the `error` variants of Alert and Badge stay, as another name for `destructive`).

### Bug Fixes

- [#10](https://github.com/gabrielespinheira/fabricator-ui/pull/10) [`47c102e`](https://github.com/gabrielespinheira/fabricator-ui/commit/47c102e2e6acdb32b104740aa72581c0c2c857d9) Thanks [@gabrielespinheira](https://github.com/gabrielespinheira)! - Update the bundled `shadcn` to 4.22.1.

## [0.3.0](https://github.com/gabrielespinheira/fabricator-ui/compare/fabricator-ui%400.2.1...fabricator-ui%400.3.0) (2026-10-11)

### Features

- [#8](https://github.com/gabrielespinheira/fabricator-ui/pull/8) [`987fd70`](https://github.com/gabrielespinheira/fabricator-ui/commit/987fd701384ab48ef694a37a295412e247802c15) Thanks [@gabrielespinheira](https://github.com/gabrielespinheira)! - Remove blend mode. `init` and `apply` no longer accept `--blend`, and "Add the @fabricator registry only" now writes the `/r/fabricator/{style}/{name}.json` URL. `doctor` warns when `components.json` still uses the old `/r/{style}/{name}.json` URL, which now redirects to the Fabricator style.

## [0.2.1](https://github.com/gabrielespinheira/fabricator-ui/releases/tag/fabricator-ui%400.2.1) (2026-10-11)

### Bug Fixes

- [#5](https://github.com/gabrielespinheira/fabricator-ui/pull/5) [`e53c245`](https://github.com/gabrielespinheira/fabricator-ui/commit/e53c2454a7aa2ab610a60013ac26b0cd52a771bc) Thanks [@gabrielespinheira](https://github.com/gabrielespinheira)! - Use `https://fabricator-ui.vercel.app` as the default registry host.

## [0.2.0](https://www.npmjs.com/package/fabricator-ui) (2026-10-09)

### Features

- Ship the Fabricator design system. The registry the CLI installs from now serves `@fabricator/foundations` (surfaces, interaction tokens, motion tiers, scrollbars), `@fabricator/fluid-hover` and Fluid Hover overrides for the menus, select, combobox, command, tabs, sidebar, accordion and table in all three bases, `@fabricator/sounds`, `@fabricator/radius-pill`, a Search component, and redesigned checkbox and radio styles. Surfaces take a base colour through `--surface-hue` and `--surface-chroma`. Native Select and Chart are left out of Fabricator mode, and RTL support is removed. The CLI end-to-end matrix installs Fluid Hover, sounds and the pill radius for every base.
