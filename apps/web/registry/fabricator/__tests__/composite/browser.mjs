// The page and the hands scenarios.browser.mjs works with: real Composite source
// in headless Chrome, driven with real input events, without the docs site. Or
// the built React package, with the classes and stylesheets an app installs.
import { strict as assert } from "node:assert"
import { existsSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import tailwind from "@tailwindcss/postcss"
import postcss from "postcss"

import { bundleFixture, launchBrowser } from "../perf/harness.mjs"
import { buildStylesheet } from "../perf/stylesheet.mjs"

const here = fileURLToPath(new URL(".", import.meta.url))
const web = path.join(here, "../../../..")
const dist = path.join(web, "../../packages/react/dist")

/** The scenes over the built package, and the CSS its files import. */
async function bundlePackaged(fixture, { server = false } = {}) {
  const { outputs } = await Bun.build({
    entrypoints: [path.join(here, fixture)],
    target: server ? "bun" : "browser",
    format: server ? "esm" : "iife",
    define: { "process.env.NODE_ENV": '"development"' },
    plugins: [
      {
        name: "package",
        setup(build) {
          const registry = /^@\/registry\/bases\/__base__\//
          build.onResolve({ filter: registry }, (args) => ({
            path: path.join(dist, args.path.replace(registry, "") + ".js"),
          }))
          // One React for the scenes and the package, as in an app.
          build.onResolve({ filter: /^react(-dom)?(\/|$)/ }, (args) => ({
            path: Bun.resolveSync(args.path, web),
          }))
        },
      },
    ],
  })
  const read = (type) =>
    outputs.find((file) => file.path.endsWith(type))?.text() ?? ""
  return { script: await read(".js"), css: await read(".css") }
}

/** An app's stylesheet: its own Tailwind with the package's theme, then the package's CSS. */
async function buildAppStylesheet({ script, css }) {
  const bundle = path.join(mkdtempSync(path.join(tmpdir(), "app-")), "app.js")
  writeFileSync(bundle, script)
  const { css: own } = await postcss([tailwind({ optimize: false })]).process(
    `@import "tailwindcss" source(none);
@import "${path.join(dist, "tailwind.css")}";
@source "${bundle}";`,
    { from: path.join(web, "app/composite-app.css") }
  )
  return own + css
}

/** The scenes as a script for the page, their styles and their server HTML. */
export async function buildScenes({ isPackaged = false } = {}) {
  if (isPackaged && !existsSync(dist))
    throw new Error("Run `bun run --cwd apps/web react:build` first.")
  const [page, server] = await Promise.all(
    isPackaged
      ? [
          bundlePackaged("fixture.tsx"),
          bundlePackaged("server.tsx", { server: true }),
        ]
      : [
          bundleFixture(path.join(here, "fixture.tsx"), {
            development: true,
          }).then((script) => ({ script })),
          bundleFixture(path.join(here, "server.tsx"), {
            development: true,
            server: true,
          }).then((script) => ({ script })),
        ]
  )
  const file = path.join(
    mkdtempSync(path.join(tmpdir(), "composite-")),
    "server.mjs"
  )
  writeFileSync(file, server.script)
  const [css, { renderScene }] = await Promise.all([
    isPackaged ? buildAppStylesheet(page) : buildStylesheet(page.script),
    import(file),
  ])
  return { script: page.script, css, renderScene }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Runs in the page: the control with this name, seen or only heard. */
function findByLabel(name) {
  const label = [
    ...document.querySelectorAll("[data-slot=composite-field-label]"),
  ].find(({ textContent }) => textContent === name)
  return label
    ? (label.control ??
        document.querySelector(`[aria-labelledby="${label.id}"]`))
    : document.querySelector(`[aria-label="${name}"]`)
}

/** A browser of its own per worker: a hidden tab draws no frames. */
export async function openPage({ script, css }) {
  const browser = await launchBrowser()
  const page = await browser.newPage()
  const errors = []
  page.on("pageerror", (error) => errors.push(String(error.stack ?? error)))
  page.on("console", (message) => {
    const type = message.type()
    if (type === "error" || type === "warn") errors.push(message.text())
  })
  await page.setViewport({ width: 1000, height: 800 })
  await page.setContent(
    `<!doctype html><html class="style-fabricator"><head><style>${css}</style></head><body style="background:var(--background);color:var(--foreground)"></body></html>`
  )
  await page.evaluate(() => {
    window.process ??= { env: {}, browser: true }
  })
  await page.addScriptTag({ content: script })
  const client = await page.createCDPSession()
  // For good: turned on with each pick, it would race the press that opens one.
  await client.send("Page.enable")
  await client.send("Page.setInterceptFileChooserDialog", { enabled: true })
  const { mouse, keyboard, touchscreen } = page

  /** Waits for the frame a gesture draws in, and for what follows it. */
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    )

  /** Polls until the page agrees, so a loaded machine only takes longer. */
  async function until(check, ...args) {
    const start = Date.now()
    // A plain answer: an element wouldn't survive the trip.
    const answer = `(...args) => Boolean((${check})(...args))`
    for (;;) {
      if (await page.evaluate(`(${answer})(...${JSON.stringify(args)})`)) return
      if (Date.now() - start > 8000)
        throw new Error("Gave up waiting for " + check + " " + args.join(", "))
      await wait(30)
    }
  }

  /**
   * Reads something from the first part that matches. A selector may end in
   * `::text=Save`, for the one that starts with that text, or be
   * `::label=Name`, for the control with that name.
   */
  async function get(selector, read, ...args) {
    const [css, by, words = ""] = selector.split(/::(text|label)=/)
    try {
      return await page.evaluate(`((css, by, words, args) => {
        const node = by === "label"
          ? (${findByLabel})(words)
          : [...document.querySelectorAll(css)].find(
              ({ textContent }) => textContent.trim().startsWith(words)
            )
        if (!node) throw new Error("not on the page")
        return (${read})(node, ...args)
      })(${JSON.stringify([css, by ?? "", words, args]).slice(1, -1)})`)
    } catch (error) {
      throw new Error(`${selector}: ${error.message}`, { cause: error })
    }
  }

  /**
   * Where a part is in the viewport, once it holds still: people don't aim at
   * a row that glides either. `at` is a share of its size.
   */
  async function place(selector, at = { x: 0.5, y: 0.5 }) {
    const read = () =>
      get(selector, (node) => {
        const { x, y, width, height } = node.getBoundingClientRect()
        return { x, y, width, height }
      })
    let box = await read()
    for (let tries = 0; tries < 60; tries++) {
      const before = JSON.stringify(box)
      await settle()
      box = await read()
      if (JSON.stringify(box) === before) break
    }
    return {
      ...box,
      point: { x: box.x + box.width * at.x, y: box.y + box.height * at.y },
    }
  }

  async function moveTo(point, steps = 4) {
    const from = tools.pointer
    for (let step = 1; step <= steps; step++) {
      await mouse.move(
        from.x + ((point.x - from.x) * step) / steps,
        from.y + ((point.y - from.y) * step) / steps
      )
      await settle()
    }
    tools.pointer = point
  }

  /** Puts the pointer on a part, scrolling to one that is out of view. */
  async function aim(selector, at) {
    let { point } = await place(selector, at)
    const { width, height } = page.viewport()
    if (point.x < 0 || point.x > width || point.y < 0 || point.y > height) {
      await get(selector, (node) => {
        node.scrollIntoView({ block: "center" })
      })
      ;({ point } = await place(selector, at))
    }
    tools.pointer = point
    return point
  }

  /** Presses a part and leaves the button down. */
  async function press(selector, at) {
    const point = await aim(selector, at)
    await mouse.move(point.x, point.y)
    await mouse.down()
    await settle()
  }

  async function release() {
    await mouse.up()
    await settle()
  }

  const tools = {
    page,
    client,
    mouse,
    keyboard,
    touchscreen,
    errors,
    pointer: { x: 0, y: 0 },
    settle,
    until,
    wait,
    get,
    place,
    moveTo,
    press,
    release,
    close: () => browser.close(),

    async show(scene, html) {
      errors.length = 0
      await mouse.move(1, 790)
      tools.pointer = { x: 1, y: 790 }
      await page.evaluate(
        (name, markup) => {
          window.scrollTo(0, 0)
          window.showScene(name, markup)
        },
        scene,
        html
      )
      await settle()
    },

    /** Presses a part, moves by a distance or to another part, and lets go. */
    async drag(selector, target, { at, to, steps } = {}) {
      await press(selector, at)
      const from = tools.pointer
      const point =
        typeof target === "string"
          ? (await place(target, to)).point
          : { x: from.x + (target.x ?? 0), y: from.y + (target.y ?? 0) }
      await moveTo(point, steps)
      await release()
    },

    async click(selector, options) {
      const point = await aim(selector)
      await mouse.click(point.x, point.y, options)
      await settle()
    },

    async key(...names) {
      for (const name of names) {
        const parts = name.split("+")
        const last = parts.pop()
        for (const part of parts) await keyboard.down(part)
        await keyboard.press(last)
        for (const part of parts.reverse()) await keyboard.up(part)
        await settle()
      }
    },

    async type(text) {
      await keyboard.type(text)
      await settle()
    },

    async focus(selector) {
      await get(selector, (node) => node.focus())
      await settle()
    },

    act: async (name, value) => {
      await page.evaluate((act, next) => window.__act[act](next), name, value)
      await settle()
    },

    /** What the scene reported, or only the entries with this name. */
    async log(name) {
      const entries = await page.evaluate(() =>
        window.__log.map((entry) =>
          entry.map((value) => (value === undefined ? null : value))
        )
      )
      return name === undefined
        ? entries
        : entries.filter(([own]) => own === name).map(([, ...values]) => values)
    },
    clearLog: () =>
      page.evaluate(() => {
        window.__log.length = 0
      }),

    count: (selector) => page.$$eval(selector, (nodes) => nodes.length),
    text: (selector) => get(selector, (node) => node.textContent.trim()),
    attribute: (selector, name) =>
      get(selector, (node, key) => node.getAttribute(key), name),
    texts: (selector) =>
      page.$$eval(selector, (nodes) =>
        nodes.map((node) => node.textContent.trim())
      ),
    /** The focused part by whatever names it best. */
    focused: () =>
      page.evaluate(() => {
        const node = document.activeElement
        if (!node || node === document.body) return null
        const label = document.querySelector(
          `[data-slot=composite-field-label][for="${node.id}"]`
        )
        return (
          node.getAttribute("aria-label") ||
          label?.textContent ||
          node.dataset.compositeId ||
          node.id ||
          node.textContent.trim()
        )
      }),
    /** The last words for screen readers, which arrive a moment later. */
    async heard(expected) {
      await until(
        (text) =>
          [
            ...document.querySelectorAll("[data-slot=composite-announcer] p"),
          ].some((line) => line.textContent === text),
        expected
      ).catch(async () => {
        const said = await page.$$eval(
          "[data-slot=composite-announcer]",
          (nodes) => nodes.map((node) => node.textContent)
        )
        assert.fail(`Expected to hear "${expected}", heard ${said}`)
      })
    },
    /** Marks an element, to find out later whether it is still the same one. */
    mark: (selector) =>
      get(selector, (node) => {
        node.__isMarked = true
      }),
    isMarked: (selector) => get(selector, (node) => node.__isMarked === true),

    /** Draws the page for a reader's own settings, such as a contrast theme. */
    async setMedia(features) {
      await client.send("Emulation.setEmulatedMedia", {
        features: Object.entries(features).map(([name, value]) => ({
          name,
          value,
        })),
      })
      await settle()
    },
    /** A device whose pointer is a finger, or one with a mouse again. */
    async setTouch(enabled) {
      await client.send("Emulation.setTouchEmulationEnabled", { enabled })
      await settle()
    },
    style: (selector, name) =>
      get(selector, (node, key) => getComputedStyle(node)[key], name),

    async touch(points) {
      const [first, ...rest] = points
      await touchscreen.touchStart(first.x, first.y)
      await settle()
      for (const { x, y, after = 0 } of rest) {
        if (after) await wait(after)
        await touchscreen.touchMove(x, y)
        await settle()
      }
    },
    /** Picks files in the browser's own dialog, which `open` asks for. */
    async pick(open, files) {
      const dialog = new Promise((resolve, reject) => {
        client.once("Page.fileChooserOpened", resolve)
        setTimeout(() => reject(new Error("No file dialog opened")), 8000)
      })
      await open()
      const { backendNodeId } = await dialog
      await client.send("DOM.setFileInputFiles", { files, backendNodeId })
      await settle()
    },
    /** Moves files from the desktop: `dragEnter`, `dragOver` or `drop`. */
    async carry(type, { x, y }, files) {
      await client.send("Input.dispatchDragEvent", {
        type,
        x,
        y,
        data: { items: [], files, dragOperationsMask: 1 },
      })
      await settle()
    },
    async lift() {
      await touchscreen.touchEnd()
      // A finger's click arrives some time after it lifts.
      await wait(80)
      await settle()
    },
  }
  return tools
}
