---
name: showcase
description: Makes short motion films of Fabricator UI components for social posts, all in one fixed look. The live component sits on a plain page, a drawn cursor uses it, and the film cuts from light to dark. A script drives the real component in headless Chrome on a virtual clock and encodes the MP4. Use when asked for a component film, showcase video or motion clip of a Fabricator UI component, or to change one.
metadata:
  internal: true
---

# Showcase

A showcase film is one take of a live Fabricator UI component from the
website. `scripts/film.ts` opens the component's example page in headless
Chrome, plays a scripted take with real mouse and keyboard input, draws the
cursor in the page with JavaScript, and captures every frame on a virtual
clock: timers, animation frames, CSS transitions, Web Animations and media
all advance frame by frame. Two runs of the same take match frame for frame,
so every film comes out in the same look and quality.

## The look

Hold every line unless the user asks otherwise.

- **The real component** from its docs example, centred on the theme's ground.
  Nothing else on screen: no titles, logo, frame, captions or callouts.
- **A drawn desktop cursor** hovers, clicks, drags and types. It is an arrow,
  or a hand over anything clickable, and shrinks slightly while pressed.
- **Light first, then a hard cut to dark** at 55 to 60 % of the film, mid-use:
  the interaction carries on across the cut.
- **No camera moves, no music, no voice.** The film is silent.
- **Pace:** a 0.6 s still opens every film; rest 0.8 to 1.6 s on each target,
  run 8 to 20 s, and end about a second after the last action.
- **Format:** `1:1` by default, `4:5` for tall components (a menu that opens
  down, a questionnaire), `16:9` for wide ones (data table, kanban, canvas).
- **Typed text is example data**, never real names, emails or keys.

## What it needs

- The website's dev server: `bun run dev` serves `http://localhost:4000`.
- Installed Chrome (`CHROME_PATH` picks another Chromium) and `ffmpeg`.
- The repository's dependencies (`puppeteer-core`, `zod`), run with Bun.

## Make a film

1. **Scene.** Pick the example from
   `apps/web/examples/__styles__/base-fabricator/<component>-*.tsx`: the
   `-demo` first, else the one that shows the component doing the most. Its
   URL is `http://localhost:4000/examples/base-fabricator/<example>?stage=<width>`.
   Always use the `base-fabricator` path; `/examples/base/` renders upstream's
   look. `?stage` centres the example on the page, and its value is the
   example's width in `rem` or `px`, like a docs preview. Open it in a browser
   and check that the component sits centred with room around it.
2. **Take.** Write `skills/showcase/films/<component>.json`, copying
   `switch.json` (clicks) or `slider.json` (drags). Every film keeps its take
   here, so it can be made again or changed later.

   | Field    | What                                                                                   |
   | -------- | -------------------------------------------------------------------------------------- |
   | `url`    | The staged example page                                                                |
   | `name`   | The film's file name, kebab-case                                                       |
   | `size`   | The page in CSS px: `540 × 540`, `540 × 675` or `960 × 540`                            |
   | `scale`  | 2 by default; `3` with a `360 × 360` or `360 × 450` page zooms in on a small component |
   | `cursor` | Where the cursor rests on the first frame; near the top right by default               |
   | `hide`   | More selectors to hide                                                                 |
   | `steps`  | What the cursor does, in order                                                         |

   The page times the scale must make a 1080 × 1080, 1080 × 1350 or
   1920 × 1080 film; anything else is refused.

   | Step             | Fields                                             |
   | ---------------- | -------------------------------------------------- |
   | `hover`, `click` | `target`, `seconds` to rest after                  |
   | `drag`           | `target`, `to`, `duration` of the drag, `seconds`  |
   | `hold`           | `target`, `seconds` held down, `after`             |
   | `type`           | `text`, `target` to click first, `seconds`         |
   | `press`          | `key` (`Enter`, `ArrowDown`, `Escape`…), `seconds` |
   | `theme`          | `to`: `"dark"`, the cut; `seconds`                 |
   | `wait`           | `seconds`                                          |
   | `scroll`         | `by` (px), `seconds`                               |

   A `target` is a CSS selector or `text=Label` (the first visible match), or
   `{ "selector", "nth", "anchor": { "x", "y" }, "offset" }`: the `nth`
   visible match, a point in its box (0 to 1 on each axis) and pixels added to
   it, which drags need to aim along a track. Aim at what the viewer sees: Base
   UI controls keep a hidden 1 × 1 input under their `id`, so a switch is
   `label[for=<id>] [role=switch]`, never `#<id>`.

   Place the one `theme` step where 55 to 60 % of the film has passed. It
   switches the theme through the staged page's F8 key, sent inside the page,
   so it works while a field has focus and leaves no focus ring behind.

3. **Film.**

   ```bash
   bun skills/showcase/scripts/film.ts skills/showcase/films/<component>.json
   ```

   It writes `tmp/showcase/<name>.mp4` (H.264, 60 fps, silent),
   `<name>.cover.jpg` (the frame a third of the way in) and `<name>.sheet.png`
   (twelve frames across the film); `--out <path>` writes elsewhere, without
   an extension. A film takes about a minute.

4. **Review.** Open the sheet: the component centred, light then dark at the
   right moment, every state right, nothing else on screen. Then watch the
   MP4 once at full size for hover states and timing. Fix the take and film
   it again; never edit the video.

## Posting on X

When the user asks to post a film, the tweet keeps one shape: one line on what
the film shows, then the docs link.

```
Drag a file onto a folder and it opens up to take it.

Folder is in Fabricator UI, my open-source component library:

fabricator.sharphaw.com/docs/components/base/folder
```

The first line says only what the film shows, with no claims it doesn't
prove. Attach the MP4, and use the cover where a still is needed.

## Done when

- The take is saved in `skills/showcase/films/`.
- The sheet shows the component centred, light then dark, nothing else on screen.
- The MP4 was watched at full size.
