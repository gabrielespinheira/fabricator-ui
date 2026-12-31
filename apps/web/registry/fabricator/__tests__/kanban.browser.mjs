// Kanban in a real browser, on an app of its own (kanban.fixture.tsx): failed
// saves wait in order and Retry acts once, new cards take the server's ids, an
// app's commands answer every route, and its parts and messages hold.
//
// bun registry/fabricator/__tests__/kanban.browser.mjs
import assert from "node:assert/strict"

import { openFixtures, runAxe } from "./fixture-page.mjs"

const fixtures = await openFixtures("kanban", { stylesheet: true })
const ERROR = '[data-slot="kanban-error"]'
const MOD = process.platform === "darwin" ? "Meta" : "Control"

const titles = (page, column) =>
  page.$$eval(`[data-kanban-column="${column}"] [data-kanban-id]`, (cards) =>
    cards.map((card) => card.dataset.kanbanId)
  )
const waitForMessage = (page, message) =>
  page.waitForFunction(
    (selector, wanted) =>
      (document.querySelector(selector)?.textContent ?? "").includes(wanted),
    { timeout: 5000 },
    ERROR,
    message
  )
/** Moves a card one column to the right, with the keyboard. */
async function moveRight(page, id) {
  await page.focus(`[data-kanban-id="${id}"] [data-kanban-focus]`)
  await page.keyboard.down("Alt")
  await page.keyboard.down("Shift")
  await page.keyboard.press("ArrowRight")
  await page.keyboard.up("Shift")
  await page.keyboard.up("Alt")
}
const press = async (page, name) => {
  const button = await page.waitForSelector(
    `xpath/.//button[normalize-space()="${name}"]`
  )
  await button.click()
}
const read = (page, key) => page.evaluate((name) => window.__kanban[name], key)
const clear = (page) =>
  page.evaluate(() => {
    window.__kanban.ran = []
    window.__kanban.changes = []
    window.__kanban.notices = []
  })
const wait = (time) => new Promise((resolve) => setTimeout(resolve, time))
const focusCard = (page, id) =>
  page.focus(`[data-kanban-id="${id}"] [data-kanban-focus]`)
const hasFocus = (page, id) =>
  page.waitForFunction(
    (wanted) =>
      document.activeElement?.closest("[data-kanban-id]")?.dataset.kanbanId ===
      wanted,
    {},
    id
  )
/** The items of the menu that is open, once it has come in. */
async function readMenu(page) {
  await page.waitForSelector('[role="menu"]')
  return page.$$eval(
    '[role="menu"] :is([role="menuitem"], [role="menuitemcheckbox"])',
    (items) =>
      items.map((item) => {
        const label = item.querySelector("[data-slot]")
          ? item.innerText.split("\n")[0]
          : item.textContent
        return `${label?.trim()}${item.hasAttribute("data-disabled") ? " (off)" : ""}`
      })
  )
}
async function closeMenus(page) {
  await page.keyboard.press("Escape")
  await page.waitForSelector('[role="menu"]', { hidden: true })
}
async function pressItem(page, name) {
  const item = await page.waitForSelector(
    `xpath/.//*[@role="menuitem" or @role="menuitemcheckbox"][starts-with(normalize-space(), "${name}")]`
  )
  await wait(60)
  await item.click()
}
const openCardMenu = async (page, id) => {
  const card = await page.$(`[data-kanban-id="${id}"]`)
  await card.click({ button: "right" })
  await page.waitForSelector('[role="menu"]')
}
const openColumnMenu = async (page, name) => {
  await page.click(`button[aria-label="${name} options"]`)
  await page.waitForSelector('[role="menu"]')
}
/** Drags a card with the mouse to the middle of a column's list. */
async function drag(page, id, column) {
  const from = await (await page.$(`[data-kanban-id="${id}"]`)).boundingBox()
  const to = await (
    await page.$(`[data-kanban-column="${column}"]`)
  ).boundingBox()
  await page.mouse.move(from.x + 40, from.y + 14)
  await page.mouse.down()
  await page.mouse.move(from.x + 60, from.y + 24, { steps: 4 })
  await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 12 })
  await wait(120)
  await page.mouse.up()
  await page.waitForSelector('[data-slot="kanban-drag-overlay"]', {
    hidden: true,
  })
}

