// Run with the dev server up: node registry/fabricator/__tests__/resource-timeline.browser.mjs
// Pass a part's name to run one: axe, pointer, keyboard, rules, shared, scale.
//
// Checks the Resource Timeline's examples: axe in light and dark at desktop
// and phone widths, moving an event to another row, resizing, creating,
// cancelling, touch, the whole keyboard path, refusals, a store shared with an
// Event Calendar, zoom, and that a thousand rows keep the DOM small.
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import puppeteer from "puppeteer-core"

const require = createRequire(import.meta.url)
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8")

const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((candidate) => candidate && existsSync(candidate))
if (!executablePath)
  throw new Error("Set CHROME_PATH to an installed Chromium browser.")
const baseUrl = process.env.CAPTURE_URL ?? "http://localhost:4000"
const shots = process.env.CAPTURE_DIR
const only = process.argv[2]

const ROOT = "[data-slot=resource-timeline]"
const GRID = "[data-slot=resource-timeline-grid]"
const BAR = "[data-slot=resource-timeline-event]"
const PREVIEW = "[data-slot=resource-timeline-drag-preview]"

const browser = await puppeteer.launch({ executablePath, headless: true })
const results = {}
const errors = []

async function open(
  name,
  { width = 1280, height = 800, dark = false, touch = false, rtl = false } = {}
) {
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on("pageerror", (error) => errors.push(`${name}: ${error}`))
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`${name}: ${message.text()}`)
  })
  await page.setViewport({
    width,
    height,
    deviceScaleFactor: 1,
    hasTouch: touch,
    isMobile: touch,
  })
  await page.emulateMediaFeatures([
    { name: "prefers-color-scheme", value: dark ? "dark" : "light" },
  ])
  if (rtl) {
    await page.evaluateOnNewDocument(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.dir = "rtl"
      })
    })
  }
  await page.goto(`${baseUrl}/view/base-fabricator/${name}`, {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  })
  await page.waitForSelector(`${GRID}[data-ready]`, { timeout: 60_000 })
  await page.waitForSelector(BAR)
  return page
}

