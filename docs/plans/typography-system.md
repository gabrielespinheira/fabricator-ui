# Typography system, third pass

Started 17 December 2026. Replaces the twelve interface roles of the [second pass](cross-platform-typography.md) with a handful of text styles, a cross-platform `Text` component and a 15px base.

## Decisions

- **Styles, not roles.** Four text sizes (`xs`, `sm`, `base`, `lg`) and six headings (`h1`–`h6`). Components and `Text` share them, so a card title and `<Text variant="h4">` are the same thing.
- **Base 15px** on the desktop default density. Compact stays near the Mac (13), spacious and phones match iOS (17), on iOS and Android.
- **Apple's ratios.** The headings follow Apple's text styles: Large Title, Title 1–3 and Headline map to h1–h5.
- **Tracking travels with the style.** Each style carries `--type-<style>-tracking`, scaled by `--font-tracking` (1 for Inter, Geist and Noto Sans; 0 for SF Pro, which the browser and iOS already track).
- **Two text tones plus status.** Foreground and muted. Dark muted stays at oklch(0.79): anything lower fails 4.5:1 on the top dark surface (L 0.40), so the hierarchy comes from using muted less. Docs prose is the foreground mixed 12% toward the page, and previews reset to foreground.
- **Fonts.** Geist, SF Pro (system on Apple, Inter elsewhere), Inter and Noto Sans become the Look's Font choice.
- **Typography lives in Foundations.** `Text` gets its own page in Basics.

## Scale (size/leading in px; rungs: compact, default, spacious/phone, tablet-lg, phone-lg)

| Style | 0     | 1     | 2     | 3     | 4     | Weight | Tracking |
| ----- | ----- | ----- | ----- | ----- | ----- | ------ | -------- |
| h1    | 26/32 | 30/36 | 34/41 | 36/44 | 40/48 | 600    | −0.02em  |
| h2    | 22/28 | 24/30 | 28/34 | 30/36 | 32/40 | 600    | −0.018em |
| h3    | 18/24 | 20/26 | 22/28 | 24/30 | 26/32 | 600    | −0.015em |
| h4    | 15/20 | 17/24 | 20/25 | 21/26 | 22/28 | 600    | −0.01em  |
| h5    | 13/18 | 15/22 | 17/22 | 18/24 | 19/26 | 600    | −0.005em |
| h6    | 12/16 | 13/18 | 15/20 | 15/21 | 16/22 | 600    | 0        |
| lg    | 15/22 | 17/26 | 19/28 | 20/28 | 21/30 | 400    | −0.01em  |
| base  | 13/18 | 15/22 | 17/24 | 18/26 | 19/26 | 400    | 0        |
| sm    | 12/16 | 13/18 | 15/20 | 15/21 | 16/22 | 400    | 0        |
| xs    | 11/14 | 12/16 | 13/18 | 14/18 | 14/20 | 400    | 0        |

Old roles alias to the new styles for installed code: action, label, input and body → base; helper and caption → sm; mark → xs; lead → lg; subtitle → h4; title → h3; page and metric → h1.

## Phases

1. Foundation: `type-scale.ts`, tracking tokens, legacy aliases, native rungs, tests.
2. Migrate the web and native style maps to the styles; registry build; block captures.
3. `Text` on web and native, examples, docs page, skill catalogue.
4. Typography page in Foundations, rewritten; colours of docs prose and previews.
5. Text colours: muted in dark, tones in `Text`, contrast check.
6. Font choice in the Look: site, install command.
7. DESIGN.md, STYLES.md, PLATFORMS.md, COMPONENTS.md, COMPONENT-GROUPS.md, skill rules, changelog.
8. Checks: `bun run check`, `bun run test`, `bun run demo check`, registry build, light/dark, phone/desktop, axe.

## Progress

- 17 Dec: lab A/B in `tmp/typo/` (Inter 14 vs Inter 15 vs SF Pro on four blocks).
- 17 Dec: phases 1–3. Scale, tracking and legacy aliases in `type-scale.ts`; 307 style maps, blocks and examples migrated (`tmp/typo/migrate.py`); `Text` on web and native with docs, examples and the skill row.
- 17–18 Dec: phases 4–8. Typography page rewritten (specimen per density, scale table, font cards that set the site's font); Typography in Foundations, Text in Basics, the old `text` redirect removed. Docs prose 15px; dark muted unchanged (contrast floor). Font in the Look (`typeface.ts`): site `data-font`, settings menu, Create's Type section, `/init` maps SF Pro to Inter plus `--font-ui`. Docs and changelog updated. Full registry build, `check` and `demo check` pass; `test` passes apart from the Message session's `message-response` page (no native item yet) and `markdown-corpus`, which reads Markdown under a gitignored `tmp/relay-review/.cache`.

## Open

- Native font choice: projects keep Inter. SF Pro would be the platform default; Geist and Noto Sans need their `@expo-google-fonts` packages in the foundation item.
- Markdown and Editor keep their document heading scale.
- Native Text checked by typecheck and tests, not yet on a simulator.
