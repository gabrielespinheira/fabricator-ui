// Columns made from properties, in a real browser: every type read and edited
// in its cell, by pointer and by keyboard (data-table-properties.fixture.tsx).
//
// bun registry/fabricator/__tests__/data-table-properties.browser.mjs
import assert from "node:assert/strict"

import { openFixtures, runAxe } from "./fixture-page.mjs"

const fixtures = await openFixtures("data-table-properties", {
  stylesheet: true,
})
const only = process.argv[2]
async function scene(name, title, run, options) {
  if (only && only !== title) return
  const page = await fixtures.open(name, options)
  try {
    await run(page)
  } catch (error) {
    await page.screenshot({ path: `/tmp/table-properties.png` })
    await fixtures.close().catch(() => {})
    throw error
  }
  await page.close()
  console.log(`  ${title}`)
}

const PANEL = '[data-slot="popover-content"]'
/** The fixture's properties, in their order. */
const COLUMNS =
  "name stage tags budget due run live public phone link effort color score files start created".split(
    " "
  )
const cell = (row, column) =>
  `[data-slot="data-table-row"]:nth-of-type(${row}) > td:nth-of-type(${COLUMNS.indexOf(column) + 1})`
const trigger = (row, column) =>
  `${cell(row, column)} [data-slot="data-table-edit-trigger"]`
const named = (role, name) =>
  `xpath/.//*[@role="${role}"][normalize-space()="${name}"]`
const button = (name) => `xpath/.//button[normalize-space()="${name}"]`
const saved = (page) => page.evaluate(() => window.__saved)
const clear = (page) =>
  page.evaluate(() => {
    window.__saved = []
  })
async function expectSaved(page, ...wanted) {
  await page
    .waitForFunction(
      (text) => JSON.stringify(window.__saved) === text,
      { timeout: 3000 },
      JSON.stringify(wanted)
    )
    .catch(async () => assert.deepEqual(await saved(page), wanted))
  await clear(page)
}
const closed = (page) =>
  page.waitForFunction(
    (panel) => !document.querySelector(panel),
    { timeout: 4000 },
    PANEL
  )
/** Whether the focus is back on the cell, ready for the arrow keys. */
const expectFocus = (page, selector) =>
  page
    .waitForFunction(
      (target) => document.activeElement === document.querySelector(target),
      { timeout: 3000 },
      selector
    )
    .catch(async () =>
      assert.fail(
        `the focus is on ${await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200))}, not ${selector}`
      )
    )
async function open(page, row, column) {
  const target = await page.waitForSelector(trigger(row, column))
  await target.evaluate((node) =>
    node.scrollIntoView({ block: "nearest", inline: "center" })
  )
  await target.focus()
  await page.keyboard.press("Enter")
  await page.waitForSelector(PANEL)
  await page.settle()
}

await scene("read", "properties read as they do on a card", async (page) => {
  const text = (row, column) =>
    page.$eval(cell(row, column), (node) => node.textContent.trim())
  assert.equal(await text(1, "stage"), "Doing")
  assert.equal(await text(1, "budget"), "$1,200")
  assert.equal(await text(1, "effort"), "3 pts")
  assert.equal(await text(3, "budget"), "–")
  assert.equal(await page.$('[data-slot="data-table-edit-trigger"]'), null)
  assert.deepEqual(await runAxe(page), [])
})

