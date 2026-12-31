// Properties in a real browser, on apps of their own (properties.fixture.tsx):
// a date range's times, what an app changes with commands, parts and words, and
// what happens while a server is still answering.
//
// bun registry/fabricator/__tests__/properties.browser.mjs
import assert from "node:assert/strict"

import { openFixtures, runAxe } from "./fixture-page.mjs"

const fixtures = await openFixtures("properties", { stylesheet: true })

const only = process.argv[2]
async function scene(name, title, run) {
  if (only && only !== name) return
  const page = await fixtures.open(name)
  try {
    await run(page)
  } catch (error) {
    await fixtures.close()
    throw error
  }
  await page.close()
  console.log(`  ${title}`)
}

const told = (page) =>
  page.evaluate(() => window.__told.splice(0).map((item) => ({ ...item })))
const saves = (page) =>
  page.evaluate(() => window.__saves.map(({ reason, id }) => ({ reason, id })))
const byText = (name) => `xpath/.//button[normalize-space()="${name}"]`
const press = async (page, name) => {
  const button = await page.waitForSelector(byText(name), { visible: true })
  await button.click()
  await page.settle()
}
const has = async (page, selector) => (await page.$(selector)) !== null
/** The last popup leaves before the next one is read. */
const waitForClosed = (page) =>
  page.waitForFunction(
    () => !document.querySelector("[data-slot=popover-content]")
  )
const openSettings = async (page, name) => {
  await waitForClosed(page)
  await page.click(`button[aria-label="${name} settings"]`)
  await page.waitForSelector("[data-slot=properties-settings]", {
    visible: true,
  })
}
const order = (page) =>
  page.$$eval("[data-slot=properties-label-text]", (labels) =>
    labels.map((label) => label.textContent)
  )
const waitForSaves = (page, count) =>
  page.waitForFunction((wanted) => window.__saves.length === wanted, {}, count)

/** Types a time into one end's field and commits it; an empty text clears it. */
async function typeTime(page, label, text) {
  const field = await page.waitForSelector(`input[aria-label="${label}"]`)
  await field.click({ count: 3 })
  await page.keyboard.press("Backspace")
  await page.keyboard.type(text)
  await page.keyboard.press("Enter")
}
const waitForValue = (page, value) =>
  page.waitForFunction(
    (wanted) => JSON.stringify(window.__properties.dates) === wanted,
    {},
    JSON.stringify(value)
  )

await scene(
  "range",
  "a range has a time on both ends, or on neither",
  async (page) => {
    await page.click(".cn-properties-trigger")
    // A time on one end gives the other the same one.
    await typeTime(page, "Dates time", "14:30")
    await waitForValue(page, {
      start: "2026-12-29T14:30",
      end: "2026-12-30T14:30",
    })
    // Each end then keeps its own.
    await typeTime(page, "Dates end time", "09:00")
    await waitForValue(page, {
      start: "2026-12-29T14:30",
      end: "2026-12-30T09:00",
    })
    // Taking one away takes both.
    await typeTime(page, "Dates time", "")
    await waitForValue(page, { start: "2026-12-29", end: "2026-12-30" })
  }
)

