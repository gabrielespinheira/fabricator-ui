# Platforms

Fabricator UI shares component names, design tokens, icon geometry and behavior
intent across renderers. React web and React Native keep their API parity
contract.

| Platform                       | Components                                        | Icons                                               | Demo                            |
| ------------------------------ | ------------------------------------------------- | --------------------------------------------------- | ------------------------------- |
| Web                            | The Base UI base tree                             | `@fabricator-ui/icons`                              | `demos/react`                   |
| PWA (iOS, Android, Desktop)    | The Base UI base tree as a standalone web app     | `@fabricator-ui/icons`                              | `demos/pwa`                     |
| Desktop                        | The web components in an Electron or Tauri window | `@fabricator-ui/icons` (+ PNGs from `icons-static`) | `demos/electron`, `demos/tauri` |
| iOS, iPadOS, Android           | The native tree, on Expo and Uniwind              | `@fabricator-ui/icons-react-native`                 | `demos/react-native`            |
| iOS, iPadOS, Android via Tauri | Existing React web components in a WebView        | `@fabricator-ui/icons`                              | `demos/tauri`                   |
| No framework                   | (none)                                            | `@fabricator-ui/icons-static`                       | (none)                          |

What a platform lacks is recorded, never silent: `registry/native/parity-exceptions.json` for native gaps (published on the React Native differences guide by `native:differences`), the item's `meta` for a base fallback.

## Tauri mobile

