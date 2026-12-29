# One code typography on every platform

Status: complete on 2026-12-29, uncommitted

## Goal and scope

Code looks the same wherever Fabricator UI draws it: one font, weight and set of token styles, and one size per density, in every component, on the web, desktop, iOS and Android.

**In scope**

- Blocks of code: Syntax Highlight, Code Editor, File Diff, the Editor's code block, Markdown code and raw blocks, tool arguments and results, Tool Approval, Chain of Thought requests, the SaaS and Automation blocks, and the website's own code.
- Every way it ships: the React and React Native packages, copy-in source, the HTML runtime, and the Electron, Tauri and PWA demos.

**Out of scope**

- Inline code (0.875em of its text) and one-line labels such as a file path or a tool's name keep their sizes. They take the new font.
- Blueprint drawings and the Code Editor's minimap.
- A native Code Editor. It doesn't exist (`parity-exceptions.json`, 2026-12-26), and neither does the Editor's Android view. Each takes this type when it is built.

## Decisions

| Decision                                    | Choice                                                                                                             | State                              |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Size and line height                        | 15px on 26px at Default density                                                                                    | Settled, 2026-12-29                |
| Platforms                                   | Web, desktop, iOS and Android match, so React Native gets the font in this change                                  | Settled, 2026-12-29                |
| Ligatures                                   | On                                                                                                                 | Settled, 2026-12-29                |
| Weight                                      | 500, as in the VS Code settings the request asks to get closer to                                                  | Settled by approval, 2026-12-29    |
| Does density change the size?               | Yes, 1px per step: 14/24 Compact, 15/26 Default, 16/28 Spacious                                                    | Settled, 2026-12-29                |
| Do devices differ?                          | No. The step follows the density's name, so a phone, a tablet and a desktop at the same density draw the same code | Follows from the two answers above |
| Code font under Noto Sans and SF Pro themes | Geist Mono under every typeface                                                                                    | Settled, 2026-12-29                |

## What is there today

Measured on the running site on 2026-12-29, and read from the source for React Native.

- Web blocks share one utility, `type-code`: 13/20, weight 400, at all three densities. On React Native, code follows the device's body text: 13/20, 14/22 and 15/22 on phones, and 12/18, 13/20 and 14/22 on tablets.
- In apps that use the npm package, coloured code draws in the theme's sans font. `baseRules` in `package-styles.ts` sets that font on every element with a Fabricator class, so tokens never inherit the mono. The website compiles from source and doesn't show it.
- `font-size-adjust` enlarges web code by 2.5% to match Inter's capitals. React Native has no such setting, so the same number draws at two sizes.
- React Native draws code in Menlo on iOS and `monospace` on Android. It never loads Geist Mono.
- Ligatures can't work. Geist Mono 1.7 moved them to an optional set (`ss11`), and the Google and Fontsource files leave that set out.
- No italic file is loaded, so browsers slant the regular letters in comments.
- The website's code blocks turn ligatures off, mix their own string and type colours, and draw punctuation in the comment colour. The components beside them don't.

## Expected behavior

[Before and after, on the live components](code-typography-preview.png) (dark, 1280px and 390px wide, one scale; the image is gitignored and local).

| Property       | Every block of code                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------ |
| Font           | Geist Mono, with `--font-mono` still replacing it                                                            |
| Size and line  | 14/24 Compact, 15/26 Default, 16/28 Spacious, on every device                                                |
| Weight         | 500; bold tokens 700, because 600 barely stands out from 500                                                 |
| Comments       | Geist Mono's own italic                                                                                      |
| Ligatures      | `=>`, `->`, `===`, `!==`, `>=`, `??` and the rest join. `&&`, `\|\|` and `//` don't, by the font's design    |
| Tracking, tabs | None; 2 columns                                                                                              |
| Colours        | The `--syntax-*` tokens, with no local mixing                                                                |
| Line numbers   | The comment colour, at the code's size and weight                                                            |
| Padding        | Panel 12/16, well 10/16, plain 0. The tool result tree (8/12) and Markdown's raw block (0.75em) become wells |

- **On the web, code becomes the only text that density resizes.** Body text stays at 15px at every density, so code is 1px smaller than it in Compact and 1px larger in Spacious. `density.test.ts` holds that rule today, and code becomes its one exception.
- **Text size settings still apply.** Web sizes stay in rem, and native text follows the system's setting.
- **Editing is unaffected.** A ligature keeps one cell per character, so the caret, the selection and columns stay where they were.
- **Boxes keep their maximum heights**, so they show fewer lines. At Default, File Diff shows about 10 instead of 13 and the Code Editor demo about 13 instead of 17. A line holds about 11% fewer characters.
- **Directory trees in the docs are the one exception.** They take the font at the code size with a 1.27 line height (15/19 at Default), because the connectors only touch at 1.31 or less.

## Technical approach

### One font, built once

