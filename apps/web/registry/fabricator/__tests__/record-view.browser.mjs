// Record View in a real browser, on apps of its own (record-view.fixture.tsx):
// the side panel's width, a title whose save fails, commands and their keys,
// and the view against the parts it's made of.
//
// bun registry/fabricator/__tests__/record-view.browser.mjs
import assert from "node:assert/strict"

import { openFixtures, runAxe } from "./fixture-page.mjs"

const fixtures = await openFixtures("record-view", { stylesheet: true })

const only = process.argv[2]
async function scene(name, title, run, options) {
  if (only && only !== name) return
  const page = await fixtures.open(name, options)
  try {
    await run(page)
  } catch (error) {
    await page.screenshot({ path: `/tmp/record-view-${name}.png` })
    await fixtures.close()
    throw error
  }
  await page.close()
  console.log(`  ${title}`)
}

const SURFACE = "[data-slot=record-view-surface]"
const HANDLE = "[data-slot=record-view-resize]"
const TITLE = "textarea[data-slot=record-view-title]"

const told = (page) =>
  page.evaluate(() =>
    window.__recordTold.splice(0).map((item) => ({ ...item }))
  )
const widthOf = (page) => page.$eval(SURFACE, (surface) => surface.offsetWidth)
const focused = (page) =>
  page.evaluate(
    () =>
      document.activeElement?.getAttribute("aria-label") ??
      document.activeElement?.textContent
  )
const press = async (page, name) => {
  const button = await page.waitForSelector(
    `xpath/.//button[normalize-space()="${name}" or @aria-label="${name}"]`,
    { visible: true }
  )
  await button.click()
  await page.settle()
}
/** The panel is where it stays once its way in is over. */
const waitForStill = (page) =>
  page.waitForFunction(
    (selector) =>
      document
        .querySelector(selector)
        ?.getAnimations()
        .every(({ playState }) => playState === "finished"),
    {},
    SURFACE
  )
const openSide = async (page) => {
  await press(page, "Open Northwind")
  await page.waitForSelector(SURFACE)
  await waitForStill(page)
}
/** Drags the panel's edge, reading the width before it's let go. */
async function drag(page, delta) {
  const box = await (await page.$(HANDLE)).boundingBox()
  const x = box.x + box.width / 2
  await page.mouse.move(x, 400)
  await page.mouse.down()
  await page.mouse.move(x + delta / 2, 400)
  await page.mouse.move(x + delta, 400)
  const during = await widthOf(page)
  const heard = await told(page)
  await page.mouse.up()
  await page.settle()
  return { during, heard }
}

await scene(
  "side",
  "the side panel resizes by drag and keys, within its limits, and resets",
  async (page) => {
    await openSide(page)
    assert.equal(await widthOf(page), 448, "the width it always had")

    const { during, heard } = await drag(page, -100)
    assert.equal(during, 548, "it follows the pointer")
    assert.deepEqual(heard, [], "and only tells the app at the end")
    assert.deepEqual(await told(page), [{ what: "width", width: 548 }])
    assert.equal(await widthOf(page), 548)

    assert.equal((await drag(page, -600)).during, 700, "the app's maxWidth")
    assert.equal((await drag(page, 900)).during, 320, "our minWidth")
    await told(page)

    const values = () =>
      page.$eval(HANDLE, (handle) =>
        ["now", "min", "max"].map((name) =>
          handle.getAttribute(`aria-value${name}`)
        )
      )
    const steps = [
      ["ArrowLeft", 336],
      ["ArrowRight", 320],
      ["End", 700],
      ["Home", 320],
    ]
    await page.focus(HANDLE)
    for (const [key, width] of steps) {
      await page.keyboard.press(key)
      await page.settle()
      assert.equal(await widthOf(page), width, key)
      assert.deepEqual(await values(), [`${width}`, "320", "700"], key)
    }
    await page.keyboard.down("Shift")
    await page.keyboard.press("ArrowLeft")
    await page.keyboard.up("Shift")
    await page.settle()
    assert.equal(await widthOf(page), 384, "a bigger step")

    await told(page)
    await page.click(HANDLE, { count: 2 })
    await page.settle()
    assert.equal(await widthOf(page), 448, "a double-click goes back")
    assert.deepEqual(await told(page), [{ what: "width", width: 448 }])

    // The window wins, and the panel keeps the width for when it's back.
    await page.keyboard.press("End")
    await page.setViewport({ width: 680, height: 900 })
    await page.settle()
    assert.equal(await widthOf(page), 656)
    assert.deepEqual(await values(), ["656", "320", "656"])
  }
)

await scene(
  "side",
  "right to left, the edge follows the pointer too",
  async (page) => {
    await page.evaluate(() => {
      document.documentElement.dir = "rtl"
    })
    await openSide(page)
    assert.equal((await drag(page, 100)).during, 548)
    await page.focus(HANDLE)
    await page.keyboard.press("ArrowRight")
    await page.settle()
    assert.equal(await widthOf(page), 564)
  }
)

