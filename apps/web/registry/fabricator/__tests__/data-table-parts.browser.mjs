// What an app changes about a Data Table, in a real browser, on tables of its
// own (data-table-parts.fixture.tsx): one line, groups, commands and parts.
//
// bun registry/fabricator/__tests__/data-table-parts.browser.mjs
import assert from "node:assert/strict"

import { openFixtures, runAxe } from "./fixture-page.mjs"

const fixtures = await openFixtures("data-table-parts", { stylesheet: true })

const only = process.argv[2]
async function scene(name, title, run, options) {
  if (only && only !== name) return
  const page = await fixtures.open(name, options)
  try {
    await run(page)
  } catch (error) {
    await page.screenshot({ path: `/tmp/table-${name}.png` })
    await fixtures.close().catch(() => {})
    throw error
  }
  await page.close()
  console.log(`  ${title}`)
}

const ROW = '[data-slot="data-table-row"]'
const GROUP = '[data-slot="data-table-group-row"]'
const TABLE = '[data-slot="data-table-table"]'
const VIEWPORT = '[data-slot="data-table-viewport"]'
const labelled = (name) => `[aria-label="${name}"]`
const told = (page) => page.evaluate(() => window.__table.told)
const clear = (page) =>
  page.evaluate(() => {
    window.__table.told = []
  })
const waitForTold = (page, wanted) =>
  page
    .waitForFunction(
      (text) => JSON.stringify(window.__table.told) === text,
      {},
      JSON.stringify(wanted)
    )
    .catch(async () => {
      assert.deepEqual(await told(page), wanted)
    })
const texts = (page, selector) =>
  page.$$eval(selector, (nodes) => nodes.map((node) => node.textContent.trim()))
const rowOf = (name) =>
  `xpath/.//tr[@data-slot="data-table-row"][.//*[normalize-space()="${name}"]]`
/** By its name, whatever shortcut stands after it. */
const menuItem = (name) =>
  `xpath/.//*[@role="menuitem"][span[normalize-space()="${name}"]]`
const button = (name) => `xpath/.//button[normalize-space()="${name}"]`
const press = async (page, selector, options) => {
  const target = await page.waitForSelector(selector, { visible: true })
  await target.click(options)
  await page.settle()
}
const waitForClosed = (page) =>
  page.waitForFunction(
    () =>
      !document.querySelector(
        "[data-slot=dropdown-menu-content], [data-slot=popover-content]"
      )
  )
/** The group's button, whether it's open, and where its header is drawn. */
const groups = (page) =>
  page.$$eval(GROUP, (rows) =>
    rows.map((row) => {
      const trigger = row.querySelector("button[aria-expanded]")
      const name = trigger?.querySelector(".sr-only")?.textContent
      return `${name} ${trigger?.getAttribute("aria-expanded")}`
    })
  )
const rowCount = (page) =>
  page.$eval(TABLE, (table) => Number(table.getAttribute("aria-rowcount")))

await scene("line", "one line is a whole table", async (page) => {
  assert.equal(await rowCount(page), 31)
  await page.type('input[aria-label="Search"]', "task 3")
  await page.waitForFunction(
    (row) => document.querySelectorAll(row).length === 2,
    {},
    ROW
  )
  await press(page, rowOf("Task 30"))
  assert.equal(
    await page.$eval(`${ROW}[data-open]`, (row) => row.ariaCurrent),
    "true"
  )
  await press(page, labelled("Select row 1"))
  await page.waitForSelector(
    '[data-slot="data-table-selection-bar"][data-state="open"]'
  )
  assert.equal(
    await page.$eval('[data-slot="data-table"]', (table) => table.ariaLabel),
    "Tasks"
  )
  assert.deepEqual(await runAxe(page), [])
})

