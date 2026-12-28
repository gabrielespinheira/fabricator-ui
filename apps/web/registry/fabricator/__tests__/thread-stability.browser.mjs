// A reply only grows at its end: once a line, a card or a paragraph is on the
// page, nothing the run does may move it, and the composer keeps its place.
// Records every frame of a whole run (work, an approval, tests, the answer)
// and fails with what moved. Needs the site running.
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import puppeteer from "puppeteer-core"

const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((candidate) => candidate && existsSync(candidate))
assert.ok(executablePath, "Set CHROME_PATH to an installed Chromium browser")

const url = `${process.env.CAPTURE_URL ?? "http://localhost:4000"}/examples/base-fabricator/thread-agent`

const browser = await puppeteer.launch({ executablePath, headless: true })
try {
  for (const viewport of [
    { width: 900, height: 700 },
    { width: 390, height: 760 },
  ]) {
    const page = await browser.newPage()
    await page.setViewport(viewport)
    await page.goto(url, { waitUntil: "domcontentloaded" })
    await page.waitForFunction(() => {
      const field = document.querySelector("textarea")
      return (
        field &&
        Object.keys(field).some((key) => key.startsWith("__reactProps"))
      )
    })

    await page.evaluate(() => {
      const WRITTEN = [
        "[data-slot=chain-of-thought-header]",
        "[data-slot=tool-call]",
        "[data-slot=tool-call-group]",
        "[data-slot=chain-of-thought-message]",
        "[data-slot=reasoning]",
        "[data-slot=tool-approval]",
        "[data-slot=questionnaire]",
        "[data-slot=thread-user-message]",
        "[data-slot=message-response] > *",
      ].join(",")
      const record = { frames: 0, lines: 0, moved: [], composer: [] }
      const places = new WeakMap()
      let composerTop
      window.__stability = record
      const read = () => {
        const content = document.querySelector(
          "[data-slot=message-scroller-content]"
        )
        if (content) {
          record.frames++
          const origin = content.getBoundingClientRect().top
          for (const line of content.querySelectorAll(WRITTEN)) {
            // What is still running holds the last row until it's done.
            if (line.closest("[data-status=running],[data-status=pending]")) {
              const slot = line.dataset.slot
              if (slot === "tool-call" || slot === "tool-call-group") continue
            }
            const box = line.getBoundingClientRect()
            if (box.height === 0) continue
            const top = box.top - origin
            const before = places.get(line)
            if (before === undefined) record.lines++
            else if (Math.abs(before - top) > 1) {
              record.moved.push(
                `${line.dataset.slot ?? line.tagName} "${line.textContent.slice(0, 40)}" ${Math.round(before)} → ${Math.round(top)}`
              )
            }
            places.set(line, top)
          }
          const input = document.querySelector(
            "[data-slot=thread-composer] [data-slot=chat-input]"
          )
          // The first message takes the composer from the middle to the end.
          if (input && content.querySelector("[data-slot=tool-call]")) {
            const top = input.getBoundingClientRect().top
            if (composerTop !== undefined && Math.abs(top - composerTop) > 1) {
              record.composer.push(
                `${Math.round(composerTop)} → ${Math.round(top)}`
              )
            }
            composerTop = top
          }
        }
        requestAnimationFrame(read)
      }
      requestAnimationFrame(read)
    })

    await page.type("textarea", "Fix the draft bug")
    await page.keyboard.press("Enter")
    const allow = await page.waitForSelector(
      "[data-slot=tool-approval] button",
      { timeout: 20_000 }
    )
    // The card settles before it's pressed, as a person would.
    await new Promise((resolve) => setTimeout(resolve, 400))
    await allow.click()
    await page.waitForFunction(
      () => /Worked for/.test(document.body.innerText),
      { timeout: 25_000 }
    )
    await new Promise((resolve) => setTimeout(resolve, 600))

    const record = await page.evaluate(() => window.__stability)
    const where = `at ${viewport.width}px`
    assert.ok(record.frames > 60, `recorded ${record.frames} frames ${where}`)
    assert.ok(record.lines >= 5, `saw ${record.lines} lines ${where}`)
    assert.deepEqual(record.moved, [], `written lines moved ${where}`)
    assert.deepEqual(record.composer, [], `the composer moved ${where}`)
    console.log(
      `${where}: ${record.lines} lines over ${record.frames} frames, none moved`
    )
    await page.close()
  }
} finally {
  // A Chrome helper can outlive its browser with the pipes open, and Node
  // would wait on them for good.
  await Promise.race([
    browser.close(),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ])
}
process.exit()