await scene(
  "side",
  "commands run from the header and their keys, never while typing",
  async (page) => {
    await openSide(page)
    assert.deepEqual(
      await page.$$eval("[data-slot=record-view-actions] button", (buttons) =>
        buttons.map((button) => button.getAttribute("aria-label"))
      ),
      ["Copy link", "Open record in", "Archive", "Close record"]
    )
    await press(page, "Archive")
    await page.keyboard.press("e")
    await page.keyboard.press("j")
    assert.deepEqual(await told(page), [
      { what: "archive", source: "button" },
      { what: "archive", source: "key" },
      { what: "next record" },
    ])
    for (const field of [TITLE, 'input[aria-label="Comment"]']) {
      await page.focus(field)
      await page.keyboard.type("ej")
    }
    assert.deepEqual(await told(page), [], "typing runs nothing")
    // Letters in a menu pick a row of it.
    await press(page, "Open record in")
    await page.keyboard.press("e")
    assert.deepEqual(await told(page), [], "nor does a menu's typeahead")
    await page.keyboard.press("Escape")
    await page.settle()

    await press(page, "Copy link")
    await page.waitForSelector('button[aria-label="Link copied"]')
    assert.deepEqual(await told(page), [{ what: "copied" }])
  }
)

await scene(
  "side",
  "focus goes in from the keyboard and comes back on closing",
  async (page) => {
    await page.focus("xpath/.//button")
    await page.keyboard.press("Enter")
    await page.waitForSelector(SURFACE)
    await page.waitForFunction(
      (selector) => document.activeElement?.matches(selector),
      {},
      SURFACE
    )
    await page.keyboard.press("Tab")
    assert.equal(await focused(page), "Copy link", "the header comes first")
    await page.keyboard.press("Escape")
    await page.waitForFunction(
      (selector) => !document.querySelector(selector),
      {},
      SURFACE
    )
    assert.equal(await focused(page), "Open Northwind")

    // A pointer leaves the focus where it pressed, and the board stays live.
    await page.click('input[aria-label="Behind"]')
    await openSide(page)
    assert.equal(await focused(page), "Open Northwind")
    await page.click('input[aria-label="Behind"]')
    await page.keyboard.type("e")
    assert.equal(
      await page.$eval('input[aria-label="Behind"]', ({ value }) => value),
      "e"
    )
    assert.deepEqual(await told(page), [])
    assert.ok(await page.$(SURFACE))
  }
)

await scene(
  "side",
  "every mode is clean, and a wide center has two columns",
  async (page) => {
    await openSide(page)
    assert.deepEqual(await runAxe(page, "body"), [])
    const isBeside = () =>
      page.evaluate(() => {
        const [aside, main] = ["aside", "main"].map((slot) =>
          document
            .querySelector(`[data-slot=record-view-${slot}]`)
            .getBoundingClientRect()
        )
        return aside.left >= main.right
      })
    assert.equal(await isBeside(), false, "one column in the panel")
    for (const mode of ["Center peek", "Full page"]) {
      await press(page, "Open record in")
      const item = await page.waitForSelector(
        `xpath/.//*[@role="menuitemradio"][normalize-space()="${mode}"]`,
        { visible: true }
      )
      await item.click()
      await page.waitForFunction(
        () => !document.querySelector("[role=menuitemradio]")
      )
      await waitForStill(page)
      assert.equal(await isBeside(), true, mode)
      assert.equal(await page.$(HANDLE), null, "only the side panel resizes")
      assert.deepEqual(await runAxe(page, "body"), [], mode)
    }
  }
)

const titleIs = (page) =>
  page.$eval(TITLE, (field) => [
    field.value,
    field.parentElement.dataset.status,
  ])
const rename = async (page, text) => {
  await page.click(TITLE, { count: 3 })
  await page.keyboard.type(text)
  await page.keyboard.press("Enter")
  await page.settle()
}
const answer = async (page, how) => {
  await page.evaluate((how) => window.__titleSaves.shift()[how](), how)
  await page.settle()
}

await scene(
  "titles",
  "a title that failed to save keeps its text, the reason and Retry",
  async (page) => {
    await waitForStill(page)
    await rename(page, "Launch day")
    assert.deepEqual(await titleIs(page), ["Launch day", "saving"])
    // The record refreshes meanwhile, with someone else's change.
    await page.evaluate(() => window.__refreshTitle("one", "Launch, by Leo"))
    await answer(page, "fail")
    assert.deepEqual(await titleIs(page), ["Launch day", "failed"])
    assert.equal(
      await page.$eval("[role=alert]", ({ textContent }) => textContent),
      "Couldn’t save the title"
    )
    assert.deepEqual(await runAxe(page, "body"), [])

    // Another record has its own title; back here, nothing was lost.
    await press(page, "Other record")
    assert.deepEqual(await titleIs(page), ["Hiring", "idle"])
    await press(page, "Other record")
    assert.deepEqual(await titleIs(page), ["Launch day", "failed"])

    await press(page, "Try again")
    assert.deepEqual(await titleIs(page), ["Launch day", "saving"])
    await answer(page, "land")
    assert.deepEqual(await titleIs(page), ["Launch day", "saved"])
    await page.evaluate(() => window.__refreshTitle("one", "Launch day"))
    await page.settle()
    assert.deepEqual(await titleIs(page), ["Launch day", "idle"])
  }
)

