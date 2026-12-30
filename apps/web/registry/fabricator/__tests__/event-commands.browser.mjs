// Run with Bun: bun registry/fabricator/__tests__/event-commands.browser.mjs
//
// What an app changes in an Event Calendar or a Resource Timeline holds on
// every route: a drag, a press, the keys, the menu, the details and buttons.
// One scene per promise, on the real components in a real browser.
import assert from "node:assert/strict"

import { openFixtures, runAxe } from "./fixture-page.mjs"

const fixtures = await openFixtures("event-commands", {
  stylesheet: true,
  sheets: ["@fullcalendar/react/skeleton.css"],
  // The bookings are on this day, and a placed one starts at the next free hour.
  now: "2026-12-29T09:00:00Z",
})
const told = (page) =>
  page.evaluate(() =>
    window.__events.told.splice(0).map((item) => ({ ...item }))
  )
const whats = async (page) => (await told(page)).map(({ what }) => what)
const button = (name) => `xpath/.//button[normalize-space()="${name}"]`
const chip = (id) =>
  `[data-slot^="event-calendar-event"][data-event-id="${id}"]`
const bar = (id) =>
  `[data-slot="resource-timeline-event"][data-event-id="${id}"]`

async function boxOf(page, selector) {
  const element = await page.waitForSelector(selector, { visible: true })
  const box = await element.boundingBox()
  assert.ok(box, `${selector} has a place`)
  return { ...box, midX: box.x + box.width / 2, midY: box.y + box.height / 2 }
}

/** A drag in steps, as a hand makes it. */
async function drag(page, from, to, { hold } = {}) {
  await page.mouse.move(from.x, from.y)
  if (hold) await page.keyboard.down(hold)
  await page.mouse.down()
  for (let step = 1; step <= 8; step += 1) {
    await page.mouse.move(
      from.x + ((to.x - from.x) * step) / 8,
      from.y + ((to.y - from.y) * step) / 8
    )
  }
  await page.settle()
  await page.mouse.up()
  if (hold) await page.keyboard.up(hold)
  await page.settle()
}

const focusEvent = (page, id) =>
  page.evaluate((selector) => {
    const element = document.querySelector(selector)
    const holder = element.closest("[tabindex]")
    holder.focus()
  }, `[data-event-id="${id}"]`)