const saves = (page) =>
  page.evaluate(() =>
    window.__kanban.changes.map(({ reason, cardIds }) => `${reason} ${cardIds}`)
  )

// --- Two failed saves in a row, then one that works --------------------------

{
  const page = await fixtures.open("board")
  await page.evaluate(() => {
    window.__kanban.failures = [
      "Alpha was turned down.",
      "Beta was turned down.",
    ]
  })
  await moveRight(page, "a")
  await waitForMessage(page, "Alpha was turned down.")
  await moveRight(page, "b")
  // The second failure waits behind the first, and a save that works clears
  // neither.
  await page.waitForFunction(() => window.__kanban.changes.length === 2)
  await moveRight(page, "c")
  await page.waitForFunction(() => window.__kanban.changes.length === 3)
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-kanban-column="doing"]')
        ?.querySelectorAll("[data-kanban-id]").length === 1
  )
  await waitForMessage(page, "Alpha was turned down.")
  assert.deepEqual(await titles(page, "todo"), ["a", "b"])

  // Pressed twice in one frame, Retry sends each waiting change once.
  await page.evaluate((selector) => {
    const retry = [...document.querySelectorAll(`${selector} button`)].find(
      (button) => button.textContent === "Retry"
    )
    retry.click()
    retry.click()
  }, ERROR)
  await page.waitForFunction(() => window.__kanban.changes.length === 5)
  await page.waitForSelector(ERROR, { hidden: true })
  await new Promise((resolve) => setTimeout(resolve, 100))
  assert.deepEqual(await saves(page), [
    "move a",
    "move b",
    "move c",
    "move a",
    "move b",
  ])
  assert.deepEqual((await titles(page, "doing")).sort(), ["a", "b", "c"])
  await page.close()
}

// --- Dismiss lets go of one failure at a time --------------------------------

{
  const page = await fixtures.open("board")
  await page.evaluate(() => {
    window.__kanban.failures = ["First.", "Second."]
  })
  await moveRight(page, "a")
  await waitForMessage(page, "First.")
  await moveRight(page, "b")
  await page.waitForFunction(() => window.__kanban.changes.length === 2)
  await new Promise((resolve) => setTimeout(resolve, 60))
  assert.deepEqual(await runAxe(page), [])
  await press(page, "Dismiss")
  await waitForMessage(page, "Second.")
  await press(page, "Dismiss")
  await page.waitForSelector(ERROR, { hidden: true })
  assert.deepEqual(await titles(page, "todo"), ["a", "b", "c"])
  await page.close()
}

// --- A new card takes the server's id ----------------------------------------

{
  const page = await fixtures.open("server")
  const answer = (message) =>
    page.evaluate((text) => window.__kanban.answers.shift()(text), message)
  const sent = (count) =>
    page.waitForFunction(
      (wanted) => window.__kanban.log.length === wanted,
      {},
      count
    )
  await focusCard(page, "a")
  await page.keyboard.press("c")
  await page.waitForSelector('[data-slot="kanban-composer"] textarea')
  await page.keyboard.type("Delta")
  await page.keyboard.press("Enter")
  await page.keyboard.press("Escape")
  // It is on the board before the server has said anything.
  await page.waitForSelector('[data-kanban-id="draft-1"][data-pending]')
  await sent(1)
  await page.evaluate(() => {
    window.__card = document.querySelector('[data-kanban-id="draft-1"]')
    window.__kanban.board.toggleSelection("draft-1")
    window.__kanban.board.setValue(["draft-1"], "title", "Delta 2")
  })
  await page.waitForFunction(() =>
    document
      .querySelector('[data-kanban-id="draft-1"]')
      ?.textContent.includes("Delta 2")
  )
  // The rename waits: the server doesn't know this card yet.
  await wait(50)
  assert.deepEqual(await read(page, "log"), ["create draft-1"])
  await answer()
  await sent(2)
  assert.deepEqual(await read(page, "log"), [
    "create draft-1",
    "edit saved-1=Delta 2",
  ])
  // The same card on the page, still picked, under its new id.
  assert.deepEqual(
    await page.evaluate(() => [
      window.__card.isConnected,
      window.__card.dataset.kanbanId,
      window.__card.hasAttribute("data-selected"),
      window.__card.textContent.includes("Delta 2"),
    ]),
    [true, "saved-1", true, true]
  )
  await answer()
  await page.waitForSelector("[data-pending]", { hidden: true })
  assert.deepEqual(await titles(page, "todo"), ["a", "b", "c", "saved-1"])
  // Undo, twice: the rename, then the card, by the id it has now.
  await focusCard(page, "a")
  await page.keyboard.down(MOD)
  await page.keyboard.press("z")
  await page.keyboard.up(MOD)
  await sent(3)
  await answer()
  await page.waitForSelector("[data-pending]", { hidden: true })
  await page.keyboard.down(MOD)
  await page.keyboard.press("z")
  await page.keyboard.up(MOD)
  await sent(4)
  await answer()
  await page.waitForSelector('[data-kanban-id="saved-1"]', { hidden: true })
  assert.deepEqual((await read(page, "log")).slice(2), [
    "undo saved-1=Delta",
    "undo saved-1",
  ])
  await page.close()
}

