// Makes one showcase film from a take: opens the scene in headless Chrome on
// a virtual clock, plays the take's steps with real mouse and keyboard input,
// draws the cursor in the page, captures every frame and encodes the film.
// Every frame comes from the clock, so two runs match frame for frame.
//
//   bun skills/showcase/scripts/film.ts skills/showcase/films/switch.json
//
// Writes <out>.mp4 (H.264, 60 fps, silent), <out>.cover.jpg (the frame a third
// of the way in) and <out>.sheet.png (twelve frames across the film), with
// <out> defaulting to tmp/showcase/<name>.

import { spawn, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import puppeteer, { type KeyInput, type Page } from "puppeteer-core"

import type {} from "./clock"

import {
  expandSteps,
  getCursorPoint,
  getFormat,
  getFramesBetween,
  getFrameTime,
  parseTake,
  planMove,
  type Point,
  type Target,
  type Theme,
} from "./motion"

const FPS = 60
const HIDDEN = ["nextjs-portal"]
/** The staged page's theme key (`stage-theme-key.tsx` on the site). */
const STAGE_THEME_KEY = "F8"

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { out: { type: "string" } },
})
const takeFile = positionals[0]
if (!takeFile)
  throw new Error("Usage: film.ts <take.json> [--out tmp/showcase/<name>]")
const take = parseTake(JSON.parse(readFileSync(takeFile, "utf8")))
const format = getFormat(take.size, take.scale)
const out = path.resolve(values.out ?? path.join("tmp/showcase", take.name))
mkdirSync(path.dirname(out), { recursive: true })

const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((file) => file && existsSync(file))
if (!executablePath)
  throw new Error("An installed Chrome is required. Set CHROME_PATH.")

const clockFile = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "clock.ts"
)
const built = await Bun.build({
  entrypoints: [clockFile],
  format: "iife",
  target: "browser",
})
if (!built.success) throw new Error(built.logs.join("\n"))
const clockScript = await built.outputs[0].text()

/** Runs in the page: the point a target names, in CSS pixels. */
function locate(target: Target): Point {
  const spec = typeof target === "string" ? { selector: target } : target
  const isVisible = (element: Element) => {
    const box = element.getBoundingClientRect()
    return box.width > 0 && box.height > 0
  }
  let matches: Element[]
  if (spec.selector.startsWith("text=")) {
    const text = spec.selector.slice(5)
    const holders = [...document.querySelectorAll("body *")].filter(
      (element) => isVisible(element) && element.textContent?.includes(text)
    )
    // The innermost: a wrapper contains its children's text too.
    matches = holders.filter(
      (element) =>
        !holders.some((other) => other !== element && element.contains(other))
    )
  } else {
    matches = [...document.querySelectorAll(spec.selector)].filter(isVisible)
  }
  const element = matches[spec.nth ?? 0]
  if (!element)
    throw new Error(`No visible match for ${JSON.stringify(target)}`)
  const box = element.getBoundingClientRect()
  const anchor = spec.anchor ?? { x: 0.5, y: 0.5 }
  return {
    x: box.left + box.width * anchor.x + (spec.offset?.x ?? 0),
    y: box.top + box.height * anchor.y + (spec.offset?.y ?? 0),
  }
}

/**
 * Runs in the page: a desktop cursor drawn over the scene, the arrow or the
 * pointing hand. It never takes pointer events, so the real pointer under it
 * does the hovering and the page's own `cursor` style picks the shape.
 */