await scene("groups", "10,000 rows group, fold and hide", async (page) => {
  assert.deepEqual(await groups(page), ["Doing, 1,000 true"])
  assert.equal(await rowCount(page), 10_005)

  // Folding by keyboard keeps the focus on the header.
  await page.focus(`${GROUP} button`)
  await page.keyboard.press("Enter")
  await page.waitForFunction(
    (group) => document.querySelectorAll(group).length === 2,
    {},
    GROUP
  )
  assert.deepEqual(await groups(page), [
    "Doing, 1,000 false",
    "Review, 1,000 true",
  ])
  assert.equal(
    await page.evaluate(
      () => document.activeElement.querySelector(".sr-only")?.textContent
    ),
    "Doing, 1,000"
  )

  // The header of the group in view sticks under the table's.
  await page.$eval(VIEWPORT, (viewport) => {
    viewport.scrollTop = 20_000
  })
  await page.waitForFunction(
    (group) => document.querySelector(group)?.textContent.includes("Review"),
    {},
    GROUP
  )
  await page.settle()
  const stuck = await page.evaluate((group) => {
    const cell = document.querySelector(`${group} td`)
    const head = document.querySelector("th")
    return Math.round(
      cell.getBoundingClientRect().top - head.getBoundingClientRect().bottom
    )
  }, GROUP)
  assert.equal(stuck, 0, "the header is right under the table's")

  // Folding it from there keeps it under the pointer.
  await press(page, `${GROUP} button[aria-expanded="true"]`)
  await page.waitForFunction(
    (group) =>
      [...document.querySelectorAll(group)].some((row) =>
        row.textContent.includes("Done")
      ),
    {},
    GROUP
  )
  const [doing, review] = await groups(page)
  assert.deepEqual(
    [doing, review],
    ["Doing, 1,000 false", "Review, 1,000 false"]
  )

  // Everything picks folded rows, and leaves out a hidden group.
  await page.hover(GROUP)
  await press(page, labelled("Doing options"))
  await press(page, menuItem("Hide group"))
  await waitForClosed(page)
  assert.deepEqual(await page.evaluate(() => window.__table.grouping.hidden), [
    "doing",
  ])
  await press(page, labelled("Select all rows"))
  await waitForTold(page, [9000])
  assert.deepEqual(await runAxe(page), [])

  // Table settings bring it back.
  await press(page, labelled("Table settings"))
  await press(page, labelled("Show Doing"))
  await page.waitForFunction(() => window.__table.grouping.hidden.length === 0)
  await page.keyboard.press("Escape")
  await waitForClosed(page)
})

await scene("pages", "a group goes on over a page", async (page) => {
  assert.deepEqual(await groups(page), [
    "Doing, 3 true",
    "Review, 3 true",
    "Done, 24 true",
  ])
  await press(page, labelled("Next page"))
  await page.waitForFunction(
    (group) => document.querySelectorAll(group).length === 1,
    {},
    GROUP
  )
  assert.deepEqual(await groups(page), ["Done, 24, continued true"])
  assert.equal((await page.$$(ROW)).length, 5)
})

await scene("remote", "a loader's groups are in place first", async (page) => {
  await page.waitForSelector(ROW)
  assert.deepEqual(await groups(page), ["Doing, 1,000 true"])
  await clear(page)
  // Folding the first group shows the next one, whose rows load by place.
  await press(page, `${GROUP} button`)
  await page.waitForFunction(() =>
    window.__table.told.some(
      ([what, offset]) => what === "load" && offset === 1000
    )
  )
  await page.waitForSelector(rowOf("Task 2"))
})