Build Geist Mono from the 1.701 sources already in `registry/fabricator/assets/fonts`, and move the ligatures from `ss11` to `calt`, which every text engine turns on by default. No component or platform then needs a font setting, and Tailwind's reset on `pre` and `code` can't switch them off. A trial build with HarfBuzz joined `=>`, `===`, `!==` and `->` with widths unchanged.

| Output                             | For                | Trial size                                     |
| ---------------------------------- | ------------------ | ---------------------------------------------- |
| Variable woff2, upright and italic | Web, desktop, HTML | 33 KB and 35 KB. Today's upright file is 23 KB |
| Static ttf: 500, 500 italic, 700   | iOS and Android    | About 40 KB each                               |

- Name the family `Geist Mono Code`, so a copy without ligatures on the device or from Fontsource never replaces it. The SIL licence allows this, and `GeistMono-OFL.txt` ships beside the files.
- The build is a small `fonttools` script run with `uv`, only when the font changes. Its outputs are committed, so Bun stays the toolchain for everything else.

### How each surface gets it

| Surface          | Change                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| React package    | `styles.css` declares the `@font-face` with files in `dist/fonts`. Apps get it by upgrading, and browsers download it only when code is on screen |
| Theme package    | Holds the web stylesheet and the native cuts, for copy-in and Expo projects                                                                       |
| HTML runtime     | Loads the font from its own package instead of Fontsource                                                                                         |
| Website          | `next/font/local` replaces the Google download                                                                                                    |
| Copy-in projects | New ones import the theme package's stylesheet. Existing ones keep their `--font-mono` until they opt in                                          |
| Expo             | `registerNativeFonts` adds the three cuts to `app.json`, and `withCodeFont` sets `--font-mono` in the app's stylesheet. Needs a native rebuild    |
| Expo demo        | Loads the cuts at runtime with its other fonts, so a build from before the font still draws it. The React demo declares them in its stylesheet    |

React Native falls back to the proportional system font when a family is missing. So the package default stays Menlo and `monospace`, and only the registration step names the new family. An app that upgrades without registering gets the new size in its old font.

### One rule for the type

- **`type-scale.ts`:** `CODE_SCALE`'s six text steps become three, keyed by density name. `--type-code-size` and `--type-code-leading` keep their names.
- **`density.ts`, `density-scale.ts`:** each density names its code step, apart from its text step. A small control takes Compact's and a large one Spacious's. A phone's Compact reuses the web's Default object today, so it needs its own entry, or its code would stay at 15/26.
- **`foundations.ts`:** `type-code` takes weight 500 and drops `font-size-adjust`, also on `pre` and `code` inside it, so a size is the same on every platform. Inline code keeps the fit.
- **`package-styles.ts`:** elements inside `font-mono` inherit it, so the package draws tokens in the code font. [Code Editor 2](code-editor.md) lists the same fix in its phase 0; whichever starts first does it.
- **`typeface.ts`, `package-fonts.ts`, `packages/setup`:** one code font replaces the pairing per typeface.
- **Style maps, web and native:** weight, bold tokens and padding as in the table above. `cn-tool-call-output-waiting` keeps standing in for one line.
- **iOS Editor:** `getEditorFonts` builds `<family>-Regular` for code. It needs the new cut's PostScript name, with Menlo as the fallback.
- **Website:** delete the ligature switches in `globals.css` and the colour mixing in `fabricator-site.css`.

### Compatibility

- `SyntaxHighlightContent`'s `viewport` takes a `lineHeight`, and our docs say `20`. An upgraded app that copied it would draw 26px lines in 20px rows. Make it optional and read the line from the drawn text, as the Code Editor does, because it now depends on density. Tell people to remove theirs.
- Removing the per-typeface code fonts changes `@fab-js/theme/fonts` exports. List it as breaking in the changelog.
- The Code Editor lays its field out at twice the size on touch screens so iPhones don't zoom in. Compact and Default are under Safari's 16px limit, so that stays.
- [Code Editor 2](code-editor.md) is still a proposal. If it goes ahead, its engine takes this type as its default settings, on React Native too.
- The checkout holds 87 uncommitted files from the agent sessions work, including both `syntax-highlight.tsx` files. Start once that lands, or build on it without touching its changes.

## Implementation

- [x] Change the tests first: `typography.test.ts` and `density.test.ts` expect 14/24, 15/26 and 16/28 on web, phones and tablets, and `code-type-usage.test.ts` also checks weight, padding and token styles in both style maps.
- [x] Add the font build script, the five font files and their README entry, with a test that shapes `=>` with default features and compares widths.
- [x] Set the code steps in `type-scale.ts`, `density.ts`, `density-scale.ts` and `foundations.ts`, and move code to one font in `typeface.ts`, `package-fonts.ts` and `packages/setup`.
- [x] Make package tokens inherit the code font, with a test that reads the computed font in the built package.
- [x] Align the web and native style maps with the table in Expected behavior.
- [x] Ship the font in the React, theme and HTML packages, and load it on the website.
- [x] Register the native cuts in the CLI and the Expo demo, and update the iOS Editor's font names.
- [x] Make `viewport.lineHeight` optional on web and native, and update its docs and the performance fixture.
- [x] Remove the website's ligature and colour overrides, and set directory trees to the 1.27 line.
- [x] Run `registry:build`, `native:differences`, `react:build`, `react-native:build` and `html-package`; review the size baseline.
- [x] Update `docs/STYLES.md`, `THEME.md`, `PLATFORMS.md`, `REGISTRY.md`, `DESIGN.md`, the Typography and React Native pages, and the changelog with its upgrade steps.
- [x] Capture before and after at matching sizes on each platform, and run the project checks.