await scene(
  "titles",
  "and reads in dark too",
  async (page) => {
    await waitForStill(page)
    await rename(page, "Launch day")
    await answer(page, "fail")
    assert.deepEqual(await titleIs(page), ["Launch day", "failed"])
    assert.deepEqual(await runAxe(page, "body"), [])
  },
  { dark: true }
)

await scene(
  "titles",
  "Escape, an empty title and Discard go back; only the last save counts",
  async (page) => {
    await waitForStill(page)
    await page.click(TITLE, { count: 3 })
    await page.keyboard.type("Nothing")
    await page.keyboard.press("Escape")
    await page.settle()
    assert.deepEqual(await titleIs(page), ["Launch", "idle"])
    assert.ok(
      await page.$(SURFACE),
      "Escape in the title leaves only the title"
    )

    await page.click(TITLE, { count: 3 })
    await page.keyboard.press("Backspace")
    await page.keyboard.press("Enter")
    await page.settle()
    assert.deepEqual(await titleIs(page), ["Launch", "idle"])
    assert.equal(await page.evaluate(() => window.__titleSaves.length), 0)

    await rename(page, "First")
    await rename(page, "Second")
    await answer(page, "fail")
    assert.deepEqual(await titleIs(page), ["Second", "saving"])
    await answer(page, "fail")
    assert.deepEqual(await titleIs(page), ["Second", "failed"])
    await press(page, "Discard")
    assert.deepEqual(await titleIs(page), ["Launch", "idle"])

    // Typing goes on through a refresh, and stops at the longest title.
    await page.click(TITLE, { count: 3 })
    await page.keyboard.type("Half a")
    await page.evaluate(() => window.__refreshTitle("one", "By Leo"))
    await page.settle()
    await page.keyboard.type(" title")
    assert.equal((await titleIs(page))[0], "Half a title")
    await page.keyboard.type("x".repeat(60))
    assert.equal((await titleIs(page))[0].length, 40)
  }
)

await scene(
  "asks",
  "one Close: the button, Escape and a press outside",
  async (page) => {
    await waitForStill(page)
    await press(page, "Close record")
    await page.keyboard.press("Escape")
    await page.settle()
    assert.ok(await page.$(SURFACE), "the app hasn't agreed yet")
    await page.mouse.click(5, 5)
    await page.waitForFunction(
      (selector) => !document.querySelector(selector),
      {},
      SURFACE
    )
    assert.deepEqual(await told(page), [
      { what: "asked", source: "button" },
      { what: "asked", source: "key" },
      { what: "asked", source: "pointer" },
    ])
  }
)

/** The surface's markup, without the ids React and Base UI make. */
const markup = (page) =>
  page.$eval(SURFACE, (surface) =>
    surface.outerHTML
      .replace(/_r_\w+_|«\w+»|:r\w+:|base-ui-[\w-]+/g, "id")
      .replace(/ data-(?:starting|ending)-style="[^"]*"/g, "")
  )

let whole
await scene("whole", "the whole view", async (page) => {
  await waitForStill(page)
  whole = await markup(page)
  assert.ok(whole.includes("Maya Chen"))
})
if (!only)
  await scene("composed", "is the parts an app can place", async (page) => {
    await waitForStill(page)
    assert.equal(await markup(page), whole)
  })

await scene(
  "own",
  "a surface around the app's own content adds nothing of ours",
  async (page) => {
    await waitForStill(page)
    assert.equal(
      await page.$eval(SURFACE, ({ textContent }) => textContent),
      "Untitledready",
      "its name and the app's button"
    )
    await press(page, "ready")
    assert.equal(
      await page.$eval(SURFACE, ({ dataset }) => dataset.mode),
      "page"
    )
  }
)

// MARK: The page's example

await scene(
  "custom",
  "an app's own record: next by key, a save offline, one declined",
  async (page) => {
    await press(page, "Nora Ahmed")
    await page.waitForSelector(SURFACE)
    await waitForStill(page)
    assert.equal(await widthOf(page), 520)
    await page.click("[data-slot=record-view-section]")
    await page.keyboard.press("j")
    await page.settle()
    assert.deepEqual(await titleIs(page), ["Lucas Ferreira", "idle"])
    await page.click("[role=switch]")
    await rename(page, "Lucas F.")
    await page.waitForSelector("[data-slot=record-view-title-error]")
    assert.deepEqual(await titleIs(page), ["Lucas F.", "failed"])
    // Back online, the same name goes again.
    await page.click("[role=switch]")
    await press(page, "Try again")
    await page.waitForFunction(() =>
      document.body.textContent?.includes("Lucas F.Hana")
    )
    await press(page, "Decline")
    await page.waitForSelector("xpath/.//*[text()='Lucas F. was declined']")
    assert.equal(await page.$(TITLE), null)
    await press(page, "Undo")
    assert.deepEqual(await titleIs(page), ["Lucas F.", "idle"])
  }
)

await fixtures.close()
console.log("record-view: ok")