await scene("commands", "a table follows an app's commands", async (page) => {
  // Its own row menu, by the button, the pointer and the keyboard.
  await page.hover(rowOf("Task 1"))
  await press(page, labelled("Task 1 options"))
  await press(page, menuItem("Archive"))
  await waitForTold(page, [["archive", "t1"]])
  await waitForClosed(page)
  await page.waitForFunction(
    () => document.activeElement?.ariaLabel === "Task 1 options"
  )
  await press(page, rowOf("Task 2"), { button: "right" })
  await page.waitForSelector(menuItem("Open"))
  await page.keyboard.press("Escape")
  await waitForClosed(page)
  // An icon in the row is the row too.
  await page.$eval(`${ROW}:nth-of-type(2) svg`, (icon) =>
    icon.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true })
    )
  )
  await page.waitForSelector(menuItem("Open"))
  await page.keyboard.press("Escape")
  await waitForClosed(page)

  // Rules per row: every fourth is locked.
  await clear(page)
  await press(page, `${ROW}:nth-of-type(1) [data-type="number"]`)
  await press(page, `${ROW}:nth-of-type(4) [data-type="number"]`)
  await waitForTold(page, [["open", "t1", "pointer"]])
  assert.equal(
    await page.$eval(labelled("Select row 4"), (box) => box.disabled),
    true
  )
  const editable = await page.$$eval(ROW, (rows) =>
    rows.slice(0, 5).map((row) => row.querySelector("[data-editable]") !== null)
  )
  assert.deepEqual(editable, [true, true, true, false, true])

  // A key acts on the row the focus is in, never while typing.
  await clear(page)
  await page.focus(`${ROW}:nth-of-type(3)`)
  await page.keyboard.press("e")
  await waitForTold(page, [["archive", "t3"]])
  await clear(page)
  await press(
    page,
    `${ROW}:nth-of-type(3) [data-slot="data-table-edit-trigger"]`
  )
  await page.waitForSelector('[data-slot="data-table-edit-input"]')
  await page.keyboard.type("e")
  await page.keyboard.press("Enter")
  await waitForTold(page, [["change", "t3", "name", "e"]])

  // The column menu: no Pin, no filter, and a command of its own.
  await clear(page)
  await page.hover('[data-column-id="points"]')
  await press(page, labelled("Points options"))
  assert.equal(await page.$(button("Pin")), null)
  assert.equal(await page.$('[data-slot="data-table-filter"]'), null)
  await press(page, button("Copy name"))
  await waitForTold(page, [["copy", "points"]])
  await page.keyboard.press("Escape")
  await waitForClosed(page)

  // The picked rows, from the bar the table shows by itself.
  await clear(page)
  await press(page, labelled("Select row 1"))
  await press(page, labelled("Select row 2"))
  await press(page, button("Archive"))
  await waitForTold(page, [["archive", "t1", "t2"]])
  await press(page, labelled("Clear selection"))

  // Commands and labels written inline don't draw the rows again.
  await page.evaluate(() => {
    window.__table.draws = 0
  })
  await press(page, button("Redraw 0"))
  await page.waitForSelector(button("Redraw 1"))
  assert.equal(await page.evaluate(() => window.__table.draws), 0)
  assert.deepEqual(await runAxe(page), [])
})

