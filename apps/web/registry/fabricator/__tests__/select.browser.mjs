// Select in a real browser: the List is the one part that scrolls, so the
// highlight and the selection stay on their rows however far it has scrolled,
// and the arrows stay at the popup's edges.
//
// Run with the dev server up: node registry/fabricator/__tests__/select.browser.mjs
// CAPTURE_DIR=<folder> also saves a picture of each case.
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import puppeteer from "puppeteer-core"

const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((candidate) => candidate && existsSync(candidate))
if (!executablePath)
  throw new Error("Set CHROME_PATH to an installed Chromium browser.")
const baseUrl = process.env.CAPTURE_URL ?? "http://localhost:4000"
const captureDir = process.env.CAPTURE_DIR

// Base UI lays the selected row over the trigger (side "none"), and gives that
// up near a screen edge to open the popup beside it. Both have to scroll the
// same way. `pick` chooses a row and opens the list again, already scrolled.
const CASES = [
  {
    name: "over the trigger",
    path: "/docs/components/spinner",
    trigger: '[data-slot="select-trigger"][aria-label="Variant"]',
    isAligned: true,
  },
  {
    name: "chosen row",
    path: "/docs/components/spinner",
    trigger: '[data-slot="select-trigger"][aria-label="Variant"]',
    isAligned: true,
    pick: "bounce",
  },
  {
    name: "beside the trigger",
    path: "/examples/base-fabricator/select-scrollable",
    trigger: '[data-slot="select-trigger"]',
    isAligned: false,
  },
]

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function readSelect() {
  const popup = document.querySelector('[data-slot="select-content"]')
  if (!popup) return null
  const list = popup.querySelector('[role="listbox"]')
  const box = (element) => {
    if (!element) return null
    const { top, bottom } = element.getBoundingClientRect()
    return { top: Math.round(top), bottom: Math.round(bottom) }
  }
  const slot = (name) => popup.querySelector(`[data-slot="${name}"]`)
  const lit = popup.querySelector("[data-fluid-hover-active]")
  return {
    side: popup.dataset.side,
    popup: box(popup),
    popupOverflow: popup.scrollHeight - popup.clientHeight,
    popupScroll: popup.scrollTop,
    listOverflow: list.scrollHeight - list.clientHeight,
    listScroll: list.scrollTop,
    lit: lit?.textContent ?? null,
    litBox: box(lit),
    highlight: box(slot("fluid-hover-highlight")),
    chosenBox: box(popup.querySelector('[role="option"][data-selected]')),
    selection: box(slot("fluid-hover-selection")),
    up: box(slot("select-scroll-up-button")),
    down: box(slot("select-scroll-down-button")),
  }
}

const isNear = (a, b) =>
  Math.abs(a.top - b.top) <= 1 && Math.abs(a.bottom - b.bottom) <= 1

// Whether a row is in view, with no part of it under an arrow.
const isClear = (state, row) =>
  Boolean(row) &&
  row.top >= (state.up?.bottom ?? state.popup.top) - 1 &&
  row.bottom <= (state.down?.top ?? state.popup.bottom) + 1

function check(label, state) {
  const seen = `${label}: ${JSON.stringify(state)}`
  assert.ok(state, `${label}: the popup is open`)
  assert.equal(state.popupOverflow, 0, `the popup never scrolls — ${seen}`)
  assert.ok(state.listOverflow > 0, `the list scrolls — ${seen}`)
  if (state.lit)
    assert.ok(
      isNear(state.highlight, state.litBox),
      `the highlight sits on the lit row — ${seen}`
    )
  if (state.chosenBox)
    assert.ok(
      isNear(state.selection, state.chosenBox),
      `the selection sits on the chosen row — ${seen}`
    )
  if (state.up)
    assert.equal(state.up.top, state.popup.top, `up arrow at the top — ${seen}`)
  if (state.down)
    assert.equal(
      state.down.bottom,
      state.popup.bottom,
      `down arrow at the bottom — ${seen}`
    )
}