async function eventually(page, read, test, message) {
  let last
  for (let attempt = 0; attempt < 60; attempt += 1) {
    last = await read()
    if (test(last)) return last
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  assert.fail(`${message}: ${JSON.stringify(last)}`)
}

const gridReady = (page, selector = '[data-event-id="a"]') =>
  page.waitForFunction(
    (selector) => {
      const element = document.querySelector(selector)
      return (
        element &&
        getComputedStyle(element).visibility !== "hidden" &&
        element.getBoundingClientRect().height > 0
      )
    },
    {},
    selector
  )

/** The event that has the focus, if one has. */
const focusedEvent = (page) =>
  page.evaluate(
    () =>
      document.activeElement.closest("[data-event-id]")?.dataset.eventId ??
      document.activeElement.querySelector("[data-event-id]")?.dataset.eventId
  )

/** A free spot of the week, in the working day. */
async function freeSpot(page) {
  const alpha = await boxOf(page, '[data-event-id="a"]')
  return { x: alpha.midX, y: alpha.y + alpha.height * 3 }
}

const checks = {
  async "a command an app replaces or adds holds on every route"() {
    const page = await fixtures.open("own")
    await gridReady(page)
    // Create: the button, the key and the grid.
    await (await page.waitForSelector(button("Create"))).click()
    assert.deepEqual(await whats(page), ["create:button"])
    await focusEvent(page, "a")
    await page.keyboard.press("c")
    assert.deepEqual(await whats(page), ["create:key"])
    const spot = await freeSpot(page)
    await page.mouse.click(spot.x, spot.y)
    const [click] = await told(page)
    assert.equal(click.what, "create:pointer")
    assert.match(click.start, /^2026-12-29T1\d:/, "with where it was pressed")
    await drag(page, spot, { x: spot.x, y: spot.y + 60 })
    assert.deepEqual(await whats(page), ["create:pointer"])
    assert.equal(
      await page.$('[role="dialog"]'),
      null,
      "the calendar's own form stays away"
    )

    // Delete: the key, the menu and the details; one of them runs ours.
    await focusEvent(page, "a")
    await page.keyboard.press("Delete")
    assert.deepEqual(await whats(page), ["delete:key"])
    await page.click(chip("a"), { button: "right" })
    await page.waitForSelector('[data-slot="event-calendar-event-menu"]')
    const items = await page.$$eval('[role="menuitem"]', (nodes) =>
      nodes.map((node) => node.textContent.trim())
    )
    assert.deepEqual(items, [
      "Open",
      "Change booking",
      "Confirm booking",
      "Delete",
    ])
    await page.keyboard.press("Escape")
    await page.waitForFunction(
      () => !document.querySelector('[data-slot="event-calendar-event-menu"]')
    )
    // The app's own command, by its key and in the details.
    await focusEvent(page, "a")
    await page.keyboard.press("y")
    assert.deepEqual(await whats(page), ["confirm:key"])
    await page.click(chip("a"))
    await (await page.waitForSelector(button("Confirm booking"))).click()
    assert.deepEqual(await whats(page), ["confirm:button"])
    await page.waitForFunction(
      () =>
        !document.querySelector('[data-slot="event-calendar-popover-panel"]')
    )
    await focusEvent(page, "b")
    await page.keyboard.press("Backspace")
    assert.deepEqual(await whats(page), ["delete:key", "save:delete"])

    // A move is snapped to the hour, by hand and by keys. Option copies
    // nothing where duplicating is off: it moves.
    const alpha = await boxOf(page, chip("a"))
    await drag(
      page,
      { x: alpha.midX, y: alpha.y + 14 },
      { x: alpha.midX, y: alpha.y + 14 + alpha.height * 1.5 },
      { hold: "Alt" }
    )
    const moved = await told(page)
    assert.deepEqual(
      moved.map(({ what }) => what),
      ["move:pointer", "save:move"]
    )
    assert.match(moved[0].start, /T11:[1-5]/, "the drop was between hours")
    assert.match(moved[1].start, /T11:00/, "and the app put it on one")
    await page.settle()
    await focusEvent(page, "a")
    for (const key of ["Space", "ArrowDown", "Enter"])
      await page.keyboard.press(key)
    assert.deepEqual(await whats(page), ["move:key", "save:move"])
  },

  async "an event that can't move can still change length"() {
    const page = await fixtures.open("fixed")
    await gridReady(page)
    const before = await boxOf(page, chip("a"))
    await drag(
      page,
      { x: before.midX, y: before.midY },
      { x: before.midX, y: before.midY + 120 }
    )
    assert.deepEqual(await whats(page), [], "a drag leaves it")
    await focusEvent(page, "a")
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowDown")
    await page.settle()
    assert.equal((await boxOf(page, chip("a"))).y, before.y, "arrows too")
    await page.keyboard.down("Shift")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.up("Shift")
    await page.keyboard.press("Enter")
    const [change] = await told(page)
    assert.equal(change.what, "save:resize")
    assert.equal(change.end, "2026-12-29T11:15:00")
    await page.settle()
    const now = await boxOf(page, chip("a"))
    await drag(
      page,
      { x: now.midX, y: now.y + now.height - 2 },
      { x: now.midX, y: now.y + now.height + 60 }
    )
    assert.deepEqual(await whats(page), ["save:resize"], "and its edge drags")
  },

  async "a move the app doesn't make goes back"() {
    const page = await fixtures.open("refused")
    await gridReady(page)
    const before = await boxOf(page, chip("a"))
    await drag(
      page,
      { x: before.midX, y: before.midY },
      { x: before.midX, y: before.midY + 120 }
    )
    assert.deepEqual(await whats(page), ["refused"])
    await eventually(
      page,
      () => boxOf(page, chip("a")),
      ({ y }) => Math.abs(y - before.y) < 1,
      "the event is back"
    )
  },

  async "moving with the keys can start from the menu"() {
    const page = await fixtures.open("menu")
    await gridReady(page)
    const before = await boxOf(page, chip("a"))
    await page.click(chip("a"), { button: "right" })
    await (
      await page.waitForSelector(
        'xpath/.//*[@role="menuitem"][normalize-space()="Move"]'
      )
    ).click()
    await page.waitForFunction(
      () => !document.querySelector('[data-slot="event-calendar-event-menu"]')
    )
    await page.settle()
    await page.keyboard.press("ArrowDown")
    await page.settle()
    const preview = await boxOf(page, chip("a"))
    assert.ok(preview.y > before.y, "the arrows move it")
    await page.keyboard.press("Escape")
    await page.settle()
    assert.equal((await boxOf(page, chip("a"))).y, before.y, "Escape cancels")
    assert.deepEqual(await whats(page), [])
  },

  async "an app's own event, header and hours keep every behavior"() {
    const page = await fixtures.open("chip")
    await gridReady(page, '[data-chip="a"]')
    assert.equal(
      await page.$eval("[data-day]", (node) => node.textContent),
      "Sun/27"
    )
    assert.ok(await page.$("[data-hour]"))
    // A control inside keeps its own keys and clicks.
    await page.focus('[data-chip="a"] button')
    await page.keyboard.press("Space")
    assert.deepEqual(await whats(page), ["inside"])
    await page.click('[data-chip="a"] button')
    assert.deepEqual(await whats(page), ["inside"])
    await page.settle()
    assert.equal(
      await page.$('[data-slot="event-calendar-popover-panel"]'),
      null,
      "the details stay closed"
    )
    // Keys, the menu and the details find an event drawn by the app.
    await focusEvent(page, "a")
    const before = await boxOf(page, '[data-chip="a"]')
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowDown")
    await page.settle()
    const preview = await boxOf(page, '[data-chip="a"]')
    assert.ok(preview.y > before.y, "the arrows show where it goes")
    await page.keyboard.press("Enter")
    assert.deepEqual(await whats(page), ["save:move"])
    await page.settle()
    await page.click('[data-chip="a"]', { button: "right" })
    await page.waitForSelector('[data-slot="event-calendar-event-menu"]')
    await page.keyboard.press("Escape")
    await page.waitForFunction(
      () => !document.querySelector('[data-slot="event-calendar-event-menu"]')
    )
    await focusEvent(page, "a")
    await page.keyboard.press("Enter")
    const panel = await boxOf(
      page,
      '[data-slot="event-calendar-popover-panel"]'
    )
    const own = await boxOf(page, '[data-chip="a"]')
    assert.ok(
      panel.x >= own.x + own.width - 4 || panel.x + panel.width <= own.x + 4,
      "the details sit beside it"
    )
  },

  async "our chip inside renderEvent and the app's own menu both work"() {
    const page = await fixtures.open("pieces")
    // The calendar's own element around it has no box.
    const alpha = '[data-slot="event-calendar-event"][data-event-id="a"]'
    // The first view is one the calendar has.
    await gridReady(page, alpha)
    assert.equal(
      await page.$eval('[data-slot="event-calendar"]', (node) =>
        node.getAttribute("data-view")
      ),
      "day"
    )
    assert.equal(
      await page.$eval(`${alpha} [data-inner]`, (node) => node.textContent),
      "Alpha"
    )
    await page.click(alpha, { button: "right" })
    await page.waitForSelector("[data-own-menu]")
    const items = await page.$$eval('[role="menuitem"]', (nodes) =>
      nodes.map((node) => node.textContent.trim())
    )
    assert.deepEqual(items, ["Open the card"])
    await page.click('[role="menuitem"]')
    assert.deepEqual(await whats(page), ["card"])
    await page.waitForFunction(() => !document.querySelector("[data-own-menu]"))
    await focusEvent(page, "a")
    await page.keyboard.press("Enter")
    await page.waitForSelector('[data-slot="event-calendar-popover-panel"]')
  },

  async "a menu takes more items, and nothing means no menu"() {
    const page = await fixtures.open("menus")
    await page.waitForSelector(bar("a"))
    await page.click(bar("b"), { button: "right" })
    await page.settle()
    assert.equal(await page.$('[role="menu"]'), null)
    await page.click(bar("a"), { button: "right" })
    await page.waitForSelector('[data-slot="event-calendar-event-menu"]')
    const items = await page.$$eval('[role="menuitem"]', (nodes) =>
      nodes.map((node) => node.textContent.trim())
    )
    assert.deepEqual(items.slice(-2), ["Print", "Delete"])
  },

  async "the grid follows an event the keys carry"() {
    const page = await fixtures.open("low")
    await gridReady(page)
    const isInSight = async (message) => {
      await page.settle()
      const held = await boxOf(page, chip("a"))
      const grid = await page.$eval(chip("a"), (node) => {
        let scroller = node.parentElement
        while (
          scroller.scrollHeight <= scroller.clientHeight + 1 ||
          !/auto|scroll/.test(getComputedStyle(scroller).overflowY)
        )
          scroller = scroller.parentElement
        const { top, bottom } = scroller.getBoundingClientRect()
        return { top, bottom }
      })
      assert.ok(
        held.y >= grid.top && held.y + held.height <= grid.bottom,
        `${message}: ${JSON.stringify({ held, grid })}`
      )
    }
    await focusEvent(page, "a")
    await page.keyboard.press("Space")
    for (let step = 0; step < 32; step += 1)
      await page.keyboard.press("ArrowDown")
    await isInSight("down to the evening")
    for (let step = 0; step < 64; step += 1)
      await page.keyboard.press("ArrowUp")
    await isInSight("up to the small hours")
    await page.keyboard.press("Escape")
  },

  async "a root draws only the pieces placed in it"() {
    const page = await fixtures.open("form")
    await gridReady(page)
    assert.equal(await page.$('[data-slot="event-calendar-header"]'), null)
    await page.click(chip("a"))
    const own = await page.waitForSelector("[data-own]")
    assert.equal(await own.evaluate((node) => node.textContent), "Alpha, mine")
    await own.click()
    await page.waitForFunction(() => !document.querySelector("[data-own]"))
    const spot = await freeSpot(page)
    await page.mouse.click(spot.x, spot.y)
    await page.waitForSelector("[data-own-form]")
    assert.equal(
      await page.$('[data-slot="event-calendar-event-form"]'),
      null,
      "with the app's own form there is no other"
    )
  },

  async "the root sets the language"() {
    const page = await fixtures.open("portuguese")
    await gridReady(page)
    const text = await page.$eval(
      '[data-slot="event-calendar"]',
      (node) => node.innerText
    )
    for (const word of ["Hoje", "Criar", "Dia inteiro", "seg", "dezembro"])
      assert.ok(
        text.toLowerCase().includes(word.toLowerCase()),
        `${word} in ${text.slice(0, 200)}`
      )
    await page.click(chip("a"), { button: "right" })
    await page.waitForSelector(
      'xpath/.//*[@role="menuitem"][normalize-space()="Excluir"]'
    )
  },

  async "every word can be another language's"() {
    const left = new Set()
    // What the page shows or says that isn't in the test language's brackets,
    // past dates written by Intl, the keys on a keyboard and the app's own.
    const read = async (page) => {
      await page.settle()
      const found = await page.evaluate(() => {
        const texts = []
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
        )
        while (walker.nextNode()) {
          const node = walker.currentNode
          if (node.nodeType === Node.TEXT_NODE) {
            if (!node.parentElement?.closest("script, style"))
              texts.push(node.data)
            continue
          }
          for (const name of [
            "aria-label",
            "aria-roledescription",
            "aria-valuetext",
            "placeholder",
            "title",
          ])
            texts.push(node.getAttribute(name) ?? "")
        }
        const dates = [
          ["weekday", 7],
          ["month", 12],
        ].flatMap(([part, count]) =>
          ["long", "short"].flatMap((style) =>
            Array.from({ length: count }, (_, index) =>
              new Date(Date.UTC(2026, part === "month" ? index : 0, 4 + index))
                .toLocaleDateString("pt-BR", { [part]: style, timeZone: "UTC" })
                .replace(".", "")
            )
          )
        )
        const known = [
          ...dates,
          ..."Alpha Beta Enter Delete Shift Ctrl de".split(" "),
          "Room one",
          "Room two",
          "Shut room",
          "Fix the lift",
          "Paint the hall",
        ].sort((a, b) => b.length - a.length)
        return texts
          .map((text) => {
            let rest = text
            for (let before; before !== rest;) {
              before = rest
              rest = rest.replace(/\[[^[\]]*\]/g, "")
            }
            for (const word of known) rest = rest.replaceAll(word, "")
            return /\p{L}{2,}/u.test(rest) ? text.trim() : ""
          })
          .filter(Boolean)
      })
      for (const text of found) left.add(text)
    }
    let page = await fixtures.open("words")
    await gridReady(page)
    await read(page)
    await page.click(chip("a"), { button: "right" })
    await page.waitForSelector('[data-slot="event-calendar-event-menu"]')
    await read(page)
    await page.keyboard.press("Escape")
    await focusEvent(page, "a")
    await page.keyboard.press("?")
    await page.waitForSelector('[role="dialog"]')
    await read(page)
    await page.keyboard.press("Escape")
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'))
    await page.click('[data-slot="event-calendar-title-trigger"]')
    await page.waitForSelector(".rdp-root")
    await read(page)
    await page.keyboard.press("Escape")
    await page.click(
      '[data-slot="event-calendar-header"] [aria-haspopup]:not([data-slot="event-calendar-title-trigger"]):not([role="combobox"])'
    )
    await read(page)
    await page.keyboard.press("Escape")
    await focusEvent(page, "a")
    await page.keyboard.press("e")
    const field = '[role="dialog"] [data-slot="date-picker-field"]'
    await (await page.waitForSelector(field)).click()
    await page.waitForSelector(".rdp-root")
    await read(page)
    page = await fixtures.open("timelineWords")
    await page.waitForSelector(bar("a"))
    await page.focus(bar("a"))
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowRight")
    await read(page)
    await page.keyboard.press("Escape")
    await page.click(bar("a"))
    await page.waitForSelector('[data-slot="event-calendar-popover-panel"]')
    await read(page)
    assert.deepEqual([...left], [])
  },

  async "a new event takes the server's id, and a failure stays on screen"() {
    const page = await fixtures.open("ids")
    await gridReady(page)
    const spot = await freeSpot(page)
    await page.mouse.click(spot.x, spot.y)
    await page.waitForSelector('[data-slot="event-calendar-event-form"]')
    await page.keyboard.type("Gamma")
    await page.keyboard.press("Enter")
    await page.waitForSelector(chip("server-1"))
    assert.deepEqual(await whats(page), [
      "save:create",
      "notice:done:Event created",
    ])
    await page.waitForFunction(
      () =>
        !document.querySelector('[data-slot="event-calendar-popover-panel"]')
    )
    await page.evaluate(() => {
      window.__events.failures = 1
    })
    await focusEvent(page, "server-1")
    for (const key of ["Space", "ArrowDown", "Enter"])
      await page.keyboard.press(key)
    const failed = await eventually(
      page,
      () =>
        page.evaluate(() => window.__events.told.map((item) => ({ ...item }))),
      (list) => list.some(({ what }) => what.startsWith("notice:failed")),
      "the app hears of the failure"
    )
    assert.equal(failed[0].id, "server-1", "the change names the server's id")
    await (await page.waitForSelector(button("Retry"))).click()
    await eventually(
      page,
      () => page.evaluate(() => window.__events.told.at(-1).what),
      (what) => what === "notice:done:Event moved",
      "Retry saves it"
    )
  },

  async "an app chooses which events read as selected"() {
    const page = await fixtures.open("selected")
    await gridReady(page)
    const selected = await page.$$eval(
      "[data-selected][data-event-id]",
      (list) => list.map((node) => node.dataset.eventId)
    )
    assert.deepEqual(selected, ["b"])
  },

  async "something outside goes in by drag, by press and by keys"() {
    const page = await fixtures.open("into")
    await gridReady(page)
    const source = async (title) =>
      boxOf(
        page,
        `xpath/.//*[@data-slot="event-drag-source"][normalize-space()="${title}"]`
      )
    const lift = await source("Fix the lift")
    const spot = await freeSpot(page)
    await drag(page, { x: lift.midX, y: lift.midY }, spot)
    const dropped = await told(page)
    assert.deepEqual(
      dropped.map(({ what }) => what),
      ["place:job-1", "save:create"]
    )
    const length = Date.parse(dropped[1].end) - Date.parse(dropped[1].start)
    assert.equal(length, 90 * 60_000, "with the length it has")
    assert.match(dropped[1].start, /^2026-12-29T/)

    // Outside the grid it goes back.
    await drag(
      page,
      { x: lift.midX, y: lift.midY },
      { x: lift.midX + 300, y: lift.midY }
    )
    assert.deepEqual(await whats(page), [])

    // A press puts it in the hand and another one down.
    const paint = await source("Paint the hall")
    await page.mouse.click(paint.midX, paint.midY)
    await page.settle()
    const beta = await boxOf(page, '[data-event-id="b"]')
    await page.mouse.click(beta.midX, beta.y + beta.height * 3)
    await page.settle()
    assert.deepEqual(await whats(page), ["place:job-2", "save:create"])

    // Enter, arrows, Enter: the focus goes with it into the calendar.
    await page.focus('[data-slot="event-drag-source"]')
    await page.keyboard.press("Enter")
    await page.settle()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("Enter")
    await page.settle()
    const [asked, placed] = await told(page)
    assert.deepEqual([asked.what, placed.what], ["place:job-1", "save:create"])
    await eventually(
      page,
      () => focusedEvent(page),
      (id) => id === placed.id,
      `the focus is on ${placed.id}`
    )
    // Escape puts it back, and the focus with it.
    await page.focus('[data-slot="event-drag-source"]')
    await page.keyboard.press("Enter")
    await page.settle()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("Escape")
    await page.settle()
    assert.deepEqual(await whats(page), [])
    assert.equal(
      await page.evaluate(() => document.activeElement.dataset.slot),
      "event-drag-source"
    )
    assert.deepEqual(await runAxe(page), [])
  },

  async "a timeline takes them too, on a row that's free"() {
    const page = await fixtures.open("timeline")
    await page.waitForSelector(bar("a"))
    const lift = await boxOf(page, '[data-slot="event-drag-source"]')
    const alpha = await boxOf(page, bar("a"))
    await drag(
      page,
      { x: lift.midX, y: lift.midY },
      { x: alpha.midX, y: alpha.midY }
    )
    assert.deepEqual(await whats(page), [], "the room is taken")
    await page.waitForFunction(() =>
      document.body.innerText.includes("Room one is taken by Alpha")
    )
    const row = await boxOf(
      page,
      'xpath/.//*[@data-slot="resource-timeline-resource"][normalize-space()="Room two"]'
    )
    await drag(
      page,
      { x: lift.midX, y: lift.midY },
      { x: alpha.midX, y: row.midY }
    )
    const [placed] = await told(page)
    assert.equal(placed.what, "save:create")
    assert.match(placed.start, /^2026-12-29T10:/)
    // By keys: down a row, and along.
    await page.focus('[data-slot="event-drag-source"]')
    await page.keyboard.press("Enter")
    await page.settle()
    for (const key of ["ArrowDown", "ArrowRight", "Escape"])
      await page.keyboard.press(key)
    assert.deepEqual(await whats(page), [])
    assert.equal(
      await page.evaluate(() => document.activeElement.dataset.slot),
      "event-drag-source"
    )
  },

  async "a timeline runs the same commands and draws the app's cells"() {
    const page = await fixtures.open("timelineOwn")
    await page.waitForSelector(bar("a"))
    assert.equal(
      await page.$eval("[data-room]", (node) => node.textContent),
      "Room one!"
    )
    assert.ok(await page.$("[data-tick]"))
    assert.equal(
      await page.$(`${bar("a")} [data-edge]`),
      null,
      "no handles where the length can't change"
    )
    await page.focus('[data-chip="a"] button')
    await page.keyboard.press("Space")
    await page.click('[data-chip="a"] button')
    await page.settle()
    assert.deepEqual(await whats(page), ["inside", "inside"])
    assert.equal(
      await page.$('[data-slot="event-calendar-popover-panel"]'),
      null,
      "the details stay closed"
    )
    await page.focus(bar("a"))
    await page.keyboard.press("y")
    await page.keyboard.press("Delete")
    assert.deepEqual(await whats(page), ["confirm:key", "delete:key"])
    const alpha = await boxOf(page, bar("a"))
    const slot = alpha.width
    await drag(
      page,
      { x: alpha.midX, y: alpha.midY },
      { x: alpha.midX + slot * 2.5, y: alpha.midY }
    )
    const moved = await told(page)
    assert.deepEqual(
      moved.map(({ what }) => what),
      ["move:pointer", "save:move"]
    )
    assert.match(moved[1].start, /T12:00/, "the app put it on the hour")
    await page.settle()
    const now = await boxOf(page, bar("a"))
    await page.mouse.click(now.x + now.width + slot * 2, now.midY)
    assert.deepEqual(await whats(page), ["create:pointer"])
  },
}

const only = process.argv[2]
const failures = []
for (const [name, check] of Object.entries(checks)) {
  if (only && !name.includes(only)) continue
  try {
    await check()
    console.log(`ok ${name}`)
  } catch (error) {
    failures.push(name)
    await fixtures.screenshot?.(`/tmp/shot-${failures.length}.png`)
    console.log(
      `FAIL ${name}\n  ${String(error.message).slice(0, 500)}\n  ${error.stack?.split("\n").find((line) => line.includes("event-commands.browser")) ?? ""}`
    )
  }
}
await fixtures.close()
if (failures.length) process.exit(1)