function installCursor(hidden: string[]) {
  const style = document.createElement("style")
  style.textContent = `
    ${hidden.join(",")} { visibility: hidden !important; }
    #showcase-cursor { position: fixed; top: 0; left: 0; z-index: 2147483647;
      pointer-events: none; filter: drop-shadow(0 1px 1.5px rgb(0 0 0 / 0.35)); }
    #showcase-cursor svg { position: absolute; overflow: visible;
      stroke-linejoin: round; transition: scale 80ms ease-out; }
    #showcase-cursor .arrow { top: -1px; left: -1px; transform-origin: 1px 1px;
      fill: #000; stroke: #fff; stroke-width: 1.2px; paint-order: stroke; }
    #showcase-cursor .hand { top: -1.2px; left: -6.5px; transform-origin: 6.5px 1.2px;
      fill: #fff; stroke: #000; stroke-width: 1.1px; }
    #showcase-cursor[data-shape="arrow"] .hand,
    #showcase-cursor[data-shape="hand"] .arrow { display: none; }
    #showcase-cursor[data-pressed] svg { scale: 0.88; }`
  document.head.append(style)
  const cursor = document.createElement("div")
  cursor.id = "showcase-cursor"
  cursor.dataset.shape = "arrow"
  cursor.innerHTML = `
    <svg class="arrow" viewBox="0 0 14 20" width="14" height="20">
      <path d="M1 1v15.2l3.6-3.5 2.5 5.6 2.3-1-2.4-5.5h5Z" /></svg>
    <svg class="hand" viewBox="0 0 18 21" width="18" height="21">
      <path d="M6.5 1.2c.77 0 1.4.63 1.4 1.4v4.8a1.3 1.3 0 0 1 2.6 0v.6a1.3 1.3 0 0 1 2.6 0v.7a1.3 1.3 0 0 1 2.6 0v5.8a4.6 4.6 0 0 1-4.6 4.6H9.6c-1.5 0-2.9-.7-3.8-1.9l-3.5-4.6a1.35 1.35 0 0 1 2.1-1.7l.7.9V2.6c0-.77.63-1.4 1.4-1.4Z" />
      <path d="M10.5 8v3.4M13.1 8.7v2.7" fill="none" /></svg>`
  document.body.append(cursor)
}

/** Runs in the page: moves the drawn cursor and picks its shape there. */
function drawCursor(point: Point, isPressed: boolean) {
  const cursor = document.getElementById("showcase-cursor")
  if (!cursor) throw new Error("The cursor is not installed.")
  cursor.style.translate = `${point.x}px ${point.y}px`
  const element = document.elementFromPoint(point.x, point.y)
  const style = element ? getComputedStyle(element).cursor : "default"
  const isClickable = ["pointer", "grab", "grabbing"].includes(style)
  cursor.dataset.shape = isClickable ? "hand" : "arrow"
  cursor.toggleAttribute("data-pressed", isPressed)
}

/**
 * Runs in the page: the cut. The staged page switches theme on F8, sent as
 * an event: a real key press would put Chrome in keyboard mode and ring the
 * control the cursor just used for the rest of the film.
 */
function cutTheme(to: Theme, key: string) {
  if (document.documentElement.classList.contains("dark") === (to === "dark"))
    return
  document.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
  )
}

function getClock() {
  const clock = window.__showcaseClock
  if (!clock) throw new Error("The page has no showcase clock.")
  return clock
}

