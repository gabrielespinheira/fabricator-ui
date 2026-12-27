import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"
import puppeteer, { type Page } from "puppeteer-core"
import { z } from "zod"

const directory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
)
const require = createRequire(import.meta.url)
const baseUrl = process.env.DEMO_PREVIEW_URL ?? "http://localhost:4100"
const manifest = z
  .object({
    catalog: z.array(z.object({ name: z.string(), type: z.string() })),
    scenarios: z.array(z.object({ id: z.string(), item: z.string() })),
    blocks: z.array(z.object({ id: z.string(), item: z.string() })),
  })
  .parse(
    JSON.parse(
      readFileSync(path.join(directory, "dist/explorer-manifest.json"), "utf8")
    )
  )
const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((filename) => filename && existsSync(filename))
if (!executablePath)
  throw new Error("An installed Chrome is required. Set CHROME_PATH.")

const outputDirectory = path.join(directory, "build/browser-check")
mkdirSync(outputDirectory, { recursive: true })
const failures: { route: string; message: string }[] = []
const blockedRequests = new Set<string>()
let checked = 0
const browser = await puppeteer.launch({ executablePath, headless: true })

async function openPage() {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  await page.setRequestInterception(true)
  page.on("request", (request) => {
    const url = request.url()
    if (
      url.startsWith(baseUrl) ||
      url.startsWith("data:") ||
      url.startsWith("blob:")
    )
      void request.continue()
    else {
      blockedRequests.add(url)
      void request.abort()
    }
  })
  page.on("pageerror", (error: unknown) =>
    failures.push({
      route: page.url(),
      message: error instanceof Error ? error.message : String(error),
    })
  )
  await page.goto(baseUrl, { waitUntil: "networkidle0" })
  return page
}

