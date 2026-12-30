// The App Shell is one base with cards on it: the root alone paints what is
// under the sidebar, the titlebar, the status bar and the card's corners. A
// second layer in the same colour shows a line at those corners whenever the
// two change at different times. This drives the real shell with the real
// stylesheet and looks at every frame, so a transition added anywhere in it
// fails here. On the perf harness's bundler: no server needed.
//
// Run: bun registry/fabricator/__tests__/app-shell-frame.browser.mjs [name…]
//   --head       the style map as committed, for a before
//   --installed  the built registry items, as an app installs them
import { fileURLToPath } from "node:url"

import { bundleFixture, launchBrowser } from "./perf/harness.mjs"
import { buildStylesheet } from "./perf/stylesheet.mjs"

const isBaseline = process.argv.includes("--head")
const isInstalled = process.argv.includes("--installed")
const only = process.argv.slice(2).filter((word) => !word.startsWith("--"))
const MOD = process.platform === "darwin" ? "Meta" : "Control"

const script = await bundleFixture(
  fileURLToPath(
    new URL("app-shell-frame.browser.fixture.tsx", import.meta.url)
  ),
  { minify: false, installed: isInstalled }
)
const css = await buildStylesheet(script, { baseline: isBaseline })

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** What runs in the page: colours as painted, and one surface change. */
function installProbe() {
  const canvas = new OffscreenCanvas(1, 1)
  const context = canvas.getContext("2d", { willReadFrequently: true })
  const slot = (name) => document.querySelector(`[data-slot="${name}"]`)
  const paint = (element) => {
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = getComputedStyle(element).backgroundColor
    context.fillRect(0, 0, 1, 1)
    return [...context.getImageData(0, 0, 1, 1).data]
  }
  const setSurface = (hue, chroma) => {
    const { style } = document.documentElement
    style.setProperty("--surface-hue", String(hue))
    style.setProperty("--surface-chroma", String(chroma))
  }
  const eachFrame = (duration, read) =>
    new Promise((resolve) => {
      const start = performance.now()
      const rows = []
      const step = () => {
        rows.push(read(performance.now() - start))
        if (performance.now() - start < duration) requestAnimationFrame(step)
        else resolve(rows)
      }
      step()
    })
  window.probe = {
    slot,
    paint,
    setSurface,
    /** The parts whose background is animating, by data-slot. */
    fading: () => [
      ...new Set(
        document
          .getAnimations()
          .filter((animation) =>
            /^background/.test(animation.transitionProperty ?? "")
          )
          .map(({ effect }) => effect.target.dataset.slot ?? "unnamed")
      ),
    ],
    /** Holds every transition where it is at `time`. */
    hold: (time) => {
      for (const animation of document.getAnimations()) {
        if (!animation.transitionProperty) continue
        animation.pause()
        animation.currentTime = time
      }
    },
    /** Each frame's cover: the peek's alpha, and the page's width under it. */
    recordCover: () => {
      const inner = slot("sidebar-inner")
      const card = slot("sidebar-inset")
      window.cover = eachFrame(700, () => {
        const over = inner.getBoundingClientRect()
        const under = card.getBoundingClientRect()
        const width =
          Math.min(over.right, under.right) - Math.max(over.left, under.left, 0)
        return { alpha: paint(inner)[3], width: Math.max(0, width) }
      })
    },
  }
}

/** The colours of a screenshot at points, in CSS pixels. */
async function readPixels(page, points) {
  const image = await page.screenshot({ encoding: "base64" })
  return page.evaluate(
    async (image, points) => {
      const bytes = Uint8Array.from(atob(image), (char) => char.charCodeAt(0))
      const bitmap = await createImageBitmap(new Blob([bytes]))
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      const context = canvas.getContext("2d")
      context.drawImage(bitmap, 0, 0)
      return points.map(([x, y]) => [
        ...context.getImageData(Math.round(x), Math.round(y), 1, 1).data,
      ])
    },
    image,
    points
  )
}

