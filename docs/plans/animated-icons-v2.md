# Animated icons v2

A study of Snapicon's animated icons (https://snapicon.dev/icons, captured 25 Dec 2026), what is wrong with ours, and a new motion system for `@fabricator-ui/icons/animated`, proven on 22 of our icons, then built. [As built](#as-built) lists where the build differs from the design below.

Evidence lives in `tmp/icon-motion-lab/` (gitignored):

- `rig.tsx`: the prototype engine.
- `rigs.ts`: 22 rigs written for our outline drawings.
- `page.tsx`: the lab page.
- `tools/`: a frame recorder on the showcase virtual clock, plus contact sheet scripts.
- `evidence/`: filmstrips.
- `frames/`: every frame recorded, today's icons and the prototype.

Snapicon's sources and captures were studied in a session scratchpad and are not kept in the repository (see [Licence](#licence)).

## Progress

| Step                                                | State              | Notes                                                                                                                                             |
| --------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Research and prototype                              | Done (25 Dec 2026) | 150 free Snapicon icons recorded and measured; all 2,342 of ours classified by what moves; 22 rigs prototyped and recorded against today's icons. |
| Phase 1: engine, the first 22, no more trace        | Done (25 Dec 2026) | `create-animated-icon.tsx` plays compiled rigs; the 22 heroes in all three weights; no icon traces.                                               |
| Phase 2: parts from icons-core, families composed   | Done (25 Dec 2026) | 452 icons composed from a frame, state, badge or slash and their base, found in the drawings.                                                     |
| Phase 3: the hero set to about 150                  | Done (25 Dec 2026) | 152 heroes in 12 group files, each filmed in Outline, Fill and Duotone; lock, menu, eye and plug-zap hold their end pose.                         |
| Phase 4: the long tail, old recipes removed         | Done (25 Dec 2026) | 462 part-aware rigs; the rest whole-icon archetypes, none tracing. Recipe, gesture and morph tables removed.                                      |
| Phase 5: triggers in components, the site, the docs | Done (25 Dec 2026) | `trigger="auto"` plays from the nearest control, so components need no change; `/icons` plays each icon's own rig.                                |

## As built

- **Parts come from the drawing, not from `IconData`.** `getUnits` (`icons-core/src/motion/compile.ts`) splits the outline into strokes and subpaths, and Fill and Duotone shapes join the part of the outline shape they copy, or else of the outline region that holds them, so no generator emits `parts`. Families are found the same way (`motion/families.ts`): a shared frame, a base icon whose drawing is a prefix of the icon's, a slash, or a badge. Where a weight cuts a hole for a part, like the knob in Duotone's toggle, the part's `still` weights hand its shapes there to its parent.
- **Rigs live in `icons-core/src/motion/`**: heroes in `heroes/<group>.ts`, composed rigs in `families.ts`, part-aware ones in `parts.ts`, archetypes in `archetypes.ts`, and the moves in `kit.ts`. The generator compiles each icon's rig into its own module; only icons whose parts move apart carry split drawings.
- **`getIconMotion` stays.** The catalog's `motion` field and the archetypes still read it, so `icon-motion.ts` remains the index of kinds of motion, not of rigs.
- **Triggers.** `auto`, the default, plays from the nearest button, link, `summary`, `label`, menu item, tab, option or `[data-icon-trigger]`, else the icon; `hover`, `click` and `manual` complete the set. `loop` stays a prop. Button, menu items, Sidebar items and Tabs needed no change (decision 2).
- **Hold stories.** Lock, menu, eye and plug-zap hold on hover and keyboard focus; a ref's `startAnimation()` plays them once.
- **Limits, enforced when rigs compile.** A story runs 0.5 to 1 s and starts moving in its first frame. A static reach check (`motion/reach.ts`) follows every part of every weight through its story; composed and archetype rigs soften until their ink stays within 2 units of the box, and heroes are written to fit. `bun run --cwd packages/icons-core motion:check` reports both without a browser, and `icons-core`'s tests hold them for every icon.
- **Size.** An animated `BellIcon` is 4,263 B min+gzip without Motion, down from 8,468 B; `size.ts` fails above 4,300 B.
- **Known gaps.**
  - Fill draws some icons as one silhouette with holes, so they move whole in Fill: `mail`'s flap, `eye`'s pupil, `toggle-right`'s knob, `shield-check`'s tick and `file-text`'s lines. Fill `calendar` loses its rings with the torn page.
  - `pencil`, `paperclip`, `key`, `bluetooth` and `map` are one path, so they move whole. Scale applies after rotate, so a diagonal part can't squash along its own length.
  - While an `-off` icon's slash redraws, Duotone shows the tint's cut along it.