await scene("parts", "a table is taken apart", async (page) => {
  assert.equal(await page.$('[data-column-id="options"]'), null)
  assert.deepEqual((await texts(page, "p")).slice(0, 1), ["30 in all"])
  assert.deepEqual(
    (await texts(page, `${GROUP} button[aria-expanded]`))[0],
    "Ana Souza has 10"
  )
  // Rows of their own height keep the scroll right.
  const note = await page.waitForSelector('[data-slot="data-table-row-span"]')
  assert.ok((await note.boundingBox()).height > 90)
  // The end of the scroll is the last row, once each has its own height.
  await page.waitForFunction(
    (viewport, row) => {
      const view = document.querySelector(viewport)
      view.scrollTop = view.scrollHeight
      const last = [...document.querySelectorAll(row)].at(-1)
      const foot = document.querySelector("tfoot")
      if (!last || !foot) return false
      const gap =
        foot.getBoundingClientRect().top - last.getBoundingClientRect().bottom
      return last.textContent.includes("Task 28") && Math.abs(gap) < 2
    },
    { polling: 100 },
    VIEWPORT,
    ROW
  )
  await page.$eval(VIEWPORT, (viewport) => {
    viewport.scrollTop = 0
  })
  await page.settle()
  // Its own editor, on our popover and our saving.
  await press(page, '[data-slot="data-table-edit-trigger"]')
  const input = await page.waitForSelector('input[aria-label="Owner"]')
  await input.evaluate((field) => field.select())
  await input.type("Jo")
  await page.keyboard.press("Enter")
  await page.waitForFunction(() => window.__table.told.length === 1)
  const [[what, , column, value]] = await told(page)
  assert.deepEqual([what, column, value], ["change", "owner", "Jo"])
  await waitForClosed(page)
  // Its own footer, column menu and settings.
  assert.ok((await texts(page, "tfoot td")).includes("30 tasks"))
  await page.hover('[data-column-id="points"]')
  await press(page, labelled("Points options"))
  await page.waitForSelector('xpath/.//p[normalize-space()="My own words"]')
  await page.keyboard.press("Escape")
  await waitForClosed(page)
  await press(page, labelled("Table settings"))
  assert.equal(await page.$('[role="switch"]'), null)
  assert.deepEqual(await runAxe(page), [])
})

await scene("heads", "a head gives its width to its name", async (page) => {
  /** Where a head's parts are, and whether its name is cut. */
  const measure = (id) =>
    page.$eval(`th[data-column-id="${id}"]`, (head) => {
      const box = (part) => {
        const { left, right, width } = part?.getBoundingClientRect() ?? {}
        return { left, right, width }
      }
      const name = head.querySelector('[data-slot="data-table-sort"] .truncate')
      const menu = head.querySelector('[data-slot="data-table-column-trigger"]')
      const icon = head.querySelector('[data-slot="data-table-sort-icon"]')
      return {
        head: box(head),
        name: box(name),
        menu: box(menu),
        icon: box(icon),
        isCut: name.scrollWidth > name.clientWidth,
        isMenuShown: getComputedStyle(menu).opacity === "1",
      }
    })
  const rest = await measure("owner")
  assert.equal(rest.isCut, false, "the hidden menu leaves the name whole")
  assert.equal(rest.isMenuShown, false)
  await page.hover('th[data-column-id="owner"]')
  await page.waitForFunction(
    () =>
      getComputedStyle(
        document.querySelector('[aria-label="Reviewer options"]')
      ).opacity === "1"
  )
  const lit = await measure("owner")
  assert.deepEqual(lit.name, rest.name, "showing the menu moves nothing")
  assert.ok(lit.menu.right <= lit.head.right, "the menu stays in its head")
  await press(page, labelled("Reviewer options"))
  await page.waitForSelector('[data-slot="popover-content"]')
  await page.keyboard.press("Escape")
  await waitForClosed(page)

  // A head that filters keeps its menu in view, so it keeps room for it.
  const filtered = await measure("points")
  assert.equal(filtered.isMenuShown, true)
  assert.ok(
    filtered.name.right <= filtered.menu.left,
    "the menu that stays doesn't cover the name"
  )

  // Without a type icon the name starts the head; the arrow comes after it.
  const bare = await measure("stage")
  assert.equal(bare.icon.width, undefined)
  await press(page, 'th[data-column-id="stage"] [data-slot="data-table-sort"]')
  const sorted = await measure("stage")
  assert.equal(sorted.name.left, bare.name.left, "sorting keeps the name put")
  assert.ok(sorted.icon.width > 0 && sorted.icon.left >= sorted.name.right)
  assert.equal(sorted.isCut, false)
  assert.deepEqual(await runAxe(page), [])
})

await scene("gone", "rows outlive the column they grouped by", async (page) => {
  assert.equal(await page.$(GROUP), null)
  assert.ok((await texts(page, ROW))[0].includes("Task 1"))
})

await fixtures.close()
console.log("A Data Table follows its app.")
