// One property list behind a board, a table, a filter and a record, in a real
// browser: the example the Properties page shows (properties-everywhere.fixture.tsx).
//
// bun registry/fabricator/__tests__/properties-everywhere.browser.mjs
import assert from "node:assert/strict"

import { openFixtures, runAxe } from "./fixture-page.mjs"

const fixtures = await openFixtures("properties-everywhere", {
  stylesheet: true,
})

const SURFACE = "[data-slot=record-view-surface]"
const PANEL = "[data-slot=popover-content]"
const TITLE = "textarea[data-slot=record-view-title]"

const page = await fixtures.open("everywhere")
const press = async (page, name) => {
  const button = await page.waitForSelector(
    `xpath/.//button[normalize-space()="${name}" or @aria-label="${name}"]`,
    { visible: true }
  )
  await button.click()
  await page.settle()
}

try {
  const board = () =>
    page.$eval("[data-slot=kanban]", ({ textContent }) => textContent)
  const table = () =>
    page.$eval("[data-slot=data-table]", ({ textContent }) => textContent)
  const count = () =>
    page.$eval(".ms-auto.tabular-nums", ({ textContent }) => textContent)
  const cell = (row, column) =>
    `[data-slot=data-table-row]:nth-of-type(${row}) > td:nth-of-type(${column}) [data-slot=data-table-edit-trigger]`
  const closed = () =>
    page.waitForFunction((panel) => !document.querySelector(panel), {}, PANEL)

  assert.deepEqual(await runAxe(page), [])

  // The table edits our own type, and the board says it the same way: a card
  // has its name, its owner, then the rest.
  await press(page, "Table")
  await (await page.waitForSelector(cell(2, 6))).click()
  await (
    await page.waitForSelector(
      `xpath/.//*[@role="group"][@aria-label="Effort"]//button[.="5"]`
    )
  ).click()
  await page.keyboard.press("Escape")
  await closed()
  await press(page, "Board")
  assert.match(await board(), /Size guideNANora AhmedPrint5 days/)

  // The record has it too; what's made there is in all four.
  await (await page.waitForSelector("xpath/.//*[text()='Size guide']")).click()
  await page.waitForSelector(SURFACE)
  await page.waitForFunction(
    (selector) =>
      document
        .querySelector(selector)
        ?.getAnimations()
        .every(({ playState }) => playState === "finished"),
    {},
    SURFACE
  )
  assert.ok(
    await page.$(`${SURFACE} [aria-label="Effort"] [aria-pressed=true]`)
  )
  await page.click(TITLE, { count: 3 })
  await page.keyboard.type("Size guides")
  await page.keyboard.press("Enter")
  await page.settle()
  assert.match(await board(), /Size guidesNANora AhmedPrint/)
  await press(page, "Add a property")
  const type = await page.waitForSelector(
    `xpath/.//*[contains(@class, "cn-properties-types")]//button[starts-with(normalize-space(), "Number")]`,
    { visible: true }
  )
  await type.click()
  await page.settle()
  const field = await page.waitForSelector(
    `${SURFACE} input[aria-label="Number"]`
  )
  await field.click()
  await page.keyboard.type("42")
  await page.keyboard.press("Enter")
  await page.settle()
  assert.match(await board(), /42/)
  assert.deepEqual(await runAxe(page, "body"), [])
  await press(page, "Close record")
  await page.waitForFunction(
    (selector) => !document.querySelector(selector),
    {},
    SURFACE
  )
  await press(page, "Table")
  assert.match(await table(), /Files, sortableNumber/)
  assert.match(await table(), /42/)

  await press(page, "Filter")
  await press(page, "Add condition")
  const choice = await page.waitForSelector(
    `xpath/.//*[@role="option" or @role="menuitem"][normalize-space()="Number"]`
  )
  await choice.click()
  // The new condition's field takes the focus.
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "Number, Value"
  )
  await page.keyboard.type("42")
  await page.waitForFunction(() =>
    document
      .querySelector(".ms-auto.tabular-nums")
      ?.textContent?.startsWith("1 of")
  )
  assert.equal(await count(), "1 of 4")
  assert.match(await table(), /Size guides/)
  assert.doesNotMatch(await table(), /Referral/)
} catch (error) {
  await page.screenshot({ path: "/tmp/properties-everywhere.png" })
  await fixtures.close().catch(() => {})
  throw error
}

await fixtures.close()
console.log("properties-everywhere: ok")