await scene(
  "rules",
  "a command an app changes holds in the settings, the keys and a drag",
  async (page) => {
    await openSettings(page, "Status")
    assert.equal(
      await page.$eval(
        'input[aria-label="Property name"]',
        (input) => input.disabled
      ),
      true,
      "a name that can't change is greyed out"
    )
    await press(page, "Archive")
    assert.deepEqual(await told(page), [
      { what: "archive", id: "status", source: "button" },
    ])
    await press(page, "Delete property")
    assert.deepEqual(await told(page), [{ what: "asked", id: "status" }])
    assert.equal(
      (await order(page)).length,
      3,
      "the app's own delete deletes nothing here"
    )
    await press(page, "Clone")
    const [copied] = await told(page)
    assert.deepEqual(
      [copied.what, copied.id, copied.name, copied.previous, copied.index],
      ["duplicate", "copy", "Status copy", "Status", 2]
    )
    assert.deepEqual(await order(page), [
      "Title",
      "Status",
      "Status copy",
      "Owner",
    ])
    // An option takes the app's colors, by name or as CSS.
    await openSettings(page, "Status")
    await press(page, "Options2")
    await page.click('button[aria-label="Color of To do"]')
    await page.waitForSelector(
      "[role=menuitemradio], [role=menuitemcheckbox]",
      {
        visible: true,
      }
    )
    const colors = await page.$$(
      "[role=menuitemradio], [role=menuitemcheckbox]"
    )
    assert.equal(colors.length, 2, "only the colors the app allows")
    await colors[1].click()
    await page.settle()
    assert.deepEqual(
      (await told(page)).map(({ what, id }) => [what, id]),
      [["edit", "status"]]
    )
    await page.keyboard.press("Escape")
    await page.keyboard.press("Escape")
    // The app's own properties offer neither.
    await openSettings(page, "Title")
    assert.equal(await has(page, byText("Clone")), false)
    assert.equal(await has(page, byText("Delete property")), false)
    await page.keyboard.press("Escape")
    await page.settle()
    // Its shortcut works on a label, and so do ours.
    await page.focus('button[aria-label="Status settings"]')
    await page.keyboard.down("Alt")
    await page.keyboard.press("a")
    await page.keyboard.down("Shift")
    await page.keyboard.press("ArrowUp")
    await page.keyboard.up("Shift")
    await page.keyboard.up("Alt")
    const [byKey, moved] = await told(page)
    assert.deepEqual(byKey, { what: "archive", id: "status", source: "key" })
    assert.deepEqual(
      [moved.what, moved.id, moved.index, moved.previousIndex],
      ["reorder", "status", 0, 1]
    )
    // One that can't move has no handle and no key.
    assert.equal(
      await has(page, '[data-property="owner"] [data-slot=properties-grip]'),
      false
    )
    await page.focus('button[aria-label="Owner settings"]')
    await page.keyboard.down("Alt")
    await page.keyboard.down("Shift")
    await page.keyboard.press("ArrowUp")
    await page.keyboard.up("Shift")
    await page.keyboard.up("Alt")
    assert.deepEqual(await told(page), [])
    assert.deepEqual(await runAxe(page), [])
  }
)

await scene(
  "still",
  "labels reorder without settings, and say where they went",
  async (page) => {
    const label = '[data-property="status"] [data-slot=properties-label] button'
    await page.click(label)
    await page.settle()
    assert.equal(await has(page, "[data-slot=properties-settings]"), false)
    await page.focus(label)
    await page.keyboard.down("Alt")
    await page.keyboard.down("Shift")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.up("Shift")
    await page.keyboard.up("Alt")
    assert.deepEqual(await order(page), ["Title", "Owner", "Status"])
    assert.equal(
      await page.$eval("[role=status]", (status) => status.textContent),
      "Status is 3 of 4"
    )
    assert.equal(
      await page.evaluate(
        () => document.activeElement.closest("[data-property]").dataset.property
      ),
      "status",
      "the focus stays on the label that moved"
    )
    // A drag does the same.
    const from = await (await page.$(label)).boundingBox()
    const to = await (await page.$('[data-property="title"]')).boundingBox()
    await page.mouse.move(from.x + 20, from.y + 10)
    await page.mouse.down()
    for (let step = 1; step <= 10; step += 1)
      await page.mouse.move(
        from.x + 20,
        from.y + 10 + ((to.y - from.y - 4) * step) / 10
      )
    await page.settle()
    await page.mouse.up()
    await page.waitForFunction(
      () =>
        document.querySelector("[data-slot=properties-label-text]")
          .textContent === "Status"
    )
    assert.deepEqual(await runAxe(page), [])
  }
)

