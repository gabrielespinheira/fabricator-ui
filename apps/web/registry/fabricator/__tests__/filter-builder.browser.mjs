// The filter and sort builders in a real browser, on apps of their own
// (filter-builder.fixture.tsx): built and undone with the keyboard alone, typed
// into while an app answers late, taken apart, and drawn on a phone.
//
// bun registry/fabricator/__tests__/filter-builder.browser.mjs
import assert from "node:assert/strict"

import { openFixtures, runAxe } from "./fixture-page.mjs"

const fixtures = await openFixtures("filter-builder", { stylesheet: true })

const only = process.argv[2]
async function scene(name, title, run, options) {
  if (only && only !== name) return
  const page = await fixtures.open(name, options)
  try {
    await run(page)
  } catch (error) {
    await page.screenshot({ path: `/tmp/filter-${name}.png` })
    await fixtures.close()
    throw error
  }
  await page.close()
  console.log(`  ${title}`)
}

const filter = (page) => page.evaluate(() => window.__filter)
const waitForFilter = (page, wanted) =>
  page.waitForFunction(
    (text) => JSON.stringify(window.__filter) === text,
    {},
    JSON.stringify(wanted)
  )
/** What has the focus, by its name or its text. */
const focused = (page) =>
  page.evaluate(() => {
    const { activeElement } = document
    return (
      activeElement?.getAttribute("aria-label") ??
      activeElement?.textContent ??
      ""
    )
  })
const waitForFocus = (page, name) =>
  page
    .waitForFunction(
      (wanted) => {
        const { activeElement } = document
        const own =
          activeElement?.getAttribute("aria-label") ??
          activeElement?.textContent
        return own === wanted
      },
      {},
      name
    )
    .catch(async () => {
      throw new Error(
        `expected the focus on "${name}", got "${await focused(page)}"`
      )
    })
const byText = (name) => `xpath/.//button[normalize-space()="${name}"]`
const labelled = (name) => `[aria-label="${name}"]`
const press = async (page, selector) => {
  const button = await page.waitForSelector(selector, { visible: true })
  await button.click()
  await page.settle()
}
/** Every popup has left. */
const waitForClosed = (page) =>
  page.waitForFunction(
    () =>
      !document.querySelector(
        "[data-slot=dropdown-menu-content], [data-slot=popover-content]"
      )
  )
const pickItem = async (page, name) => {
  const item = await page.waitForSelector(
    `xpath/.//*[@role="menuitem" or @role="menuitemcheckbox" or @role="option"][normalize-space()="${name}"]`,
    { visible: true }
  )
  await item.click()
  await page.settle()
}

await scene(
  "empty",
  "a filter is built and undone with the keyboard alone",
  async (page) => {
    await page.focus("[data-slot=filter-builder] button")
    await waitForFocus(page, "Add condition")
    await page.keyboard.press("Enter")
    await page.waitForSelector("[cmdk-input], [data-slot=command-input]")
    await page.keyboard.type("Poi")
    await page.keyboard.press("Enter")
    // The new condition is where to go on.
    await waitForFocus(page, "Points, Value")
    assert.deepEqual(await filter(page), {
      match: "all",
      filters: [{ propertyId: "points", operator: "eq" }],
    })
    await page.keyboard.type("12")
    await waitForFilter(page, {
      match: "all",
      filters: [{ propertyId: "points", operator: "eq", value: 12 }],
    })
    // Its operator is the control before.
    await page.keyboard.down("Shift")
    await page.keyboard.press("Tab")
    await page.keyboard.up("Shift")
    await waitForFocus(page, "Condition: =")
    await page.keyboard.press("Enter")
    await pickItem(page, "Is between")
    await waitForFocus(page, "Condition: Is between")
    await page.keyboard.press("Tab")
    await page.keyboard.press("Tab")
    await waitForFocus(page, "Points, To")
    await page.keyboard.type("20")
    await waitForFilter(page, {
      match: "all",
      filters: [
        { propertyId: "points", operator: "between", value: 12, to: 20 },
      ],
    })
    await page.keyboard.press("Tab")
    await waitForFocus(page, "More for Points")
    await page.keyboard.press("Enter")
    await pickItem(page, "Remove")
    await waitForFocus(page, "Add condition")
    await waitForFilter(page, { match: "all", filters: [] })
  }
)