The CLI scaffolds the Tauri mobile host with `create --mobile-runtime tauri`
or adds it to an existing React + Vite monorepo with `apps add mobile tauri`.
The host uses the web registry or React package from `apps/web`. It has its
own app identifier, native configuration and asset build. See the
[CLI setup and commands](CLI.md#tauri-mobile).

Tauri mobile bundles the React explorer's production frontend and runs it in a
system WebView. Both demos use the generated explorer catalog from the full
registry build. The app can open with the Next server stopped. Remote sample
media still needs a network connection.

Run `bun run demo react:check:browser` to check the pages shared by both demos.
The device, check, and build commands are in the [demo README](../demos/README.md#commands).

## Web

The site, desktop renderers and copied React components share the Fabricator compiler. Expo uses the native catalog, Uniwind and its own peer versions. Preserve nested `lib/fabricator/` paths when installing native sources, since a platform model can share a filename with its cross-platform counterpart.

- Web, Electron and Tauri share the Base UI implementation.
- The CLI sets up Next.js, Vite, React Router, TanStack Start, Astro and Laravel, on React 19 and Tailwind 4. Installation guides: `apps/web/content/docs/installation/`.

## Desktop

- The desktop demos wrap the site's `/desktop` route (`app/(view)/desktop/`) in Electron (`demos/electron`) or Tauri (`demos/tauri/desktop`). Run `bun run demo electron` or `bun run demo tauri:desktop` (needs Rust; the first build takes minutes).
- The CLI scaffolds desktop apps from `packages/cli/templates/desktop-{electron,tauri}`. An App Shell with `desktop=<electron|tauri>` finds its window at runtime through the `desktop-window` item.
- On macOS, Electron and Tauri overlay native window controls on the App Shell. Tauri uses `titleBarStyle: "Overlay"` and `hiddenTitle: true` for the main window. Its configured traffic-light inset is `{ x: 16, y: 32 }` to place the buttons at `{ x: 16, y: 23 }` on the tested macOS release. The `core:window:allow-set-theme` permission lets the window material follow the page theme. Tauri uses the same traffic-light position in both tab layouts, so the dedicated titlebar is 20px taller than Electron's.
- Tauri keeps every drag and drop for itself unless the window sets `dragDropEnabled: false`, as `demos/tauri/desktop` and the desktop apps the CLI scaffolds do. Without it the page gets neither a dropped file nor a drag from the Canvas library.
- CDP clicks skip the native hit test, so a window control is proven only by auditing its `app-region` rects.
- The desktop demos and `demos/react-native` share the component explorer's sidebar (`apps/web/lib/component-explorer.ts`) and shell options.
- The Electron demo's main process runs the agent runtime (the `agent-runtime` item, which `demos/electron/scripts/build-runtime.ts` compiles into the gitignored `dist/` before each launch, leaving its packages external because `@ai-sdk/harness-acp` reads files beside its own code) on a free loopback port, in a folder under the app's user data unless `FABRICATOR_AGENT_WORKSPACE` names one. The preload's `getAgentRuntime()` gives the `/desktop` Agents tab its address. Tauri and a browser use a runtime started with `bun apps/web/registry/fabricator/shared/lib/agent-runtime-serve.ts <folder>` on `127.0.0.1:4111`. The runtime needs Node 22 or later (Electron 45 runs Node 24) and pnpm on the `PATH`, which the harness installs the Claude Code and Codex adapters with.

## React Native

The native tree (`apps/web/registry/native/`) holds the React Native version of every published item under the same name. Projects install it from `/r/fabricator/native/{name}.json`. **Porting rules, the style-map subset that works, motion, fluid hover, overlays and checks are in [`registry/native/README.md`](../apps/web/registry/native/README.md); read it before writing native source.** The plan is [`plans/react-native.md`](plans/react-native.md).

- **Platform parity (contract 9):** same exports, `variant` and `size` values, declared props, `data-slot`s and placeholder names as web. Base UI's API is the one to match. Native may add, never rename. `bun run native:parity` (in `apps/web`) compares them; CI runs it `--strict`.
- **Sizes:** Compact, Default and Spacious use 36/40/44pt controls on phones and 34/38/42pt on tablets. Action icons are 16pt at Compact and Default, 18pt at Spacious. Small and large controls step down and up from the region. Use `getTouchSlop` to extend smaller targets to 44pt. `FabricatorRoot` picks them from the window width; Split View under 768pt counts as a phone.
- `demos/react-native` is a private demo with its own install (React Native pins its own React). It runs every demo from the compiled registry (`apps/web/styles/native`, gitignored) through `metro.config.js`, and its shell is the library's `AppShell`. Nothing in the library imports it.
- Its Blocks tab runs every app block full screen, each as its own app and in the theme it suggests, with a floating bubble to leave, switch between light and dark, go back to your theme or restart. They are the registry's native blocks, the files `add <block>` writes; [the native registry's README](../apps/web/registry/native/README.md#blocks) is the porting guide. Their logic is the web blocks' own `lib/` and `hooks/`, and `apps/web/scripts/native-safety.test.ts` fails when a file a native item ships reaches a browser-only API (`window.location`, `document`, `navigator`, object URLs, web storage) or one Hermes lacks (`toSorted`, `crypto.randomUUID`, `Intl.Segmenter`).
- The compiled registry follows its sources on its own: `metro.config.js` starts `apps/web/scripts/watch-registry.mts --native`, which builds before the first bundle and rebuilds when the native tree, its style maps, the shared models and tokens, the examples or the component docs change ([REGISTRY.md](REGISTRY.md#build)). Every launch command, a bare `expo start` and the screen check get it. A Metro started with `CI=1` doesn't reload, so restart it.

### Typography

A native density maps to a shared type rung independently of the control height. Phones use rungs 1/2/3 (15/16/17pt body) and tablets use 0/1/2 (14/15/16pt) on iOS and Android. Set size, leading and tracking on the Text or TextInput from one style's variables, or use Text's `variant`; Text gives `h1`–`h6` the heading role and level. Tracking is in points (`em × size`), twice the web's, because the app's static Inter cuts have no optical sizes. Code blocks take `--type-code-size` at weight 500, which follows the density's name and not the device: 14/24, 15/26 and 16/28pt on phones and tablets, as on web. Native Text handles system font scaling. SVG chart geometry and the iOS editor receive scaled sizes explicitly because they draw their own text. Use the resolved sans family for SVG labels. The packages' mono default is Menlo on Apple devices and `monospace` on Android; apps the CLI sets up draw code in the embedded `Geist Mono Code` ([THEME.md](THEME.md#fonts)). It has 500, 500 italic and 700 cuts, so inline code and mono labels at 400 draw as 500. The iOS editor takes the medium cut by its PostScript name (`getEditorFonts`).

The iOS editor reads the heading family separately from the body family. Its bold paragraphs keep the body face when headings use a custom font.

### Theme

`registry/fabricator/native-theme.ts` resolves a look to what React Native can draw (no OKLCH, CSS variables or `calc()`), from the same modules as the website's stylesheet. Never write a colour or size by hand in `demos/react-native`.

- `getNativeCssVariables` gives every token under the website's names; `toNativeStylesheet` writes them into the installed `fabricator.css`, and `applyLook` hands them to Uniwind at runtime through `getNativeRuntimeVariables`. `patchLook` merges a change into the applied look, and `subscribeToLook` lets `useTheme()` follow it.
- `FabricatorRoot` takes `theme` (from `fabricator.theme.ts`, [THEME.md](THEME.md#roots)) and `colorScheme`, mounts `KeyboardProvider` (`react-native-keyboard-controller` is a required peer of the package), and `useFitWindow` writes the density and radius variables for the window's width into the theme (`fitLook` in `lib/apply-look.ts`, from `getDeviceVariables`), so corners keep their proportions at every density. Never put them in a `ScopedVariables` around the app: Uniwind resolves a scope's variables again for every component under it, which took most of a Button's mount. A scope is for one region, such as `DensityProvider`.
- Its tests pin values measured in a browser and read `app-shell.css` and `globals.css`, so a token or radius change fails there until `native-theme.ts` follows.
- Corners: native has no `calc()`, so `getNativeRadii` (`radius.ts`) resolves every radius role (`--radius-control`, `--radius-nested`, …) to points for the look's radius and density, and the native style maps use the same `rounded-(--radius-*)` classes as the web plus `corner-curve`. That utility writes `border-curve: var(--corner-curve)`: `continuous`, Apple's squircle, at every size. Android ignores it and draws round corners.
- `registry/fabricator/look-presets.ts` holds the named looks both settings UIs offer. Modules native installs import (`foundation-tokens.ts`, not `foundations.ts`) stay free of React, the DOM and the website's CSS.
- The Expo demo's Overview has the website's look bar (`demos/react-native/src/settings.tsx`), always one row of 44pt targets. With 580pt it has a tool per setting; below that the same settings sit in four tools: Colour, Shape, Font and Motion. A new look field goes into both lists. Sets too long for a line (colours, surfaces, spinners) scroll sideways. Both bars share `lib/shuffle-theme.ts`. **Use this look** opens `/create` with Mobile selected and the current look and sound setting.
- The demo loads Geist, Noto Sans and the code font at runtime with `expo-font`, so a build from before a font was added still draws it, and offers the system SF Pro on iOS. Its own loading placeholders can show a pulsing dotted Blueprint outline. The published native Skeleton keeps its usual pulse.

### Gotchas

- Register Inter 400, 500 and 600 under the same family, and the three cuts of `Geist Mono Code` under theirs. Name a family in `--font-mono` only when the app has it: React Native draws a missing one in the system's proportional font. Native projects keep Inter unless the app loads and applies another family. React Native resolves the cuts through `--font-sans` and uses system font scaling and smoothing. Match each web style’s size and line height in logical units. Keep the editor’s six heading metrics in `EditorTheme.swift` in sync with the Markdown style maps.
- Uniwind can't hold `cubic-bezier()` in a variable: `--motion-speed` names the speed and `lib/motion.ts` reads curves from `motion.ts`. It splits shadow lists on commas, so shadow colours are hex. It mangles a runtime `-0.5px`, hence `getNativeRuntimeVariables`.
- Reanimated's `Keyframe` left surfaces invisible; `useSurfaceAnimation` uses custom worklets.
- A worklet holds what it calls from the moment it is declared, so in a file native shares, declare helpers above their use. One further down works on the web and is `undefined` on a device.
- Phones on iOS, Android and the web share one bottom bar, the library's `BottomNav`, with the same look and motion. The App Shell draws no platform tab bar or glass: a system tab view isn't part of it. Clusters animate with Reanimated layout springs (`LinearTransition` and custom entering/exiting worklets), and `BottomNavSearch` rides the keyboard through `react-native-keyboard-controller`.
- Sounds share the web recipes (`shared/lib/sound-recipes.ts`); `lib/sound-synth.ts` renders them to files and `expo-audio` plays them. Seeking a finished player and playing in the same tick drops the play, so `lib/sounds.ts` rewinds on finish. Resolve the gesture before firing either layer. Haptics are independent and optional. Ordinary panels and popups have none. Use `useChangeFeedback` for accepted selections and keep tracking silent on tab bars.
- The Android command needs Android Studio's SDK, JDK 17 and an emulator from its Device Manager. It fills in an unset `ANDROID_HOME` or `JAVA_HOME`, starts the emulator, and Gradle downloads the missing SDK packages on the first build.
- The screen check runs an iPhone and an iPad simulator, or with `--platform android` a connected device or running emulator (it boots the first one in the Device Manager otherwise). On Android it reaches Metro and its report server through `adb reverse` and reads React Native's errors and crashes from `adb logcat`.
- Expo's Metro reads `tsconfig` paths at runtime; `demos/react-native` turns that off because its aliases differ between types (source) and bundling (compiled).
- Agent Chat imports `ai` and `@ai-sdk/react`, which Metro resolves from the demo's own install only (`disableHierarchicalLookup`), so `demos/react-native/package.json` pins them to the versions `apps/web` uses. Expo 58's runtime already has what the AI SDK needs, `structuredClone`, `TextDecoderStream` and a global `fetch` from `expo/fetch` that streams, so the demo adds no polyfills. The iOS Simulator reaches the Mac's agent runtime at `127.0.0.1:4111`; the Android emulator needs `adb reverse tcp:4111 tcp:4111`.

### Commands

| Task                                    | Command                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| iPhone                                  | `bun run demo react-native:ios`                                                                                     |
| iPad, Android                           | `bun run demo react-native:ipad`, `bun run demo react-native:android`                                               |
| Every demo and screen block, for errors | `bun run demo react-native:check` (`--platform ios\|android`, `--device`, `--scope components\|blocks`, `--strict`) |
| Compile items without writing           | `bun run registry:native --check <names>` (in `apps/web`)                                                           |
| Types (local Expo project)              | `bun run typecheck` (in `demos/react-native`)                                                                       |
| React Native differences guide          | `bun run native:differences` (in `apps/web`)                                                                        |

## Fabricator Icons

Fabricator maintains the UI icon catalog, including original additions and names and aliases carried over from its frozen import. Every UI icon shares the 24 × 24 optical grid across Outline, Fill, Duotone and web animation. Strokes and cutouts inherit the root width, 1.75 units at 24px across all variants. With no `strokeWidth`, the root picks it from a numeric size (`getAutoStrokeWidth` in `icons-core/src/runtime/attributes.ts`): on screen the line grows with the size plus 18px, so small icons stay readable. CSS-sized icons in the style maps read the same values from `--density-icon-stroke-<step>`. Variants with strokes or cutouts share a viewport so the strokes scale together. Brand marks and the colour file icons have their own sets.

| Package                             | For                               | Sets                                                                                        |
| ----------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------- |
| `@fabricator-ui/icons`              | React (web, desktop)              | outline, fill, duotone, themed, animated (Motion), brands, files, emoji, dynamic, catalog   |
| `@fabricator-ui/icons-react-native` | React Native (`react-native-svg`) | outline, fill, duotone, themed, brands, files, emoji, animated sidebar toggle               |
| `@fabricator-ui/icons-static`       | Anything                          | Outline, Fill and Duotone SVGs, sprites, JSON nodes, a PNG exporter for tray and menu icons |
| `packages/icons-core` (private)     | Sources, checks, generators       | Fabricator catalog and drawings, attribution, file icons and brand allowlist                |

- Adding or importing icons: [`packages/icons-core/CONTRIBUTING.md`](../packages/icons-core/CONTRIBUTING.md). Plans: [`plans/icon-pack.md`](plans/icon-pack.md), [`plans/icon-pack-expansion.md`](plans/icon-pack-expansion.md).
- Fabricator Emoji: 1,914 flat drawings in `icons-core/src/emoji/`, drawn from a character by `Emoji` (`<Emoji emoji="🚀" />`) and exported as `RocketEmoji`-style components, both from the `/emoji` entry of `icons` and `icons-react-native`, and shipped by `icons-static` as `emoji/<name>.svg` and `emoji.json`. They are labelled by default, unlike icons. Style and notation: [`packages/icons-core/src/emoji/README.md`](../packages/icons-core/src/emoji/README.md). Review with `bun run --cwd packages/icons-core emoji`.
- Edit UI artwork in `sources/outline/` and `sources/rounded/`. Category labels live in `sources/categories.json`. The frozen import in `sources/lucide/` provides the compatibility baseline and attribution. `src/generated/`, `dist/` and the static outputs are gitignored.
- Registry source uses `IconPlaceholder` on web and real imports from `icons-react-native` in the native tree. How the site renders icons: [WEBSITE.md](WEBSITE.md#icons).
- **Themed icons.** `/themed` has the names of the root entry, and each icon draws the theme's `iconStyle`; `variant` pins one. On web CSS picks the drawing ([THEME.md](THEME.md#what-a-theme-is)); on React Native `IconProvider`'s `variant` does, and `FabricatorRoot` mounts one around the app and its portals. Glyphs such as a check or a chevron have one drawing. The root, `/fill` and `/duotone` entries, animated icons and `DynamicIcon` don't follow the theme.
- Sidebar and App Shell use the packaged `SidebarToggleIcon` on both platforms. The web subpath is `@fabricator-ui/icons/animated/sidebar-toggle`. React Native uses `@fabricator-ui/icons-react-native/animated` and the Reanimated UI thread.
- `bun run --cwd packages/icons-core validate` validates sources; `bun run test` runs the same checks. Use `bun run --cwd packages/icons-core sheet <names…>` for a review PNG and `bun run --cwd packages/icons audit:animated` to check animations in Chrome after drawing or motion changes.
- Animated icons play one rig each, compiled from `packages/icons-core/src/motion/`: a hero written for the icon, its family's, one found in its parts, or its kind's archetype ([CONTRIBUTING.md](../packages/icons-core/CONTRIBUTING.md#animated-icons)). `bun run --cwd packages/icons-core motion:check` checks every rig without a browser. An animated `BellIcon` is about 4.3 KB min+gzip without Motion; `size.ts` holds it under 4,300 B.

## editor-native

`packages/editor-native` is the Expo module the native `editor` item draws its document with: one TextKit 2 `UITextView`, iOS 16.4 and later. Android isn't built yet. The editor's engine is the shared TypeScript in `registry/fabricator/shared/lib/editor-*.ts` and `markdown-*.ts`. It ships with the icon packages (`release:icons`). Plan: [`plans/editor.md`](plans/editor.md).

## code-editor-native

`packages/code-editor-native` is the page the native `code-editor` item draws its code in: the web Code Editor with every language, its styles and the code font, in one file that needs no network. It has no native code; `react-native-webview` shows it. `bun run --cwd apps/web code-editor-page:build` writes its gitignored `dist/` from `apps/web/scripts/code-editor-page/` and the registry's web source, so a change to the web Code Editor is a change to the native one. `react-native:build` runs it, and so does the native watcher.

- The document, its undo and everything around the code belong to the app; the page holds a copy to type into. The two exchange edits, never the whole text (`registry/native/lib/code-editor-{messages,link,page}.ts`). Raise `CODE_PAGE_PROTOCOL` when a message changes meaning.
- The build lists the theme variables the page reads, and the component sends the app's values for them. A new token in the web editor needs no list to edit; one that the native theme lacks shows up without a value, so look at the editor in the demo after adding one.
- Each language is in the page as text, and its script runs when a file first needs it. A page that runs them all is ready a fifth later, on every mount. What the languages share with the engine is listed in `SHARED` in `build.mts`: two copies of `@codemirror/state` don't work together.
- The system can take a page away to save memory. The component mounts another where it was, from the document it kept.
- The page draws its code at twice the size and shows it at half, as the web one does on touch, so iOS never zooms into it. Anything the engine measures is in drawn pixels.
- `bun registry/fabricator/__tests__/code-editor-page.browser.mjs` (in `apps/web`) drives the page and the app's side together in Chrome.

After a change to the page, the demo picks up the new `dist/` on a relaunch: Metro links the installed package's files to it.

## sweep-native

`packages/sweep-native` is the Expo module the native `sweep` item plays with. It photographs the window, keeps the picture on top while React mounts the new screen, and opens it with the light. The sweep itself is worked out by the shared TypeScript in `registry/fabricator/shared/lib/sweep-model.ts` and `sweep-light.ts`, the same as on the web, and arrives as keyframes and pictures: change how a sweep looks there, never in Swift or Kotlin. iOS plays it with Core Animation in the render server; Android draws it in one view. It is published with the icon packages (`scripts/publish-icons.sh`).

After a change to its Swift or Kotlin, run `bun install` in `demos/react-native` (its `file:` dependency is a copy) and rebuild the app.

## Done when

- [ ] A web component change has its native item, or a dated `parity-exceptions.json` entry, and `bun run native:parity --strict` passes. The check compares named props on exported parts and rejects duplicate, incomplete or stale exceptions. Review visual exceptions on a device.
- [ ] `add <item>` works in a fresh Expo project using nothing from `demos/react-native`.
- [ ] `bun run demo react-native:check` passes, and the demo was checked on the iOS Simulator and Android Emulator, light and dark, with VoiceOver and TalkBack.
- [ ] `bun run native:differences` was rerun after a native item or its differences changed; it rewrites the React Native differences guide. Component pages document the web component only. Setup helpers and compatibility items keep their install targets and link to their owning guides through `registry/native/items/shared.ts`.
- [ ] Icon changes pass `bun run --cwd packages/icons-core validate` and `bun run test`, with a review sheet on the PR for new drawings.
