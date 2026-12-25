/**
 * bun run --cwd packages/icons audit:animated: opens every animated icon in
 * Chrome and checks what only a browser can show. Run it after drawing or
 * motion changes.
 *
 *   - at rest it draws the static icon, in each weight
 *   - frame by frame on a virtual clock, its story moves it, no ink reaches
 *     more than 2 units past the icon's box or past a clip, and no stroke is
 *     drawn so short that its round cap leaves a dot
 *   - it comes back to rest after its story, after real hover and after
 *     stopping
 *   - reduced motion and data-motion="off" keep it still
 *   - nothing logs an error
 *
 * It also records filmstrips, one row per weight, of the hero icons or of
 * `--film name,name,…`, into .tmp-audit/films/ (gitignored) for a person to
 * review. `--film-only` records them without the checks. Set CHROME_PATH if
 * Chrome isn't in the default macOS place, and AUDIT_OUTPUT to write
 * somewhere other than .tmp-audit/.
 */
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { heroes } from "@fabricator-ui/icons-core"
import puppeteer, { type Page } from "puppeteer-core"
import sharp from "sharp"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const DEFAULT_OUTPUT = path.join(root, ".tmp-audit")
const output = path.resolve(process.env.AUDIT_OUTPUT ?? DEFAULT_OUTPUT)
const CELL = 64
const COLUMNS = 24
/** Share of a cell's inked pixels that may differ before it counts as different. */
const SAME_DRAWING = 0.02
const RETURNED_TO_REST = 0.1
/** Icon units ink may reach past the 24-unit box while playing. */
const MAX_OUTSIDE = 2
const FRAME = 1000 / 60
/** Frames measured after start: every story ends by 1.25 s. */
const STORY_FRAMES = 84
const FILM = { size: 36, scale: 1.5, every: 4, frames: 21, perSheet: 6 }

const args = process.argv.slice(2)
const filmArgument = args.includes("--film")
  ? args[args.indexOf("--film") + 1]
  : undefined
const filmNames = filmArgument?.split(",") ?? Object.keys(heroes)
const isFilmOnly = args.includes("--film-only")

const wait = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

type Clock = { now(): number; advanceTo(time: number): Promise<void> }
type WithClock = { __showcaseClock: Clock }

// Only ever clear a folder this audit made.
const MARKER = path.join(output, ".audit-animated")
if (
  output !== DEFAULT_OUTPUT &&
  fs.existsSync(output) &&
  fs.readdirSync(output).length > 0 &&
  !fs.existsSync(MARKER)
) {
  console.error(
    `${output} holds files the audit didn't write; pick an empty folder`
  )
  process.exit(1)
}
fs.rmSync(output, { recursive: true, force: true })
fs.mkdirSync(output, { recursive: true })
fs.writeFileSync(MARKER, "")
execFileSync(
  process.execPath,
  [
    "build",
    path.join(root, "scripts/audit-animated-page.tsx"),
    "--outdir",
    output,
    "--target",
    "browser",
    "--define",
    'process.env.NODE_ENV="production"',
  ],
  { cwd: root, stdio: "pipe" }
)
fs.writeFileSync(
  path.join(output, "index.html"),
  '<!doctype html><html><body style="margin:0;background:#fff"><div id="root"></div><script type="module" src="./audit-animated-page.js"></script></body></html>'
)
// The showcase skill's clock: timers, frames and Web Animations follow a
// clock the script moves, so frame N is the same on every run.
execFileSync(
  process.execPath,
  [
    "build",
    path.resolve(root, "../../skills/showcase/scripts/clock.ts"),
    "--outfile",
    path.join(output, "clock.js"),
    "--format",
    "iife",
    "--target",
    "browser",
  ],
  { cwd: root, stdio: "pipe" }
)
const clockScript = fs.readFileSync(path.join(output, "clock.js"), "utf8")

const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME_PATH ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--allow-file-access-from-files", "--hide-scrollbars"],
})
const problems: string[] = []

type Options = {
  reduced?: boolean
  weight?: string
  loop?: string
  names?: string[]
  size?: number
  scale?: number
  isClocked?: boolean
}

