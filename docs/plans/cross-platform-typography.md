# Fabricator UI typography

[Open the illustrated plan](cross-platform-typography.html)

## Second pass, 12 December 2026

Keep Inter. At equal sizes, Inter and Geist Sans gave the clearest separation between the label and the supporting copy. Inter kept the most room inside small letters in this comparison. Its optical sizes also let large headings become more compact while short labels stay open. The native apps already have matching regular, medium and semibold cuts. The choice is specific to these components.

The test used the same sign-in card in both themes with Inter, Geist Sans, IBM Plex Sans and Source Sans 3. At 14px and 500, “Push” measured 33.39px, 32.56px, 31.95px and 29.40px respectively. The narrower faces leave more spare room in the same button. These are measurements of one label in this browser.

**Hierarchy.** A card heading used to weigh 450 while its button weighed 500. Give labels the 500 cut and reserve 600 for titles. At default density the group, section and page levels use 16/22, 20/26 and 26/32. Body copy stays at 14/20 and 400.

**Letterforms.** Keep interface tracking neutral. Tighten large document headings by 0.025em and reduce that adjustment at each step until the smallest two use normal spacing. Give document paragraphs 1.65 leading. Preserve code, identifiers and tabular digits.

**Rendering.** Apply kerning and automatic optical sizing. Request grayscale smoothing on browsers that implement it. Carry text rendering through form controls and scope the React package to its own elements. Keep native rasterization and text scaling under OS control.

**Constrained layouts.** Let the recovery link move below the label when space runs out. Give the description a full row in narrow sign-in cards. Keep list text in the available column. Align leading icons with the first line and preserve wrapped text during motion and with reduced motion.

**Contrast.** Use muted text at full opacity for disabled labels and input add-ons. Avoid fading a whole control twice. Pair success text with the theme’s success colour. All 16 recorded HTML colour contrast issues cleared in the two-theme run.

The final explorer sample covered one example in each of 128 families and all 46 blocks. Of 3,371 visible text nodes, 2,269 used 400, 830 used 500 and 272 used 600. All reported antialiased smoothing, normal kerning, automatic optical sizing and optimized legibility in Chrome. Computed settings describe the browser’s request. The renderer and display determine the final pixels.

Both web bases passed the split menu keyboard checks at desktop and phone widths. The sample covered all three densities, a 200% root text size and reduced motion. Electron rendered the page title at 26/32 and 600. Electron and WKWebView both rendered the action at 14/18 and 500 in a 36px control. The iPhone check covered cards and alerts. The iPad check covered headings, body text and a list whose labels had collapsed.

Refresh the foundations and component source together. Existing projects that customized medium or semibold should review their weight tokens. Check narrow toolbars and the widest translated label before shipping. Keep the configured family and include its 400, 500 and 600 cuts.