// --- One the server turns down leaves, with Retry ----------------------------

{
  const page = await fixtures.open("server")
  const answer = (message) =>
    page.evaluate((text) => window.__kanban.answers.shift()(text), message)
  await page.evaluate(() =>
    window.__kanban.board.create("Delta", "todo", null, "start")
  )
  await page.waitForSelector('[data-kanban-id="draft-1"]')
  await page.evaluate(() =>
    window.__kanban.board.setValue(["draft-1"], "title", "Delta 2")
  )
  await page.waitForFunction(() => window.__kanban.answers.length === 1)
  await answer("The server is full.")
  await waitForMessage(page, "The server is full.")
  await page.waitForSelector('[data-kanban-id="draft-1"]', { hidden: true })
  // The rename waits behind it, never sent for a card the server hasn't got.
  assert.deepEqual(await read(page, "log"), ["create draft-1"])
  await press(page, "Retry")
  await page.waitForSelector('[data-kanban-id="draft-1"]')
  await page.waitForFunction(() => window.__kanban.answers.length === 1)
  await answer()
  await page.waitForSelector('[data-kanban-id="saved-1"]')
  await press(page, "Retry")
  await page.waitForFunction(() => window.__kanban.answers.length === 1)
  assert.deepEqual(await read(page, "log"), [
    "create draft-1",
    "create draft-1",
    "edit saved-1=Delta 2",
  ])
  await answer()
  await page.waitForSelector(ERROR, { hidden: true })
  assert.deepEqual(await titles(page, "todo"), ["saved-1", "a", "b", "c"])
  await page.close()
}

// --- An app's commands answer every route ------------------------------------