await scene(
  "full",
  "conditions and groups are changed, copied, wrapped and removed",
  async (page) => {
    assert.deepEqual(await runAxe(page), [])
    // Another option of one that has some.
    await press(
      page,
      'xpath/.//button[span[normalize-space()="Status: Doing, Review"]]'
    )
    await pickItem(page, "Done")
    await page.keyboard.press("Escape")
    await waitForClosed(page)
    let now = await filter(page)
    assert.deepEqual(now.filters[0].value, ["doing", "review", "done"])
    // All of them, or any.
    const [rule] = await page.$$(labelled("How conditions combine: all"))
    await rule.click()
    await pickItem(page, "any")
    now = await filter(page)
    assert.equal(now.match, "any")
    assert.equal(now.filters[2].match, "any", "a group keeps its own rule")
    await waitForClosed(page)
    // A condition becomes a group with one more place in it.
    await press(page, labelled("More for Due date"))
    await pickItem(page, "Make a group")
    now = await filter(page)
    assert.deepEqual(now.filters[1], {
      match: "all",
      filters: [{ propertyId: "due", operator: "within", preset: "nextWeek" }],
    })
    await waitForClosed(page)
    // A group in a group is one level more than there is by default.
    await press(page, labelled("More for Due date"))
    await page.waitForSelector("[role=menuitem]", { visible: true })
    const offered = await page.$$eval("[role=menuitem]", (items) =>
      items.map((item) => item.textContent)
    )
    assert.deepEqual(offered, ["Duplicate", "Remove"])
    // The last one out takes its group along.
    await pickItem(page, "Remove")
    now = await filter(page)
    assert.equal(now.filters.length, 3)
    assert.equal(now.filters[1].filters.length, 2)
    await waitForClosed(page)
    // One whose property is gone still shows, to be taken away.
    await press(page, labelled("More for Deleted property"))
    await pickItem(page, "Remove")
    await waitForFocus(page, "More for Group of conditions")
    now = await filter(page)
    assert.equal(now.filters.length, 2)
    await press(page, byText("Clear all"))
    await waitForFocus(page, "Add condition")
    assert.deepEqual(await filter(page), { match: "any", filters: [] })
  }
)

await scene(
  "slow",
  "nothing typed is lost while an app answers late",
  async (page) => {
    await page.click(labelled("Title, Value"))
    await page.keyboard.type("quarterly plan", { delay: 25 })
    assert.equal(
      await page.$eval(labelled("Title, Value"), (input) => input.value),
      "quarterly plan"
    )
    await page.waitForFunction(
      () => window.__filter.filters[0].value === "quarterly plan"
    )
  }
)

await scene(
  "parts",
  "an app's commands, conditions, words, order and fields hold",
  async (page) => {
    assert.ok(await page.$(labelled("Own field")))
    assert.ok(await page.$(labelled("Condition: é")))
    // The buttons are first, and a date's row has no choice of condition.
    assert.ok(
      await page.evaluate(() => {
        const actions = document.querySelector(
          "[data-slot=filter-builder-actions]"
        )
        const rows = document.querySelector("[data-slot=filter-builder-rows]")
        return Boolean(
          actions.compareDocumentPosition(rows) &
          Node.DOCUMENT_POSITION_FOLLOWING
        )
      })
    )
    assert.equal(await page.$(labelled("Condition: Is")), null)
    assert.ok(
      await page.$('[aria-label^="Due date: 29 de dez"]'),
      "a day is written in the app's language"
    )
    await press(page, labelled("More for Title"))
    await page.waitForSelector("[role=menuitem]", { visible: true })
    assert.deepEqual(
      await page.$$eval("[role=menuitem]", (items) =>
        items.map((item) => item.textContent)
      ),
      ["Clone", "Copy link", "Remove"]
    )
    await pickItem(page, "Copy link")
    assert.equal(await page.title(), "title")
    await waitForClosed(page)
    await press(page, byText("Adicionar condição"))
    await pickItem(page, "Title")
    const now = await filter(page)
    assert.deepEqual(
      now.filters.at(-1),
      { propertyId: "title", operator: "is" },
      "a condition starts with the first one the app offers"
    )
  }
)

