// Trace's row against the agent rows it sits beside: Tool Call, File Diff and
// Test Results. At every density the rows share their height, their icon's
// centre and where the title starts, so a chain mixing them reads as one
// list. If Tool Call's row changes, change Trace's with it.
//
// Run with the dev server up: node registry/fabricator/__tests__/trace-geometry.browser.mjs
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
const browser = await puppeteer.launch({ executablePath, headless: true })

// Each row: the element that is the row, its icon slot and its title.
const ROWS = {
  trace: {
    page: "/docs/components/trace",
    row: '[data-slot="trace"] > [data-slot="trace-line"]',
    icon: '[data-slot="trace-icon"]',
    title: '[data-slot="trace-title"]',
  },
  "tool-call": {
    page: "/docs/components/tool-call",
    row: '[data-slot="tool-call-header"] > :first-child',
    icon: '[data-slot="tool-call-icon"], [data-slot="agent-status-icon"]',
    title: '[data-slot="tool-call-title"], [data-slot="tool-call-phrase"]',
  },
  "file-diff": {
    page: "/docs/components/file-diff",
    row: '[data-slot="file-diff-header"] button',
    icon: ":scope > :first-child",
    title: ":scope > :nth-child(2)",
  },
  "test-results": {
    page: "/docs/components/test-results",
    row: '[data-slot="test-results-header"] button',
    icon: ":scope > :first-child",
    title: ":scope > :nth-child(2)",
  },
}

async function measure(page, { row, icon, title }) {
  return page.$eval(
    row,
    (element, iconSelector, titleSelector) => {
      const box = element.getBoundingClientRect()
      const iconBox = element
        .querySelector(iconSelector)
        .getBoundingClientRect()
      const titleBox = element
        .querySelector(titleSelector)
        .getBoundingClientRect()
      return {
        height: Math.round(box.height * 2) / 2,
        iconCentreX:
          Math.round((iconBox.left + iconBox.width / 2 - box.left) * 2) / 2,
        iconCentreY:
          Math.round((iconBox.top + iconBox.height / 2 - box.top) * 2) / 2,
        titleStart: Math.round((titleBox.left - box.left) * 2) / 2,
      }
    },
    icon,
    title
  )
}

try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  const results = {}
  for (const [name, row] of Object.entries(ROWS)) {
    await page.goto(baseUrl + row.page, { waitUntil: "networkidle2" })
    await page.waitForSelector(row.row)
    for (const density of ["compact", "default", "spacious"]) {
      await page.evaluate((value) => {
        document.body.setAttribute("data-density", value)
      }, density)
      await new Promise((resolve) => setTimeout(resolve, 150))
      results[density] ??= {}
      results[density][name] = await measure(page, row)
    }
  }
  for (const [density, rows] of Object.entries(results)) {
    const { trace, ...others } = rows
    for (const [name, other] of Object.entries(others)) {
      assert.deepEqual(
        trace,
        other,
        `${density}: Trace's row differs from ${name}'s`
      )
    }
    console.log(`✓ ${density}`, JSON.stringify(trace))
  }
} finally {
  await browser.close()
}
