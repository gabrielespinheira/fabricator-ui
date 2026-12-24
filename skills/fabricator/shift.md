# Layout shift

Pictures hold still, so they miss what moves. This pass records the screen moving: while fonts, images and data arrive on a slow connection, and around every press in its main flows. A **jump** is anything that moves without the person asking for it: content pushed down by what arrived above it, a button that moves just before it is pressed, a number whose width changes as it updates. Every jump is Broken, whatever the score says.

## Size it

| The work                                                                  | Record                                                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------ |
| One control, one label, inside [refine.md](refine.md)                     | The page's load and the touched interaction, at 390 and 1440 |
| A region, a screen, a redesign                                            | The page's load and each flow through it                     |
| A flow or several screens                                                 | Each screen's load and the whole flow                        |
| A change to how data, fonts or images arrive, even with no visible change | Every page that reads it, load only                          |
| "Find the layout shift", "it jumps", a full review                        | Every page in the app and its main flows                     |

A request to find layout shift is the yes to fix every jump: record, fix and prove each one, then report, without asking first. Inside a review that asked for findings only, the jumps lead the list and wait for the answer like any Broken finding.

## 1. Set up

- **Chromium,** driven by Playwright or Puppeteer. The layout-shift API is Chromium's, and the browser tools agents usually get can't throttle, turn off the cache, run a script before the page or record video. Installing one needs the user's yes.
- **A production build** (`build`, then `start` or `preview`) when the project has one. A development server compiles on request and draws its own overlay, and both cause jumps that never ship.
- **Signed in, with realistic data:** long names, many rows, a missing value. Sign in once and reuse the saved storage state.
- **A new context for every load,** so nothing is cached between pages; the cache off, the network slow and the CPU four times slower, all through the DevTools protocol.
- **[shift.js](shift.js) before the page's own scripts,** with highlighting on: in the video each jump gets a red outline where it landed and a dashed one where it was.
- **Video on,** at 390×844 with touch and at 1440×900. Add 834 where the layout changes there.

```js
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  storageState: "<shots>/auth.json",
  recordVideo: { dir: "<shots>/video", size: { width: 390, height: 844 } },
})
await context.addInitScript({
  content: `window.shiftOptions = { highlight: true };\n${shiftJs}`,
})
const page = await context.newPage()
const cdp = await context.newCDPSession(page)
await cdp.send("Network.enable")
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true })
await cdp.send("Network.emulateNetworkConditions", {
  offline: false,
  latency: 400,
  downloadThroughput: 50_000,
  uploadThroughput: 50_000,
})
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
// … load, walk the flow, read shiftReport() …
await page.close()
await page.video().saveAs("<shots>/round-1/shift-dashboard-390.webm")
```

Puppeteer has the same pieces: `page.evaluateOnNewDocument` for the script, `page.createCDPSession()` for the three commands, `page.screencast({ path })` for video (it needs `ffmpeg`). Save videos as `<round>/shift-<page>-<width>.webm` for a load and `<round>/shift-<page>-<flow>-<width>.webm` for a flow, beside the pictures and the same names every round.

Data that comes over a WebSocket or from a local process may not slow with the network. Check the video shows it arriving late; if it doesn't, delay it at its source for the recording (the mock, a development-only delay).

## 2. Record every load

- **Every page:** list the routes from the router (the `app/` folders, the routes file, the navigation data); a route with an id takes one real record.
- **Each page at each width:** a new context, go to it, wait for the network to settle and two seconds more, then read `shiftReport()`. Scroll to the end in screen-sized steps, pausing at each, and read it again: images and lazy regions below the first screen jump too.
- **Once on a fast connection,** cache on: a skeleton that flashes and vanishes is a flicker even when nothing moves.

