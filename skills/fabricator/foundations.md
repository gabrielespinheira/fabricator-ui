# Foundations

What every screen is made of, with the classes that write it. The look is quiet because each of these spends little; depth, hierarchy and polish come from using them precisely. To change their values, read [setup/theming.md](setup/theming.md).

## Surfaces

Depth is a ladder of levels. Each pairs a background with a shadow whose first layer is a hairline, so the surface needs no border. In light mode the higher levels are white and the shadow carries the height; in dark mode each level is a step lighter.

| Level    | Holds                                                                 | Written as                                                                            |
| -------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 0        | A screen that stands alone: sign in, reset, a finished flow           | `bg-surface-0`                                                                        |
| Frame    | The App Shell's frame and its sidebar, a step darker than the page    | comes with `AppShell`                                                                 |
| 1        | The page; the App Shell's main column and panels                      | `bg-background`, comes with `AppShellMain`                                            |
| 2        | The default `Card`, inset regions                                     | comes with `Card`; by hand `bg-surface-2 shadow-surface-2 rounded-(--radius-surface)` |
| 3        | Menus, popovers, sheets, drawers; a raised picture on a website       | comes with them; `bg-surface-3 shadow-surface-3`                                      |
| 4        | The active tab; anything raised inside level 3; an empty state's icon | comes with them                                                                       |
| 5        | Dialogs, alert dialogs, toasts                                        | comes with them                                                                       |
| Inverted | Tooltips                                                              | comes with `Tooltip`                                                                  |

