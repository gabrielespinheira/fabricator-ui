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
      if (name === "switch") {
        await page.focus('[aria-label="Airplane mode"]')
        await page.keyboard.press("Space")
        await page.waitForSelector(
          '[aria-label="Airplane mode"][aria-checked=false]'
        )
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
