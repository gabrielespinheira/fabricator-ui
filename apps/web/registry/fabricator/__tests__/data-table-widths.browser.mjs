// Run with the dev server up: node registry/fabricator/__tests__/data-table-widths.browser.mjs
// Checks how wide the columns are: filling the table, resizing from the width
// on screen, and fitting a column to its contents.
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
const base = process.env.DATA_TABLE_BASE ?? "base"
const browser = await puppeteer.launch({ executablePath, headless: true })

const ROW = '[data-slot="data-table-row"]'

async function settle(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  )
}

try {
  const page = await browser.newPage()
  // Widths: columns fill a wide table, a narrow one scrolls at their sizes,
  // and a double-click fits a column to its contents.
  await page.goto(
    `${baseUrl}/examples/${base}-fabricator/data-table-variants`,
    { waitUntil: "networkidle0" }
  )
  const widths = () =>
    page.evaluate(() => {
      const viewport = document.querySelector(
        '[data-slot="data-table-viewport"]'
      )
      const row = viewport.querySelector("thead tr")
      const heads = [...row.querySelectorAll("th[data-column-id]")]
      return {
        room: viewport.clientWidth,
        scroll: viewport.scrollWidth,
        filler: row.querySelector("th[aria-hidden]").getBoundingClientRect()
          .width,
        heads: heads.map((head) => head.getBoundingClientRect().width),
        kinds: heads.map((head) => head.dataset.kind ?? ""),
      }
    })
  await page.setViewport({ width: 1900, height: 900 })
  await settle(page)
  const wide = await widths()
  assert.ok(wide.filler <= 2, `columns fill the table (${wide.filler} left)`)
  assert.ok(wide.scroll <= wide.room, "filling it never makes it scroll")
  await page.setViewport({ width: 400, height: 900 })
  await settle(page)
  const narrow = await widths()
  assert.ok(narrow.scroll > narrow.room, "a narrow table scrolls")
  assert.ok(
    narrow.heads.every((width, index) => width <= wide.heads[index]),
    "columns go back to their sizes"
  )
  await page.setViewport({ width: 1900, height: 900 })
  await settle(page)

  const second = wide.kinds.flatMap((kind, index) => (kind ? [] : [index]))[1]
  const edge = async () => {
    const heads = await page.$$(
      '[data-slot="data-table-viewport"] th[data-column-id]'
    )
    const box = await heads[second].boundingBox()
    return { x: box.x + box.width - 4, y: box.y + box.height / 2 }
  }
  // A press alone changes nothing.
  let at = await edge()
  await page.mouse.click(at.x, at.y)
  await settle(page)
  assert.deepEqual((await widths()).heads, wide.heads)
  // The edge follows the pointer from the width on screen, and the columns
  // before it hold still.
  await new Promise((resolve) => setTimeout(resolve, 600))
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x - 40, at.y, { steps: 8 })
  await page.mouse.up()
  await settle(page)
  const dragged = await widths()
  assert.ok(
    Math.abs(dragged.heads[second] - (wide.heads[second] - 40)) <= 1.5,
    `the edge follows the pointer (${wide.heads[second]} to ${dragged.heads[second]})`
  )
  assert.deepEqual(
    dragged.heads.slice(0, second).map(Math.round),
    wide.heads.slice(0, second).map(Math.round)
  )
  assert.ok(dragged.filler <= 2, "the columns after it take up the room")
  // Down to its smallest, then fitted: nothing in the column is cut.
  at = await edge()
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x - 400, at.y, { steps: 8 })
  await page.mouse.up()
  await settle(page)
  const small = await widths()
  at = await edge()
  await page.mouse.click(at.x, at.y, { count: 2 })
  await settle(page)
  const fitted = await widths()
  assert.ok(
    fitted.heads[second] > small.heads[second],
    `a double-click widens it (${small.heads[second]} to ${fitted.heads[second]})`
  )
  const cut = await page.$$eval(
    `${ROW}`,
    (rows, index) =>
      rows.flatMap((row) => {
        const cell = row.querySelectorAll('[data-slot="data-table-cell"]')[
          index
        ]
        return [cell, ...cell.querySelectorAll("*")]
          .filter(
            (part) =>
              getComputedStyle(part).textOverflow === "ellipsis" &&
              part.scrollWidth > part.clientWidth
          )
          .map((part) => part.textContent)
      }),
    second
  )
  assert.deepEqual(cut, [], "nothing in a fitted column is cut")

  console.log("data-table-widths: ok")
} finally {
  await browser.close()
}
