// Dropdown Menu rows in a real browser: every row's text stays on one line and
// fits its row, submenus included, the popup stays inside the window, and
// ticking a row leaves its width alone.
//
// Run with the dev server up:
//   node registry/fabricator/__tests__/dropdown-menu.browser.mjs
// Names after it run those examples only; WIDTH=390 runs a phone's width.
// CAPTURE_DIR=<folder> also saves a picture of each menu.
import { existsSync, readdirSync, readFileSync } from "node:fs"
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
const width = Number(process.env.WIDTH ?? 1100)
const WORKERS = 2

const TRIGGER = '[data-slot="dropdown-menu-trigger"]'
const POPUP =
  '[data-slot="dropdown-menu-content"], [data-slot="dropdown-menu-sub-content"]'
// The choices of the first popup's own; a submenu's may close the menu.
const CHOICE =
  '[data-slot="dropdown-menu-content"] :is([role="menuitemcheckbox"], [role="menuitemradio"]):not([data-disabled])'
const examples = new URL("../../../examples/base/", import.meta.url)
const EXAMPLE =
  /^(dropdown-menu-.*|.*-dropdown|sidebar-(header|footer)|toolbar-menu|button-group-demo|message-scroller-commands)\.tsx$/
const names = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(examples)
      .filter((file) => EXAMPLE.test(file))
      // A phone keeps the sidebar closed, and its menu with it.
      .filter((file) => width >= 768 || !file.startsWith("sidebar-"))
      .filter((file) =>
        readFileSync(new URL(file, examples), "utf8").includes(
          "<DropdownMenuTrigger"
        )
      )
      .map((file) => file.replace(".tsx", ""))

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function readMenus(popups) {
  return [...document.querySelectorAll(popups)].map((popup) => {
    const { left, right } = popup.getBoundingClientRect()
    const rows = [
      ...popup.querySelectorAll(
        '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]'
      ),
    ].map((row) => {
      const box = row.getBoundingClientRect()
      const texts = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
      let isWrapped = false
      let isClipped = false
      while (texts.nextNode()) {
        const range = document.createRange()
        range.selectNodeContents(texts.currentNode)
        const lines = [...range.getClientRects()].filter((line) => line.width)
        if (new Set(lines.map((line) => Math.round(line.top))).size > 1)
          isWrapped = true
        // Text that truncates on its own is a choice, not a clip.
        const parent = texts.currentNode.parentElement
        if (getComputedStyle(parent).textOverflow === "ellipsis") continue
        if (lines.some((line) => line.right > box.right + 1)) isClipped = true
      }
      return { text: row.textContent, isWrapped, isClipped }
    })
    return {
      width: Math.round(right - left),
      isOffscreen: left < 0 || right > window.innerWidth,
      rows,
    }
  })
}

async function run(page, name) {
  const failures = []
  await page.goto(`${baseUrl}/examples/base-fabricator/${name}`, {
    waitUntil: "load",
  })
  const button = await page.waitForSelector(TRIGGER, { visible: true })
  let popup = null
  // A click before the page hydrates does nothing, so it is tried again.
  for (let attempt = 0; attempt < 10 && !popup; attempt++) {
    await button.click({ delay: 40 })
    popup = await page
      .waitForSelector(POPUP, { visible: true, timeout: 1500 })
      .catch(() => null)
  }
  if (!popup) return [`${name}: the menu doesn't open`]
  // Open each submenu from the last popup, by keyboard.
  for (let depth = 1; depth < 4; depth++) {
    await pause(300)
    const trigger = await page.evaluateHandle((popups) => {
      const last = [...document.querySelectorAll(popups)].at(-1)
      return last?.querySelector('[data-slot="dropdown-menu-sub-trigger"]')
    }, POPUP)
    const element = trigger.asElement()
    if (!element) break
    await element.focus()
    await page.keyboard.press("ArrowRight")
    await page
      .waitForFunction(
        (popups, count) => document.querySelectorAll(popups).length > count,
        { timeout: 3000 },
        POPUP,
        depth
      )
      .catch(() => failures.push(`${name}: submenu ${depth} doesn't open`))
  }
  await pause(400)
  const menus = await page.evaluate(readMenus, POPUP)
  for (const menu of menus) {
    if (menu.isOffscreen)
      failures.push(`${name}: the popup leaves the window (${menu.width}px)`)
    for (const row of menu.rows) {
      const where = `${name}, "${row.text}" in ${menu.width}px`
      if (row.isWrapped) failures.push(`${where}: breaks onto a second line`)
      if (row.isClipped) failures.push(`${where}: is cut off`)
    }
  }
  if (captureDir)
    await page.screenshot({ path: `${captureDir}/${name}-${width}.png` })
  // Ticking a row turns it semibold, which must not resize the menu.
  const choices = await page.$$eval(CHOICE, (rows) => rows.length)
  for (let index = 0; index < choices; index++) {
    const measure = () =>
      page.$$eval(POPUP, (popups) => popups[0]?.getBoundingClientRect().width)
    const before = await measure()
    const label = await page.$$eval(
      CHOICE,
      (rows, at) => {
        rows[at]?.click()
        return rows[at]?.textContent
      },
      index
    )
    await pause(100)
    const after = await measure()
    if (after === undefined) break
    if (Math.abs(after - before) > 0.1)
      failures.push(
        `${name}: choosing "${label}" takes the menu from ${before}px to ${after}px`
      )
  }
  console.log(`${name}: ${menus.map((menu) => `${menu.width}px`).join(", ")}`)
  return failures
}

// The popup's two limits: a trigger wider than every row, then a label wider
// than the window.
async function runLimits(page) {
  await page.goto(`${baseUrl}/examples/base-fabricator/dropdown-menu-submenu`, {
    waitUntil: "load",
  })
  const button = await page.waitForSelector(TRIGGER, { visible: true })
  await button.evaluate((element) => (element.style.width = "300px"))
  for (let attempt = 0; attempt < 10 && !(await page.$(POPUP)); attempt++) {
    await button.click({ delay: 40 })
    await pause(500)
  }
  await pause(400)
  const [wide] = await page.evaluate(readMenus, POPUP)
  await page.$eval('[data-slot="dropdown-menu-item"]', (row) => {
    row.firstChild.textContent = "A label with no end ".repeat(40)
  })
  await pause(400)
  const [long] = await page.evaluate(readMenus, POPUP)
  const failures = []
  if (wide.width !== 300)
    failures.push(`limits: ${wide.width}px wide under a 300px trigger`)
  if (long.isOffscreen || long.rows.some((row) => row.isWrapped))
    failures.push(`limits: a long label gives ${JSON.stringify(long)}`)
  console.log(`limits: ${wide.width}px, ${long.width}px`)
  return failures
}

const queue = [...names]
const failures = []

// A browser each: a tab in the background of another gets no frames.
async function work(isFirst) {
  const browser = await puppeteer.launch({ executablePath, headless: true })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(30000)
    await page.setViewport({ width, height: 800 })
    for (let name = queue.shift(); name; name = queue.shift()) {
      try {
        failures.push(...(await run(page, name)))
      } catch (error) {
        failures.push(`${name}: ${error.message}`)
      }
    }
    if (isFirst) failures.push(...(await runLimits(page)))
  } finally {
    await browser.close()
  }
}

await Promise.all(
  Array.from({ length: WORKERS }, (_, index) => work(index === 0))
)
if (failures.length) {
  console.error(failures.join("\n"))
  process.exit(1)
}
console.log(
  `${names.length} menus: every row on one line, no resize on a choice.`
)