`shiftReport()` returns `score` (Chromium's layout-shift score for what no input explains), `jumps`, `pressedAfterMove`, and `events` in time order: each `shift` with what `moved` from where to where and whether it came right after an input, each `font` that finished loading, each `input` (with `movedBefore` when its target moved in the second before), each `text` whose width changed with its value, and your `mark`s.

Done when every page has a report and a video at both widths, or is named as not recorded with the reason.

## 3. Walk the flows

- **The main flows** are the jobs of each screen: its primary action, and what its toolbar and rows do. Filter, search, change the period, sort, select rows, open and close each panel, dialog and menu, submit a form wrong and then right, save, delete and Undo, load more, switch tabs, edit in place. Hover the rows and buttons too.
- **Before each step** call `shiftMark("<step>")`; act through the real pointer and keyboard (`page.click`, `page.keyboard`), and wait for the step to settle before the next.
- **Read each shift against its step.** The answer to a press is what it opens or adds, at once (`afterInput: true`): a section expanding, the row just added, the errors under the fields a submit checked, and whatever moves down to make room for them. Everything else is a jump:
  - any shift with `afterInput: false`, including what a press fetched and showed later;
  - an `input` with `movedBefore`: the person aimed at where it was;
  - something the press didn't touch changing size;
  - a `text` event with `tabular: false`, or one whose new width pushed its neighbours.

Done when every flow ran at both widths, and every shift is named as an answer or a jump.

## 4. Find the cause

For each jump, watch its frames, take the first element in `moved` whose own size changed (the others were pushed), and the event right before it: a font, a response, a press. Then find the code that sized it. Two jumps with one cause are one fix; fix it in the shared component, the layout or the token before the instance.

| Jump                                                                             | Cause                                                                                                                      | Fix at the cause                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text reflows right after a `font` event                                          | The fallback face has other metrics than the web font                                                                      | The framework's font loader (`next/font`), which preloads and fits a fallback to the font's metrics; elsewhere a preload and a fallback `@font-face` with `size-adjust`, `ascent-override` and `descent-override` |
| Content under an image, map, video or embed                                      | No size before it loads                                                                                                    | `AspectRatio`, or `width` and `height` on the element                                                                                                                                                             |
| A card, chart, table or list grows when its data arrives                         | The waiting box is smaller than the content                                                                                | Size the box (the chart's height, rows × row height, a `min-h-*` on the card's content), one `Skeleton` filling it ([rules/loading.md](rules/loading.md))                                                         |
| A skeleton swaps for content of another size                                     | The skeleton guesses the content's shape                                                                                   | One block filling the sized box; never text bars, circles or pills                                                                                                                                                |
| The page pushed down by a banner, alert, checklist or notice                     | It comes from a later request and is inserted above                                                                        | Read it with the page's first data, or show it as a toast, or in a slot that is already there                                                                                                                     |
| The layout changes right after the first paint                                   | A decision made only in the browser: theme, the saved sidebar state, `useMediaQuery`, `localStorage`, the signed-in person | Decide it on the server (a cookie) or in CSS (media and container queries), so server and client draw the same frame                                                                                              |
| Buttons appear or move after the page loads                                      | Permissions, plan or flags fetched on their own                                                                            | Read them with the page's first data; a control that may become usable waits disabled in its place                                                                                                                |
| A button changes width when pressed                                              | Its label changes ("Save" → "Saving…", "Copy" → "Copied")                                                                  | Size it for the longer label; the spinner or check takes the icon's place                                                                                                                                         |
| Numbers, counters, timers or relative times change width                         | Proportional figures                                                                                                       | `tabular-nums`; a value that gains digits ends its line or sits in a slot sized for its longest form                                                                                                              |
| Results replace a list and the page jumps                                        | The region empties or shrinks while the next results load                                                                  | Keep the previous results, dimmed, in the same box (a transition or the query's previous data)                                                                                                                    |
| Everything slides sideways when a dialog opens or the page grows past one screen | The scrollbar appears or goes                                                                                              | `scrollbar-gutter: stable` on the element that scrolls                                                                                                                                                            |
| Neighbours move on hover                                                         | Hover changes weight, border width or padding                                                                              | Hover changes colour only; the components do it already, so remove the hand-written class                                                                                                                         |
| What follows moves when a tab or segment switches                                | Panels of different heights                                                                                                | A set or minimum height on the tabbed region, or let it end the page                                                                                                                                              |
| The list moves while someone reads it                                            | Live rows inserted above, or a re-sort                                                                                     | New rows wait behind a "3 new" button; more loads below                                                                                                                                                           |
| A row grows when edited in place                                                 | The input is taller than the text it replaces                                                                              | The component's own editing (`DataTable` `editable` cells), or an input at the row's height                                                                                                                       |
| A region pops in after a lazy import                                             | No fallback, or one of another size                                                                                        | A `Suspense` fallback at the region's size                                                                                                                                                                        |

**Fix the cause, not the symptom.** A fix gives the box its size before the content arrives. These hide a jump and leave the cause, so they are not fixes: holding the whole page back until everything has loaded, fading content in over the jump, animating the height so the jump glides, a `min-height` guessed larger than the content, clipping with `overflow: hidden`, a timer.

Done when every jump has a cause in the code and a fix, or is named as left with the reason.

## 5. Prove it

For each fix, record the same page, width and steps into the next round's folder. The jump's entry is gone from the report, `pressedAfterMove` is 0, and the page's load score is under 0.1 (an app page whose layout is settled scores 0). Open the after video at the jump's moment and look: no red outline means nothing moved.

```bash
ffmpeg -ss <seconds> -i <video> -frames:v 1 <frame>.png
ffmpeg -i <before>.webm -i <after>.webm -filter_complex "[0]scale=-2:720[a];[1]scale=-2:720[b];[a][b]hstack" -c:v libx264 -pix_fmt yuv420p <page>-<width>-before-after.mp4
```

Done when every fixed jump has a before and an after video, and its after report and frames show it gone.

## 6. Report

```text
Recorded 14 pages at 390 and 1440, slow network, cache off, and 6 flows.
Worst load score 0.31 → 0. Presses on a moved control 2 → 0.

Fixed
  1  Dashboard, 390, load: the trial banner pushed everything down 64px
     Cause: billing came from a second request after the page drew
     Fix:   read with the page's first data, app/(app)/layout.tsx
     Why:   the layout is decided on the first render
     Video: round-1/shift-dashboard-390.webm → round-2/shift-dashboard-390.webm
  2  Projects, 1440, invite flow: Invite moved 62px right 200ms before the press
     Cause: the Edit button waited for permissions
     Fix:   permissions load with the project; Edit waits disabled in its place
     Video: …
Left
  3  Reports, 390: the export chart reflows when its font loads (library, reported)
Not recorded: Settings › Billing at 390 (needs a paid account)
```

Each jump: the page, width and moment (load or flow step), what moved and how far, the cause, the fix with its file, why it cures the cause, and the before and after videos.