await scene("edit", "a field takes its cell's place", async (page) => {
  await open(page, 1, "name")
  // Once it has grown into place, its corner is the cell's.
  await page.waitForFunction(
    (...selectors) => {
      const [panel, place] = selectors.map((selector) =>
        document.querySelector(selector).getBoundingClientRect()
      )
      return (
        Math.abs(panel.top - place.top) <= 1 &&
        Math.abs(panel.left - place.left) <= 1
      )
    },
    {},
    PANEL,
    cell(1, "name")
  )
  // What it holds is picked, so typing replaces it.
  await page.keyboard.type("Summer launch")
  await page.keyboard.press("Enter")
  await expectSaved(page, ["a", "name", "Summer launch"])
  await closed(page)
  await expectFocus(page, trigger(1, "name"))

  // Escape drops what was typed, and nothing is saved.
  await page.keyboard.press("Enter")
  await page.waitForSelector(`${PANEL} input`)
  await page.settle()
  await page.keyboard.type("Nope")
  await page.keyboard.press("Escape")
  await closed(page)
  await expectSaved(page)
  await expectFocus(page, trigger(1, "name"))

  // Pressing elsewhere saves.
  await open(page, 2, "name")
  await page.keyboard.type("Winter sale")
  await page.mouse.click(20, 800)
  await expectSaved(page, ["b", "name", "Winter sale"])
  await closed(page)

  // Leaving it as it was says nothing.
  await open(page, 2, "name")
  await page.keyboard.press("Enter")
  await closed(page)
  await expectSaved(page)
})

await scene("edit", "a value that can't be kept says why", async (page) => {
  await open(page, 1, "name")
  await page.keyboard.type("Taken")
  await page.keyboard.press("Enter")
  const alert = await page.waitForSelector(`${PANEL} [role="alert"]`)
  assert.equal(
    await alert.evaluate((node) => node.textContent),
    "That name is taken."
  )
  await expectFocus(page, `${PANEL} input`)
  assert.deepEqual(await runAxe(page, PANEL), [])
  await expectSaved(page)
  // Put right, it saves.
  await page.keyboard.press("End")
  await page.keyboard.type(" back")
  await page.keyboard.press("Enter")
  await expectSaved(page, ["a", "name", "Taken back"])
  await closed(page)

  // Leaving by the pointer says it too, and leaving again drops it.
  await open(page, 1, "name")
  await page.keyboard.type("Taken")
  await page.mouse.click(20, 800)
  await page.waitForSelector(`${PANEL} [role="alert"]`)
  await expectFocus(page, `${PANEL} input`)
  await page.settle()
  await page.mouse.click(20, 800)
  await closed(page)
  await expectSaved(page)
})

await scene("edit", "lists and calendars open under it", async (page) => {
  await open(page, 1, "stage")
  assert.deepEqual(await runAxe(page, PANEL), [])
  await page.keyboard.type("Done")
  await page.keyboard.press("Enter")
  await expectSaved(page, ["a", "stage", "done"])
  await closed(page)
  await expectFocus(page, trigger(1, "stage"))
  await page.keyboard.press("ArrowRight")
  await expectFocus(page, trigger(1, "tags"))

  // Several stay open; one typed anew is made.
  await open(page, 2, "tags")
  await (await page.waitForSelector(named("option", "Print"))).click()
  await expectSaved(page, ["b", "tags", ["print"]])
  await page.type(`${PANEL} input`, "Podcast")
  await page.waitForFunction(() =>
    document.querySelector('[role="option"]')?.textContent.includes("Podcast")
  )
  await page.keyboard.press("Enter")
  await expectSaved(page, ["b", "tags", ["print", "new-1-Podcast"]])
  await page.keyboard.press("Escape")
  await closed(page)

  await open(page, 2, "due")
  await (await page.waitForSelector(`${PANEL} [role="grid"] button`)).click()
  await page.waitForFunction(() => window.__saved.length === 1)
  const [[, , day]] = await saved(page)
  assert.match(day, /^\d{4}-\d{2}-\d{2}$/)
  await clear(page)
  await closed(page)

  await open(page, 1, "due")
  await (await page.waitForSelector(button("Clear"))).click()
  await expectSaved(page, ["a", "due", null])
  await closed(page)

  // A range that ends sooner is another range, though it starts the same.
  await open(page, 1, "run")
  const day3 = await page.waitForSelector(
    `xpath/.//*[@role="grid"]//button[normalize-space()="3"]`
  )
  await day3.click()
  await page.keyboard.press("Escape")
  await closed(page)
  assert.ok((await saved(page)).length > 0)
  await clear(page)
})

