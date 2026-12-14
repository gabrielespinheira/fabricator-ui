# 001 — Keep the backdrop and panel in sync

- **Status** Implemented and verified on the Command docs page
- **Commit** a304d4f0
- **Severity** HIGH
- **Category** Interruptibility and timing
- **Estimated scope** Three authored web files and the existing changelog entry

## Problem

At `apps/web/registry/styles/fabricator/dialog.css:7` the backdrop runs a 180 ms exit at default speed.

```css
@apply bg-black/40 motion-scrim has-[+[data-motion=off]]:[--motion-scale:0] dark:bg-black/80 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0;
```

At `apps/web/registry/styles/fabricator/command.css:17` the panel waits 90 ms and then runs for 180 ms.

```css
@apply top-[clamp(var(--density-16),14dvh,8rem)]! bottom-auto! mt-0! rounded-(--radius-surface)! [--tw-duration:calc(var(--motion-popup)*var(--motion-scale,1))]! [--tw-enter-scale:1]! [--tw-exit-scale:1]! sm:max-w-[40rem] data-closed:[animation-delay:calc(var(--motion-disclosure-exit)*var(--motion-scale,1)*0.6)] motion-reduce:data-closed:[animation-delay:initial];
```

When the backdrop keyframe ends, its underlying opacity returns to 1 until Base UI removes the portal at 270 ms. Reopening 60 ms into dismissal also restarted the panel from near transparent. In Chrome it dropped from 100% to 37% in consecutive samples.

## Target

Use reversible CSS opacity transitions on both elements. Use the existing dialog and scrim roles, with zero delay. At default speed both enter in 250 ms on `cubic-bezier(0.23, 1, 0.32, 1)` and leave in 180 ms on `cubic-bezier(0.77, 0, 0.175, 1)`. The move curve lets the results fold up first without a separate timer. Keep the hidden state at opacity 0 until unmount. Preserve the list and footer transitions.

## Repo conventions to follow

Use `apps/web/registry/fabricator/motion.ts:202–225` for roles and `apps/web/registry/styles/fabricator/attachment.css:109` for overriding Dialog keyframes. The inherited `motion-dialog` and `motion-scrim` provide scaled transition timing. Use the existing Base UI states.

## Steps

1. In `apps/web/registry/fabricator/shared/ui/command.tsx:318`, add `data-command-dialog=""` to the opening `<DialogContent` tag. Keep the existing group and public slots.
2. Replace the above `.cn-command-dialog` declaration with the following. Update the comment to explain the shared fade and stationary search field.

   ```css
   @apply top-[clamp(var(--density-16),14dvh,8rem)]! bottom-auto! mt-0! animate-none! rounded-(--radius-surface)! transition-opacity sm:max-w-[40rem] data-ending-style:opacity-0 data-ending-style:ease-move data-starting-style:opacity-0;
   ```

3. In `.cn-dialog-overlay` retain the existing declaration and append these utilities to its single `@apply`. Update the stale comment about the palette disabling motion. The general sibling selector spans the focus guard that Base UI inserts between the overlay and panel.

   ```text
   has-[~[data-command-dialog]]:animate-none! has-[~[data-command-dialog]]:transition-opacity has-[~[data-command-dialog]]:data-ending-style:opacity-0 has-[~[data-command-dialog]]:data-ending-style:ease-move has-[~[data-command-dialog]]:data-starting-style:opacity-0
   ```

4. In `apps/web/content/docs/changelog/unreleased.mdx:303` add “The backdrop fades with the palette, even when you reopen it mid-close.” Keep the existing `command` entry at line 60.

## Boundaries

Keep regular Dialog, inline Command, native modal behavior, focus handling and public APIs unchanged. Add no dependencies or timers. Never edit generated output. Stop and report if the quoted source has drifted.

## Verification

- Run `bun run registry:build`, `bun run check` and `bun run test` from the root. Expect zero exit codes. Inspect the generated Command and Dialog class lists for the overrides. With the local site running, dry-run both registry items through the shadcn CLI.
- At `http://localhost:4000/docs/components/command`, open the launcher by keyboard and button, type immediately, select a row, dismiss with Escape or a backdrop click, then reopen during exit. Confirm focus returns and only one dialog opens. Test ordinary Dialog independently.
- Use Chrome Animations at 10% and normal speed. Track computed opacity on `[data-slot=dialog-overlay]` and `[data-command-dialog]` every frame. During an uninterrupted close neither may increase. Reversals must continue from the current opacity. Check light and dark, phone and desktop, all densities, smooth, default, snappy, instant, off and reduced motion. Run axe on the page and open dialog.
- Done when there is no dark frame after the fade, no jump on reversal, no stranded portal, and typing and arrow keys work during the reveal.
