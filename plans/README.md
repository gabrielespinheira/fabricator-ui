# Command motion audit

| Order | Plan                                                                                 | Severity | Status                   | Depends on |
| ----- | ------------------------------------------------------------------------------------ | -------- | ------------------------ | ---------- |
| 1     | [Keep the backdrop and panel in sync](001-command-fade.md)                           | High     | Implemented and verified | None       |
| 2     | [Keep the palette at full height with reduced motion](002-command-reduced-motion.md) | Medium   | Implemented and verified | None       |

Both fixes are in the web registry. On the [Command docs page](http://localhost:4000/docs/components/command), the launcher and backdrop now fade together, including when a close is interrupted. The launcher owns its shortcut on this page. Documentation search keeps the current query and rows visible until the fade ends.

## Evidence

The same isolated launcher at 1280 × 800, with Chrome's animation clock positioned at two points during dismissal. The second frame shows the backdrop returning after it faded. The preview uses a temporary CSS override.

| Elapsed | Current                                          | Proposed                                  |
| ------- | ------------------------------------------------ | ----------------------------------------- |
| 165 ms  | ![Current backdrop almost clear](before-165.png) | ![Preview almost clear](preview-165.png)  |
| 210 ms  | ![Current backdrop dark again](before-210.png)   | ![Preview remains clear](preview-210.png) |

In separate real-time runs, the backdrop returned to full opacity on default, smooth, snappy and instant. It stayed clear in the prototype at all four speeds. Motion off unmounted without a flash in both. With reduced motion the current panel lost 433 px on close. The prototype lost 0 px.

## Scope

React, Base UI Dialog and cmdk own the web palette. Fabricator's Tailwind style map sets the timing. The palette and its keyboard navigation are frequent actions. Keep the documented search-first reveal, immediate keyboard input and anchored top edge. The current list uses measured height for filtering, and the footer follows the reveal. Neither needs an added stagger, zoom or blur. Page changes use the Web Animations API separately. No additional motion is recommended.

After rebuilding the registry, Chrome reported matching panel and backdrop opacity at all five speeds on the live page. With reduced motion on, the panel retained its full height during dismissal. At 390 px and 1280 px in both themes, the input kept focus and stayed anchored through 24 rapid reopens.