async function checkRoute(page: Page, route: string, selector: string) {
  await page.goto(`${baseUrl}/${route}`)
  try {
    await page.waitForFunction(
      (expected) =>
        document
          .querySelector(".explorer-host")
          ?.getAttribute("data-explorer-route") === expected,
      { timeout: 8000, polling: 50 },
      route
    )
    await page.waitForSelector(selector, { timeout: 8000 })
    await page.waitForFunction(
      () => !document.querySelector('[aria-label="Loading example"]'),
      { timeout: 8000, polling: 50 }
    )
    const frame = await (await page.$(".demo-frame"))?.contentFrame()
    await frame?.waitForSelector(".preview-stage", { timeout: 8000 })
    await frame?.waitForFunction(
      () => !document.querySelector('[aria-label="Loading example"]'),
      { timeout: 8000, polling: 50 }
    )
    const message = await (frame ?? page).$eval(
      frame ? ".preview-stage" : selector,
      (element) => element.textContent ?? ""
    )
    const isUnframed = await page.$eval(
      selector,
      (element) =>
        element.querySelector('[data-slot="sidebar-container"]') !== null
    )
    if (isUnframed)
      failures.push({ route, message: "A full-page demo has no frame." })
    if (
      message.includes("Example could not render") ||
      message.includes("No web scenario is registered") ||
      message.includes("Item not found")
    ) {
      failures.push({ route, message })
      process.stdout.write(`FAIL ${route}: ${message}\n`)
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    failures.push({ route, message })
    process.stdout.write(`FAIL ${route}: ${message}\n`)
  }
  checked += 1
  writeFileSync(
    path.join(outputDirectory, "progress.json"),
    JSON.stringify(
      { checked, failures, blockedRequests: [...blockedRequests] },
      null,
      2
    )
  )
  if (checked % 50 === 0)
    process.stdout.write(
      `Checked ${checked} routes; ${failures.length} failures.\n`
    )
}

// Measure the composed controls. CSS can resize an icon without updating
// the stroke chosen by its SVG component at render time.
async function checkIconUsage(page: Page) {
  for (const scenario of [
    "card-list",
    "pagination-demo",
    "multi-select-demo",
    "dropdown-menu-demo",
  ]) {
    for (const width of [1280, 390]) {
      await page.setViewport({ width, height: 900 })
      await page.goto(`${baseUrl}/?preview=demo/${scenario}`)
      await page.waitForSelector(".preview-stage :is(button, a)")
      if (scenario === "dropdown-menu-demo") {
        await page.keyboard.press("Tab")
        await page.keyboard.press("Enter")
        await page.waitForSelector('[role="menuitem"]')
      }
      await page.evaluate(async () => {
        await document.fonts.ready
        for (const animation of document.getAnimations()) {
          if (animation.effect?.getTiming().iterations !== Infinity)
            animation.finish()
        }
      })
      await page.evaluate(async (scenario) => {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        const find = (selector: string) => {
          const element = document.querySelector(selector)
          if (!element) throw new Error(`${scenario} is missing ${selector}`)
          return element
        }
        const checkIcon = (slot: string, step: number) => {
          const icon = find(`${slot} svg`)
          const style = getComputedStyle(icon)
          const stroke = style.getPropertyValue(`--density-icon-stroke-${step}`)
          const rem = parseFloat(
            getComputedStyle(document.documentElement).fontSize
          )
          const size =
            parseFloat(style.getPropertyValue(`--density-icon-${step}`)) * rem
          const box = icon.getBoundingClientRect()
          if (
            box.width !== size ||
            box.height !== size ||
            parseFloat(style.strokeWidth) !== parseFloat(stroke)
          )
            throw new Error(
              `${scenario} ${slot} expected ${size}px at ${stroke}, got ${box.width}px at ${style.strokeWidth}`
            )
          return box
        }
        if (scenario === "card-list") {
          const lead = checkIcon('[data-slot="item-media"]', 18)
          const title = find('[data-slot="item-title"]')
          const center =
            title.getBoundingClientRect().top +
            parseFloat(getComputedStyle(title).lineHeight) / 2
          if (Math.abs(lead.top + lead.height / 2 - center) > 1)
            throw new Error("Card lead misses the first title line")
          checkIcon('[data-slot="item-actions"]', 14)
        } else if (scenario === "pagination-demo") {
          for (const direction of ["previous", "next"]) {
            const link = `[aria-label="Go to ${direction} page"]`
            const arrow = checkIcon(link, innerWidth < 640 ? 16 : 14)
            const target = find(link).getBoundingClientRect()
            if (
              innerWidth < 640 &&
              Math.abs(
                arrow.left + arrow.width / 2 - target.left - target.width / 2
              ) > 1
            )
              throw new Error(`The ${direction} arrow is off center`)
          }
        } else if (scenario === "multi-select-demo") {
          const remove = '[data-slot="multi-select-chip-remove"]'
          checkIcon(remove, 12)
          const target = find(remove).getBoundingClientRect()
          if (
            Math.min(target.width, target.height) < 24 ||
            !find(remove).getAttribute("aria-label")
          )
            throw new Error("Chip removal needs a named 24px target")
        } else {
          checkIcon('[role="menuitem"]:not([data-highlighted])', 16)
          const starts = Array.from(
            document.querySelectorAll('[role="menuitem"]'),
            (item) => item.querySelector("svg")?.getBoundingClientRect().left
          )
          if (new Set(starts).size !== 1)
            throw new Error("Menu actions do not share a leading column")
        }
      }, scenario)
    }
  }
  await page.setViewport({ width: 1280, height: 900 })
}

try {
  const routes =
    process.env.DEMO_CHECK_SCOPE === "audits"
      ? []
      : [
          ...manifest.catalog
            .filter((item) => item.type !== "registry:block")
            .map((item) => ({
              route: `#/components/${item.name}`,
              selector: ".demo-stage, .demo-frame",
            })),
          ...(process.env.DEMO_CHECK_SCOPE === "families"
            ? []
            : manifest.scenarios.map((scenario) => ({
                route: `#/components/${scenario.item}?scenario=${scenario.id}`,
                selector: ".demo-stage, .demo-frame",
              }))),
          ...manifest.blocks.map((block) => ({
            route: `#/blocks/${block.id}`,
            selector: ".demo-frame",
          })),
        ]
  const pages = await Promise.all(Array.from({ length: 4 }, openPage))
  await Promise.all(
    pages.map(async (page) => {
      let target = routes.shift()
      while (target) {
        await checkRoute(page, target.route, target.selector)
        target = routes.shift()
      }
    })
  )
  const page = pages[0]
  if (!page) throw new Error("No browser page was created.")
  await page.bringToFront()
  await checkIconUsage(page)
  const audits: {
    mode: string
    violations: unknown
    density: string | undefined
    overflow: boolean
  }[] = []
  for (const width of [390, 1280]) {
    for (const theme of ["light", "dark"]) {
      await page.setViewport({ width, height: width === 390 ? 844 : 900 })
      await page.evaluate((value) => {
        localStorage.setItem("fabricator.demo.theme", value)
        localStorage.removeItem("fabricator.demo.settings")
      }, theme)
      await page.goto(`${baseUrl}/#/components/button`, {
        waitUntil: "networkidle0",
      })
      await page.reload({ waitUntil: "networkidle0" })
      await page.waitForFunction(
        (expected) => document.documentElement.dataset.density === expected,
        { polling: 50 },
        width < 768 ? "spacious" : "default"
      )
      await page.evaluate(() => {
        for (const animation of document.getAnimations()) {
          if (Number.isFinite(animation.effect?.getComputedTiming().endTime))
            animation.finish()
        }
      })
      await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") })
      const audit: unknown = await page.evaluate(async () => {
        const axe: unknown = Reflect.get(window, "axe")
        if (
          typeof axe !== "object" ||
          axe === null ||
          !("run" in axe) ||
          typeof axe.run !== "function"
        )
          throw new Error("axe did not initialize")
        const result: unknown = await axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })
        return result
      })
      const parsed = z
        .object({
          violations: z.array(
            z.object({
              id: z.string(),
              impact: z.string().nullable(),
              nodes: z.array(
                z.object({
                  html: z.string(),
                  failureSummary: z.string().optional(),
                })
              ),
            })
          ),
        })
        .parse(audit)
      const layout = await page.evaluate(() => ({
        density: document.documentElement.dataset.density,
        overflow: document.documentElement.scrollWidth > window.innerWidth,
      }))
      audits.push({
        mode: `${width}-${theme}`,
        violations: parsed.violations,
        ...layout,
      })
      await page.screenshot({
        path: path.join(outputDirectory, `button-${width}-${theme}.png`),
      })
    }
  }
  await page.goto(`${baseUrl}/#/components/rating?scenario=rating-field`)
  const rating = '[aria-labelledby="rating-field-label"]'
  await page.waitForSelector(rating)
  await page.focus(rating)
  await page.keyboard.press("Tab")
  await page.keyboard.press("Enter")
  await page.waitForSelector(`${rating}[aria-invalid="true"]`, {
    timeout: 3000,
  })
  await page.focus(rating)
  await page.keyboard.press("ArrowRight")
  await page.waitForSelector("#rating-field-description", { timeout: 3000 })
  await page.goto(
    `${baseUrl}/#/components/file-upload?scenario=file-upload-form`
  )
  await page.waitForSelector("#applicant-name")
  await page.focus("#applicant-name")
  await page.keyboard.type("Fabricator")
  await page.keyboard.press("Enter")
  await page.waitForFunction(
    () =>
      Array.from(document.querySelectorAll('.demo-stage [role="status"]')).some(
        (status) => status.textContent?.includes("Fabricator sent")
      ),
    { timeout: 3000 }
  )
  const restoredRoute = "#/components/button?scenario=button-disabled"
  await checkRoute(page, restoredRoute, ".demo-stage")
  await checkRoute(page, "#/components/slider", ".demo-stage")
  await page.goBack()
  await page.waitForFunction(
    (expected) =>
      document
        .querySelector(".explorer-host")
        ?.getAttribute("data-explorer-route") === expected,
    { polling: 50 },
    restoredRoute
  )
  await page.goto(baseUrl, { waitUntil: "networkidle0" })
  await page.waitForFunction(
    (expected) =>
      document
        .querySelector(".explorer-host")
        ?.getAttribute("data-explorer-route") === expected,
    { polling: 50 },
    restoredRoute
  )
  await page.goto(`${baseUrl}/#/services`, { waitUntil: "networkidle0" })
  const servicesRoute = await page.$eval(".explorer-host", (element) =>
    element.getAttribute("data-explorer-route")
  )
  if (servicesRoute !== "#/")
    failures.push({
      route: "#/services",
      message: "The browser opened a page only a native host has.",
    })
  await page.goto(`${baseUrl}/#/icons`, { waitUntil: "networkidle0" })
  await page.waitForFunction(
    () =>
      document.querySelectorAll('[data-slot="card-content"] svg').length > 0,
    { polling: 50 }
  )
  await page.goto(`${baseUrl}/#/settings`, { waitUntil: "networkidle0" })
  await page.evaluate(() => {
    const button = Array.from(document.querySelectorAll("button")).find(
      (element) => element.textContent?.trim() === "Compact"
    )
    if (!button) throw new Error("Compact density control is missing.")
    button.click()
  })
  await page.waitForFunction(
    () => document.documentElement.dataset.density === "compact",
    { polling: 50 }
  )
  await page.reload({ waitUntil: "networkidle0" })
  await page.waitForFunction(
    () => document.documentElement.dataset.density === "compact",
    { polling: 50 }
  )
  writeFileSync(
    path.join(outputDirectory, "report.json"),
    JSON.stringify(
      { checked, failures, audits, blockedRequests: [...blockedRequests] },
      null,
      2
    )
  )
  process.stdout.write(
    `Checked ${checked} routes. ${failures.length} runtime failures. Report: ${path.join(outputDirectory, "report.json")}\n`
  )
  if (
    failures.length > 0 ||
    audits.some(
      (audit) =>
        z.array(z.unknown()).parse(audit.violations).length > 0 ||
        audit.overflow
    )
  )
    process.exitCode = 1
} finally {
  await browser.close()
}
