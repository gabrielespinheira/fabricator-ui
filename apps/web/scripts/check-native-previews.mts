import assert from "node:assert/strict"
import puppeteer from "puppeteer-core"

import { LIVE_NATIVE_PREVIEWS } from "./native-previews"

const origin = process.env.CAPTURE_URL ?? "http://localhost:4000"
const browser = await puppeteer.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" }
)
try {
  const page = await browser.newPage()
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(String(error)))
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text())
  })
  for (const [width, theme] of [
    [340, "dark"],
    [576, "light"],
  ] as const) {
    await page.setViewport({ width, height: 480 })
    for (const name of LIVE_NATIVE_PREVIEWS) {
      const url = new URL("/native-preview/index.html", origin)
      url.search = new URLSearchParams({ example: name, theme }).toString()
      process.stdout.write(`Checking ${name} in ${theme} mode\n`)
      await page.goto(url.href, { waitUntil: "domcontentloaded" })
      await page.waitForFunction(() => {
        const root = document.querySelector('[data-slot="fabricator-root"]')
        return (
          root &&
          Array.from(root.querySelectorAll("*")).some((element) => {
            const { width, height } = element.getBoundingClientRect()
            return width > 0 && height > 0 && element.childElementCount === 0
          })
        )
      })
      if (name === "badge") {
        assert.deepEqual(
          await page.$$eval('[data-slot="badge"]', (badges) =>
            badges.map((badge) => badge.textContent)
          ),
          ["Badge", "Secondary", "Destructive", "Outline"]
        )
      }
      if (name === "data-table") {
        assert.ok(
          await page.evaluate(() => {
            const table = document.querySelector(
              '[data-slot="data-table-table"]'
            )
            const viewport = document.querySelector(
              '[data-slot="data-table-viewport"]'
            )
            return (
              table && viewport && table.clientWidth >= viewport.clientWidth
            )
          }),
          "Table columns should span the viewport"
        )
        await page.click('[aria-label="Account"]')
        await page.waitForFunction(() =>
          document
            .querySelector('[data-slot="data-table-row"]')
            ?.textContent?.includes("Bloom")
        )
        await page.click('[aria-label="Select row 6"]')
        await page.waitForSelector('[data-slot="data-table-selection-bar"]')
        await page.click('[data-slot="data-table-edit-trigger"]')
        const input = 'input[aria-label="Seats"]'
        await page.waitForSelector(input)
        await page.click(input, { count: 3 })
        await page.keyboard.type("19")
        await page.keyboard.press("Enter")
        await page.waitForFunction(() =>
          document
            .querySelector('[data-slot="data-table-row"]')
            ?.textContent?.endsWith("19")
        )
        await page.type('input[aria-label="Search"]', "Orbit")
        await page.waitForFunction(() => {
          const rows = document.querySelectorAll('[data-slot="data-table-row"]')
          return rows.length === 1 && rows[0]?.textContent?.includes("Orbit")
        })
      }
      if (name === "switch") {
        await page.focus('[role="switch"]')
        await page.keyboard.press("Space")
        await page.waitForSelector('[role="switch"][aria-checked=true]')
      }
      if (name === "toast") {
        await page.click('[role="button"]')
        const action = '[data-slot="toast-action"]'
        await page.waitForSelector(action, { visible: true, timeout: 3000 })
        await page.click(action)
        await page.waitForSelector(action, { hidden: true, timeout: 2000 })
      }
      if (name === "dialog") {
        await page.focus('[role="button"]')
        await page.keyboard.press("Enter")
        await page.waitForSelector("input", { visible: true })
        await page.keyboard.press("Escape")
        await page.waitForSelector("input", { hidden: true })
      }
      assert.deepEqual(errors, [], url.href)
    }
  }
} finally {
  await browser.close()
}
