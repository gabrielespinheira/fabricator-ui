# Fabricator UI Emojis

**Built, flat.** All 1,914 emoji are drawn in [`packages/icons-core/src/emoji`](../../../packages/icons-core/src/emoji/README.md), which owns the style and notation. `@fabricator-ui/icons`, `@fabricator-ui/icons-react-native` and `@fabricator-ui/icons-static` ship them from `/emoji`, and `Emoji` draws any of them from its character. Message reactions, `messenger-01` and the emoji sidebars use it. Run `bun run --cwd packages/icons-core emoji` for the review gallery.

Not built: emoji inside message text (step 3 of the [delivery proposal](#delivery-proposal)) and skin tones.

The studies that led here, superseded by the flat set: [BotFace lighting](botface.html) · [directions](directions.html) · [24-SVG pilot](pilot.html) and its [rules](ICONS.md) · [four flat treatments](flat.html) · [first explorations](index.html).

## What counts as complete

Use [Emoji 17](https://www.unicode.org/Public/17.0.0/emoji/emoji-test.txt) as the Apple baseline. [iOS 26.4 added Emoji 17 support](https://emojipedia.org/apple/ios-26.4/new). Count each fully qualified sequence once. Exclude all 2,030 sequences containing U+1F3FB through U+1F3FF, including mixed-tone pairs. That leaves **1,914** of 3,944. Components and alternative spellings do not add artwork.

For this estimate, “without variants” means skipping skin tones. Keep distinct meanings such as a red or blue heart, people in different roles, gender, hair, family compositions, accessibility aids, direction and flags. No variant picker in the pilot. Share geometry where appropriate. Preserve the exact input even when two sequences use one drawing. Exclude private-use symbols, stickers and Genmoji.

| Group             |  Emoji 17 | [Emoji 18 additions](https://www.unicode.org/Public/18.0.0/emoji/emoji-test.txt) |
| ----------------- | --------: | -------------------------------------------------------------------------------: |
| Smileys & Emotion |       171 |                                                                                1 |
| People & Body     |       388 |                                                                                2 |
| Animals & Nature  |       160 |                                                                                1 |
| Food & Drink      |       131 |                                                                                1 |
| Travel & Places   |       219 |                                                                                2 |
| Activities        |        85 |                                                                                0 |
| Objects           |       266 |                                                                                2 |
| Symbols           |       224 |                                                                                0 |
| Flags             |       270 |                                                                                0 |
| **Total**         | **1,914** |                                                                            **9** |

A Core Text check on macOS 27.0.1 shaped all 1,914 through Apple Color Emoji with nonzero glyphs. Six couple sequences used two glyphs each. Several families and flags shared glyphs. All nine additional entries from Emoji 18 fell back to LastResort here. This checks font resolution on one Mac. Before claiming Apple parity, compare the rendered grid on the target iOS and macOS releases, including flags and joined sequences. Track any platform exceptions separately.

Run `bun docs/plans/emoji/inventory.ts` from the repo root to write `tmp/emoji/coverage.csv`. The script verifies two pinned Unicode files and uses Emoji 18 labels. Filter Scope for the Apple baseline and Stage for the pilot. The 172 baseline name matches against 2,342 canonical icons are leads for review. For instance, a match for “mouse” could be a computer accessory. The Pilot SVG column links the 24 sketches to their exact Unicode sequences. The pilot sketches are superseded.

## First production batch (superseded)

Validate these 24 before committing to the full inventory. The four studies are included.

| Test               | Subjects                   | What to check                                                                      |
| ------------------ | -------------------------- | ---------------------------------------------------------------------------------- |
| Expressions        | 😀 😂 😍 🥹 😮 😭 👀       | Read the emotion without the name. Tears of joy and distress must differ at 16 px. |
| Shared shapes      | ❤️ 💔 ❤️‍🔥 🤖 🔥             | The joined heart on fire must read as one mark.                                    |
| Hands              | 👍 👏 🙏 🫶                | Check fingertips and the opening in heart hands.                                   |
| Objects and people | 🎉 🚀 🐈 🍕 🧑‍💻             | Preserve the rocket angle, cat body and the laptop in front of a person.           |
| Sequences          | 1️⃣ 🇵🇹 and the England flag | Test a keycap, regional indicators and invisible flag tags.                        |

Then finish the 171 smileys and emotion entries, including the closest pairs. Build the remaining groups in families. Generate repeated clock positions, keycap frames and colourways from reviewed masters. Review flags against their real designs. Track approved sequences and distinct drawings separately. Estimate the rest after measuring drawing and review time for the pilot.

## Delivery proposal

1. Keep authored SVGs and sequence metadata in a separate set in `packages/icons-core`. Keep the existing Emoji category and icon weights intact. Keep the pilot’s solid fills free of ID references.
2. Generate matching `/emoji` subpaths for `@fabricator-ui/icons`, `@fabricator-ui/icons-react-native` and `@fabricator-ui/icons-static`. Start with named imports such as `GrinningFaceEmoji`. Keep the searchable catalog separate so one reaction does not import the whole pack.
3. For messages, store Unicode. Resolve whole grapheme clusters, including joiners and variation selectors. Map known aliases explicitly. Honour text presentation. Fall back to the original text for missing artwork or an unsupported tone, never a partial match. Preserve the original on copy. Label meaningful icons once, hide decorative ones and put the accessible name on reaction buttons.
4. Test Message reactions first. Compare web and native renders and the static SVG. Verify keyboard interaction, screen-reader labels, light and dark surfaces, text round trips and bundle size. Report missing and duplicate keys in CI. Only advertise full coverage when every baseline key resolves to reviewed artwork with no fallback.

The drawings use [Fabricator Icons and its attribution notices](../../../packages/icons/LICENSE.md). The inventory uses Unicode data © 1991–2026 Unicode, Inc. Include the [Unicode licence](https://www.unicode.org/license.txt) when distributing the CSV. No Apple artwork or font files are bundled.