const isSameColour = (a, b) =>
  a.every((channel, index) => Math.abs(channel - b[index]) <= 1)

async function show(page, scene, mode = "dark") {
  await page.evaluate(
    (scene, mode) => {
      document.documentElement.classList.toggle("dark", mode === "dark")
      window.probe.setSurface(0, 0)
      window.show(scene)
    },
    scene,
    mode
  )
  await page.waitForSelector(
    `[data-slot="${scene.collapsible === "none" ? "sidebar" : "sidebar-inner"}"]`
  )
  await wait(400)
}

const press = async (page) => {
  await page.keyboard.down(MOD)
  await page.keyboard.press("b")
  await page.keyboard.up(MOD)
}

/** Changes the surface colour halfway through any transition it starts. */
const changeSurface = (page) =>
  page.evaluate(() => {
    window.probe.setSurface(264, 0.045)
    void document.body.offsetWidth
    const fading = window.probe.fading()
    window.probe.hold(80)
    return fading
  })

/** The base on each side of the sidebar's edge, over and under the card. */
async function checkCorners(page, check) {
  const [top, bottom] = await page.evaluate(() => {
    const card = window.probe.slot("sidebar-inset").getBoundingClientRect()
    return [card.top - 4, card.bottom + 4].map((y) => [
      [card.left - 3, y],
      [card.left + 40, y],
    ])
  })
  const [overSidebar, overCard, underSidebar, underCard] = await readPixels(
    page,
    [...top, ...bottom]
  )
  check(isSameColour(overSidebar, overCard), `top ${overSidebar} | ${overCard}`)
  check(
    isSameColour(underSidebar, underCard),
    `bottom ${underSidebar} | ${underCard}`
  )
}

const tests = {}
for (const isGlass of [false, true]) {
  const kind = isGlass ? "glass" : "solid"
  for (const mode of ["dark", "light"])
    tests[`${kind}, ${mode}: a surface change draws no line`] = async (
      page,
      check
    ) => {
      await show(page, { name: "shell", isGlass }, mode)
      const fading = await changeSurface(page)
      check(fading.length === 0, `fading: ${fading}`)
      await checkCorners(page, check)
    }

  tests[`${kind}: only the root paints the base`] = async (page, check) => {
    await show(page, { name: "shell", isGlass, hasTitlebar: true })
    const read = (names) =>
      page.evaluate(
        (names) =>
          names.map((name) => window.probe.paint(window.probe.slot(name))[3]),
        names
      )
    const parts = [
      "sidebar-inner",
      "app-shell-titlebar",
      "app-shell-status-bar",
    ]
    const alphas = await read(["app-shell", ...parts])
    check(alphas[0] > 0, `the root is see-through: ${alphas}`)
    check(
      alphas.slice(1).every((alpha) => alpha === 0),
      `${parts}: ${alphas.slice(1)}`
    )
    // Source keeps this sidebar's bg-sidebar utility above the style map; an
    // installed shell's own rule wins.
    if (!isInstalled) return
    await show(page, { name: "shell", isGlass, collapsible: "none" })
    const [fixed] = await read(["sidebar"])
    check(fixed === 0, `a sidebar that can't collapse: ${fixed}`)
  }

  tests[`${kind}: the page never shows through a peek`] = async (
    page,
    check
  ) => {
    await show(page, { name: "shell", isGlass, isCollapsed: true })
    const cover = async (name, act) => {
      await page.evaluate(() => window.probe.recordCover())
      await act()
      const rows = await page.evaluate(() => window.cover)
      const open = rows.filter(({ alpha, width }) => alpha < 250 && width > 12)
      check(
        open.length === 0,
        `${name}: ${open.length} of ${rows.length} frames, ${JSON.stringify(open[0])}`
      )
      check(
        rows.some(({ width }) => width > 12),
        `${name}: the card was never over the page`
      )
    }
    const peek = () =>
      page.evaluate(() => window.probe.slot("sidebar-peek-strip").click())
    const readState = () =>
      page.evaluate(() => {
        const { state, peeking } = window.probe.slot("sidebar").dataset
        return `${state}${peeking === undefined ? "" : " peeking"}`
      })
    await cover("in", peek)
    check((await readState()) === "collapsed peeking", await readState())
    await cover("pin", () => press(page))
    check((await readState()) === "expanded", await readState())
    const pinned = await page.evaluate(
      () => window.probe.paint(window.probe.slot("sidebar-inner"))[3]
    )
    check(pinned === 0, `pinned, it still paints: ${pinned}`)
    await press(page)
    await wait(500)
    await peek()
    await wait(500)
    await page.mouse.move(120, 300)
    await wait(100)
    await cover("out", () => page.mouse.move(700, 300, { steps: 4 }))
    check((await readState()) === "collapsed", await readState())
  }
}