## Acceptance Criteria

| Observable outcome                                 | Verification                                                                                                                                                               |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every web component draws the same code            | Load each component's page and read the computed style of every code element. Font, size, line, weight and tracking are identical outside the listed exceptions            |
| Density moves every block together                 | Switch density on the web, an iPhone and an iPad. Each draws 14/24, 15/26 and 16/28, and body text on the web stays at 15px                                                |
| The typeface doesn't change it                     | Set `data-font` to each typeface. The code's font and size stay the same                                                                                                   |
| Ligatures and italics are real                     | Render `=> === !==` and a comment at 3× in Syntax Highlight, Code Editor, File Diff and a docs block. The operators join and the italic `f` has its tail                   |
| The caret stays aligned                            | In Code Editor, step through `a => b === c` and select part of it. Caret and selection sit on the character edges in Chrome, Safari and iPhone Safari                      |
| iPhone and iPad match                              | In the Expo demo, compare Syntax Highlight, File Diff, Tool Call and the Editor with the web at the same density and scale. Font, line pitch and weight match              |
| Android matches                                    | The same screens in the emulator, except the Editor, which has no Android view                                                                                             |
| Desktop matches                                    | The same block in Electron and Tauri. WKWebView shows the same font, ligatures and line pitch                                                                              |
| An app that hasn't registered the font still works | Upgrade an Expo app without editing `app.json`. Code stays monospaced, at 15/26                                                                                            |
| A project's own font wins                          | Set `--font-mono` to another font in a package app and a copy-in app. Code uses it, at 15/26                                                                               |
| The packed package loads its font                  | Install the tarball in a new Next.js and a new Vite app. Syntax Highlight tokens, File Diff lines and Markdown code draw in it, and a page with no code doesn't request it |
| A slow font doesn't move the page                  | Throttle the network and load a page with code. Lines keep their height when the font arrives                                                                              |
| `viewport` needs no line height                    | Omit `lineHeight` in a 5,000-line file, then scroll. At each density, rows match the text's line and none overlap                                                          |
| Large text works                                   | At 200% browser text and the largest iOS text size, lines grow with the text and nothing is cut                                                                            |
| Contrast and phone widths hold                     | Light and dark, at 390px and 1280px, keyboard only. axe is clean on the touched pages                                                                                      |

## What changed while building

- **Expo demo.** It was to embed the font. It loads it at runtime instead, as it does Geist and Noto Sans: builds already installed on simulators would have drawn code in the proportional system font until each was rebuilt.
- **`--font-mono`, not `--fabricator-font-mono`, in Expo stylesheets.** The packages set the second one again under `@media android`, which wins over an app's `:root`.
- **iOS Editor.** The size it reads (`codeFontSize`) reached the native module on 2026-12-27, so an older build draws its code at 14/23.
- **Editor's Markdown example.** Its source block overflowed at the new size with no way to scroll it by keyboard, so it wraps, as it does in React Native.
- **Directory trees.** As a block, the newline between two lines draws as a row of its own at the code's 26px. They keep the grid other blocks have.
- **`react:size`.** Bun writes imported fonts into the CSS as base64, about 80 KB on every export. The script now leaves `.woff2` out, since Vite and Next ship them as files that a page requests only when it draws code.

## Not verified

- The font embedded through `app.json` in an installed build. The CLI's entry and the paths it resolves to are tested; the simulators drew the font loaded at runtime.
- The Tauri app itself. Its engine (WKWebView) and its Vite build were checked.
- `perf syntax-highlight --compare` had no baseline: `HEAD` doesn't compile on its own (`text-syntax-property` in `tool-call.css`). The run was within its absolute budget.
- Two `density-usage` tests fail on committed agent-session examples (`thread-actions`, `thread-days`, `chat-input-accept`), which this change doesn't touch.
- `bun run format:check` stops on two files from other work: `thread-ai-sdk.ts` and the generated `uniwind-types.d.ts`.

## Definition of Done

- Every implementation item is complete.
- Every acceptance row is verified on its platform, with captures attached. Anything not run is named with the reason.
- `bun run check`, `bun run test`, `bun run demo check`, `bun run html-package`, `bun run --cwd apps/web native:parity --strict` and `bun run --cwd apps/web react:size` pass after a full `bun run registry:build`.
- The docs that own these rules match the implementation.