await scene("edit", "every other type edits too", async (page) => {
  const type = async (row, column, text) => {
    await open(page, row, column)
    await page.keyboard.down("Meta")
    await page.keyboard.press("a")
    await page.keyboard.up("Meta")
    await page.keyboard.type(text)
    await page.keyboard.press("Enter")
  }
  await type(1, "budget", "950")
  await expectSaved(page, ["a", "budget", 950])
  await closed(page)
  await type(2, "phone", "2025550123")
  await page.waitForFunction(() => window.__saved.length === 1)
  assert.match((await saved(page))[0][2], /^\+\d+$/)
  await clear(page)
  await closed(page)
  await type(2, "link", "fabricator.sharphaw.com")
  await expectSaved(page, ["b", "link", "https://fabricator.sharphaw.com"])
  await closed(page)

  await (
    await page.waitForSelector(`${cell(1, "live")} [role="checkbox"]`)
  ).click()
  await expectSaved(page, ["a", "live", false])
  await (
    await page.waitForSelector(`${cell(1, "public")} [role="switch"]`)
  ).click()
  await expectSaved(page, ["a", "public", true])

  // The app's own type, with its own editor.
  await open(page, 1, "effort")
  await (await page.waitForSelector(button("Eight points"))).click()
  await expectSaved(page, ["a", "effort", 8])
  await page.keyboard.press("Escape")
  await closed(page)

  for (const column of ["color", "score", "files", "start"]) {
    await open(page, 1, column)
    assert.deepEqual(await runAxe(page, PANEL), [], column)
    // A focused file says its name first, and Escape takes that away.
    if (column === "files") await page.keyboard.press("Escape")
    await page.keyboard.press("Escape")
    await closed(page)
    await expectSaved(page)
  }
  // Read-only types never open.
  assert.equal(await page.$(trigger(1, "created")), null)
  assert.deepEqual(await runAxe(page), [])
})

await scene("open", "editing a cell never opens its row", async (page) => {
  const opened = () => page.evaluate(() => window.__opened)
  // By pointer: the option sits in a panel of its own, outside the row.
  await (await page.waitForSelector(trigger(2, "stage"))).click()
  await page.waitForSelector(PANEL)
  await page.settle()
  await (await page.waitForSelector(named("option", "Done"))).click()
  await expectSaved(page, ["b", "stage", "done"])
  await closed(page)
  assert.deepEqual(await opened(), [])

  // The panel around a field is no part of the row either.
  await open(page, 2, "effort")
  await (await page.waitForSelector(PANEL)).evaluate((panel) => panel.click())
  assert.deepEqual(await opened(), [])
  await page.keyboard.press("Escape")
  await closed(page)

  // The row still opens from a cell that has nothing of its own to press.
  await page.$eval(cell(3, "created"), (node) => node.click())
  assert.deepEqual(await opened(), ["c"])
})

// A cell people edit is a button, one they can't is text in the cell, and a
// phone number is the table's own text: a row reads as one line all the same.
await scene("edit", "a row's words share one line", async (page) => {
  const columns = "name stage budget due run phone effort color start created"
  const middles = await Promise.all(
    columns.split(" ").map((column) =>
      page.$eval(cell(1, column), (node) => {
        const words = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
        const range = document.createRange()
        range.selectNodeContents(words.nextNode())
        const { top, bottom } = range.getBoundingClientRect()
        return (top + bottom) / 2
      })
    )
  )
  const spread = Math.max(...middles) - Math.min(...middles)
  assert.ok(spread < 0.3, `${columns} sit at ${middles.join(" ")}`)
})

await fixtures.close()
console.log("A Data Table reads and edits properties.")
