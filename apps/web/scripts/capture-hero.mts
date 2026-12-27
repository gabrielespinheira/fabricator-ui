/**
 * Capture the homepage hero's screen as markup, for each device and icon pack:
 * the block's HTML after its data has loaded and its chart has drawn.
 *
 * Usage (with the dev server running on :4000):
 *   bun run hero:capture
 *
 * Writes public/hero/<device>-<icon pack>.html, which the hero shows in the site's own
 * styles (device-snapshot.tsx): commit them with the block they show. Uses your
 * installed Chrome; set CHROME_PATH for another Chromium-based browser.
 */
import { existsSync } from "fs"
import fs from "fs/promises"
import path from "path"
import puppeteer, { type Browser } from "puppeteer-core"

import { getPreviewDevice, HERO_SCREEN } from "../app/(app)/(root)/_lib/look"
import {
  getSnapshotFile,
  SNAPSHOT_DEVICES,
  type SnapshotDevice,
} from "../app/(app)/(root)/_lib/snapshot"
import {
  ICON_LIBRARIES,
  SITE_SETTINGS_STORAGE_KEY,
  type SiteIconLibrary,
} from "../lib/site-settings"
import { SITE_STYLE_NAME } from "../lib/site-style"

const OUTPUT_DIR = path.resolve(import.meta.dirname, "../public/hero")
const BASE_URL = process.env.CAPTURE_URL ?? "http://localhost:4000"
const CHROME_PATH = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((candidate) => candidate !== undefined && existsSync(candidate))

const TIMEOUT_MS = 120_000
// The markup has stopped changing: nothing loading, nothing drawing.
const STILL_MS = 1500
// The screen's height in each frame (device-preview.tsx).
const HEIGHT: Record<SnapshotDevice, number> = { mac: 800, iphone: 780 }

async function captureDevice(
  browser: Browser,
  device: SnapshotDevice,
  iconLibrary: SiteIconLibrary
) {
  const page = await browser.newPage()
  await page.evaluateOnNewDocument(
    (key, settings) => localStorage.setItem(key, settings),
    SITE_SETTINGS_STORAGE_KEY,
    // Version 2 marks the pack as chosen (resolveStoredIconLibrary).
    JSON.stringify({ iconLibrary, iconPackVersion: 2 })
  )
  await page.setViewport({
    width: getPreviewDevice(device).viewport,
    height: HEIGHT[device],
  })
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ])
  await page.goto(`${BASE_URL}/view/${SITE_STYLE_NAME}/${HERO_SCREEN.name}`, {
    waitUntil: "domcontentloaded",
    timeout: TIMEOUT_MS,
  })
  await page.waitForSelector("html[data-preview-ready] h1", {
    timeout: TIMEOUT_MS,
  })
  await page.waitForFunction(
    () =>
      !document.querySelector(
        "[data-slot='view-preview'] :is([aria-busy='true'], [data-slot='skeleton'])"
      ),
    { timeout: TIMEOUT_MS }
  )
  const html = await page.evaluate(async (stillMs) => {
    const preview = document.querySelector("[data-slot='view-preview']")
    if (!preview) return ""
    await new Promise<void>((resolve) => {
      let timer = setTimeout(resolve, stillMs)
      new MutationObserver(() => {
        clearTimeout(timer)
        timer = setTimeout(resolve, stillMs)
      }).observe(preview, { attributes: true, childList: true, subtree: true })
    })
    const copy = document.createElement("div")
    copy.innerHTML = preview.innerHTML
    for (const script of copy.querySelectorAll("script, template")) {
      script.remove()
    }
    return copy.innerHTML
  }, STILL_MS)
  await page.close()
  if (!html) throw new Error(`Nothing to capture for ${device}`)
  return html
}

if (!CHROME_PATH) {
  throw new Error("Chrome not found. Set CHROME_PATH to a Chromium browser.")
}
const browser = await puppeteer.launch({
  executablePath: CHROME_PATH,
  headless: true,
})
try {
  await fs.mkdir(OUTPUT_DIR, { recursive: true })
  for (const device of SNAPSHOT_DEVICES) {
    for (const { value } of ICON_LIBRARIES) {
      const html = await captureDevice(browser, device, value)
      const file = getSnapshotFile(device, value)
      await fs.writeFile(path.join(OUTPUT_DIR, file), `${html}\n`)
      console.log(`- ${file}: ${Math.round(html.length / 1024)}KB`)
    }
  }
} finally {
  await browser.close()
}