await scene(
  "popover",
  "behind a button, it counts what is on and its popups sit above it",
  async (page) => {
    await press(page, labelled("Filter, 4 conditions"))
    await page.waitForSelector("[data-slot=filter-builder]", { visible: true })
    await press(page, labelled("Due date: Next week"))
    await pickItem(page, "Past month")
    const now = await filter(page)
    assert.equal(now.filters[1].preset, "pastMonth")
    await waitForFocus(page, "Due date: Past month")
    await page.keyboard.press("Escape")
    await waitForFocus(page, "Filter, 4 conditions")
  }
)

await scene(
  "popover",
  "on a phone it opens in a drawer, a condition on two lines",
  async (page) => {
    await press(page, labelled("Filter, 4 conditions"))
    await page.waitForSelector("[data-slot=drawer-content]", { visible: true })
    await page.settle()
    const box = await page.evaluate(() => {
      const row = document.querySelector("[data-slot=filter-builder-condition]")
      const value = row.querySelector("[data-slot=filter-builder-value]")
      const property = row.querySelector("button")
      return {
        value: value.getBoundingClientRect().top,
        property: property.getBoundingClientRect().bottom,
        overflows: document.documentElement.scrollWidth > innerWidth,
      }
    })
    assert.ok(box.value >= box.property, "the value is under its property")
    assert.equal(box.overflows, false)
  },
  { width: 390, height: 844 }
)

await scene(
  "sort",
  "sorts are added, turned, moved by drag and keys, and removed",
  async (page) => {
    const order = () =>
      page.evaluate(() =>
        window.__sort.map(({ propertyId, direction }) =>
          [propertyId, direction].join(" ")
        )
      )
    assert.deepEqual(await runAxe(page), [])
    await page.focus(`[data-index="0"] button`)
    await page.keyboard.down("Alt")
    await page.keyboard.down("Shift")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.up("Shift")
    await page.keyboard.up("Alt")
    await page.settle()
    assert.deepEqual(await order(), ["due desc", "status asc", "points desc"])
    await waitForFocus(page, "Property: Status")
    assert.equal(
      await page.$eval(
        "[data-slot=sort-builder] [role=status]",
        (status) => status.textContent
      ),
      "Status, 2 of 3"
    )
    // The last one to the top.
    const grips = await page.$$(".cn-sort-builder-grip")
    const from = await grips[2].boundingBox()
    const to = await grips[0].boundingBox()
    await page.mouse.move(from.x + 8, from.y + 8)
    await page.mouse.down()
    await page.mouse.move(from.x + 8, from.y - 10, { steps: 4 })
    await page.mouse.move(to.x + 8, to.y - 4, { steps: 8 })
    await page.mouse.up()
    await page.waitForFunction(() => window.__sort[0].propertyId === "points")
    // The row lands before it can be pressed again.
    await page.waitForFunction(
      () => !document.querySelector("[data-dragging], [data-dnd-placeholder]")
    )
    await page.settle()
    await press(page, labelled("Direction: High to low"))
    await pickItem(page, "Low to high")
    assert.deepEqual(await order(), ["points asc", "due desc", "status asc"])
    await waitForClosed(page)
    await press(page, byText("Add sort"))
    await pickItem(page, "Title")
    assert.equal((await order()).at(-1), "title asc")
    await waitForClosed(page)
    await press(page, labelled("More for Title"))
    await pickItem(page, "Remove")
    await waitForFocus(page, "More for Status")
    await press(page, byText("Clear all"))
    await waitForFocus(page, "Add sort")
    assert.deepEqual(await order(), [])
  }
)

await fixtures.close()
console.log("filter-builder: ok")