async function open(
  mode: string,
  {
    reduced = false,
    weight = "outline",
    loop = "",
    names,
    size,
    scale = 1,
    isClocked = false,
  }: Options = {}
) {
  const page = await browser.newPage()
  await page.setViewport({
    width: 1536,
    height: 1400,
    deviceScaleFactor: scale,
  })
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warn")
      problems.push(`[${mode}] logged: ${message.text().slice(0, 200)}`)
  })
  page.on("pageerror", (error) =>
    problems.push(`[${mode}] threw: ${String(error).slice(0, 200)}`)
  )
  if (reduced) {
    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
    ])
  }
  if (isClocked) {
    await page.evaluateOnNewDocument("window.__showcaseRecording = true")
    await page.evaluateOnNewDocument(clockScript)
  }
  const query = new URLSearchParams({ mode, weight, loop })
  if (names) query.set("names", names.join(","))
  if (size) query.set("size", String(size))
  await page.goto(`file://${output}/index.html?${query}`)
  // Polling with the page's own timers would wait on the clock.
  for (let tries = 0; ; tries++) {
    if (await page.evaluate(() => window.audit !== undefined)) break
    if (tries > 400) throw new Error(`${mode}: the page never loaded`)
    await wait(25)
  }
  if (isClocked) await advance(page, 1000)
  else await wait(400)
  return page
}

function advance(page: Page, milliseconds: number) {
  return page.evaluate((step) => {
    const clock = (window as unknown as WithClock).__showcaseClock
    return clock.advanceTo(clock.now() + step)
  }, milliseconds)
}

type Shot = { pixels: Buffer; width: number }

async function shoot(page: Page, file?: string): Promise<Shot> {
  const png = Buffer.from(await page.screenshot({ fullPage: true }))
  if (file) fs.writeFileSync(path.join(output, file), png)
  const { data, info } = await sharp(png)
    .flatten({ background: "#fff" })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { pixels: data, width: info.width }
}

function difference(a: Shot, b: Shot, index: number) {
  const left = (index % COLUMNS) * CELL
  const top = Math.floor(index / COLUMNS) * CELL
  let inked = 0
  let different = 0
  for (let y = top; y < top + CELL; y++) {
    for (let x = left; x < left + CELL; x++) {
      const first = a.pixels[y * a.width + x] ?? 255
      const second = b.pixels[y * b.width + x] ?? 255
      if (first < 128 || second < 128) inked++
      if (Math.abs(first - second) > 96) different++
    }
  }
  return inked === 0 ? 0 : different / inked
}

async function auditWeight(weight: string) {
  const staticPage = await open("outline", { weight })
  const staticDrawing = await shoot(staticPage, `${weight}.png`)
  await staticPage.close()

  const page = await open("controlled", { weight, isClocked: true })
  const names = await page.evaluate(() => window.audit.names)
  const rest = await shoot(page, `${weight}-rest.png`)
  const result = await page.evaluate(
    async (frames, step) => {
      const clock = (window as unknown as WithClock).__showcaseClock
      const atRest = window.audit.measure()
      const outside = atRest.map(() => 0)
      const stray = atRest.map(() => false)
      const moved = atRest.map(() => false)
      window.audit.start()
      for (let frame = 0; frame < frames; frame++) {
        await clock.advanceTo(clock.now() + step)
        window.audit.measure().forEach((measure, index) => {
          outside[index] = Math.max(outside[index]!, measure.outside)
          if (measure.stray) stray[index] = true
          if (measure.pose !== atRest[index]!.pose) moved[index] = true
        })
      }
      // Hold rigs spring home when a ref's story ends; springs settle.
      await clock.advanceTo(clock.now() + 1500)
      return { outside, stray, moved }
    },
    STORY_FRAMES,
    FRAME
  )
  const finished = await shoot(page, `${weight}-after-play.png`)
  await page.close()

  names.forEach((name, index) => {
    const drift = difference(rest, staticDrawing, index)
    if (drift > SAME_DRAWING)
      problems.push(
        `${weight} ${name}: differs from the static drawing by ${drift.toFixed(3)}`
      )
    if (!result.moved[index])
      problems.push(`${weight} ${name}: the ref handle shows no movement`)
    if (result.outside[index]! > MAX_OUTSIDE)
      problems.push(
        `${weight} ${name}: reaches ${result.outside[index]!.toFixed(2)} units past the box`
      )
    if (result.stray[index])
      problems.push(`${weight} ${name}: a stroke drawn to nothing shows a dot`)
    if (difference(finished, rest, index) > RETURNED_TO_REST)
      problems.push(`${weight} ${name}: doesn't return to rest after playing`)
  })
  return { names, rest }
}