## What shipped before

In 0.13.1, every animated icon is `createAnimatedIcon({ outline, fill, duotone }, "<recipe>")`. A name pattern in `packages/icons-core/src/icon-motion.ts` picks one of about 50 recipes (default `settle`), and `packages/icons/src/animated-recipes.ts` turns it into motion. Counted from the generated modules, outline weight:

| What moves on hover                                                          | Icons | Share |
| ---------------------------------------------------------------------------- | ----- | ----- |
| The whole drawing erases and redraws itself (the stroke trace; fills fade)   | 1,453 | 62 %  |
| The whole icon as one rigid piece: nudge, hop, swing, turn                   | 696   | 30 %  |
| Separate parts                                                               | 171   | 7 %   |
| One mark redraws (a tick)                                                    | 18    | 1 %   |
| Own components (`panel-left`, `panel-right`, `sidebar-toggle`) and one mixed | 4     |       |

The trace is the fallback of every recipe that finds no parts: `settle` (1,062 of 1,063), `rows` (149 of 150), `open` (135 of 142), `widen` (64 of 64) and `check` (43 of 57). House, inbox, file, calendar, trash, user-check and folder-plus all trace.

Why the set reads as dull, or broken:

1. **The trace erases the object.** Strokes retreat and redraw, which reads as a rendering fault. A trash can that vanishes says nothing about deleting.
2. **Motion is per category.** Every icon in a recipe gets the same move, so nothing has a hinge, a lid, a clapper or a needle.
3. **Parts are guessed.** `animated-recipes.ts` finds parts by shape index and a few named cases (`menu`, `lock`, `battery-full`); most drawings have nothing to move.
4. **One timing.** Gestures run 0.46 to 0.84 s, mostly on one curve (`settle`, `[0.33, 0, 0.24, 1]`) and four keyframes out and back, with no anticipation or follow-through, and parts never offset against each other.
5. **Nothing is added.** No sound arcs, glints, trails or echoes: only what the static drawing has can move.
6. **Leaving changes nothing.** Leaving only stops a loop, so the gesture plays out; `stopAnimation()` jumps to rest.
7. **Only the glyph triggers it.** `onMouseEnter` sits on the `<svg>`, so hovering the button around a 16 px icon does nothing, and keyboard focus never plays it.
8. **Every icon ships every recipe.** The recipe is a runtime string, so one `BellIcon` carries all the recipe, gesture and morph tables: 8,468 B min+gzip without Motion (`packages/icons/scripts/size.ts`).

## What Snapicon does

1,692 icons, distributed as a shadcn registry (`https://snapicon.dev/r/<name>.json`). Each is a React component with its own imperative choreography on Motion's `useAnimate`. Measured over the sources of the 150 free icons and their frame-by-frame captures:

| Measure                   | Value                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------ |
| Engine                    | `useAnimate` in all 150; parts run in parallel (`Promise.all`) in 94, as awaited sequences in 16 |
| Story length              | median 0.75 s (p25 0.66, p75 0.88, max 1.24)                                                     |
| One segment               | median 0.48 s                                                                                    |
| Offsets between parts     | median 0.11 s (p25 0.08, p75 0.18)                                                               |
| Keyframes per property    | mostly 3 to 6                                                                                    |
| Moving parts              | mostly 2 to 4 (4 to 6 `animate()` calls)                                                         |
| Leaving                   | 85 spring home: stiffness median 360 (260 to 450), damping median 24 (17 to 30), mass 0.5 to 0.6 |
| Effects hidden at rest    | 41                                                                                               |
| Drawing on, clips, morphs | `pathLength` in 35; clip paths or masks in 18; path morphs in 3                                  |
| Curves                    | `easeInOut` 225, `easeOut` 136, two expo-out béziers 154                                         |
| Most animated, most first | scale, y, opacity, x, rotate, scaleY, scaleX, pathLength                                         |

Their guide asks for 200 to 450 ms hover and click transitions, springs of stiffness 300 to 500 and damping 22 to 34, motion inside the icon rather than scaling its box, one or two looping icons per view at most, and reduced motion respected. The sources follow it.

What makes them good:

- **Each icon acts out its object's verb.** Lids open, arrows deliver into trays, gears turn by a tooth, bells ring with a clapper that lags.
- **Anticipation, action, overshoot, settle.** A small move against the direction first, then the move, a little past the end, then rest.
- **A second part answers the first.** When the main part lands, another reacts: a tray dips, a body squashes.
- **Pass-throughs.** Parts leave the frame and come back from the other side, clipped to the icon, so the story ends on the rest drawing.
- **Turns by the symmetry angle,** so a gear or a cross ends exactly as it started.
- **Effects that exist only while playing:** sound arcs, sparks, trails.
- **Some icons hold a state while hovered** and release it on leave.

## Side by side

Both sets were recorded on the same virtual clock (30 fps, 36 px, device pixel ratio 3) and compared frame by frame for the 150 icons both have. Ours clearly loses on trash (the trace), download (a small nudge), settings (turns about 35° and winds back), search (barely moves) and heart (a generic pulse). Bell, copy and menu are roughly level: they already have real parts or morphs.

The prototype, recorded the same way, against today's icons (blue rows today, green rows prototype): `tmp/icon-motion-lab/evidence/current-vs-rig-1.png` and `current-vs-rig-2.png`. All 22 rigs are in `rigs-all.png`.

## The prototype

`tmp/icon-motion-lab/rig.tsx` renders an icon's own outline drawing split into named parts and plays a rig on `useAnimate`:

- **Parts** take shapes (`"1"`) or subpaths (`"1:0"`) of the drawing, with a pivot in icon units (a hinge, a handle end) and an optional parent, so parts nest (the mail flap rides the body).
- **Tracks** animate one part: start (`at`), `duration`, keyframes, `times` and an ease per segment.
- **Effects** are extra shapes hidden at rest (sound arcs, glints, trails, echoes). They fade out, so the rest drawing never changes.
- **Clips** keep pass-throughs inside the icon: the download arrow drops through the tray and falls back in from the top.
- **Resets** jump a turned part back after a symmetric turn (a 90° x, a 120° gear); the drawing is identical, so nobody sees it.
- **Leaving** springs every moved value home (stiffness 420, damping 34, mass 0.7) and fades the effects.

The 22 rigs:

| Icon          | Story                                                                                                       |
| ------------- | ----------------------------------------------------------------------------------------------------------- |
| trash         | The lid lifts off its right hinge, hangs, drops and bounces once; the can squats and takes the landing.     |
| download      | The arrow dips and drops through the tray, falls back in from the top and lands; the tray dips under it.    |
| upload        | The arrow crouches, launches out of the top and rises back in from below.                                   |
| settings      | The gear winds back, ratchets two teeth (120°) past the mark and settles; the hub squeezes; a silent reset. |
| search        | The lens swings on the handle end and leans in; a glint crosses the glass.                                  |
| bell          | Body and clapper swing from the crown, the clapper wider and 60 ms late; two sound arcs flash.              |
| heart         | Two beats; an echo ring leaves on the second and fades as it grows.                                         |
| circle-check  | The tick lifts off and writes itself again; the ring braces, then pops as the stroke lands.                 |
| copy          | The front sheet slides off the back one and returns.                                                        |
| send          | The plane flies off with two trail lines and comes back in from the lower left.                             |
| lock          | The shackle lifts and snaps shut; the body shudders.                                                        |
| refresh-cw    | The arrows turn half a turn, heads popping; a silent reset.                                                 |
| folder-plus   | The folder gulps; the plus pops through a quarter turn.                                                     |
| user-check    | The head nods while the tick writes itself again and pops.                                                  |
| arrow-right   | The arrow leaves on the right and comes back in from the left.                                              |
| chevron-right | A nudge, with an echo chevron behind it.                                                                    |
| bell-off      | The slash strikes again while the bell gives a damped swing under it.                                       |
| sparkles      | The big star turns a quarter while the small ones blink and turn in turn.                                   |
| star          | Crouch, hop with a 72° twist, squash on landing.                                                            |
| x             | Wind up, then a quarter turn; a silent reset.                                                               |
| check         | The tick writes itself again with a hop.                                                                    |
| mail          | The flap flips open on its hinge while the envelope bobs, then closes.                                      |

The engine is 2,339 B min+gzip without Motion once path splitting moves to generate time (7,149 B with `svgpath` at runtime). The 22 rigs together are 2,410 B, about 110 B each.

What the prototype taught:

- **Motion 15 draws a dot at the end of a partly drawn path.** Its DOM renderer writes `stroke-dasharray: L (1 - L)` when `pathSpacing` is unset. That period of exactly 1 puts a zero-length dash on the path's end, and a round cap draws it. Animate `pathSpacing: 1` with every `pathLength`. The registry's checkbox, stepper and todo list set the `pathLength` attribute and dash in CSS, so they are not affected.
- **Pivots in icon units are reliable.** `transform-box: view-box` with `transform-origin: <x>px <y>px` pivots at that point of the drawing whatever the inset viewBox (`getArtworkViewBox`), and inside translated parents. Motion keeps an inline `transformOrigin` and `transformBox`.
- **A redraw needs a lift-off.** Shrinking a round-capped stroke to nothing leaves a dot. Retract fast, dip the opacity at the trough, then write again.
- **Symmetric turns need the exact angle.** 120° on a six-tooth gear or 90° on an x lands on the rest drawing. Any other angle has to wind back, which reads as hesitation.
- **Echoes must clear the outline.** An echo that starts while the icon is still growing reads as a blurred double line. Start it on the second beat, at the rest size, and let it grow past 1.5×.
- **Filmstrips can't show turns.** A rotated gear looks like a gear. Judge turns live.

## Motion language

Every rig follows these rules, written from what reads well at 16 to 24 px:

1. **Act out the verb.** Pick the object's action (delete: the lid opens; download: delivered into the tray; settings: a ratchet), not a category gesture.
2. **Move parts.** Move or scale the whole glyph only as a secondary beat (a squat, a bob).
3. **Anticipate, act, overshoot, settle.** Wind-ups of 5 to 15 % of the travel, overshoot of 5 to 10 %.
4. **A second beat answers the first,** 60 to 180 ms after it, or on its landing.
5. **The rest drawing never changes.** The first and last frames equal the static icon. Effects are hidden at rest. Turns land on a symmetry angle or reset silently.
6. **Clip what leaves.** Pass-throughs stay inside the icon's box; effects may overflow it by 2 units at most.
7. **Draw only what is drawn.** `pathLength` is for marks that are literally written (ticks, slashes, scribbles), never for erasing the object.
8. **0.6 to 0.95 s per story,** with the first movement in the first frame.
9. **Leaving is calm.** Every moved value springs home, and effects fade in 180 ms.

Tokens, used by name in rigs:

| Token                            | Value                     | For                             |
| -------------------------------- | ------------------------- | ------------------------------- |
| `out`                            | `[0.22, 1, 0.36, 1]`      | arrivals, settles               |
| `inOut`                          | `[0.65, 0, 0.35, 1]`      | travel across the icon          |
| `launch`                         | `[0.55, 0, 0.9, 0.4]`     | leaving the frame, accelerating |
| `easeIn`, `easeOut`, `easeInOut` | Motion's                  | short segments, retracts        |
| `home`                           | spring 420 / 34, mass 0.7 | leaving, interruptions          |
| `beat`                           | 60, 120 or 180 ms         | offsets between parts           |

The theme's speed applies at play time: durations and offsets multiply by `--motion-scale`, `instant` plays the main part only, and reduced motion or `data-motion="off"` keeps the icon still, as today.

## Architecture

### Parts come from icons-core

Rigs need the same parts in all three weights.

- `IconData` gains optional `parts`: part names mapped to shape or subpath indices of that weight's drawing, with pivots in icon units.
- The family generators already know which shape is the frame and which is the mark (`drawFamilyGlyph` and `drawInSlot` in `ui-families.ts`, the body and mark slots of `StateFamily` in `ui-state-glyphs.ts`). They emit `frame`, `mark`, `modifier` and `slash` parts for free.
- Hero icons name their parts in a source file next to the drawing. `validate` fails when a weight lacks a part its rig moves.
- **Fill weights are the main risk.** `fill/trash` merges lid and can into one silhouette, and `fill/mail` draws the flap as an even-odd hole, so neither can move apart today. Rigged icons need their fill drawn with moving parts as separate paths (each with its own cutouts), and the duotone `secondary` layer split the same way. Check each fill drawing before rigging it.

### Rigs are data

One declarative rig per icon, in `packages/icons-core/motion/<name>.ts`, compiled into its generated module. The prototype's trash rig:

```ts
trash: {
  parts: {
    lid: { take: ["1:0", "1:1"], origin: [21.25, 5.5] },
    can: { take: ["0", "1:2", "1:3"], origin: [12, 21.75] },
  },
  play: [
    {
      part: "lid",
      at: 0.04,
      duration: 0.8,
      times: [0, 0.14, 0.42, 0.6, 0.8, 0.9, 1],
      ease: [easeOut, out, easeInOut, easeIn, easeOut, easeInOut],
      values: {
        y: [0, 0.5, -2.2, -1.9, 0, -0.45, 0],
        rotate: [0, -2, 17, 14, 0, 2.5, 0],
      },
    },
    {
      part: "can",
      duration: 0.84,
      times: [0, 0.14, 0.36, 0.7, 0.8, 1],
      ease: [easeOut, out, easeInOut, easeOut, easeInOut],
      values: {
        scaleY: [1, 0.94, 1.02, 1, 0.965, 1],
        scaleX: [1, 1.035, 0.99, 1, 1.02, 1],
      },
    },
  ],
}
```

### One small engine

`packages/icons/src/animated-rig.tsx` grows from the prototype. Generated modules become `createAnimatedIcon({ outline, fill, duotone }, rig)`, with the rig imported per icon, so a bundle carries only its own icons' choreography. During the move `createAnimatedIcon` takes either a rig or a recipe name. `animated-recipes.ts`, `animated-gestures.ts` and `animated-morphs.ts` go once nothing uses them. `AnimatedIconProps`, `AnimatedIconHandle` and the `animated/preview` exports (`AnimatedArtworkIcon`, `createAnimatedIcon`, used by `/icons`) keep their shapes (contract 1).

### Triggers

A `trigger` prop, `"hover"` by default:

- `hover`: the pointer enters the icon, as today.
- `parent`: the pointer enters, or keyboard focus becomes visible on, the nearest interactive ancestor (`button`, `a`, `[role=menuitem]`, `[role=tab]`, `[role=option]`, `[data-icon-trigger]`).
- `click`: plays once per press.
- `loop`: replays until stopped (today's `loop` prop).
- `manual`: a ref takes over (today's behaviour with a ref).

Hold stories (menu turning into an x, a lock staying open, a plug staying in) keep their end pose while triggered and spring back when released.

### Interruption

Starting again mid-play continues from the current values; Motion does this already. Leaving springs home with the current velocity (decision 1).

## Coverage

| Tier       | Icons        | How                                                                                                                                                                                                        |
| ---------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hero       | about 150    | A rig written for each icon (list below)                                                                                                                                                                   |
| Families   | 1,239 (53 %) | Composed: frame families 249, arrows and chevrons 80, `-off` 89, base plus modifier 325, object families 496 (file 59, folder 31, table 25, book 24, user 24, list 23, clock 22, calendar 20, cloud 19, …) |
| Standalone | 1,103        | Archetypes by kind of object, part-aware wherever the drawing allows                                                                                                                                       |

A composed rig adds three pieces:

- an object rig for the base: a folder gulps, a file lifts its corner, a user nods;
- a modifier rig for the badge: a plus turns a quarter, a check writes, an x shakes, a slash strikes;
- a container rig for frames: a circle braces and pops when the mark lands.

`folder-plus` in the prototype is exactly folder plus plus.

Archetypes for standalone objects:

- devices power on with a screen glint;
- vehicles roll out and back in through a pass-through;
- weather moves its parts: rain falls, a sun turns by its ray angle;
- objects on a base hop or tilt;
- tools do their verb: scissors snip, a hammer strikes.

No icon falls back to a trace.

Hero candidates, the common UI set: activity, archive, arrow-right, at-sign, battery, battery-charging, bell, bell-off, bell-ring, bluetooth, bookmark, box, calendar, camera, chart-column, chart-line, chart-pie, check, check-check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-up-down, circle-check, circle-question-mark, circle-x, clock, cloud, cloud-download, cloud-lightning, cloud-rain, cloud-upload, code, compass, copy, corner-down-right, cpu, credit-card, database, dollar-sign, download, external-link, eye, eye-off, file-check, file-text, film, fingerprint-pattern, flag, flame, folder, folder-plus, funnel, gauge, gift, globe, hash, headphones, heart, house, image, inbox, info, key, layers, layout-grid, lightbulb, link, list-checks, lock, lock-open, log-in, log-out, mail, map, map-pin, maximize, megaphone, menu, message-circle, message-square, mic, mic-off, minimize, minus, moon, navigation, package, palette, paperclip, pause, pencil, percent, phone-call, pin, play, plug-zap, plus, printer, qr-code, redo-2, refresh-cw, repeat, rocket, rotate-ccw, rotate-cw, scan-search, scissors, search, send, send-horizontal, settings, share, shield-check, shopping-bag, shopping-cart, shuffle, sliders-horizontal, sliders-vertical, sparkles, speaker, star, store, sun, sun-moon, tag, target, terminal, thumbs-down, thumbs-up, toggle-right, trash, trending-down, trending-up, triangle-exclamation-point, undo-2, upload, user, user-check, user-minus, user-plus, user-x, users, volume-2, volume-x, wallet, wand-sparkles, wifi, wifi-off, x, zap.

## Phases

### Phase 1: the engine, the first 22, no more trace

- The rig engine in `packages/icons`: parts, nesting, tracks, effects, clips, resets, hold, spring home, the five triggers, `--motion-scale`, reduced motion.
- The 22 prototype rigs on outline, fill and duotone, with fill and duotone drawings split where needed.
- The 1,453 tracing icons switch to a calm whole-icon hop until they get a rig. This alone removes the worst of today's set.
- `audit:animated` records filmstrips on the virtual clock (from `tools/record.ts`) and checks the gates below.
- Done when the 22 pass the gates in all three weights, `size.ts` reports the new numbers, and `/icons` plays them.

### Phase 2: parts from icons-core, families composed

- `parts` in `IconData`, emitted by the family and state generators and checked by `validate` in each weight.
- Object, modifier and container rigs, and the families composed from them.
- Done when the 1,239 family icons have rigs and pass the audit.

### Phase 3: the hero set to about 150

- A rig for each icon in the list above, reviewed live and in filmstrips at 16, 20 and 24 px, light and dark.

### Phase 4: the long tail

- Archetype rigs for the 1,103 standalone icons, by category, with pivots and parts per icon.
- `animated-recipes.ts`, `animated-gestures.ts` and `animated-morphs.ts` removed. `getIconMotion` stays: the catalog's `motion` field and the archetypes use it.

### Phase 5: components, the site, the docs

- Button, menu items, Sidebar items and Tabs pass `trigger="parent"` to an animated icon (decision 2).
- `/icons` plays animated icons on row hover, with switches for trigger and speed.
- `packages/icons-core/CONTRIBUTING.md` (Animated icons) gets the motion language and the rig format; `docs/PLATFORMS.md` the new sizes.
- React Native ships only the animated sidebar toggle today, so this plan changes no parity. Rigs are data, so a Reanimated player could read them later.

## Quality gates

Automated in `audit:animated`, for each icon and weight:

- The first and last frames match the static icon pixel for pixel, after a spring home too.
- Nothing leaves the icon's box by more than 2 units, or its clip at all.
- No stray dots: every `pathLength` track sets `pathSpacing`.
- A story lasts 0.5 to 1.0 s, and the first frame already moves.
- Only transforms, opacity and `pathLength` animate, unless the rig declares a morph.
- With reduced motion or `data-motion="off"`, no frame changes.

Reviewed by eye: filmstrips at 16, 20, 24 and 36 px, and live hover in light and dark.

Size: an animated `BellIcon` at most 4 KB min+gzip without Motion (8,468 B today), and a rig at most 300 B.

## Licence

Snapicon's licence forbids redistributing, reselling or repackaging its raw icons or design files as a competing icon library. We studied timings and techniques only: no source, keyframes or artwork were copied, and every rig is written for our own drawings. Their sources and captures stay out of the repository, `tmp/` included.

## Decisions

1. **Leaving.** Spring home at once (the prototype, Snapicon) or play the story out, then rest (today). Recommended: spring home, so a pointer sweeping across a toolbar leaves it calm.
2. **The parent trigger in Fabricator components.** Recommended: on for Button, menu items, Sidebar items and Tabs.
3. **Hold stories.** Recommended only where the end state means the action is ready: menu, lock, eye, plug.
4. **A duotone wash.** While hovered, an outline icon could fade in its duotone `secondary` layer as a tint. Optional, after Phase 3, and kept distinct from Snapicon's liquid fills.

## Done when

- Every animated icon has a rig, and no icon traces.
- The quality gates pass for all 2,342 icons in all three weights.
- The size budget holds, and `bun run test` passes in `packages/icons` and `packages/icons-core`.
- The changelog's unreleased page lists each phase that ships, and the contributor docs describe the rig format.