{
  const page = await fixtures.open("commands")
  // The menu: Delete is off, Archive and Ship are on.
  await openCardMenu(page, "a")
  const menu = await readMenu(page)
  assert.ok(menu.includes("Archive"), menu.join())
  assert.ok(menu.includes("Ship"), menu.join())
  assert.ok(!menu.some((label) => label.startsWith("Delete")), menu.join())
  await pressItem(page, "Ship")
  await page.waitForSelector('[role="menu"]', { hidden: true })
  // Its key, on the card that has focus.
  await focusCard(page, "b")
  await page.keyboard.press("s")
  // The bar, with every card picked.
  await page.keyboard.press("x")
  await focusCard(page, "a")
  await page.keyboard.press("x")
  await page.waitForSelector('[data-slot="kanban-selection-bar"]')
  assert.deepEqual(await runAxe(page), [])
  await press(page, "Ship")
  assert.deepEqual(await read(page, "ran"), [
    "ship a menu",
    "ship b key",
    "ship b,a button",
  ])
  // One card held back greys it out for all of them, on the bar and the key.
  await focusCard(page, "c")
  await page.keyboard.press("x")
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-slot="kanban-selection-bar"] button')]
      .find((button) => button.textContent === "Ship")
      ?.matches(":disabled")
  )
  await page.keyboard.press("s")
  assert.equal((await read(page, "ran")).length, 3)
  await page.keyboard.press("Escape")
  await page.waitForSelector('[data-slot="kanban-selection-bar"]', {
    hidden: true,
  })

  // Moving: the key and a drag ask the same command.
  await clear(page)
  await moveRight(page, "a")
  await page.waitForFunction(() =>
    document.querySelector('[data-kanban-column="doing"] [data-kanban-id="a"]')
  )
  await hasFocus(page, "a")
  await drag(page, "b", "doing")
  assert.deepEqual((await titles(page, "doing")).sort(), ["a", "b"])
  // Done waits for a yes: the card goes back until then.
  await drag(page, "c", "done")
  assert.deepEqual(await titles(page, "done"), [])
  assert.deepEqual(await titles(page, "todo"), ["c"])
  await page.evaluate(() => window.__kanban.answers.shift()())
  await page.waitForSelector('[data-kanban-column="done"] [data-kanban-id="c"]')
  assert.deepEqual(await read(page, "ran"), [
    "move a doing key",
    "move b doing drag",
    "move c done drag",
  ])

  // Archive, by the key it was given: gone, then back in its place.
  await clear(page)
  await focusCard(page, "c")
  await page.keyboard.press("Delete")
  await page.waitForSelector('[data-kanban-id="c"]', { hidden: true })
  await page.waitForSelector('[data-slot="kanban-notice"]')
  assert.match(
    await page.$eval('[data-slot="kanban-notice"]', (node) => node.textContent),
    /^Archived Gamma\./
  )
  await press(page, "Undo")
  await page.waitForSelector('[data-kanban-column="done"] [data-kanban-id="c"]')
  await page.waitForSelector('[data-slot="kanban-notice"]', { hidden: true })
  assert.deepEqual(await saves(page), ["archive c", "undo c"])

  // A column with cards is the app's to delete; an empty one just goes.
  await clear(page)
  await openColumnMenu(page, "Doing")
  const columnMenu = await readMenu(page)
  assert.ok(!columnMenu.includes("Color"), columnMenu.join())
  await pressItem(page, "Delete column")
  await page.waitForFunction(() => window.__kanban.ran.length === 1)
  const [asked] = await read(page, "ran")
  assert.match(asked, /^delete-column doing (a,b|b,a)$/)
  assert.ok(await page.$('[data-kanban-column="doing"]'))
  await page.waitForSelector('[role="menu"]', { hidden: true })
  await openColumnMenu(page, "To do")
  await pressItem(page, "Delete column")
  await page.waitForSelector('[data-kanban-column="todo"]', { hidden: true })
  await page.close()
}

// --- The app shows the messages ----------------------------------------------

{
  const page = await fixtures.open("messages")
  await focusCard(page, "b")
  await page.keyboard.press("Delete")
  await page.waitForSelector('[data-kanban-id="b"]', { hidden: true })
  await wait(80)
  assert.equal(await page.$('[data-slot="kanban-notice"]'), null)
  await moveRight(page, "a")
  await page.waitForFunction(() => window.__kanban.notices.length === 2)
  const notices = await page.evaluate(() =>
    window.__kanban.notices.map(({ message, status }) => `${status} ${message}`)
  )
  assert.deepEqual(notices, [
    "done Archived Beta.",
    "done Moved Alpha to Doing. (quiet)",
  ])
  // Its Undo is about its own change, whatever came after, and acts once.
  await page.evaluate(() => {
    window.__kanban.notices[0].act()
    window.__kanban.notices[0].act()
  })
  await page.waitForSelector('[data-kanban-id="b"]')
  await wait(50)
  assert.deepEqual(await titles(page, "todo"), ["b", "c"])
  assert.deepEqual(await titles(page, "doing"), ["a"])
  assert.deepEqual(await saves(page), ["archive b", "move a", "undo b"])
  await page.close()
}

// --- Parts of the app's, a sort by two and room at the foot ------------------