for (const kind of ["the Off speed", "Reduce Motion"])
  tests[`${kind}: a pinned peek joins the base at once`] = async (
    page,
    check
  ) => {
    if (kind === "Reduce Motion")
      await page.emulateMediaFeatures([
        { name: "prefers-reduced-motion", value: "reduce" },
      ])
    else
      await page.evaluate(() => {
        document.documentElement.dataset.motion = "off"
      })
    await show(page, { name: "shell", isCollapsed: true })
    await page.evaluate(() => window.probe.slot("sidebar-peek-strip").click())
    await wait(200)
    await press(page)
    await wait(50)
    const alpha = await page.evaluate(
      () => window.probe.paint(window.probe.slot("sidebar-inner"))[3]
    )
    check(alpha === 0, `50ms after pinning: ${alpha}`)
  }

tests[
  "a sidebar outside a shell keeps its surface, and changes with the page"
] = async (page, check) => {
  await show(page, { name: "standalone" })
  const read = () =>
    page.evaluate(() => window.probe.paint(window.probe.slot("sidebar-inner")))
  const rest = await read()
  check(rest[3] === 255, `see-through: ${rest}`)
  const fading = await changeSurface(page)
  check(fading.length === 0, `fading: ${fading}`)
  const changed = await read()
  check(!isSameColour(rest, changed), `didn't change: ${changed}`)
}

tests["a sidebar inside the page keeps its surface"] = async (page, check) => {
  await show(page, { name: "shell", hasNested: true })
  const alphas = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll('[data-slot="sidebar-inner"]'),
      (inner) => window.probe.paint(inner)[3]
    )
  )
  check(alphas.join() === "0,255", `the shell's, then the page's: ${alphas}`)
}

let failures = 0
const queue = Object.entries(tests).filter(
  ([name]) => only.length === 0 || only.some((word) => name.includes(word))
)
const work = async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, run] = next
    const browser = await launchBrowser()
    const wrong = []
    try {
      const page = await browser.newPage()
      page.setDefaultTimeout(8000)
      page.on("pageerror", (error) => wrong.push(String(error.stack ?? error)))
      await page.setViewport({ width: 1280, height: 720 })
      await page.setContent(
        `<!doctype html><html class="style-fabricator"><head><style>${css}</style></head><body><div id="root"></div></body></html>`
      )
      // The page has no origin, so it has no cookie jar to remember a sidebar in.
      await page.evaluate(() => {
        Object.defineProperty(document, "cookie", { get: () => "", set() {} })
        window.process ??= { env: {}, browser: true }
      })
      await page.evaluate(installProbe)
      await page.addScriptTag({ content: script })
      await run(page, (isRight, message) => {
        if (!isRight) wrong.push(message)
      })
    } catch (error) {
      wrong.push(String(error.message ?? error).split("\n")[0])
    } finally {
      await browser.close()
    }
    failures += wrong.length > 0 ? 1 : 0
    console.log(wrong.length === 0 ? `ok    ${name}` : `FAIL  ${name}`)
    for (const message of wrong) console.log(`      ${message.slice(0, 400)}`)
  }
}
await Promise.all(Array.from({ length: 3 }, work))
console.log(failures === 0 ? "All passed." : `${failures} failed.`)
process.exit(failures === 0 ? 0 : 1)
