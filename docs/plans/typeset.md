# Typeset

A page to try a heading font with a text font across real content, then install the pairing. Started 2026-12-18 after the type scale and the four typefaces landed ([typography-system.md](typography-system.md)).

## Decisions

- **Route:** `/typeset`, a site page like `/icons`, linked from the Typography foundation, Get started's Look step, the footer, `llms.txt` and the sitemap. Not in the header: it would be its eighth item.
- **Pairing, not a single font.** Heading face and text face pick from the four typefaces. `h1`–`h4` use the heading face; `h5`, `h6` and the text styles use the text face, as `Text` already draws them.
- **Installable with one command.** The shadcn engine already installs `font-heading-<font>` items from `fontHeading`, so the look gains `fontHeading` (`look.ts`), `withInstallFont` maps typefaces to installed fonts (SF Pro needs no file), and `typefaceCssVars(font, heading)` writes SF Pro's variables for whichever face uses it.
- **Tracking per face.** `h1`–`h4` scale by `--font-heading-tracking`, falling back to `--font-tracking` (`type-scale.ts`), so SF Pro headings over Inter text drop only the headings' tracking.
- **`only=font` applies only fonts.** A partial payload took the whole palette whenever it carried any cssVars, and SF Pro's body rule without its variables. Now colours come with `theme` and typeface variables with `font`.
- **Examples:** a specimen of the ten styles, an essay and a technical guide (Markdown, 14/16/18px, 36em measure), and four App Shell blocks in frames that get the pairing's variables on their `<html>`.
- **Density** is the site setting (frames follow it); the document size is its own control, since density doesn't size documents.
- **No mono choice:** Geist Mono stays; the four typefaces are sans. No leading or flow controls: the scale sets them.

## Progress

- 2026-12-18: model, tests, page, docs, changelog. Registry rebuilt. Markdown (and the Editor, which shares its heading classes) scales heading tracking by `--font-heading-tracking` too.
- `react:size` (CI) needs one `--update` for the larger CSS: the tracking `calc()` in every density rule, plus the Message redesign's growth. Run it once both land.

## Open

- Native keeps Inter; a heading face isn't applied on React Native.
- Get started has no heading font choice; Typeset is where pairings are made.