{
  const page = await fixtures.open("parts")
  // A press on the footer opens the card; a button in it answers for itself.
  // The open button covers it, so the press goes to the place, not the node.
  const footer = await page.$eval(
    '[data-kanban-id="a"] [data-slot="kanban-card-footer"] span',
    (node) => {
      const { x, y, width, height } = node.getBoundingClientRect()
      return { x: x + width / 2, y: y + height / 2 }
    }
  )
  await page.mouse.click(footer.x, footer.y)
  await page.click(
    '[data-kanban-id="b"] [data-slot="kanban-card-footer"] button'
  )
  assert.deepEqual(await read(page, "ran"), ["open a", "bill b"])

  const openSort = async () => {
    await page.click('button[aria-label^="Sort cards"]')
    await page.waitForSelector('[role="menu"]')
  }
  await openSort()
  await pressItem(page, "Team")
  await page.waitForSelector('[role="menu"]', { hidden: true })
  assert.deepEqual(await titles(page, "todo"), ["a", "c", "b", "d"])
  await openSort()
  await pressItem(page, "Then by")
  await page.waitForFunction(
    () => document.querySelectorAll('[role="menu"]').length === 2
  )
  await wait(120)
  await page.evaluate(() => {
    const [, submenu] = document.querySelectorAll('[role="menu"]')
    ;[...submenu.querySelectorAll('[role="menuitemcheckbox"]')]
      .find((item) => item.textContent.includes("Size"))
      .click()
  })
  await page.waitForSelector('[role="menu"]', { hidden: true })
  assert.deepEqual(await titles(page, "todo"), ["a", "c", "d", "b"])
  await page.waitForSelector('button[aria-label="Sort cards by Team, Size"]')
  // Another first property keeps the one after it.
  await openSort()
  await pressItem(page, "Status")
  await page.waitForSelector('button[aria-label="Sort cards by Status, Size"]')
  assert.deepEqual(await titles(page, "todo"), ["a", "d", "b", "c"])
  await page.waitForSelector('[role="menu"]', { hidden: true })

  // The last card and the messages stay clear of what floats at the foot.
  const room = await page.evaluate(async () => {
    const root = document.querySelector('[data-slot="kanban"]')
    const body = document.querySelector(
      '[data-kanban-column="doing"] .cn-kanban-column-body'
    )
    for (let step = 0; step < 20; step++) {
      body.scrollTop = body.scrollHeight
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const last = [...body.querySelectorAll("[data-kanban-id]")].at(-1)
    const floats = getComputedStyle(
      document.querySelector('[data-slot="kanban-floats"]')
    )
    return {
      card:
        root.getBoundingClientRect().bottom -
        last.getBoundingClientRect().bottom,
      floats: Number.parseFloat(floats.paddingBottom),
    }
  })
  assert.ok(room.card >= 64, `the last card has ${room.card}px`)
  assert.ok(room.floats >= 64 + 8, `the messages have ${room.floats}px`)
  assert.deepEqual(await runAxe(page), [])
  await page.close()
}

// A card an app draws keeps its corner while it's open: its menu's button waits
// for the pointer. A folded column's name stays put as its count arrives.
{
  const page = await fixtures.open("face")
  const isMenuShown = (id) =>
    page.$eval(
      `[data-kanban-id="${id}"] button[aria-haspopup="menu"]`,
      (button) => getComputedStyle(button).opacity === "1"
    )
  assert.ok(await page.$('[data-kanban-id="a"][data-open]'))
  assert.equal(await isMenuShown("a"), false, "the open card's corner is clear")
  await page.hover('[data-kanban-id="a"]')
  await page.waitForFunction(
    () =>
      getComputedStyle(
        document.querySelector(
          '[data-kanban-id="a"] button[aria-haspopup="menu"]'
        )
      ).opacity === "1"
  )

  const rail = '[data-kanban-column="done"][data-collapsed]'
  const nameTop = () =>
    page.$eval(
      `${rail} button > :last-child`,
      (name) => name.getBoundingClientRect().top
    )
  assert.ok(await page.$(`${rail} [data-slot="skeleton"]`))
  const waiting = await nameTop()
  await press(page, "Load")
  await page.waitForSelector(`${rail} [data-slot="skeleton"]`, { hidden: true })
  const known = await nameTop()
  assert.ok(Math.abs(known - waiting) < 0.5, `${waiting} became ${known}`)
  await page.close()
}

await fixtures.close()
console.log("kanban: ok")