await scene(
  "server",
  "a new property shows at once, takes the server's id, and leaves if it fails",
  async (page) => {
    await press(page, "New field")
    const types = await page.$$eval(".cn-properties-type", (rows) =>
      rows.map((row) => row.firstElementChild.nextElementSibling.textContent)
    )
    assert.deepEqual(
      types.sort(),
      ["Number", "Text"],
      "only the types the app chose"
    )
    await page.keyboard.type("Budget")
    await page.settle()
    const number = await page.waitForSelector(
      'xpath/.//button[contains(@class,"cn-properties-type")][contains(.,"Number")]'
    )
    await number.click()
    await page.waitForSelector('[data-property="temporary"]')
    assert.deepEqual(await saves(page), [{ reason: "add", id: "temporary" }])
    await page.evaluate(() => {
      window.__row = document.querySelector('[data-property="temporary"]')
    })

    // A value and a rename made before the answer wait for the real id.
    await page.click('[data-property="temporary"] input')
    await page.keyboard.type("12")
    await page.keyboard.press("Enter")
    await openSettings(page, "Budget")
    const field = await page.waitForSelector(
      'input[aria-label="Property name"]'
    )
    await field.click({ count: 3 })
    await page.keyboard.type("Cost")
    await page.keyboard.press("Enter")
    await page.waitForFunction(() =>
      window.__row.querySelector("dt").textContent.includes("Cost")
    )
    assert.equal((await saves(page)).length, 1, "nothing else is sent yet")

    await page.evaluate(() => window.__saves[0].land({ temporary: "budget" }))
    await waitForSaves(page, 2)
    assert.deepEqual((await saves(page))[1], { reason: "edit", id: "budget" })
    await page.waitForFunction(() =>
      window.__told.some(({ what, id }) => what === "value" && id === "budget")
    )
    await page.waitForSelector('[data-property="budget"]')
    assert.equal(
      await page.evaluate(
        () =>
          document.querySelector('[data-property="budget"]') === window.__row
      ),
      true,
      "the row is the same element"
    )

    // A failed save goes back and offers Retry, once each.
    await told(page)
    await page.evaluate(() => window.__saves[1].fail("The server said no."))
    await page.waitForFunction(() =>
      document.querySelector("[role=alert]")?.textContent.includes("said no")
    )
    await page.keyboard.press("Escape")
    await page.settle()
    assert.deepEqual((await order(page)).at(-1), "Budget")
    await press(page, "Retry")
    await waitForSaves(page, 3)
    assert.equal(await has(page, "[role=alert]"), false)
    await page.evaluate(() => window.__saves[2].land())
    await page.waitForFunction(() =>
      [...document.querySelectorAll("[data-slot=properties-label-text]")].some(
        ({ textContent }) => textContent === "Cost"
      )
    )
    const notices = (await told(page)).filter(({ what }) => what === "notice")
    assert.deepEqual(
      notices.map(({ status, message }) => [status, message]),
      [
        ["failed", "The server said no."],
        ["done", "Cost updated"],
      ]
    )

    // One that never made it leaves the list.
    await press(page, "New field")
    await page.keyboard.type("Ghost")
    await page.keyboard.press("Enter")
    await waitForSaves(page, 4)
    await page.evaluate(() => window.__saves[3].fail(""))
    await page.waitForSelector("[role=alert]")
    assert.ok(!(await order(page)).includes("Ghost"))
    assert.match(
      await page.$eval("[role=alert]", (alert) => alert.textContent),
      /Couldn’t save the property/
    )
    await press(page, "Dismiss")
    assert.equal(await has(page, "[role=alert]"), false)
  }
)

await scene(
  "parts",
  "an app's own row, editor, settings row and panel keep the rest",
  async (page) => {
    assert.equal(
      await page.$eval("[data-slot=count]", (count) => count.textContent),
      "4 fields"
    )
    assert.match(
      await page.$eval('[data-property="owner"]', (row) => row.textContent),
      /Our own value/
    )
    // The app's editor saves through ours: checked, and said under the field.
    await press(page, "New Year")
    assert.match(
      await page.$eval('[data-property="booking"]', (row) => row.textContent),
      /Closed that day/
    )
    await page.click('[data-property="booking"] .cn-properties-trigger')
    await page.waitForSelector('[data-slot="calendar"]', { visible: true })
    await page.keyboard.press("Enter")
    await page.waitForFunction(() =>
      /^\d{4}-/.test(String(window.__properties.booking))
    )
    assert.equal(
      await has(page, '[data-property="booking"] [role=alert]'),
      false,
      "a value that is kept clears the message"
    )
    await page.keyboard.press("Escape")
    await page.settle()
    await openSettings(page, "Status")
    assert.equal(await has(page, byText("Visibility")), false)
    const row = await page.waitForSelector(
      'xpath/.//button[contains(@class,"cn-properties-setting")][contains(.,"Sync")]'
    )
    await row.click()
    await press(page, "Turn on")
    // Escape goes back to the rows, as in our panels.
    await page.keyboard.press("Escape")
    await page.settle()
    assert.match(
      await page.$eval(
        "[data-slot=properties-settings]",
        (panel) => panel.textContent
      ),
      /SyncOn/
    )
    await press(page, "Delete property")
    await press(page, "Delete")
    const [removed] = await told(page)
    assert.deepEqual(
      [removed.what, removed.id, removed.previousIndex],
      ["delete", "status", 1]
    )
    assert.equal(await has(page, "[data-slot=properties-settings]"), false)
  }
)