function startEncoder(file: string) {
  const encoder = spawn(
    "ffmpeg",
    [
      ...["-y", "-loglevel", "error"],
      ...["-f", "image2pipe", "-c:v", "png", "-framerate", String(FPS)],
      ...["-i", "-", "-vf", "format=yuv420p"],
      ...["-c:v", "libx264", "-preset", "slow", "-crf", "14"],
      ...["-movflags", "+faststart", file],
    ],
    { stdio: ["pipe", "inherit", "inherit"] }
  )
  const done = new Promise<void>((resolve, reject) => {
    encoder.on("error", (error) =>
      reject(new Error(`ffmpeg could not start: ${error.message}`))
    )
    encoder.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`))
    )
  })
  return { stdin: encoder.stdin, done }
}

function runFfmpeg(args: string[]) {
  const result = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...args])
  if (result.status !== 0) throw new Error(result.stderr.toString())
}

async function settle(page: Page) {
  // Loading runs on real time, the page's own timers on the clock: run the
  // clock until fonts and pictures are in and a second has passed on it.
  const deadline = Date.now() + 60_000
  while (true) {
    const isReady = await page.evaluate(
      () =>
        document.fonts.status === "loaded" &&
        [...document.images].every((image) => image.complete) &&
        getClock().now() >= 1000
    )
    if (isReady) return
    if (Date.now() > deadline) throw new Error("The page never settled.")
    await page.evaluate(() =>
      getClock().advanceTo(getClock().now() + 1000 / 60)
    )
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: [
    "--hide-scrollbars",
    "--force-color-profile=srgb",
    "--disable-lcd-text",
    // Chrome's scale must match the page's, or it replays the pointer at
    // scaled coordinates after layout changes and hover states drop out.
    `--force-device-scale-factor=${take.scale}`,
    `--window-size=${take.size.width},${take.size.height}`,
  ],
})
try {
  const page = await browser.newPage()
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(String(error)))
  await page.setViewport({ ...take.size, deviceScaleFactor: take.scale })
  await page.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: "light" },
  ])
  const origin = new URL(take.url).origin
  // A film runs on the page's own files only, so two runs match.
  await page.setRequestInterception(true)
  page.on("request", (request) => {
    const url = request.url()
    const isLocal =
      url.startsWith(origin) ||
      url.startsWith("data:") ||
      url.startsWith("blob:")
    if (isLocal) void request.continue()
    else void request.abort("blockedbyclient")
  })
  await page.evaluateOnNewDocument("window.__showcaseRecording = true")
  await page.evaluateOnNewDocument(clockScript)
  await page.evaluateOnNewDocument(getClock.toString())
  await page.goto(take.url, { waitUntil: "load" })
  await page.evaluate(installCursor, [...HIDDEN, ...take.hide])
  await settle(page)
  const start = await page.evaluate(() => getClock().now())

  const encoder = startEncoder(`${out}.mp4`)
  let now = 0
  let cursor = take.cursor ?? {
    x: take.size.width * 0.82,
    y: take.size.height * 0.14,
  }
  let isPressed = false
  await page.mouse.move(cursor.x, cursor.y)

  /** Captures the frames up to `end` with the cursor where `pointAt` puts it. */
  async function play(end: number, pointAt: (time: number) => Point) {
    for (const frame of getFramesBetween(now, end, FPS)) {
      const time = getFrameTime(frame, FPS)
      const point = pointAt(time)
      await page.evaluate(async (target) => {
        await getClock().advanceTo(target)
        await getClock().syncMedia()
      }, start + time)
      await page.mouse.move(point.x, point.y)
      await page.evaluate(drawCursor, point, isPressed)
      // Let what the pointer just changed settle on this frame's time.
      await page.evaluate(() => getClock().advanceTo(getClock().now()))
      const image = await page.screenshot({
        type: "png",
        optimizeForSpeed: true,
      })
      if (!encoder.stdin.write(image))
        await new Promise((resolve) => encoder.stdin.once("drain", resolve))
    }
    now = end
  }

  for (const action of expandSteps(take.steps)) {
    if (action.kind === "move") {
      const to = await page.evaluate(locate, action.target)
      const move = planMove(cursor, to, now, action.duration)
      await play(move.end, (time) => getCursorPoint(move, time))
      cursor = to
    } else if (action.kind === "rest") {
      const point = cursor
      await play(now + action.ms, () => point)
    } else if (action.kind === "down") {
      await page.mouse.down()
      isPressed = true
    } else if (action.kind === "up") {
      await page.mouse.up()
      isPressed = false
    } else if (action.kind === "key") {
      // The take's keys are Chrome's key names; puppeteer checks them.
      await page.keyboard.press(action.key as KeyInput)
    } else if (action.kind === "type") {
      const point = cursor
      for (const character of action.text) {
        await page.keyboard.type(character)
        await play(now + action.interval, () => point)
      }
    } else if (action.kind === "wheel") {
      await page.mouse.wheel({ deltaY: action.deltaY })
    } else {
      await page.evaluate(cutTheme, action.to, STAGE_THEME_KEY)
    }
  }
  encoder.stdin.end()
  await encoder.done
  if (errors.length) throw new Error(errors.join("\n"))

  const seconds = (now / 1000).toFixed(3)
  runFfmpeg([
    ...["-ss", (now / 3000).toFixed(3), "-i", `${out}.mp4`],
    ...["-frames:v", "1", "-q:v", "2", `${out}.cover.jpg`],
  ])
  runFfmpeg([
    ...["-i", `${out}.mp4`, "-vf"],
    `fps=12/${seconds},scale=480:-2,tile=4x3:padding=8:color=0x111111`,
    ...["-frames:v", "1", `${out}.sheet.png`],
  ])
  console.log(
    `${take.name}: ${format.name} ${format.width}×${format.height}, ${seconds} s → ${path.relative(process.cwd(), out)}.mp4`
  )
} finally {
  await browser.close()
}
