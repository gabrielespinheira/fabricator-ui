# Component refinement, December 2026

Card 1772. A pass over 26 components that look or behave below the Fabricator UI bar. Each item runs as its own sub-agent (Opus 5.5, high effort), one at a time; the main session reviews every result before the next starts. Changes stay uncommitted for review.

## Decisions

- **Avatar** gains `src`, `alt`, `fallback` and `tooltip` props on `Avatar`, so one element covers the common case. `AvatarImage` and `AvatarFallback` stay exported for custom composition (contract 1), while docs, examples and blocks lead with the props.
- **Theme Toggle** moves to the App Shell group and **Toolbar** to Layout. Item names and URLs don't change.
- New behaviour is additive: new props, variants and types. A default look may change; an export, prop or variant name may not.
- Web work touches the Base UI tree and the shared Fabricator tree only. Each change lands in the native tree too, or adds a dated entry to `registry/native/parity-exceptions.json`.
- No new dependencies without asking. Phone formatting in Properties uses a local country table.

## Order and status

Form foundations come before the pickers built on them, and Properties comes last because it composes most of the others.

| #   | Item                                                                                  | Status |
| --- | ------------------------------------------------------------------------------------- | ------ |
| 1   | Button: smaller `xs` icon                                                             | done   |
| 2   | Alert: larger icon                                                                    | done   |
| 3   | Skeleton: subtle top and left edge for depth                                          | done   |
| 4   | Tooltip: left and right alignment, larger gap                                         | done   |
| 5   | Toggle: pressed border and shadow follow the configured shape                         | done   |
| 6   | Dropdown Menu and Context Menu: one top-to-bottom stagger across groups               | done   |
| 7   | Drawer: 8px inset, overlay fade and no-overlay options                                | done   |
| 8   | Resizable: handle hover and active states, vertical handle, polish                    | done   |
| 9   | Avatar: single-element API, tooltip prop, badge and group                             | done   |
| 10  | Bottom Nav: cropped labels, icon sizing                                               | done   |
| 11  | Table: striped rows, fewer lines, rounded hover row                                   | done   |
| 12  | Stepper: redesign without connector lines, aligned text                               | done   |
| 13  | Carousel: edge fade, smoother motion, dots by default                                 | done   |
| 14  | Theme Toggle: transition shapes and blur props, App Shell group                       | done   |
| 15  | Toolbar: Layout group, spacing polish                                                 | done   |
| 16  | Input: prefix and suffix alignment, switch, checkbox and radio types                  | done   |
| 17  | Input Group: alignment, spacing and sizing                                            | done   |
| 18  | Number Field: Input sizing, button placement, stacked arrows variant                  | done   |
| 19  | Switch: default height matches Input                                                  | done   |
| 20  | Time Input: alignment and sizing                                                      | done   |
| 21  | Calendar: revamp                                                                      | done   |
| 22  | Date Picker: balanced date and time, month and year input                             | done   |
| 23  | Color Picker: smaller, better channel fields, one preset row, `#` in hex label        | done   |
| 24  | File Upload: self-contained success and error states                                  | done   |
| 25  | Command: larger UI, reveal animation, sub-commands, loading and empty states          | done   |
| 26  | Properties: no layout shift, column width, settings popover, drag and drop, new types | done   |

## Done when

- [ ] Every item is reviewed, with before and after screenshots in `tmp/refine/<item>/`.
- [ ] `bun run registry:build`, `bun run check` and `bun run test` pass, and `bun run demo check` passes when demos changed.
- [ ] The unreleased changelog page has a section per user-visible change and lists each component under `updated`.