/** Words on screen or read out that an app couldn't have written. */
const findEnglish = (page) =>
  page.evaluate(() => {
    const found = new Set()
    const read = (text) => {
      const own = text
        .replace(/\[(?:[^[\]]|\[[^[\]]*\])*\]/g, "")
        .replace(/¤[a-z]+/g, "")
      if (/[A-Za-z]{3}/.test(own)) found.add(text.trim())
    }
    for (const element of document.body.querySelectorAll("*")) {
      if (element.closest("script, style, svg")) continue
      if (!element.checkVisibility()) continue
      for (const name of ["aria-label", "placeholder", "title", "alt"])
        read(element.getAttribute(name) ?? "")
      for (const node of element.childNodes)
        if (node.nodeType === 3) read(node.textContent)
    }
    return [...found]
  })

await scene(
  "words",
  "another language reaches every word, date and number",
  async (page) => {
    const text = await page.$eval(
      "[data-slot=properties]",
      (list) => list.innerText
    )
    assert.match(
      text,
      /5 de mar\. de 2026/,
      "a date is written the reader's way"
    )
    assert.equal(
      await page.$eval('input[aria-label="¤number"]', (input) => input.value),
      "1.234,5"
    )
    // Data, the app's own: an address, a dial code, months in Portuguese.
    const isData = (word) => /^https?:|example\.com|de mar\.|^\+/.test(word)
    const check = async (where) =>
      assert.deepEqual(
        (await findEnglish(page)).filter((word) => !isData(word)),
        [],
        where
      )
    await check("at rest")
    const close = async () => {
      await page.keyboard.press("Escape")
      await page.settle()
    }
    await page.click('button[aria-label="[¤status settings]"]')
    await page.waitForSelector("[data-slot=properties-settings]", {
      visible: true,
    })
    await check("a status's settings")
    for (const panel of ["Type", "Options", "Visibility", "Default"]) {
      const row = await page.waitForSelector(
        `xpath/.//button[contains(@class,"cn-properties-setting")][contains(.,"[${panel}")]`
      )
      await row.click()
      await page.settle()
      await check(`${panel} of a status`)
      await page.click('button[aria-label="[Back]"]')
      await page.settle()
    }
    await press(page, "[Delete property]")
    await check("the question before deleting")
    await close()
    await close()
    await page.click('button[aria-label="[¤number settings]"]')
    await page.waitForSelector("[data-slot=properties-settings]", {
      visible: true,
    })
    await check("a number's settings")
    await close()
    await press(page, "[Add a property]")
    await page.waitForSelector(".cn-properties-types", { visible: true })
    await check("the types to pick from")
  }
)

await scene(
  "files",
  "a file kept by reference asks for its link again, once",
  async (page) => {
    await page.waitForFunction(() =>
      document
        .querySelector('[data-slot="properties-files"] img')
        ?.src.startsWith("data:")
    )
    await page.waitForSelector("[data-slot=properties-file-icon]")
    const asked = (await told(page)).map(({ id }) => id).sort()
    assert.deepEqual(asked, ["store:1", "store:1", "store:2", "store:2"])
  }
)

await scene("drawn", "a value drawn by the app still edits", async (page) => {
  const row = (id) => `[data-property="${id}"]`
  const drawn = `${row("project")} button b`
  assert.equal(await page.$eval(drawn, (b) => b.textContent), "⚓ harbor")
  // `undefined` keeps ours.
  assert.ok(await has(page, `${row("stage")} [data-slot="properties-chip"]`))
  await page.click(drawn)
  const option = await page.waitForSelector(
    'xpath/.//*[@role="option"][contains(., "Lantern")]',
    {
      visible: true,
    }
  )
  await option.click()
  await page.waitForFunction(
    (selector) =>
      document.querySelector(selector)?.textContent === "⚓ lantern",
    {},
    drawn
  )

  // A name no option has offers to become one.
  await waitForClosed(page)
  await page.click(drawn)
  await page.waitForSelector('[role="option"]', { visible: true })
  await page.keyboard.type("Beacon")
  const create = await page.waitForSelector(
    'xpath/.//*[@role="option"][contains(., "Beacon")]',
    { visible: true }
  )
  await create.click()
  await page.waitForFunction(
    (selector) => document.querySelector(selector)?.textContent === "⚓ Beacon",
    {},
    drawn
  )
  assert.deepEqual(await runAxe(page), [])
})

await fixtures.close()
console.log("properties: ok")