See [Inter’s type specimen](https://rsms.me/inter/), [Geist](https://vercel.com/font) and [browser font smoothing](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/font-smooth).

## First pass, 11 December 2026

The first pass shipped eleven density-aware roles. A default desktop action in both web bases measures 14px with an 18px line, weight 500 and a 36px control. At a 200% root text size the same action measures 28/36. The phone explorer uses the spacious action at 15/20. The example reading title changed from 36/40 at 800 to 30/38 at 550. Paragraphs use 16px with 1.65 leading and a 65-character measure.

The illustrated plan includes before and after captures from the running explorer. The component register below records the original audit. After migration, the explorer mounted a representative example from each of its 128 available families and all 46 blocks. The iPhone and iPad screen sweep mounted all 134 public component pages on each device. These checks cover initial rendering. The fixtures below remain the reference for interaction and localization testing.

At the iPhone's Accessibility Large setting, the three-action Button Group originally ran past the right edge and the Updated badge clipped its label. The group now stacks the commands and the badge grows with its text. The illustrated plan includes both captures at the same system setting.

The HTML smoke suite exercised 404 snippets in light and dark with zero new accessibility violations against the repository baseline. The focused browser checks covered both web bases, keyboard menu navigation, reduced motion and a 200% root text size. The desktop action was also measured in Electron on macOS and in WKWebView. Android and the packaged Tauri desktop window still need a live pass.

### Verification limits

- The Android emulator's installed development build uses a different Worklets version. Rebuilding offline requires an uncached Gradle plugin. The Tauri desktop build requires an uncached Rust crate. Windows and Linux hosts were unavailable.
- The iOS accessibility tree was inspected. Spoken VoiceOver and TalkBack reading order still needs a listening pass.
- The registry gallery capture completed. The legacy page capture stopped at the retired `/examples/dashboard` route. The before and after images in the illustrated plan come from live component routes.

The implementation and installation details are in [the style guide](../STYLES.md#typography) and [the platform guide](../PLATFORMS.md#typography). Use updated foundations when copying the new components into an existing installation.

## Start with the Push control

Give an action label its own type role. At default desktop density, try Inter 14/18 at 500, with normal tracking, in the existing 36px control. The current Button example resolves to 13/19.5 at 450. The proposal gives the word more ink and a shorter line box while keeping adjacent tools aligned. Put that relationship in the foundations so a Button keeps its proportions in a toolbar, a dialog or a table.

The [supplied crop](../../relay/attachments/pasted-2026-12-11-18-03-55.png) is 148 × 51 pixels. It shows a short label between an upward arrow and a disclosure mark. The arrow commands attention before the verb. The crop establishes the visual problem. Its host, zoom, font and density are unknown. Use Button plus Button Group as the reproducible counterpart. The HTML puts the original next to a proposed specimen and shows the same action at three densities.

Give the leading arrow the existing action icon step and the chevron the smaller disclosure step. Center the icon and the label line box in the action cell, then center the chevron in its own target. Start with a 6px gap at default and use the existing logical edge insets. Keep tracking neutral on short labels. A blanket negative tracking value makes “Push” look cramped and does little to change its vertical position. Compare “Push”, “Sync”, “Ág”, “Push changes” and “Änderungen übertragen”. Use first-line alignment for an icon beside a wrapping description. Centering it against the entire paragraph makes it drift as the paragraph grows.

**Pilot decision.** Approve the new weight only after viewing the control at actual size, beside a text input and a quiet menu row. If 500 overstates the action in dark mode, hold size and leading fixed and compare 450. Check both foreground polarities. A standalone screenshot enlarged on a monitor cannot settle a one-pixel optical adjustment.

## What the catalog shows

Source snapshot `a33ddefd`, 11 December 2026. The audit covered all 134 public component pages, the two additional entries in the grouping map, and all 134 authored CSS fragments in each of the web and native style directories. It followed the shared React implementations, both base trees, native Text and TextInput, native SVG and editor paths, plus the shipped demos and typography guidance. Fragments include helpers. One fragment does not necessarily mean one public component.

For runtime evidence, the existing production React explorer bundle was served locally. Chrome opened one standalone example per available family at 1280 × 840. All 128 mounted. 118 yielded measurable DOM text in the initial state. The remaining ten include inputs, icon-only states and loading surfaces. This pass did not open every popup or measure placeholder ink, SVG paths or pixels. The register below records the actual sample per family. The built bundle is a baseline to reproduce against a fresh build before implementation.

For native visual context, 66 archived native example images were reviewed as contact sheets. The Button Group sheet shows a split Merge action, Field shows helpers beneath both text and selection controls, and Item shows a right-side action beside a two-line description. Use these compositions as native controls for the pilot. The archive predates this checkout. Current RN findings below are from source. Live device and desktop-host visual sign-off belongs to the implementation gates. [Archive provenance](component-icon-audit.md)

| What was inspected            | Observation                                                                                                                                                                                                                                                                                                                | Decision                                                                                                                                                                                                                               |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regional density              | Across the authored fragments, 101 web and 104 native files reference a density text step. Only 53 web and 39 native files contain an explicit leading utility or line-height declaration. That difference includes intentional inheritance. The text steps serialize to px on web while the space steps serialize to rem. | Keep the three density settings and introduce role-level size and leading together. Express web role sizes in rem and line height as a ratio where practical. Test a changed root size inside nested density scopes.                   |
| Buttons, labels and fields    | In the explorer, Button Group's “Archive” is 13/19.5 at 450. Standalone Label in the login card is 13/13 at 450. Field Label is 13/17.875 at 450. The same words can get three vertical rhythms based on composition.                                                                                                      | Split single-line commands, wrapping field labels and helper sentences into distinct recipes. Give standalone Label and Field Label the same two-line specimen. Keep the existing padded label hit area.                               |
| Type documentation            | The foundations page describes five roles. DESIGN.md names ten plus documents. The component guide teaches a separate utility scale. Its demo resolves to a 36/40 heading at 800, a 20/28 lead and 13/28 prose. The native demo hand-picks other sizes and draws list bullets inside strings.                              | Publish one semantic specimen using the same role values as installed components. Let heading level express document structure independently from visual size. Replace the three competing examples in the same migration.             |
| Documents and metrics         | Markdown body is 16/26.4 in the explorer and Editor's example uses the same paragraph metrics. Card Title is 16/22 at 450. Alert already pairs a 14/20 title with 13/20 detail. Card Value already requests tabular figures.                                                                                               | Keep these as calibration references. Move the Typography demo toward the document rhythm. Leave room for smaller card titles and a quiet alert title. Preserve tabular metrics while separating the unit from the value.              |
| Font delivery                 | The site loads variable Inter with opsz and Geist Mono 400. The React explorer bundles Inter and uses system mono. Expo's demo registers Inter 400/500/600. Native theme uses Menlo for mono, with local Android monospace overrides in Markdown, File Diff and Syntax Highlight. Native SVG charts name Inter directly.   | Make the configured sans, heading and mono families reach all renderers. Resolve native system mono once. Check native SVG and editor text independently of ordinary Text. Use the existing fonts before considering another download. |
| Small data and secondary text | The 11px step appears in 24 web and 22 native maps, including chart axes, keyboard shortcuts and dense data controls. Data Table has explicit row and edit-field heights. Increasing type alone can lose the last line or cover a focus ring.                                                                              | Keep 11px for optional, redundant marks only after review. Promote essential data, errors, units and shortcuts needed to complete a task. Thin chart ticks or widen the gutter, and resize measured rows when scaled text requires it. |
| Motion                        | The shared splitter uses newlines, whitespace-separated words and graphemes. Web rotates inside a no-wrap box. RN renders word and character pieces in Views, and measures rotating alternatives using hidden Text. Both have paths for accessible text.                                                                   | Test shaping, line breaks, widest translation and reading order as part of typography. Preserve an intact text run in scripts that lose joining or ligatures when split.                                                               |

Source anchors include the [density values and serialization](../../apps/web/registry/fabricator/density.ts), [foundation utilities](../../apps/web/registry/fabricator/foundations.ts), [Button map](../../apps/web/registry/styles/fabricator/button.css), [native Text](../../apps/web/registry/native/ui/text.tsx), [native device rungs](../../apps/web/registry/native/lib/density-scale.ts), [native editor bridge](../../apps/web/registry/native/lib/editor-native-model.ts), [type guide](../../apps/web/content/docs/foundations/typography.mdx) and [Typography example](../../apps/web/examples/base/typography-demo.tsx).

## The current type scale

The figures show size/line height in CSS pixels at a 16px root. Each value describes a complete line, including space above and below the glyphs. The web and native cuts match. Use 400 for reading, 500 for actions and 600 for emphasis. Preserve user-selected fonts and test their real metrics.

| Role and use                               | Compact                                  | Default | Spacious | Weight and tracking                                                |
| ------------------------------------------ | ---------------------------------------- | ------- | -------- | ------------------------------------------------------------------ |
| Action, primary or secondary button        | 13/16                                    | 14/18   | 15/20    | 500, normal                                                        |
| Field label, menu or nav row               | 13/18                                    | 14/20   | 15/21    | Label 500, row 400, persistent selection 600. Normal               |
| Entered value                              | 13/18                                    | 14/20   | 16/22    | 400, normal. Keep the existing 16px small-screen web input minimum |
| Interface body, table cell, message detail | 13/18                                    | 14/20   | 15/22    | 400, normal. Give sustained reading the document role              |
| Helper, error, descriptive caption         | 12/17                                    | 13/19   | 14/20    | 400, normal. Errors can wrap and stay paired with the field        |
| Badge, timestamp, chart legend             | 12/16                                    | 12/16   | 13/18    | 400 or 500. Use tabular figures for comparable numbers             |
| Auxiliary tick or redundant mark           | 11/14                                    | 12/16   | 13/18    | 400. Supply the value in an accessible legend or detail view       |
| Group or card title                        | 15/20                                    | 16/22   | 17/23    | 600, −0.01em. A small card uses the label size                     |
| Section or dialog title                    | 18/24                                    | 20/26   | 21/27    | 600, −0.015em for Latin headings                                   |
| Page title                                 | 22/28                                    | 26/32   | 28/34    | 600, −0.02em. Allow wrapping at narrow widths                      |
| Metric                                     | 28/32                                    | 32/36   | 36/40    | 600, −0.025em, tabular. Units return to normal tracking            |
| Lead for an app page                       | 14/20                                    | 15/22   | 16/24    | 400, normal                                                        |
| Inline code, keyboard key, ID              | Match nearby caption or 0.875em in prose | Same    | Same     | Configured mono, regular. Preserve punctuation and case            |

Reserve the existing 48px and 60px hero steps for editorial pages. Pilot 48/52 and 60/64 at 500, with a 28/34 display at 600 for section titles. At narrow measures use the smaller step and rebalance the words. A long product name in a dialog should get the dialog role even when its semantic level is h1.

**Family and axes.** Default to Inter for the interface, the configured heading family for titles, and the configured mono for code. Use real italic for emphasis when available. Start with automatic optical sizing for the new roles. Keep existing public weight utilities usable. Set a single authority for weight per text node, since an explicit wght variation can override font-weight. Compare static faces with variable faces at actual size. Test script fallback, missing italic, delayed fonts, offline startup and a consumer-supplied family. Record actual font and advance widths before and after the face loads.

**Line and state.** Derive control height from the larger of its density minimum and its measured line plus padding. Keep xs and icon-only footprints for short content. Let text-bearing controls grow or move to the next toolbar row under enlarged text. At rest an action uses 500, a menu option 400. Use colour or the existing mark on hover. A selected row can use 600 if the label start, wrapping and adjacent targets stay stable. Test fallback fonts too. Use cap-height trim only after the untrimmed recipe passes; never trim an editable value, multiline prose or a complex-script line to solve a Latin label alignment issue.

## Headings, paragraphs and lists

Offer Typography as semantic recipes over today's primitives. The guide currently supplies examples. Web consumers can keep h1–h6, p, ul, ol, li, blockquote, code, kbd and table elements. RN consumers can keep the existing Text component, with named styles applied through its current class/context path. Add optional role utilities to foundations and document the mapping. A separate public component family would duplicate the install and override surfaces.

| Surface                | Proposed composition                                                                                                                                                                                                                                                                                     | Review fixture                                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reading scale          | Preserve Markdown and Editor's 14/1.6, 16/1.65 and 18/1.7 document sizes. Use the same values for preview and editing, independently of chrome density. Narrow panels fill their width; long reading columns cap near 65ch.                                                                              | Render one document at all three sizes. Move from compact editor toolbar to spacious preview and retain body size, inline emphasis and paragraph rhythm. |
| Heading ladder         | At 16px body, use h1 30/38, h2 24/30, h3 20/25, h4 18/23, h5 16/21, h6 14/19. Use 600, stronger spacing before a section than after it, and logical scroll margins. Keep the compact document's shallower h1–h3 scale.                                                                                   | Compare a short title, a three-line localized title and h4–h6 in sequence. Check hierarchy by heading navigation and at 320px.                           |
| Paragraph, lead, quote | Use the body role for paragraphs, 17/25 for a document introduction. Start at 0.75em between paragraphs, 1.5em before a major heading and 0.5em after it. Use a logical inset for quotes.                                                                                                                | Compare the opening of the existing Typography demo at identical measure. Check adjacent links, emphasis, multi-paragraph quotes and a final short line. |
| Lists                  | Use hanging indents and a marker column that accommodates the widest numeral. Keep continuation lines on the text start edge. A nested list is closer to its parent item than to a new paragraph. RN needs an actual marker and text column, list semantics where supported and a sensible spoken order. | Ordered 9–12 and 98–101, nested bullets, task checkbox, three-line item and mixed RTL text. Wrap the text column and keep the marker on its first line.  |
| Code and tables        | Preserve literal whitespace in code blocks. Give blocks local scrolling and visible focus. Use monospace for identifiers and proportional text for names. Localize numeric formatting. Keep a value, its sign and unit intelligible at narrow widths.                                                    | Check 0/O and 1/l/I, minus versus hyphen, Arabic numerals, long paths, inline code beside punctuation, a long header and an empty cell.                  |

The HTML pairs the current Typography example's opening with a proposed treatment at the same width and with the same words. The change is visible in the number of title lines and the space between body baselines. It also shows a hanging list, a wrapped field error and a metric with aligned values.

## Motion must preserve the text

Use the static heading, label or paragraph as the reference frame for TextMotion, TextMotionGroup and TextMotionRotate. Apply the type role once on the run. Let children inherit family, size, weight, tracking, line height, direction and colour. On native, pass the role through TextStyle to each Text leaf and keep the measuring copy in the same face and scale.

1. Compare plain text to the settled frame for character, word, line and whole-text modes. Exercise type, scramble, mask, rise and rotate at every supported speed. Watch first paint, replay, interruption, font swap and unmount. A hidden measuring run must never create a second spoken phrase.
2. Use “office”, “Água”, decomposed accents, a family emoji, Arabic joining, a Hebrew phrase with an ID, and a long Japanese string. Grapheme boundaries preserve characters; shaping across graphemes and legal line breaks still need a separate check. Fall back to animating an intact shaping run when splitting changes the word. Preserve intentional spaces and hard breaks.
3. For rotation, measure the widest alternative **and** the tallest wrapped one after font load, width change and text-scale change. When a no-wrap phrase exceeds its container, allow wrapping and reserve its final block size, or use static text at that size. The next sentence and focus target must stay still.
4. Under reduced motion or motion off, show readable final text immediately and remove decorative carets and loops. VoiceOver, TalkBack and desktop readers should encounter one coherent phrase. Test select/copy, screen-reader traversal and interrupted rotation separately. Use the same capture without animation as the visual reference.

## Platform implementation

| Delivery path                         | Change owner                                                                                                                                                                                                                                                                                          | Evidence needed                                                                                                                                                                                                                                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web, Base UI                          | Extend `registry/fabricator` foundation and density data. Emit role utilities from the existing foundations path. Consume them in authored Fabricator style fragments and shared UI. Inspect label hosts and primitive-owned slots in each base.                                                      | Copy in a Button Group, Field, Select and Dialog for each base. Capture triggers and open portalled content in a nested density provider. Compare computed metrics and explicit class overrides. Verify inheritance with a custom host font.                                                                         |
| React package, docs and HTML elements | Build the exports and static HTML package from the registry. Align the public examples, foundations demos, website MDX prose, docs tables, navigation and code snippets with the same recipes.                                                                                                        | Compare a copied-in control, React package import and HTML custom element with the same label. Check before/after hydration, stylesheet order, HTML wireframe fidelity modes and a missing optional font.                                                                                                            |
| Electron and desktop Tauri            | Use the web roles through the desktop route. Align titlebar, tabs, toolbar, command menu, shortcuts and status text with actual window chrome.                                                                                                                                                        | Use real windows at narrow and wide sizes, normal and high pixel density and OS display scaling. Check Chromium and the platform WebView on supported desktop hosts. Verify menu popups and record runtime-specific gaps.                                                                                            |
| Tauri mobile WebView                  | Exercise the bundled React explorer with its local font assets. Use its device layout and touch targets.                                                                                                                                                                                              | iOS, iPad split view and Android, portrait and landscape. Open a keyboard, focus a 16px input, expand a sheet and rotate. Check zoom, safe area and offline font startup in the host.                                                                                                                                |
| Expo / React Native                   | Resolve the same semantic roles through native theme, device density, Uniwind maps and TextStyle. Teach `withLineHeight` to recognize role-provided leading so it cannot append a competing default. Preserve nested spans and caller style precedence. Apply the input role to TextInput separately. | Check RN on iPhone, iPad and Android at default, large and maximum system text. Preserve phone 44pt and tablet 40pt default control minima, touch slop and tablet text. Test iPad split view across the 768 width threshold. Compare actual lines with and without Android font padding before choosing it per role. |
| Drawn and embedded text               | Thread resolved role metrics into native SVG charts, canvas labels, the native editor theme and calendar engines. Include font identity, text scale, locale and width in text measurement caches where applicable.                                                                                    | Inspect axes after resize, cursor and selection after editing, and event labels after zoom. Compare a native table, its accessible summary and its chart tooltip. Capture on device because a DOM screenshot cannot exercise these text engines.                                                                     |

**Native calibration.** For the action pilot, start the default phone at 15/20 in 44pt chrome and the default tablet at 15/20 in 40pt chrome, both using the registered 500 face. Adopt these as starting logical units at the default system text setting. For a heading at size 24, a −0.02em web tracking adjustment corresponds to −0.48 logical units on native. Resolve the adjustment relative to the final size. Leave tracking at the script default for joining scripts. Test line height and font scaling together in Text and TextInput. In the native editor and chart engines, verify which layer applies the system multiplier so it is applied exactly once. Compare cap height, baseline and the lowest descender in a screenshot of “Ág 10:48” next to the same icon on each device.

**Install and override contract.** Extend the existing foundation item with complete recipes for action, field label, body and caption first. Have the web recipe reference the scoped size and line variables in the same declaration set. In native style maps pass the resolved values to the text leaf. Keep appearance separate from heading semantics and retain consumer overrides after the default recipe. Test the public package route and a clean copy-in install with only the component and its declared dependencies. Then exercise a consumer that updates one item while retaining older foundations. Make new recipes additive and ship the required foundation dependency or a legacy-value fallback before migrating leaves.

The active base list comes from [bases.ts](../../apps/web/registry/bases.ts). Platform targets follow the [platform guide](../PLATFORMS.md). SwiftUI and Compose registry previews were retired. The iOS editor module inside React Native is active and belongs in the audit. [Renderer history](native-platforms.md)

## Component migration order

| Wave                               | Families and text decisions                                                                                                                                                                                                                    | Exit fixture                                                                                                                                                                                                                                                               |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Common controls                 | Button, Button Group, Toggle, Hold Button, Badge, Kbd, Label, Field, Input, Input Group, Select, menus and Toolbar. Apply action/value/label/helper roles. Reserve independent columns for action icon, label, check, shortcut and disclosure. | Push → Pushing… → Pushed → Retry push. Keep the disclosure reachable and action width stable across pending and error. Verify icon-only, destructive, disabled, focus and selected. In fields compare placeholder, typed value, selection, autofill, clear and two errors. |
| 2. Composition and navigation      | Card, Item, Alert, Toast, Dialog, Sheet, Drawer, Empty and shell navigation. Give title, description and metadata separate roles. Make layered descriptions wrap. Keep first-line icon alignment and logical insets.                           | Sidebar with a long workspace name, active tab, unsaved mark and count. Open a narrow dialog with long heading, two paragraphs and localized actions. Stack actions when they run out of room.                                                                             |
| 3. Reading and conversation        | Typography examples, Markdown, Editor, Text Motion, Message, Bubble, Chat Input, citations and tool output. Preserve readable message bodies inside compact chrome. Compare editable, read-only and streaming content.                         | Stream a paragraph followed by a list and a code block. Copy it, edit it and announce completion. Check scroll position, selection, baseline of inline code and full text under reduced motion.                                                                            |
| 4. Data and specialized surfaces   | Tables, all chart families, calendar, time wheels, file tree, Kanban, media, code/diff, meters and canvas. Keep critical data above the caption floor. Reserve width for currency, time and the longest localized unit.                        | Sort and edit a virtualized row at 200%, compare signed deltas and timestamps, inspect a chart at 320px, scrub past 59:59, and select a calendar event spanning two lines. Recalculate row height and chart gutters after text scale changes.                              |
| 5. Whole products and distribution | Walk every block from the registry/explorer manifests, all public component examples, desktop chrome, mobile demos, marketing headings, docs and package consumers. Replace residual local overrides after seeing the component in context.    | Sign-in validation, billing metrics, an assistant conversation, settings and a dense App Shell. For every other block record the route, primary text slots, inheritance or override, and comparison result.                                                                |

For native Data Table, the existing parity exception points to Table as the current demo. Review Table now and carry the virtual-grid fixture to the eventual native implementation. Native bottom navigation already combines one line, shrink-to-fit and a 0.85 minimum scale. Compare that with a two-line or adaptive layout at large system text before accepting further shrinkage. [Native exceptions](../../apps/web/registry/native/parity-exceptions.json) · [Native App Shell](../../apps/web/registry/native/ui/app-shell.tsx)

Each wave includes the corresponding native and both web implementations. Keep all existing prop names, item names, slots and consumer font tokens. When a component only provides layout, verify the contract through a text-bearing child. For Spinner, Skeleton and an icon-only trigger, verify the loading replacement, accessible name and stable dimensions. Record each platform exclusion with its reason and evidence.

## Verification and release

1. **Freeze the baseline.** Generate the audit list from the registry, public docs, group map and block manifests on one revision. For each family, inventory rendered text leaves, placeholders, pseudo-elements, SVG/canvas labels, tooltips, empty/loading states and visually hidden labels. Record owning file, slot, platform/base, density, font source, actual family/size/weight/leading/tracking, wrap rule and screenshot. Cross-check native-only items and helpers. An absence of DOM text is an instruction to exercise the missing state.
2. **Prove the foundation.** Prototype the action, label, interface body and document roles first. Test values for compact/default/spacious, native device rungs, local density overrides and user font overrides. Extend the existing density tests. Add a regression for merging a role with explicit leading in native Text and for a nested TextStyle. Reuse the current install and build paths. Derive CSS, native metrics and docs from the same role definitions.
3. **Review side by side.** Capture changed slots in light and dark on the two web bases at 320, 390, 768 and 1440px. Repeat at 1× and 2× raster density for the pilot. Use matched viewport, content, font load state and animation frame for each pair. Test selected/open states for text-width shifts. In the pilot, aim for less than 1 CSS pixel of adjacent-label movement under hover or selection and no clipped ink. Compare glyph bounds with the first line at actual size before applying any offset.
4. **Stress the layout.** Test 200% text resizing and reflow at 320 CSS pixels. Apply user overrides together: line height 1.5×, paragraph spacing 2em, letter spacing 0.12em and word spacing 0.16em. Labels, errors, actions and values must stay visible and operable. Allow local scrolling for grids or code where their meaning requires it. Check keyboard focus, axe, contrast on real backgrounds, high-contrast settings, reduced motion and disabled/read-only presentation. Measure text contrast at rest, selected and invalid against the composited surface. Target at least 4.5:1 for ordinary text and 3:1 for qualifying large text. Verify large native text with the screen reader in the running app. [Resize text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html) · [Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) · [Text spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) · [Contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Native Text](https://reactnative.dev/docs/text)
5. **Exercise content extremes.** Include empty, pending, partial, offline, stale, denied, retry and success where meaningful. Use a two-line translation, Arabic RTL with an LTR filename, CJK with no spaces, emoji with skin tone, mixed numerals, trailing descenders, diacritics and a 100-character URL. Critical labels and errors wrap. For a truncatable filename preserve its identifying suffix and expose the full value by keyboard, touch and assistive technology. Check cursor visibility, multiline selection, placeholder baseline and keyboard navigation after reflow.
6. **Ship in reversible waves.** Land additive roles first, then migrate the component families in paired slices. When a candidate regresses a consumer, revert that slot to its prior recipe while recalibrating the role. Avoid a global change to Tailwind's font-medium or the legacy density-text variables. Compare the compiled output and copy-in diff. Rebuild through `bun run registry:build`, run `bun run check`, `bun run test`, native parity in apps/web, and `bun run demo check` for demo changes. Verify React, RN and HTML package consumers, update DESIGN.md, style/platform guidance, examples and the unreleased component badges. Preserve generated-file ownership and record intentional platform differences in the existing parity records.

A family is ready when its register entry names a reviewed slot or an inheritance-only fixture, all applicable host captures have a disposition, and the accessible name, reading order, critical text and interaction survive the stress tests. Any missing host stays marked pending. A global screenshot count cannot close an individual failing component.

## Component register

The register covers every public component page plus form and sounds from the group map. The two step columns list the distinct density-text rungs explicitly referenced in the matching authored CSS fragment. “Inherited/other” includes fixed, relative, shared and non-text rules. “No map” means there is no same-name fragment on that side. Neither label establishes a parity gap. The last column gives one measured initial-state text slot as size/leading, or names the outstanding observation. Numbers here describe the current explorer, separate from the proposed scale above.

### Basics (19)

| Family           | Web steps       | Native steps    | First fixture                                      | Explorer sample                   |
| ---------------- | --------------- | --------------- | -------------------------------------------------- | --------------------------------- |
| alert            | 13, 14          | 13, 14          | Pending, error and action in two lines             | alert-title 14/20                 |
| aspect-ratio     | Inherited/other | Inherited/other | Wrapped child, overflow and clipped ink at edges   | toggle-group-item 12/18           |
| avatar           | 12              | 12, 14          | Key chord, long status or initials inside its mark | avatar-fallback 14/20             |
| badge            | 12              | 12              | Key chord, long status or initials inside its mark | badge 12/18                       |
| button           | 13              | 13              | Action, busy label and stable end target           | button 13/19.5                    |
| density          | No map          | No map          | Nested role, fallback font, RTL and scaled text    | No scenario in sampled bundle     |
| empty            | 13, 14          | 13, 14          | Pending, error and action in two lines             | empty-title 14/21                 |
| hold-button      | 13              | 13              | Action, busy label and stable end target           | hold-button-label 13/19.5         |
| kbd              | 11              | 11              | Key chord, long status or initials inside its mark | kbd 11/16.5                       |
| scroll-area      | Inherited/other | Inherited/other | Wrapped child, overflow and clipped ink at edges   | scroll-area-viewport 14/14        |
| separator        | Inherited/other | Inherited/other | Wrapped child, overflow and clipped ink at edges   | density-provider 14/14            |
| skeleton         | Inherited/other | Inherited/other | Pending label replaced by final value              | Inspect value, mark or open state |
| slide-to-confirm | 13              | 13              | Action, busy label and stable end target           | slide-to-confirm-label 13/19.5    |
| sonner           | No map          | Inherited/other | Pending, error and action in two lines             | No scenario in sampled bundle     |
| spinner          | Inherited/other | Inherited/other | Pending label replaced by final value              | density-provider 14/20            |
| text             | No map          | 13              | Nested role, fallback font, RTL and scaled text    | No scenario in sampled bundle     |
| theme-toggle     | Inherited/other | Inherited/other | Narrow shell, open menu and action name            | density-provider 12/16            |
| toast            | 12, 13          | 13              | Pending, error and action in two lines             | button 13/19.5                    |
| toggle           | 13              | 13              | Action, busy label and stable end target           | toggle 12/18                      |

### Forms (27)

| Family            | Web steps       | Native steps    | First fixture                                      | Explorer sample                   |
| ----------------- | --------------- | --------------- | -------------------------------------------------- | --------------------------------- |
| button-group      | 13              | 13              | Action, busy label and stable end target           | button 13/19.5                    |
| calendar          | 13              | 12, 13          | Localized digits, selected value and edit baseline | calendar 14/20                    |
| checkbox          | Inherited/other | Inherited/other | Wrapped label, selection and spoken value          | label 13/13                       |
| color-picker      | 12, 13          | 12              | Name, value and long validation detail             | select-value 13/19.5              |
| combobox          | 12, 13          | 12, 13          | Long selection, placeholder and open list          | Inspect value, mark or open state |
| date-picker       | 13              | 13              | Localized digits, selected value and edit baseline | popover-trigger 13/19.5           |
| field             | 12, 13, 14      | 12, 13, 14      | Placeholder, entered value, IME and full error     | field-legend 14/21                |
| file-upload       | 12, 13, 14      | 12, 13          | Filename suffix, progress and accessible full name | file-upload-title 14/19.25        |
| form              | No map          | No map          | Placeholder, entered value, IME and full error     | No scenario in sampled bundle     |
| input             | 12, 13          | 13              | Placeholder, entered value, IME and full error     | field-label 13/17.875             |
| input-group       | 12, 13          | 12, 13          | Placeholder, entered value, IME and full error     | input-group-addon 13/19.5         |
| input-otp         | 14              | 14              | Localized digits, selected value and edit baseline | field-label 13/17.875             |
| label             | 13              | 13              | Placeholder, entered value, IME and full error     | label 13/13                       |
| multi-select      | 12, 13          | 12, 13          | Long selection, placeholder and open list          | multi-select-chip 12/18           |
| number-field      | Inherited/other | Inherited/other | Localized digits, selected value and edit baseline | field-label 13/17.875             |
| password-strength | 12              | 12              | Name, value and long validation detail             | field-label 13/17.875             |
| properties        | 12, 13          | 12, 13          | Name, value and long validation detail             | properties-value 13/17.875        |
| radio-group       | Inherited/other | Inherited/other | Wrapped label, selection and spoken value          | label 13/13                       |
| rating            | Inherited/other | Inherited/other | Wrapped label, selection and spoken value          | Inspect value, mark or open state |
| select            | 12, 13          | 12, 13          | Long selection, placeholder and open list          | select-value 13/19.5              |
| slider            | Inherited/other | Inherited/other | Wrapped label, selection and spoken value          | Inspect value, mark or open state |
| switch            | Inherited/other | Inherited/other | Wrapped label, selection and spoken value          | label 13/13                       |
| textarea          | 13              | 13              | Placeholder, entered value, IME and full error     | Inspect value, mark or open state |
| time-input        | 13              | 13              | Localized digits, selected value and edit baseline | Inspect value, mark or open state |
| time-wheel        | 16              | Inherited/other | Localized digits, selected value and edit baseline | No scenario in sampled bundle     |
| toggle-group      | Inherited/other | Inherited/other | Action, busy label and stable end target           | Inspect value, mark or open state |
| toolbar           | 13              | 13              | Action, busy label and stable end target           | Inspect value, mark or open state |

### Overlays (11)

| Family        | Web steps      | Native steps   | First fixture                                         | Explorer sample               |
| ------------- | -------------- | -------------- | ----------------------------------------------------- | ----------------------------- |
| alert-dialog  | 13, 16         | 13, 16         | Long heading, description and actions in open surface | alert-dialog-trigger 13/19.5  |
| command       | 11, 12, 13, 14 | 11, 12, 13, 14 | Label, shortcut, check and disclosure columns         | command-item 13/19.5          |
| context-menu  | 11, 12, 13     | 11, 12, 13     | Label, shortcut, check and disclosure columns         | context-menu-trigger 14/20    |
| dialog        | 13, 16         | 13, 16         | Long heading, description and actions in open surface | dialog-trigger 13/19.5        |
| drawer        | 13, 16         | 13, 16         | Long heading, description and actions in open surface | drawer-trigger 13/19.5        |
| dropdown-menu | 11, 12, 13     | 11, 12, 13     | Label, shortcut, check and disclosure columns         | dropdown-menu-trigger 13/19.5 |
| hover-card    | 13             | 13             | Long heading, description and actions in open surface | hover-card-trigger 13/19.5    |
| popover       | 13, 14         | 13, 14         | Long heading, description and actions in open surface | popover-trigger 13/19.5       |
| record-view   | 12, 13, 14     | 12, 13, 14     | Long heading, description and actions in open surface | button 13/19.5                |
| sheet         | 13, 16         | 13, 16         | Long heading, description and actions in open surface | sheet-trigger 13/19.5         |
| tooltip       | 12             | 12             | Long heading, description and actions in open surface | tooltip-trigger 13/19.5       |

### Structure (21)

| Family             | Web steps              | Native steps           | First fixture                                    | Explorer sample                   |
| ------------------ | ---------------------- | ---------------------- | ------------------------------------------------ | --------------------------------- |
| accordion          | 14                     | 14                     | Expanded two-line title and body                 | accordion-trigger 14/20           |
| app-nav            | 12, 13                 | 12, 13                 | Long active label beside a count or end action   | context-menu-trigger 13/19.5      |
| app-shell          | 11, 12, 13             | 11, 12, 13, 16         | Narrow shell, open menu and action name          | app-shell-page-title 24/32        |
| bottom-nav         | 14                     | 14                     | Long active label beside a count or end action   | bottom-nav-label-frame 14/14      |
| breadcrumb         | 13                     | 13                     | Long active label beside a count or end action   | breadcrumb-link 13/20             |
| card               | 12, 13, 14, 16, 24, 32 | 12, 13, 14, 16, 24, 32 | Title wraps beside action, caption and number    | card-title 16/22                  |
| carousel           | Inherited/other        | Inherited/other        | Wrapped child, overflow and clipped ink at edges | card-content 36/40                |
| collapsible        | Inherited/other        | Inherited/other        | Expanded two-line title and body                 | collapsible-trigger 13/20         |
| direction          | No map                 | No map                 | Nested role, fallback font, RTL and scaled text  | No scenario in sampled bundle     |
| fabricator-root    | No map                 | No map                 | Nested role, fallback font, RTL and scaled text  | No scenario in sampled bundle     |
| item               | 12, 13                 | 12, 13                 | Title wraps beside action, caption and number    | item-title 13/17.875              |
| navigation-menu    | 13                     | 13                     | Long active label beside a count or end action   | navigation-menu-trigger 13/19.5   |
| pagination         | Inherited/other        | 13                     | Long active label beside a count or end action   | pagination-link 13/19.5           |
| preview-rail       | 13, 14                 | 13, 14                 | Narrow shell, open menu and action name          | Inspect value, mark or open state |
| resizable          | Inherited/other        | Inherited/other        | Wrapped child, overflow and clipped ink at edges | resizable-panel 13/19.5           |
| sidebar            | 12, 13                 | 12, 13                 | Long active label beside a count or end action   | sidebar-menu-button 13/19.5       |
| stepper            | 12, 13                 | 12, 13                 | Long active label beside a count or end action   | stepper-indicator 12/18           |
| tab-strip          | 13                     | 12, 13                 | Long active label beside a count or end action   | tab-strip-title 13/19.5           |
| tabs               | 13                     | 13                     | Long active label beside a count or end action   | tabs-trigger-label 13/19.5        |
| user-menu          | 12, 13                 | 12, 13                 | Narrow shell, open menu and action name          | user-menu-email 12/15             |
| workspace-switcher | 11, 12, 13, 16         | 11, 12, 13, 16         | Narrow shell, open menu and action name          | dropdown-menu-trigger 13/16.25    |

### Content (11)

| Family          | Web steps       | Native steps    | First fixture                                       | Explorer sample                |
| --------------- | --------------- | --------------- | --------------------------------------------------- | ------------------------------ |
| blueprint       | 11              | 11              | Scaled labels, custom content and zoom              | card-title 16/22               |
| delta           | 12              | 12              | Signed value, unit and tabular digits               | delta 12/18                    |
| device          | Inherited/other | Inherited/other | Scaled labels, custom content and zoom              | device-screen 8.52445/12.7867  |
| folder          | 12, 13          | 12, 13          | Filename suffix, progress and accessible full name  | folder-title 13/19.5           |
| markdown        | Inherited/other | Inherited/other | h1–h6, list markers, inline marks and code          | markdown-heading 24/30         |
| progress        | 13              | 13              | Pending label replaced by final value               | progress 13/19.5               |
| segmented-meter | 12, 13          | 12, 13          | Pending label replaced by final value               | segmented-meter-header 13/19.5 |
| sounds          | No map          | No map          | Recipe name, listening state and accessible control | No scenario in sampled bundle  |
| table           | 12, 13          | 12, 13          | Header, numeric value, selection and narrow cell    | table-caption 12/18            |
| text-motion     | Inherited/other | Inherited/other | Joined script, wrapping rotate and reduced motion   | button 12/18                   |
| typography      | No map          | No map          | h1–h6, list markers, inline marks and code          | density-provider 36/40         |

### Charts (18)

| Family            | Web steps       | Native steps    | First fixture                                           | Explorer sample                |
| ----------------- | --------------- | --------------- | ------------------------------------------------------- | ------------------------------ |
| area-chart        | Inherited/other | Inherited/other | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| bar-chart         | Inherited/other | Inherited/other | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| bump-chart        | 11              | 11, 12          | Axis/label collisions, long legend, tooltip and summary | bump-chart-standing 12/18      |
| candlestick-chart | 11, 12          | 11, 12          | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| composition-chart | Inherited/other | 12              | Axis/label collisions, long legend, tooltip and summary | composition-chart-share 12/18  |
| donut-chart       | 12, 13          | 12, 13          | Axis/label collisions, long legend, tooltip and summary | donut-chart-list-label 13/19.5 |
| funnel-chart      | 12              | 12              | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| heat-calendar     | 12              | 12              | Axis/label collisions, long legend, tooltip and summary | heat-calendar-range 12/18      |
| instrument-dial   | 11, 12          | 12              | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| line-chart        | Inherited/other | Inherited/other | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| particle-chart    | 11, 12          | 11, 12          | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| pie-chart         | Inherited/other | 11              | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| radar-chart       | Inherited/other | 11              | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| radial-chart      | Inherited/other | Inherited/other | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| sankey-chart      | 12              | 12              | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| signal-map        | 11              | 11              | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |
| status-bar        | 12              | 12              | Axis/label collisions, long legend, tooltip and summary | status-bar-start 12/18         |
| treemap           | 12              | 12              | Axis/label collisions, long legend, tooltip and summary | card-title 16/22               |

### Chat (18)

| Family           | Web steps          | Native steps       | First fixture                                         | Explorer sample                 |
| ---------------- | ------------------ | ------------------ | ----------------------------------------------------- | ------------------------------- |
| attachment       | 12, 13             | 12, 13             | Filename suffix, progress and accessible full name    | attachment-title 13/16.25       |
| bot-face         | Inherited/other    | Inherited/other    | Accessible status, loading replacement and full label | button 13/19.5                  |
| bubble           | 12, 14             | 12, 14             | Two-line content, reference and reading order         | bubble-content 14/21            |
| chat-input       | 11, 12, 13, 14     | 11, 12, 13, 14     | Placeholder, entered value, IME and full error        | popover-trigger 13/19.5         |
| citation         | 12, 13             | 12, 13             | Two-line content, reference and reading order         | citation 10.5/10.5              |
| context-window   | 12, 13, 16         | 12, 13, 16         | Signed value, unit and tabular digits                 | context-window 13/19.5          |
| file-diff        | 12, 13             | 12, 13             | Long identifier, status, code and wrapped failure     | file-diff-path 12/18            |
| image-generation | 11, 12, 13         | 11, 12, 13         | Accessible status, loading replacement and full label | image-generation-status 13/19.5 |
| marker           | 13                 | 13                 | Two-line content, reference and reading order         | marker-content 13/17.875        |
| message          | 12, 14             | 12, 14             | Two-line content, reference and reading order         | message-footer 12/18            |
| message-actions  | 12, 13             | 12, 13             | Accessible status, loading replacement and full label | markdown-paragraph 14/22.4      |
| message-scroller | Inherited/other    | Inherited/other    | Two-line content, reference and reading order         | card-title 16/22                |
| model-picker     | 12, 13             | 12, 13             | Label, shortcut, check and disclosure columns         | popover-trigger 13/19.5         |
| questionnaire    | 11, 12, 13, 14, 16 | 11, 12, 13, 14, 16 | Two-line content, reference and reading order         | questionnaire-progress 12/18    |
| test-results     | 12, 13             | 12, 13             | Long identifier, status, code and wrapped failure     | test-results-summary 13/19.5    |
| todo-list        | 12, 13             | 12, 13             | Long identifier, status, code and wrapped failure     | todo-list 13/19.5               |
| tool-approval    | 12, 13, 14         | 12, 13, 14         | Long identifier, status, code and wrapped failure     | tool-approval-header 14/17.5    |
| tool-call        | 11, 12, 13         | 11, 12, 13         | Long identifier, status, code and wrapped failure     | tool-call-title 13/19.5         |

### Advanced (11)

| Family           | Web steps          | Native steps       | First fixture                                               | Explorer sample                    |
| ---------------- | ------------------ | ------------------ | ----------------------------------------------------------- | ---------------------------------- |
| audio-player     | 11, 12, 13, 14, 16 | 11, 12, 13, 14, 16 | Time or action labels across expanding and collapsed states | audio-player-title 14/21           |
| canvas           | 11, 12, 13, 14     | 11, 12, 13, 14     | Scaled labels, custom content and zoom                      | canvas-edge-label 12/20            |
| data-table       | 11, 12, 13         | No map             | Header, numeric value, selection and narrow cell            | data-table-sort 13/19.5            |
| editor           | 11, 12, 13, 14     | 12, 13             | h1–h6, list markers, inline marks and code                  | editor-code-header 12/19.8         |
| event-calendar   | 11, 12, 13, 14, 16 | 11, 12, 13, 14, 16 | Constrained card, date/time and overflow detail             | event-calendar-title-trigger 14/21 |
| file-tree        | 13                 | 13                 | Filename suffix, progress and accessible full name          | file-tree-name 13/19.5             |
| image-compare    | 12                 | 12                 | Time or action labels across expanding and collapsed states | Inspect value, mark or open state  |
| kanban           | 11, 12, 13, 14, 16 | 12, 13, 14, 16     | Constrained card, date/time and overflow detail             | kanban-toolbar-title 15/22.5       |
| morph-island     | 13                 | 13                 | Time or action labels across expanding and collapsed states | button 12/18                       |
| syntax-highlight | 12, 14             | 12, 14             | Long identifier, status, code and wrapped failure           | syntax-highlight-title 12/18       |
| video-player     | 11, 12, 13, 14, 16 | 11, 12, 13, 14, 16 | Time or action labels across expanding and collapsed states | video-player-title 14/21           |
