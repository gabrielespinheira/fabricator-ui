# 002 — Keep the palette at full height with reduced motion

- **Status** Implemented and verified on the Command docs page
- **Commit** a304d4f0
- **Severity** MEDIUM
- **Category** Accessibility
- **Estimated scope** One web style rule and the existing changelog entry

## Problem

In `apps/web/registry/styles/fabricator/command.css:68` the list applies these utilities even under `prefers-reduced-motion: reduce`.

```text
group-data-ending-style/command-dialog:h-0 group-data-ending-style/command-dialog:border-t-0 group-data-ending-style/command-dialog:py-0
group-data-starting-style/command-dialog:h-0 group-data-starting-style/command-dialog:border-t-0 group-data-starting-style/command-dialog:py-0 motion-reduce:transition-none
```

Disabling the transition leaves the zero-height endpoint active. The launcher drops from 529 px to 96 px as soon as dismissal starts. The docs at `apps/web/content/docs/components/command.mdx:129` promise a fade without resizing.

## Target

With reduced motion, keep the same list height, vertical padding and divider through mount, opening, closing and reversal. Keep the existing opacity feedback. At normal motion preserve the current disclosure timings, 200 ms open and 150 ms close by default.

## Repo conventions to follow

Use the `motion-safe:` gate already used by `.cn-command-footer` in `apps/web/registry/styles/fabricator/command.css:166`. No new tokens are needed.

## Steps

1. In the single `@apply` for `.cn-command-list` replace the six layout utilities above with the following. Preserve `motion-reduce:transition-none` and every other utility.

   ```text
   motion-safe:group-data-ending-style/command-dialog:h-0 motion-safe:group-data-ending-style/command-dialog:border-t-0 motion-safe:group-data-ending-style/command-dialog:py-0
   motion-safe:group-data-starting-style/command-dialog:h-0 motion-safe:group-data-starting-style/command-dialog:border-t-0 motion-safe:group-data-starting-style/command-dialog:py-0
   ```

2. In `apps/web/content/docs/changelog/unreleased.mdx:303` add “With reduced motion, the palette keeps its height as it fades.” Keep the existing `command` entry in frontmatter.

## Boundaries

Preserve the measured height, results filtering, footer, inline list, native implementation and public API. Add no dependencies. Stop and report if the quoted source has drifted.

## Verification

- Run `bun run registry:build`, `bun run check` and `bun run test` from the root. Expect zero exit codes. Dry-run the local Command registry item with the shadcn CLI.
- At `http://localhost:4000/docs/components/command` emulate reduced motion in Chrome Rendering. Open the launcher, wait for the results, and close with Escape. Compare panel height every frame through unmount. Repeat at 10% playback, with filtered results, an empty search result, long results and rapid reversal.
- Check light and dark, phone and desktop, each density and motion speed, keyboard selection and axe. With reduced motion disabled, verify that results still unroll under the fixed input and respond to typing.
- Done when the height stays constant throughout a reduced-motion fade with unchanged results and no slide occurs.
