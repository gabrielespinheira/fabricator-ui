// Run with the site up: bun registry/fabricator/__tests__/sounds.browser.mjs
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import puppeteer from "puppeteer-core"

import { SOUND_DEFINITIONS } from "../shared/lib/sound-recipes.ts"

const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((path) => path && existsSync(path))
assert.ok(executablePath, "Set CHROME_PATH to an installed Chromium browser")
const origin = process.env.CAPTURE_URL ?? "http://localhost:4000"
const browser = await puppeteer.launch({ executablePath, headless: true })
try {
  const page = await browser.newPage()
  // Exercise the real document listener and graph, recording the frequencies
  // scheduled on each oscillator without sending anything to the speakers.
  await page.evaluateOnNewDocument(() => {
    window.tones = []
    const oscillator = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () {
      const node = oscillator.call(this)
      const set = node.frequency.setValueAtTime
      node.frequency.setValueAtTime = function (hz, at) {
        window.tones.push(hz)
        return set.call(this, hz, at)
      }
      return node
    }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target instanceof AudioDestinationNode) return target
      return connect.call(this, target, ...args)
    }
  })
  await page.goto(origin + "/docs/foundations/sounds", {
    waitUntil: "networkidle2",
    timeout: 60000,
  })
  await page.waitForSelector("#sound-playground-checkbox")
  async function check(action, ...names) {
    if (action.startsWith("/")) await page.keyboard.press(action.slice(1))
    else if (action.startsWith("[")) await page.click(action)
    else {
      const handle = await page.evaluateHandle(
        (name) =>
          [...document.querySelectorAll('button,label,[role="menuitem"]')].find(
            (element) =>
              element.textContent.trim() === name && !element.closest("[inert]")
          ),
        action
      )
      assert.ok(handle.asElement(), action)
      await handle.asElement().click()
    }
    // Include exit animation cleanup, which must not replay a close.
    await new Promise((resolve) => setTimeout(resolve, 350))
    const expected = names.flatMap((name) =>
      SOUND_DEFINITIONS.find((s) => s.name === name)
        .partials.filter((p) => p.wave !== "noise")
        .map((p) => p.freq)
    )
    assert.deepEqual(
      await page.evaluate(() => window.tones.splice(0)),
      expected,
      action
    )
  }
  await check("Activity", "note")
  await check("Settings", "note")
  await check("Settings")
  await check("/ArrowLeft")
  await check("/Enter", "note")
  await check("Remember me", "check")
  await check("Notifications", "toggle-off")
  await check("Notifications", "toggle-on")
  await check("Menu", "pop")
  await check("Profile", "tick")
  await check("Dialog", "open")
  await check("/Escape", "close")
  await check("Sheet", "slide-in")
  await check("/Escape", "slide-out")
  await check("Alert dialog", "alert")
  await check("Cancel", "close")
  await check("Delete", "alert")
  await check('[data-slot="alert-dialog-content"] [data-sound="none"]', "thud")
  await check("Undo delete", "success")
  await check("Error", "error")
  await check("Sound")
  await check("Settings")
  await check('[data-preview-sound="note"]', "note")
  await check("Sound")

  await page.goto(origin + "/docs/components/drawer", {
    waitUntil: "networkidle2",
    timeout: 60000,
  })
  await page.waitForSelector('[data-slot="drawer-trigger"]')
  await check("Open Drawer", "slide-in")
  await check("/Escape", "slide-out")
} finally {
  await browser.close()
}
