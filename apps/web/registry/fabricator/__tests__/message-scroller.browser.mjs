// Message Scroller's additions to the engine: the reader's place holds when
// content above changes height, without `overflow-anchor` (Safari has none,
// so it's switched off here), and following pauses while text is selected.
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

const url = `${process.env.CAPTURE_URL ?? "http://localhost:4000"}/examples/base-fabricator/message-scroller-demo`
const VIEWPORT = "[data-slot=message-scroller-viewport]"
const CONTENT = "[data-slot=message-scroller-content]"

const browser = await puppeteer.launch({ executablePath, headless: true })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 900, height: 700 })
  // Safari's behaviour in Chrome: no scroll anchoring.
  // Adopted before any script runs, so the scroller sees it as it mounts.
  await page.evaluateOnNewDocument(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(
      "[data-slot=message-scroller-viewport] { overflow-anchor: none !important; }"
    )
    document.adoptedStyleSheets = [sheet]
  })
  await page.goto(url, { waitUntil: "networkidle2" })
  await page.waitForSelector(`${CONTENT} > [data-message-id]`)
  assert.equal(
    await page.$eval(
      VIEWPORT,
      (element) => getComputedStyle(element).overflowAnchor
    ),
    "none"
  )

  // Scroll to the middle by hand, which releases following.
  await page.hover(VIEWPORT)
  await page.mouse.wheel({ deltaY: -60 })
  await new Promise((resolve) => setTimeout(resolve, 400))

  const result = await page.evaluate(
    async (viewportSelector, contentSelector) => {
      const viewport = document.querySelector(viewportSelector)
      const content = document.querySelector(contentSelector)
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve))
      const rows = [...content.querySelectorAll(":scope > [data-message-id]")]
      const [above, reader] = rows
      // Room below, so shrinking never clamps the view to the end (which
      // the engine reads as the reader reaching it, and follows again).
      const room = document.createElement("div")
      room.style.height = "800px"
      rows.at(-1).append(room)
      await frame()
      // Put the second row on the viewport's top edge.
      viewport.scrollTop +=
        reader.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top +
        20
      await frame()
      if (!reader || !above) return { error: "no row above the reader" }
      const before = reader.getBoundingClientRect().top
      // Content above grows, as a chain opening would.
      const grow = document.createElement("div")
      grow.style.height = "240px"
      above.append(grow)
      await frame()
      await frame()
      const grown = reader.getBoundingClientRect().top
      // And shrinks, as it folding would.
      grow.remove()
      await frame()
      await frame()
      const shrunk = reader.getBoundingClientRect().top
      return { before, grown, shrunk }
    },
    VIEWPORT,
    CONTENT
  )
  assert.ok(!result.error, result.error)
  assert.ok(
    Math.abs(result.grown - result.before) <= 1,
    `grew: ${JSON.stringify(result)}`
  )
  assert.ok(
    Math.abs(result.shrunk - result.before) <= 1,
    `shrank: ${JSON.stringify(result)}`
  )
  console.log("✓ the reader's place holds without overflow-anchor")

  // Back at the end, following: selecting text pauses it.
  await page.reload({ waitUntil: "networkidle2" })
  await page.waitForSelector(`${CONTENT} > [data-message-id]`)
  await new Promise((resolve) => setTimeout(resolve, 600))
  const selection = await page.evaluate(
    async (viewportSelector, contentSelector) => {
      const viewport = document.querySelector(viewportSelector)
      const content = document.querySelector(contentSelector)
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve))
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
      const distance = () =>
        viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop
      const rows = content.querySelectorAll(":scope > [data-message-id]")
      const last = rows[rows.length - 1]
      const append = () => {
        const row = document.createElement("p")
        row.textContent = "More of the reply. ".repeat(40)
        row.style.height = "300px"
        last.append(row)
      }
      const atStart = distance()
      // Select a word in the last reply, then let the reply grow.
      const range = document.createRange()
      range.selectNodeContents(last)
      document.getSelection().removeAllRanges()
      document.getSelection().addRange(range)
      await wait(50)
      const scrollTop = viewport.scrollTop
      append()
      await frame()
      await frame()
      await wait(100)
      const paused = viewport.scrollTop === scrollTop
      // Clearing the selection resumes following.
      document.getSelection().removeAllRanges()
      await wait(100)
      await frame()
      await frame()
      return { atStart, paused, resumed: distance() <= 8 }
    },
    VIEWPORT,
    CONTENT
  )
  assert.ok(
    selection.atStart <= 8,
    `starts at the end: ${JSON.stringify(selection)}`
  )
  assert.ok(
    selection.paused,
    `pauses while selecting: ${JSON.stringify(selection)}`
  )
  assert.ok(selection.resumed, `resumes after: ${JSON.stringify(selection)}`)
  console.log("✓ following pauses while text is selected, then resumes")
  // Rows that arrive in the middle, such as an earlier day's: the messages
  // they push down were there already, so the page stays where it is.
  await page.goto(url, { waitUntil: "networkidle2" })
  await page.waitForSelector(`${CONTENT} > [data-message-id]`)
  await page.hover(VIEWPORT)
  await page.mouse.wheel({ deltaY: -60 })
  await new Promise((resolve) => setTimeout(resolve, 400))
  const middle = await page.evaluate(
    async (viewportSelector, contentSelector) => {
      const viewport = document.querySelector(viewportSelector)
      const content = document.querySelector(contentSelector)
      const settle = () => new Promise((resolve) => setTimeout(resolve, 300))
      const row = (id, isAnchor) => {
        const element = document.createElement("div")
        element.dataset.messageId = id
        element.dataset.scrollAnchor = String(isAnchor)
        element.style.height = "120px"
        element.style.flexShrink = "0"
        return element
      }
      const rows = () => [
        ...content.querySelectorAll(":scope > [data-message-id]"),
      ]
      const [first] = rows()
      viewport.scrollTop = 0
      await settle()
      const before = first.getBoundingClientRect().top
      first.after(row("day-1", true), row("day-2", false), row("day-3", true))
      await settle()
      const inserted = first.getBoundingClientRect().top
      // A row replaced later doesn't make the day's messages new either.
      content
        .querySelector("[data-message-id=day-2]")
        .replaceWith(row("day-2b", false))
      await settle()
      const swapped = first.getBoundingClientRect().top
      // One sent after them all is new.
      rows().at(-1).after(row("sent", true))
      await settle()
      const sent = content
        .querySelector("[data-message-id=sent]")
        .getBoundingClientRect()
      const box = viewport.getBoundingClientRect()
      return {
        before,
        inserted,
        swapped,
        isSentInView: sent.top >= box.top - 1 && sent.top < box.bottom,
      }
    },
    VIEWPORT,
    CONTENT
  )
  assert.ok(
    Math.abs(middle.inserted - middle.before) <= 1 &&
      Math.abs(middle.swapped - middle.before) <= 1,
    `rows in the middle don't move it: ${JSON.stringify(middle)}`
  )
  assert.ok(middle.isSentInView, `a sent one does: ${JSON.stringify(middle)}`)
  console.log("✓ rows that arrive in the middle leave the page where it is")
  // Earlier rows that land with a jump, as when a search result is on a page
  // that has only just loaded: the jump still finishes.
  await page.goto(
    url.replace("message-scroller-demo", "message-scroller-commands"),
    { waitUntil: "networkidle2" }
  )
  await page.waitForSelector(`${CONTENT} > [data-message-id]`)
  await page.click("[data-slot=dropdown-menu-trigger]")
  await page.waitForSelector("[data-slot=dropdown-menu-item]")
  const jump = await page.evaluate(
    async (viewportSelector, contentSelector) => {
      const viewport = document.querySelector(viewportSelector)
      const content = document.querySelector(contentSelector)
      const target = content.querySelector("[data-message-id=command-compare]")
      const top = () =>
        target.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top
      const before = top()
      document.querySelectorAll("[data-slot=dropdown-menu-item]")[1].click()
      const rows = Array.from({ length: 3 }, (_, index) => {
        const row = document.createElement("div")
        row.dataset.messageId = `earlier-${index}`
        row.style.height = "200px"
        row.style.flexShrink = "0"
        return row
      })
      content.prepend(...rows)
      await new Promise((resolve) => setTimeout(resolve, 1000))
      return { before, after: top() }
    },
    VIEWPORT,
    CONTENT
  )
  assert.ok(
    jump.before < -100 && jump.after >= 0 && jump.after < 100,
    `a jump finishes as rows land above it: ${JSON.stringify(jump)}`
  )
  console.log("✓ a jump finishes when earlier rows land with it")
  // A message taller than the view leaves no room for its reply, so the page
  // follows the reply. A short one still goes to the top.
  for (const [height, follows] of [
    [1600, true],
    [120, false],
  ]) {
    await page.goto(url, { waitUntil: "networkidle2" })
    await page.waitForSelector(`${CONTENT} > [data-message-id]`)
    await new Promise((resolve) => setTimeout(resolve, 600))
    const sent = await page.evaluate(
      async (viewportSelector, contentSelector, messageHeight) => {
        const viewport = document.querySelector(viewportSelector)
        const content = document.querySelector(contentSelector)
        const settle = () => new Promise((resolve) => setTimeout(resolve, 300))
        const row = (id, isAnchor, rowHeight) => {
          const element = document.createElement("div")
          element.dataset.messageId = id
          element.dataset.scrollAnchor = String(isAnchor)
          element.style.height = `${rowHeight}px`
          element.style.flexShrink = "0"
          return element
        }
        const rows = content.querySelectorAll(":scope > [data-message-id]")
        const message = row("sent", true, messageHeight)
        const reply = row("reply", false, 60)
        rows[rows.length - 1].after(message, reply)
        await settle()
        const top = Math.round(
          message.getBoundingClientRect().top -
            viewport.getBoundingClientRect().top
        )
        const distances = []
        for (let index = 1; index <= 3; index++) {
          reply.style.height = `${60 + index * 90}px`
          await settle()
          distances.push(
            Math.round(
              viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop
            )
          )
        }
        return { distances, top }
      },
      VIEWPORT,
      CONTENT,
      height
    )
    assert.ok(
      sent.distances.every((distance) => distance <= 8) &&
        (follows ? sent.top < 0 : sent.top >= 0),
      `a sent message of ${height}px: ${JSON.stringify(sent)}`
    )
  }
  console.log("✓ a message too tall to leave room for its reply is followed")
  // Swapping the transcript with a `scrollKey`: each one keeps its own place.
  await page.goto(url.replace("message-scroller-demo", "thread-days"), {
    waitUntil: "networkidle2",
  })
  await page.waitForSelector(`${CONTENT} > [data-message-id]`)
  await new Promise((resolve) => setTimeout(resolve, 600))
  const show = async (label) => {
    await page.evaluate((name) => {
      ;[...document.querySelectorAll("[data-slot=toggle-group-item]")]
        .find((item) => item.textContent === name)
        .click()
    }, label)
    await new Promise((resolve) => setTimeout(resolve, 600))
  }
  const place = () => page.$eval(VIEWPORT, (element) => element.scrollTop)
  const end = await place()
  await page.hover(VIEWPORT)
  await page.mouse.wheel({ deltaY: -240 })
  await new Promise((resolve) => setTimeout(resolve, 600))
  const left = await place()
  assert.ok(left < end - 100, `scrolled up: ${JSON.stringify({ end, left })}`)
  await show("Billing")
  const other = await place()
  assert.ok(
    Math.abs(other - left) > 1,
    `the other transcript opens at its own place: ${JSON.stringify({ left, other })}`
  )
  await show("Uploads")
  const back = await place()
  assert.ok(
    Math.abs(back - left) <= 1,
    `returns to its place: ${JSON.stringify({ left, back })}`
  )
  console.log("✓ a swapped transcript comes back where it was left")
} finally {
  await browser.close()
}