const capture = async (page, name) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` })
}

/** A bar's box, and the row it's on. */
const readBar = (page, title) =>
  page.evaluate(
    (selector, wanted) => {
      const bar = [...document.querySelectorAll(selector)].find((element) =>
        element.getAttribute("aria-label")?.startsWith(wanted)
      )
      if (!bar) return null
      const { x, y, width, height } = bar.getBoundingClientRect()
      return {
        x,
        y,
        width,
        height,
        row: bar.dataset.resourceId ?? null,
        label: bar.getAttribute("aria-label"),
      }
    },
    BAR,
    title
  )

async function bar(page, title) {
  const box = await readBar(page, title)
  assert.ok(box, `no bar titled ${title}`)
  return box
}

/** Waits until a bar's place passes a test. */
async function until(read, test, message) {
  let last
  for (let attempt = 0; attempt < 60; attempt += 1) {
    last = await read()
    if (test(last)) return last
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  assert.fail(`${message}: ${JSON.stringify(last)}`)
}

const rowCenter = (page, title) =>
  page.evaluate((wanted) => {
    const row = [
      ...document.querySelectorAll("[data-slot=resource-timeline-row]"),
    ].find((element) => element.textContent?.startsWith(wanted))
    const box = row?.getBoundingClientRect()
    return box ? box.y + box.height / 2 : null
  }, title)

async function drag(page, from, to, { release = true, steps = 8 } = {}) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 6, from.y, { steps: 2 })
  await page.mouse.move(to.x, to.y, { steps })
  if (release) await page.mouse.up()
}

const middle = (box) => ({
  x: box.x + box.width / 2,
  y: box.y + box.height / 2,
})

const parts = {
  async axe() {
    results.axe = {}
    const check = async (dark, label, width) => {
      const page = await open("resource-timeline-demo", {
        width,
        dark,
        height: 800,
      })
      await page.evaluate(axeSource)
      const { violations } = await page.evaluate(
        (root) => globalThis.axe.run(document.querySelector(root)),
        ROOT
      )
      const key = `${dark ? "dark" : "light"}-${label}`
      results.axe[key] = violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        count: violation.nodes.length,
        sample: violation.nodes[0]?.failureSummary?.slice(0, 300),
        target: violation.nodes[0]?.target.join(" "),
      }))
      await capture(page, `demo-${key}`)
      await page.browserContext().close()
    }
    for (const dark of [false, true]) {
      await Promise.all([
        check(dark, "desktop", 1280),
        check(dark, "phone", 375),
      ])
    }
  },

  async pointer() {
    const page = await open("resource-timeline-demo")

    // A click opens the details; Escape closes them.
    const launch = await bar(page, "Product launch")
    await page.mouse.click(launch.x + 20, launch.y + 10)
    await page.waitForSelector("[data-slot=event-calendar-event-details]")
    await capture(page, "details")
    await page.keyboard.press("Escape")
    await page.waitForFunction(
      () => !document.querySelector("[data-slot=event-calendar-event-details]")
    )

    // A drag carries an event to another row and time, live.
    const before = await bar(page, "Customer panel")
    const target = await rowCenter(page, "Studio 1")
    await drag(
      page,
      middle(before),
      { x: middle(before).x + 128, y: target },
      { release: false }
    )
    const live = await page.$eval(PREVIEW, (element) => ({
      hidden: element.hidden,
      text: element.textContent,
    }))
    assert.equal(live.hidden, false, "the preview follows the pointer")
    assert.match(live.text, /12:00/, "the preview says the new time")
    await capture(page, "dragging")
    await page.mouse.up()
    const moved = await until(
      () => readBar(page, "Customer panel"),
      (box) => box?.row === "studio-1",
      "the event moved to Studio 1"
    )
    assert.ok(Math.abs(moved.x - before.x - 128) < 2, "it moved two hours")
    await until(
      () => page.$eval(PREVIEW, (element) => element.hidden),
      Boolean,
      "the preview leaves after the drop"
    )

    // Escape puts it back, and the click after it opens nothing.
    const sprint = await bar(page, "Sprint planning")
    await drag(
      page,
      middle(sprint),
      { x: middle(sprint).x + 100, y: middle(sprint).y },
      { release: false }
    )
    await page.keyboard.press("Escape")
    await page.mouse.up()
    assert.equal((await bar(page, "Sprint planning")).x, sprint.x)

    // An edge changes the length.
    const review = await bar(page, "Design review")
    await drag(
      page,
      { x: review.x + review.width - 3, y: middle(review).y },
      { x: review.x + review.width + 61, y: middle(review).y }
    )
    await until(
      () => readBar(page, "Design review"),
      (box) => Math.abs(box.width - review.width - 64) < 3,
      "the end moved an hour"
    )

    // Empty time dragged across opens a draft there.
    const free = await rowCenter(page, "Meridian")
    const hall = await bar(page, "Sprint planning")
    await drag(page, { x: hall.x, y: free }, { x: hall.x + 60, y: free })
    await page.waitForSelector("[data-slot=event-calendar-event-form]")
    await capture(page, "create")
    await page.keyboard.type("Made by dragging")
    await page.keyboard.press("Enter")
    const made = await until(
      () => readBar(page, "Made by dragging"),
      Boolean,
      "the new event is drawn"
    )
    assert.equal(made.row, "meridian")

    // Right-click opens the menu.
    const clicked = await bar(page, "Product launch")
    await page.mouse.click(clicked.x + 30, clicked.y + 10, { button: "right" })
    await page.waitForSelector("[data-slot=event-calendar-event-menu]")
    await capture(page, "menu")
    await page.keyboard.press("Escape")

    // Zoom keeps the time under the pointer.
    const anchor = await bar(page, "Sprint planning")
    const x = anchor.x + 1
    await page.mouse.move(x, anchor.y + 5)
    await page.evaluate(
      (selector, clientX, clientY) =>
        document.querySelector(selector).dispatchEvent(
          new WheelEvent("wheel", {
            deltaY: -50,
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
            clientX,
            clientY,
          })
        ),
      GRID,
      x,
      anchor.y + 5
    )
    const zoomed = await until(
      () => readBar(page, "Sprint planning"),
      (box) => box && box.width > anchor.width * 1.3,
      "the wheel zooms"
    )
    results.zoomDrift = Math.round((zoomed.x - anchor.x) * 10) / 10
    assert.ok(
      Math.abs(results.zoomDrift) < 3,
      "the time stays under the pointer"
    )

    // A closed group keeps a summary of what it hides.
    const count = await page.$$eval("[role=row]", (rows) => rows.length)
    await page.click("[data-toggle='group:460 Bryant']")
    await page.waitForFunction(
      (rows) => document.querySelectorAll("[role=row]").length < rows,
      {},
      count
    )
    assert.ok(await page.$("[data-slot=resource-timeline-summary]"))
    await capture(page, "collapsed")
    await page.browserContext().close()

    // A finger that moves scrolls; one that holds lifts.
    const phone = await open("resource-timeline-demo", {
      width: 390,
      height: 800,
      touch: true,
    })
    const held = await bar(phone, "Team all-hands")
    const point = { x: Math.max(held.x + 20, 160), y: held.y + 10 }
    const finger = await phone.touchscreen.touchStart(point.x, point.y)
    await new Promise((resolve) => setTimeout(resolve, 320))
    assert.equal(
      await phone.$eval(PREVIEW, (element) => element.hidden),
      false,
      "a held finger lifts the event"
    )
    const atlas = await rowCenter(phone, "Auditorium C")
    for (let step = 1; step <= 6; step += 1) {
      await finger.move(point.x, point.y + ((atlas - point.y) * step) / 6)
    }
    await capture(phone, "phone-dragging")
    await finger.end()
    await until(
      () => readBar(phone, "Team all-hands"),
      (box) => box?.row === "auditorium-c",
      "a finger moved it to another room"
    )
    await phone.browserContext().close()
  },

  async keyboard() {
    const page = await open("resource-timeline-demo")
    await page.focus(GRID)
    const active = () =>
      page.evaluate(
        (selector) =>
          document
            .getElementById(
              document
                .querySelector(selector)
                .getAttribute("aria-activedescendant")
            )
            ?.textContent?.slice(0, 40) ?? null,
        GRID
      )
    assert.match(await active(), /^460 Bryant/)
    await page.keyboard.press("ArrowDown")
    assert.match(await active(), /^Auditorium A/)
    // Into time, to the first free slot, and create there.
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("Enter")
    await page.waitForSelector("[data-slot=event-calendar-event-form]")
    await page.keyboard.type("Made by keys")
    await page.keyboard.press("Enter")
    const made = await until(
      () => readBar(page, "Made by keys"),
      Boolean,
      "a slot takes an event from the keyboard"
    )
    assert.equal(made.row, "auditorium-a")

    // Pick it up, move it a row down and a quarter later, drop it.
    await page.waitForFunction(
      () => !document.querySelector("[data-slot=event-calendar-event-form]")
    )
    await page.evaluate((selector) => {
      const element = [...document.querySelectorAll(selector)].find((item) =>
        item.getAttribute("aria-label")?.startsWith("Made by keys")
      )
      element.focus()
    }, BAR)
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await capture(page, "keyboard-grab")
    await page.keyboard.press("Enter")
    const dropped = await until(
      () => readBar(page, "Made by keys"),
      (box) => box?.row === "auditorium-b",
      "the keys moved it to the next room"
    )
    assert.match(dropped.label, /12:30/)
    await until(
      () =>
        page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
      (label) => label?.startsWith("Made by keys"),
      "the moved event keeps focus"
    )

    // Undo, views and zoom from the same focus.
    await page.keyboard.down("Meta")
    await page.keyboard.press("z")
    await page.keyboard.up("Meta")
    await until(
      () => readBar(page, "Made by keys"),
      (box) => box?.row === "auditorium-a",
      "undo puts it back"
    )
    for (const [key, view] of [
      ["w", "week"],
      ["m", "month"],
      ["d", "day"],
    ]) {
      await page.focus(GRID)
      await page.keyboard.press(key)
      await page.waitForFunction(
        (root, wanted) => document.querySelector(root).dataset.view === wanted,
        {},
        ROOT,
        view
      )
      await new Promise((resolve) => setTimeout(resolve, 200))
      await capture(page, `view-${view}`)
    }
    await page.keyboard.press("?")
    await page.waitForSelector("[data-slot=event-calendar-shortcuts]")
    await page.keyboard.press("Escape")

    // The column's edge answers to arrows.
    const name = "[data-slot=resource-timeline-resource]"
    const width = await page.$eval(name, (cell) => cell.offsetWidth)
    await page.focus("[data-slot=resource-timeline-resizer]")
    await page.keyboard.press("ArrowRight")
    const group = await page.$eval(name, (cell) => cell.offsetWidth)
    assert.equal(group, width + 16)
    await page.browserContext().close()
  },

  async rules() {
    const page = await open("resource-timeline-rules")
    const talk = await bar(page, "Talk")
    const medium = await rowCenter(page, "Medium room")
    await drag(
      page,
      middle(talk),
      { x: middle(talk).x + 200, y: medium },
      { release: false }
    )
    assert.ok(
      await page.$(`${PREVIEW}[data-blocked]`),
      "a room too small shows as blocked"
    )
    await capture(page, "blocked")
    await page.mouse.up()
    await page.waitForFunction(() =>
      document.body.textContent.includes("Medium room seats 20")
    )
    assert.equal((await bar(page, "Talk")).row, "large")

    // Two bookings can't share a room.
    const interview = await bar(page, "Interview")
    const large = await rowCenter(page, "Large hall")
    await drag(page, middle(interview), {
      x: middle(talk).x,
      y: large,
    })
    await page.waitForFunction(() =>
      document.body.textContent.includes("Large hall is taken by Talk")
    )
    assert.equal((await bar(page, "Interview")).row, "small")
    await page.browserContext().close()
  },

  async shared() {
    const page = await open("resource-timeline-calendar", { height: 1000 })
    const chip = () =>
      page.evaluate(() => {
        const element = [
          ...document.querySelectorAll("[data-slot=event-calendar-event]"),
        ].find((item) => item.textContent?.startsWith("Follow-ups"))
        return element?.getBoundingClientRect().y ?? null
      })
    await until(chip, (y) => y !== null, "the calendar draws the same events")
    const before = await chip()
    const follow = await bar(page, "Follow-ups")
    await capture(page, "shared")
    await drag(page, middle(follow), {
      x: middle(follow).x + 64,
      y: middle(follow).y,
    })
    await until(
      chip,
      (y) => y !== null && Math.abs(y - before) > 10,
      "a move on the timeline shows on the calendar"
    )
    const toasts = await page.$$eval(
      "[data-slot=toast]",
      (items) => items.length
    )
    assert.ok(toasts <= 1, `one change, ${toasts} toasts`)
    await page.browserContext().close()
  },

  async scale() {
    const page = await open("resource-timeline-loader")
    await until(
      () => page.$$eval(BAR, (bars) => bars.length),
      (count) => count > 40,
      "the month arrives"
    )
    await capture(page, "loader")
    const read = () =>
      page.evaluate(() => ({
        rows: document.querySelectorAll("[data-slot=resource-timeline-row]")
          .length,
        bars: document.querySelectorAll("[data-slot=resource-timeline-event]")
          .length,
        nodes: document.querySelectorAll("[data-slot=resource-timeline-grid] *")
          .length,
      }))
    results.scale = { start: await read() }
    await page.$eval(GRID, (grid) => {
      grid.scrollTop = grid.scrollHeight / 2
    })
    await new Promise((resolve) => setTimeout(resolve, 200))
    results.scale.middle = await read()
    assert.ok(results.scale.middle.rows < 45, "only rows in view are drawn")
    assert.ok(results.scale.middle.rows > 10, "the middle isn't blank")
    await page.browserContext().close()

    const rtl = await open("resource-timeline-demo", { rtl: true })
    await capture(rtl, "rtl")
    const before = await bar(rtl, "Sprint planning")
    await drag(rtl, middle(before), {
      x: middle(before).x - 64,
      y: middle(before).y,
    })
    await until(
      () => readBar(rtl, "Sprint planning"),
      (box) => Math.abs(box.x - before.x + 64) < 3,
      "right to left, a drag to the left is later"
    )
    await rtl.browserContext().close()
  },
}

try {
  for (const [name, run] of Object.entries(parts)) {
    if (only && only !== name) continue
    await run()
    console.log(`ok ${name}`)
  }
} finally {
  await browser.close()
  console.log(JSON.stringify({ ...results, errors }, null, 2))
}
assert.deepEqual(Object.values(results.axe ?? {}).flat(), [], "axe violations")
assert.deepEqual(errors, [], "console errors")