async function run(browser, { name, path, trigger, isAligned, pick }) {
  const page = await browser.newPage()
  page.setDefaultTimeout(30000)
  const failures = []
  const step = async (label) => {
    // Read once the highlight's springs are at rest.
    let state = null
    for (let read = 0; read < 12; read++) {
      const last = JSON.stringify(state)
      await pause(200)
      state = await page.evaluate(readSelect)
      if (read > 0 && JSON.stringify(state) === last) break
    }
    if (captureDir)
      await page.screenshot({
        path: `${captureDir}/${`${name}-${label}`.replaceAll(" ", "-")}.png`,
      })
    try {
      check(`${name}, ${label}`, state)
    } catch (error) {
      failures.push(error.message)
    }
    return state
  }
  page.on("pageerror", (error) => failures.push(`${name}: ${error.message}`))
  await page.setViewport({ width: 1100, height: 700 })
  await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle2" })
  const button = await page.waitForSelector(trigger, { visible: true })
  await pause(500)
  await page.bringToFront()
  const open = async () => {
    // A click before the page hydrates does nothing, so it is tried again.
    for (let attempt = 0; attempt < 4; attempt++) {
      await button.click({ delay: 40 })
      const popup = await page
        .waitForSelector('[data-slot="select-content"]', {
          visible: true,
          timeout: 4000,
        })
        .catch(() => null)
      if (popup) break
    }
    await pause(500)
  }
  await open()
  if (pick) {
    await page.keyboard.type(pick, { delay: 30 })
    await page.keyboard.press("Enter")
    await page.waitForSelector('[data-slot="select-content"]', { hidden: true })
    await open()
  }
  const opened = await step("open")
  if ((opened?.side === "none") !== isAligned)
    failures.push(`${name}: opened on side ${opened?.side}`)

  if (pick && !isClear(opened, opened?.chosenBox))
    failures.push(
      `${name}: opens with the row clear of the arrows — ${JSON.stringify(opened)}`
    )

  const { x, y, height } = await page.$eval(
    '[data-slot="select-content"]',
    (element) => {
      const box = element.getBoundingClientRect()
      return { x: box.x + box.width / 2, y: box.y, height: box.height }
    }
  )
  // Wheel to the middle, then hover near each end of the popup.
  await page.mouse.move(x, y + height / 2, { steps: 3 })
  await page.mouse.wheel({ deltaY: 150 })
  await pause(300)
  await page.mouse.move(x + 3, y + height * 0.4, { steps: 3 })
  const scrolled = await step("scrolled")
  if (scrolled && !(scrolled.listScroll > 0))
    failures.push(`${name}: the wheel scrolls the list`)
  if (scrolled && !scrolled.lit) failures.push(`${name}: hover lights a row`)
  await page.mouse.move(x, y + height * 0.8, { steps: 3 })
  await step("hover low")

  // The keyboard: the lit row is clear of the arrows, both ways.
  await page.mouse.move(2, 2)
  for (const key of ["ArrowDown", "ArrowUp"]) {
    for (let press = 0; press < 10; press++) {
      await page.keyboard.press(key)
      await pause(30)
    }
    const state = await step(key)
    if (!state?.litBox) {
      failures.push(`${name}: ${key} lights a row`)
      continue
    }
    if (!isClear(state, state.litBox))
      failures.push(
        `${name}: ${key} keeps the lit row clear of the arrows — ${JSON.stringify(state)}`
      )
  }
  await page.close()
  console.log(`${failures.length ? "✗" : "✓"} ${name}`)
  return failures
}

// A browser each: a background tab gets no frames.
const failures = await Promise.all(
  CASES.map(async (testCase) => {
    const browser = await puppeteer.launch({ executablePath, headless: true })
    try {
      return await run(browser, testCase)
    } finally {
      await browser.close()
    }
  })
)
assert.deepEqual(failures.flat(), [])