- **Height means layering,** never importance. A thing is raised because it sits over something else.
- **A child sits above its parent or on a wash.** A quiet area inside a surface (a code block, a summary, a nested option) is a **well**: `rounded-(--radius-control) bg-hover`, or `Item variant="muted"`. Going back down the ladder reads as a hole.
- **Two steps per screen are usually enough:** page and cards, with overlays above. If three levels are visible at rest, one of them wants to be space.
- **Plane against plane:** the sidebar on the frame, the main column and panels as cards in front. That single contrast gives an app its depth, so leave the frame's colour alone.
- **Content dissolves at every scroll edge,** a scroller's own and a sticky header's, footer's or pinned column's, instead of stopping at a line or a shadow ([rules/styling.md](rules/styling.md#scroll-fades)).

## Colour

Neutral until it has a reason. Until a project picks a brand hue, primary is the text colour itself.

**Text.** `text-foreground` for headings, values and what people act on. `text-muted-foreground` for descriptions, metadata, placeholders, resting navigation and the icon beside a label; it holds 7:1 from the page up to dialogs, but not on a wash. On a well, an accordion item, a muted `Item` or a chosen card, secondary text is `text-foreground/70`, as `AlertDescription` does.

**Washes.** Interaction is translucent, so it works on any surface: `bg-hover` under the pointer, `bg-active` pressed or selected. Use components' own; write one only on markup you make interactive.

**Roles.** Six meanings, each with the same tokens:

| Role          | Means                                           | Where it belongs                                                        |
| ------------- | ----------------------------------------------- | ----------------------------------------------------------------------- |
| `primary`     | The main action; on or selected                 | One button per region, links, checked controls, progress, a chosen date |
| `secondary`   | A soft second action                            | A real second action                                                    |
| `info`        | Under way, neutral news                         | Badges, alerts, running jobs                                            |
| `success`     | Done, healthy, a change that went the right way | Badges, deltas, done marks                                              |
| `warning`     | Late, near a limit, worth a look                | Badges, alerts, checks that don't block                                 |
| `destructive` | Failed, invalid, irreversible, the wrong way    | Field errors, deltas, delete actions, outages                           |

| Token                         | Use                                                              |
| ----------------------------- | ---------------------------------------------------------------- |
| `bg-<role>`                   | A fill, only behind its label: the project's exact colour        |
| `text-<role>-foreground`      | The label on that fill, white or black                           |
| `bg-<role>-hover`, `-press`   | The fill's states                                                |
| `bg-<role>-mark`, `text-…`    | Icons, dots, bars and edges, 3:1 up to dialogs                   |
| `text-<role>-text`            | Coloured text on any surface, 7:1 up to dialogs                  |
| `bg-<role>-surface-1` to `-8` | A tinted ladder, with `shadow-surface-N`; prefer `Alert`/`Badge` |

- **Fields have a firmer edge than cards:** `border-input` for a field, `border` for dividers and outline buttons.
- **Colour never works alone:** pair it with an icon, a sign or a word.
- **Destructive rests soft** (a red tint with red text) and is loud only inside its confirmation.
- **Life comes from content:** coloured avatars, `AvatarGroup`s, brand marks (`@fabricator-ui/icons/brands`), file icons, chart series, a colour the person picked. A screen that feels grey usually needs real content, not more colour.
- **A brand is one hue** on primary with a low surface tint. Backgrounds, headings and numbers stay neutral.
- **Dark mode is free** when colour comes from tokens. A `dark:` class means a token was missed.

**Charts.** Series take `--chart-series-1` to `-8` in config order and keep their colour when others hide. A comparison (previous period, target) is `color: "muted-foreground", dashed: true`. Rankings of one measure use one colour. Only `StatusBar` and candlesticks use status colours. Text in and around charts stays in the text colours.

## Type

Use the project's sans family (Inter by default; Geist, SF Pro or Noto Sans) for interface text and monospace for code, keys and IDs. Components set their own type. For surrounding text, use `Text` (the `text` item) with one of ten styles, or the `type-<style>` utility in your own markup. Never a literal size.

| Text                            | `Text`                      | Classes                                                                   |
| ------------------------------- | --------------------------- | ------------------------------------------------------------------------- |
| Page title, headline number     | `variant="h1"`              | `AppShellPageTitle`, `CardValue`, or `type-h1 font-heading font-semibold` |
| Section title                   | `variant="h2"`              | `type-h2 font-heading font-semibold`                                      |
| Dialog or sheet title           | `variant="h3"`              | `type-h3 font-heading font-semibold`                                      |
| Card or group title             | `variant="h4"`              | `type-h4 font-heading font-semibold`                                      |
| List or form heading            | `variant="h5"`              | `type-h5 font-semibold`                                                   |
| Introduction                    | `variant="lg"`              | `type-lg text-pretty`                                                     |
| Body, label, value              | default (`base`)            | `type-base`                                                               |
| Description, caption, timestamp | `variant="sm" tone="muted"` | `type-sm text-muted-foreground`                                           |
| Badge-size mark, fine print     | `variant="xs"`              | `type-xs`                                                                 |
| Hero                            |                             | `text-5xl md:text-6xl tracking-tight font-medium text-balance`            |

Each `type-<style>` sets size, line height and tracking, and is the same at every density: body text is 15px, and 17pt on a React Native phone. Code is the exception: `font-mono type-code` is 14, 15 or 16px by density on every platform, and Syntax Highlight already uses it.

- Use regular for reading, medium for actions and labels, semibold for titles. Hover changes colour.
- Text is foreground. Muted is for what supports it (a description, a timestamp), never a whole block of copy.
- One step at a time: a heading is larger or heavier than its neighbour, never both plus coloured.
- Sentence case everywhere. No all-caps labels, no wide tracking.
- Figures that sit in a column or change take `tabular-nums`; in a column they end-align.
- Running text caps near 65 characters (`max-w-prose`). Documents use `Markdown` or `Editor`, which have their own type.

## Space

Space does the grouping. Tighter binds, wider separates, and each relationship has one step that tightens and loosens with density:

| Relationship                               | App                      | Website      |
| ------------------------------------------ | ------------------------ | ------------ |
| A heading and its lead                     | `gap-(--density-gap-4)`  | 12px         |
| Controls in one row                        | `gap-(--density-gap-8)`  | 12px         |
| Cards in a grid; a heading and its content | `gap-(--density-gap-16)` | 24 to 40px   |
| Fields of a form                           | `FieldGroup`             | `FieldGroup` |
| The bands of a page (title, toolbar, body) | `gap-(--density-gap-24)` | 40px         |
| Sections of a page                         | `gap-(--density-gap-40)` | 64 to 96px   |

Page padding comes from `AppShellContent`. Use `gap`, and let siblings own no margins.

## Density

One setting sizes every control, row and gap. Text and icons stay the same (code moves 1px):

| Density    | For                                   | Controls | Text | Card inset |
| ---------- | ------------------------------------- | -------- | ---- | ---------- |
| `compact`  | Toolbars, dense tables, editors, ops  | 34px     | 15px | 14px       |
| `default`  | Apps                                  | 36px     | 15px | 16px       |
| `spacious` | Websites, kiosks, touch-first screens | 38px     | 15px | 18px       |

Spacious controls grow to 44px on a touch screen. Set it on the widest region it is true for with `DensityProvider`, which also reaches the menus and dialogs opened inside. `data-density` or `density-*` classes do the same without the portals, and take breakpoints. `size="sm"` (32px, 14px text) and `size="lg"` (40px, 16px) set one control apart from its neighbours, and the `control-sm` and `control-lg` classes do it for a component without `size`. If a region feels too big, its density is wrong.

Your own parts follow it with tokens named after their default value: `h-(--density-36)`, `px-(--density-12)`, `gap-(--density-8)`, `size-(--density-icon-16)` for icons that name something, `size-(--density-icon-14)` or `-12` for auxiliary ones ([rules/icons.md](rules/icons.md)).

## Shape

Corners come from roles: `rounded-(--radius-control)` for controls, `rounded-(--radius-surface)` for containers, `rounded-(--radius-card)` for card-like tiles (`Card` has it already), `rounded-(--radius-panel)` for large frames, `rounded-(--radius-mark)` for small parts. A layer inside another takes the outer corner minus the gap between them, so the corners share a centre: `rounded-(--radius-nested)` for rows in a `p-1` popup, or `rounded-[max(var(--radius-mark),calc(var(--radius-surface)-<gap>))]`. Media takes the corner of its place. Avatars, switches and status dots are round. Every corner is a squircle, and the radius (Small, Medium, Large, Extra large) is a project setting, so write the roles and never `rounded-lg` or pixels.

## Motion

It ships with the components: hover fades, presses, one highlight that stretches between rows on springs, selections that stretch the same way, popups that grow from their trigger, charts that draw in and morph. Pick a speed per product (`data-motion` on `<html>`: `smooth` websites, default, `snappy` all-day apps, `instant` dense tools) and write none yourself.

App content appears in place. Something you animate uses a role: `duration-feedback ease-feedback` for colour, `duration-move ease-move` for things that travel, `motion-popup`, `motion-disclosure`. Reduced motion is handled.

### Text that plays in

`TextMotion` plays words in once, on the reveal role: the region's speed retimes it, `instant`, `off` and reduced motion show the text at once, and screen readers hear the text whole. It is a website's **moment**: one per view, where the words are the point.

| Moment                                                      | Write                                                                                                                                                                                |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hero headline and lead                                      | `TextMotionGroup trigger="mount"` around `<h1><TextMotion by="word">` and `<p><TextMotion effect={["fade", "rise"]}>`; they play in order                                            |
| A section heading arriving on scroll                        | `<h2><TextMotion effect={["fade", "mask"]}>`; plays once in view                                                                                                                     |
| One headline word that cycles (who it's for, where it runs) | `<TextMotionRotate texts={[…]} />` beside a `TextMotion` in the headline: two to four texts close in length (the box holds the widest). In a group it plays in its turn, then cycles |
| A command being entered                                     | `effect="type"` in `font-mono`                                                                                                                                                       |
| An ID, hash or code that resolves                           | `effect="scramble"` in `font-mono` or `tabular-nums`                                                                                                                                 |

- **Pieces:** `by="character"` for a headline of a few words, `word` (the default) for a sentence, `line` for short lines split with `\n`. Longer text plays by word or line.
- **Effects** are layers in a list. The default `fade`, `blur`, `rise` suits most moments; `mask` reads editorial; `fade` alone suits a lead. Keep `flip`, `scale` and `loop="wave"` for one playful moment per site.
- **Placement:** `TextMotion` goes inside the heading or paragraph, which keeps its type role, colour and semantics. A new `key` replays it.
- **App content stays in place:** page titles, labels, buttons, table text, metrics and anything read twice. A status that only waits is the `shimmer` utility ([rules/loading.md](rules/loading.md)).
- **Web only for now.** React Native shows the text at rest ([platforms.md](platforms.md)).

## Craft

Small decisions that separate finished from generated:

- **Optical edges.** A ghost button at an edge pulls out by its own padding (`-me-3` at small size) so its label, not its hover area, sits on the line. A full-width table bleeds by its cell padding (`-mx-(--density-12)`) so text aligns with the page while the row's wash extends past it.
- **Edge to edge in cards.** A table in a card drops the content's padding and pads its end cells by `--card-spacing`; a list pads by the inset minus its rows' own padding.
- **Names shorten, facts don't.** Truncate names with a tooltip; numbers, dates and statuses always show in full. In a table the name column is `w-full max-w-0` with a `min-w-*`, so it takes the slack and truncates.
- **Missing has a shape:** a grey "None" or "No data", never a dash that could be a minus.
- **Nothing shifts:** tabular figures, buttons sized for their longer label, skeletons that fill boxes sized before the data, images with their dimensions, controls that never appear or move after the page draws. [shift.md](shift.md) records what still jumps and maps each cause to its fix.
- **Rows have one voice:** in a list, every row has an icon or none does, and every row has the same parts in the same order.
- **Relative time while it is fresh** ("2 hours ago"), a date after a week, the full timestamp in a tooltip.
- **Keyboard shown quietly:** `Kbd` in tooltips and menu rows, `⌘K` in the search field's end.
- **Quiet at rest.** A control repeated on every row rests as text and shows its frame under the pointer or focus. Framed controls are for toolbars and forms.
- **Status dots for live things, badges for stages.** One per row; never both.
- **Empty space is fine.** A page with three things on it looks confident; filling the rest looks nervous.

## Access

Components own their keys, roles and focus; composing them keeps that. What a screen adds:

- **Names:** every icon button (shown in its tooltip, [rules/icons.md](rules/icons.md#buttons-without-a-clear-label)), slider, switch, chart, dialog and region. A visible label names its control with `htmlFor` or `aria-labelledby`.
- **One `h1`** (`AppShellPageTitle`), then levels in order. A row's name is its link or button, so the row has one tab stop before its actions.
- **Announce what changes by itself:** counts, saving, results and freshness sit in `aria-live="polite"`; a waiting region is `aria-busy` with one name.
- **Focus goes where the work is:** into an overlay, back to its trigger, to the first invalid field, to the neighbour of a deleted row.
- **Drag always has a menu or keyboard twin.** Hover always has a focus twin.
- **Targets** are 24px at least with a pointer, 44px by touch.