/** Each film frame cut into cells, a row per icon and weight, a column per frame. */
async function recordFilms(names: string[]) {
  const directory = path.join(output, "films")
  fs.mkdirSync(directory, { recursive: true })
  const page = await open("film", {
    names,
    size: FILM.size,
    scale: FILM.scale,
    isClocked: true,
  })
  const cell = Math.round(FILM.size * 1.5 * FILM.scale)
  const frames: { data: Buffer; width: number }[] = []
  await page.evaluate(() => window.audit.start())
  const clip = {
    x: 0,
    y: 0,
    width: FILM.size * 1.5 * 3,
    height: FILM.size * 1.5 * names.length,
  }
  for (let index = 0; index < FILM.frames; index++) {
    const png = Buffer.from(
      await page.screenshot({ clip, captureBeyondViewport: true })
    )
    const { data, info } = await sharp(png)
      .flatten({ background: "#fff" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    frames.push({ data, width: info.width })
    await advance(page, FRAME * FILM.every)
  }
  await page.close()

  const label = 150
  const weights = ["outline", "fill", "duotone"]
  for (let first = 0; first < names.length; first += FILM.perSheet) {
    const group = names.slice(first, first + FILM.perSheet)
    const rows = group.length * weights.length
    const width = label + FILM.frames * cell
    const height = rows * cell
    const sheet = Buffer.alloc(width * height * 3, 255)
    group.forEach((_, groupIndex) => {
      weights.forEach((_, weightIndex) => {
        const row = groupIndex * weights.length + weightIndex
        const sourceTop = (first + groupIndex) * cell
        const sourceLeft = weightIndex * cell
        frames.forEach((frame, column) => {
          for (let y = 0; y < cell; y++) {
            const from = ((sourceTop + y) * frame.width + sourceLeft) * 3
            const to = ((row * cell + y) * width + label + column * cell) * 3
            frame.data.copy(sheet, to, from, from + cell * 3)
          }
        })
      })
    })
    const text = group
      .flatMap((name, groupIndex) =>
        weights.map(
          (weight, weightIndex) =>
            `<text x="8" y="${(groupIndex * weights.length + weightIndex) * cell + cell / 2 + 5}" font-family="Helvetica" font-size="15" fill="${weightIndex === 0 ? "#000" : "#888"}">${weightIndex === 0 ? name : weight}</text>`
        )
      )
      .join("")
    const lines = Array.from(
      { length: group.length - 1 },
      (_, index) =>
        `<rect x="0" y="${(index + 1) * weights.length * cell - 1}" width="${width}" height="2" fill="#d33"/>`
    ).join("")
    await sharp(sheet, { raw: { width, height, channels: 3 } })
      .composite([
        {
          input: Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${text}${lines}</svg>`
          ),
          left: 0,
          top: 0,
        },
      ])
      .png()
      .toFile(
        path.join(
          directory,
          `${String(first / FILM.perSheet + 1).padStart(2, "0")}-${group[0]}.png`
        )
      )
  }
  return directory
}

let checked = 0
const hoverSamples = [
  "archive",
  "arrow-left",
  "arrow-right",
  "arrow-up-right",
  "bell",
  "bookmark",
  "calendar-check-2",
  "check",
  "circle-arrow-right",
  "download",
  "folder-plus",
  "heart",
  "lock",
  "pencil",
  "panel-left",
  "panel-right",
  "refresh-cw",
  "send",
  "settings",
  "sidebar-toggle",
  "toggle-right",
  "trash",
  "view",
]

if (!isFilmOnly) {
  const { names, rest } = await auditWeight("outline")
  await auditWeight("fill")
  await auditWeight("duotone")
  checked = names.length

  // Real hover, from a corner of the box, where no shape is painted.
  const hover = await open("hover")
  for (const name of hoverSamples) {
    const box = await hover.evaluate((each) => {
      const icon = document.querySelector(`[data-name="${each}"] svg`)
      if (!icon) throw new Error(`Missing hover sample: ${each}`)
      icon.scrollIntoView({ block: "center" })
      const { x, y } = icon.getBoundingClientRect()
      return { x, y }
    }, name)
    await hover.mouse.move(1530, 1395)
    await hover.evaluate((each) => window.audit.watch(each), name)
    await hover.mouse.move(box.x + 1.5, box.y + 1.5)
    await wait(120)
    const early = await hover.evaluate(() => window.audit.activity())
    await wait(250)
    const late = await hover.evaluate(() => window.audit.activity())
    if (early + late === 0) problems.push(`${name}: hover does nothing`)
  }
  await hover.mouse.move(1530, 1395)
  await wait(2500)
  const afterHover = await shoot(hover, "after-hover.png")
  await hover.close()
  names.forEach((name, index) => {
    if (difference(afterHover, rest, index) > RETURNED_TO_REST)
      problems.push(`${name}: doesn't return to rest after hover`)
  })

  for (const [label, reduced] of [
    ["reduced motion", true],
    ['data-motion="off"', false],
  ] as const) {
    const page = await open("controlled", { reduced })
    await page.evaluate((isReduced) => {
      if (!isReduced) document.documentElement.dataset.motion = "off"
      window.audit.watch()
      window.audit.start()
    }, reduced)
    await wait(900)
    const activity = await page.evaluate(() => window.audit.activity())
    if (activity > 0)
      problems.push(`${label}: icons still animate (${activity})`)
    await page.close()
  }

  const samples = [
    "arrow-up-right",
    "arrow-down-left",
    "circle-check",
    "download",
    "lock",
    "mail",
    "settings",
    "panel-left",
    "panel-right",
    "sidebar-toggle",
  ]
  for (const weight of ["outline", "fill", "duotone"]) {
    const page = await open("samples", {
      weight,
      loop: "arrow-up-right",
      names: samples,
    })
    const original = await shoot(page)
    const result = await page.evaluate(async () => {
      function position(name: string) {
        const matrix = document
          .querySelector<SVGGraphicsElement>(`[data-name="${name}"] svg path`)
          ?.getCTM()
        return { x: matrix?.e ?? 0, y: matrix?.f ?? 0 }
      }
      const first = position("arrow-up-right")
      const second = position("arrow-down-left")
      const diagonal = { forward: false, reverse: false, loop: false }
      window.audit.start(
        window.audit.names.filter((name) => !/^(panel|sidebar)/.test(name))
      )
      const began = performance.now()
      do {
        await new Promise(requestAnimationFrame)
        const up = position("arrow-up-right")
        const down = position("arrow-down-left")
        if (up.x - first.x > 1 && up.y - first.y < -1) {
          diagonal.forward = true
          if (performance.now() - began > 900) diagonal.loop = true
        }
        if (down.x - second.x < -1 && down.y - second.y > 1)
          diagonal.reverse = true
      } while (performance.now() - began < 1500)
      window.audit.stop(["arrow-up-right"])

      function getDivider(name: string) {
        return document
          .querySelector(`[data-name="${name}"] svg g[transform]`)
          ?.getAttribute("transform")
      }
      const panel = { moved: false, open: false, closed: false }
      window.audit.setPanelOpen(true)
      const openedAt = performance.now()
      do {
        await new Promise(requestAnimationFrame)
        const left = getDivider("panel-left")
        const right = getDivider("panel-right")
        if (left && left !== "translate(3.6 0)") panel.moved = true
        if (left === "translate(3.6 0)" && right === "translate(-3.6 0)")
          panel.open = true
      } while (performance.now() - openedAt < 470)
      window.audit.setPanelOpen(false)
      const closedAt = performance.now()
      do {
        await new Promise(requestAnimationFrame)
      } while (performance.now() - closedAt < 390)
      panel.closed = !getDivider("panel-left") && !getDivider("panel-right")
      return { ...diagonal, ...panel }
    })
    for (const [check, passed] of Object.entries(result)) {
      if (!passed) problems.push(`${weight}: ${check} motion check failed`)
    }
    await wait(800)
    const restored = await shoot(page)
    samples.forEach((name, index) => {
      if (difference(original, restored, index) > RETURNED_TO_REST)
        problems.push(
          `${weight} ${name}: doesn't return to rest after stopping or closing`
        )
    })
    await page.close()
  }
}

const films = await recordFilms(filmNames)
await browser.close()

const unique = [...new Set(problems)]
for (const problem of unique) console.error(`✗ ${problem}`)
if (!isFilmOnly)
  console.log(
    `${checked} animated icons in three weights, ${hoverSamples.length} actual hover checks, ${unique.length} problems.`
  )
console.log(
  `Filmstrips of ${filmNames.length} icons: ${path.relative(process.cwd(), films)}`
)
if (unique.length > 0) process.exit(1)
