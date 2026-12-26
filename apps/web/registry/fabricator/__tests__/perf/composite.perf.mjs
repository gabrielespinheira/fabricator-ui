import assert from "node:assert/strict"

// What Composite costs: mounting each Primitive and Trait a hundred times
// beside the bare element, and what an interaction does to the parts it
// shouldn't reach. A gesture draws on its own element, so nothing inside it
// renders while it moves.

export const stylesheet = true

const SCENES = [
  "raw div",
  "Surface",
  "raw span",
  "Text",
  "Text editable",
  "ui button",
  "Button",
  "Icon",
  "Image",
  "ui input",
  "Input",
  "Card",
  "Motion",
  "Float",
  "Fade",
  "Scroll",
  "Drag",
  "Drop",
  "Swipe",
  "Resize",
  "ContextMenu",
  "Menu",
  "board card",
  "Sort",
]
const MOVES = 60

// The elements each part puts on the page. One more is felt on a board that
// has hundreds of them.
const ELEMENTS = {
  Surface: 1,
  Text: 1,
  "Text editable": 2,
  Button: 1,
  Icon: 2,
  Image: 1,
  // Its label, and a frame around the control.
  Input: 4,
  Motion: 1,
  Float: 2,
  Fade: 1,
  Scroll: 2,
  Drag: 1,
  Drop: 1,
  Swipe: 1,
  Resize: 3,
  ContextMenu: 1,
  Menu: 1,
  "board card": 9,
  Sort: 5,
}

// What an interaction may do besides drawing. A gesture writes to its own
// element, so no frame of it renders, and a choice renders the parts whose
// state it changed.
const LIMITS = {
  "select one of 100 Surfaces": { commits: 1, renders: 2 },
  "arrow across 10 of 100 Buttons": { commits: 10, renders: 20 },
  "type 10 letters in one of 100 Inputs": { commits: 0 },
  "drag for 60 frames": { commits: 0, layouts: 0 },
  // Each of the dozen targets on the way lights up and goes out again.
  "drag across 100 targets for 60 frames": { renders: 40, layouts: 0 },
  "resize for 60 frames": { commits: 0 },
  "swipe for 60 frames": { commits: 0, layouts: 0 },
  "move a row of 100 with the keyboard": { renders: 102 },
  "start: sort across 10 rows for 60 frames": { renders: 1 },
  // Three for each of the ten rows that make room.
  "sort across 10 rows for 60 frames": { commits: 0, layouts: 40 },
  "drop a row of 100": { commits: 1, renders: 100 },
  // Once as they start to leave and once as they are gone. The rows that stay
  // glide without rendering.
  "take one from a list of 100": { commits: 2, renders: 0, layouts: 8 },
  "take every second from a list of 100": {
    commits: 2,
    renders: 0,
    layouts: 8,
  },
}

async function center(page, selector) {
  return page.$eval(selector, (node) => {
    const box = node.getBoundingClientRect()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  })
}

async function mounts({ page, measure }) {
  // The first scene pays for warming the compiler and the style engine.
  await page.evaluate(() => window.__perf.show("warm"))
  for (const scene of SCENES) {
    await page.evaluate(() => window.__perf.show(null))
    await measure(scene, () =>
      page.evaluate((name) => window.__perf.show(name), scene)
    )
  }
}

async function interactions({ page, measure, settle, results }) {
  async function open(scene) {
    await page.mouse.move(1200, 990)
    await page.evaluate(() => window.__perf.show(null))
    await page.evaluate((name) => window.__perf.show(name), scene)
    await settle()
  }

  await open("rerender")
  await measure("render 100 cards again", () =>
    page.evaluate(() => window.__perf.rerender())
  )

  await open("choices in a Group")
  await measure("select one of 100 Surfaces", () => page.click("#choice-42"))
  assert.equal(
    await page.$$eval("[data-selected]", (nodes) =>
      nodes.map((node) => node.id).join()
    ),
    "choice-42"
  )

  await open("buttons in a Group")
  await page.focus("#toggle-0")
  await measure("arrow across 10 of 100 Buttons", async () => {
    for (let step = 0; step < 10; step += 1)
      await page.keyboard.press("ArrowRight")
  })
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "toggle-10"
  )

  await open("fields")
  await page.focus("#field-7")
  await measure("type 10 letters in one of 100 Inputs", () =>
    page.keyboard.type("abcdefghij")
  )
  assert.equal(await page.$eval("#field-7", (node) => node.value), "abcdefghij")

  await open("menus")
  await measure("open one of 100 ContextMenus", () =>
    page.click("#menu-42", { button: "right" })
  )
  assert.equal((await page.$$('[role="menuitem"]')).length, 3)
  await page.keyboard.press("Escape")

  // One pointer event a frame, as a browser delivers them.
  async function move(from, to) {
    for (let step = 1; step <= MOVES; step += 1) {
      await page.mouse.move(
        from.x + ((to.x - from.x) * step) / MOVES,
        from.y + ((to.y - from.y) * step) / MOVES
      )
      await settle()
    }
  }
  async function gesture(name, selector, travel) {
    const from = await center(page, selector)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    // Past the threshold first: a pick-up may render.
    await measure("start: " + name, () => page.mouse.move(from.x + 8, from.y))
    await measure(name, () => move({ x: from.x + 8, y: from.y }, travel(from)))
    return from
  }

  await open("drag")
  await gesture("drag for 60 frames", "#piece", (from) => ({
    x: from.x + 300,
    y: from.y + 200,
  }))
  results["drag for 60 frames"].landed = await page.$eval("#piece", (node) => {
    const box = node.getBoundingClientRect()
    return [Math.round(box.x), Math.round(box.y)].join()
  })
  await page.mouse.up()

  await open("drag to a target")
  const target = await center(page, "#target-77")
  await gesture("drag across 100 targets for 60 frames", "#piece", () => target)
  await measure("drop on one of 100 targets", () => page.mouse.up())
  assert.equal(await page.evaluate(() => window.__perf.dropped), "77")

  await open("resize")
  await gesture("resize for 60 frames", '[role="separator"]', (from) => ({
    x: from.x + 240,
    y: from.y,
  }))
  await page.mouse.up()
  await settle()
  results["resize for 60 frames"].landed = await page.$eval(
    '[role="separator"]',
    (node) => node.getAttribute("aria-valuenow")
  )

  await open("swipe")
  await gesture("swipe for 60 frames", "#piece", (from) => ({
    x: from.x + 120,
    y: from.y,
  }))
  await page.mouse.up()

  await open("Sort")
  await page.focus('[data-composite-id="3"] button')
  await measure("move a row of 100 with the keyboard", async () => {
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Space")
  })
  await open("Sort")
  await gesture(
    "sort across 10 rows for 60 frames",
    '[data-composite-id="2"] button',
    (from) => ({ x: from.x, y: from.y + 420 })
  )
  await measure("drop a row of 100", () => page.mouse.up())

  const takeFrom = (keep) =>
    page.evaluate(
      (rest) => window.__perf.setIds(rest),
      Array.from({ length: 100 }, (_, index) => String(index)).filter(keep)
    )
  await open("live list")
  await measure("take one from a list of 100", () =>
    takeFrom((id) => id !== "3")
  )
  await open("live list")
  await measure("take every second from a list of 100", () =>
    takeFrom((id) => id % 2 === 0)
  )

  await open("scroll")
  await measure("scroll 60 frames of 1,500 lines", async () => {
    for (let step = 1; step <= MOVES; step += 1) {
      await page.$eval(
        "#viewport",
        (node, top) => {
          node.scrollTop = top
        },
        step * 40
      )
      await settle()
    }
  })
}

export async function run(session, { only } = {}) {
  if (only !== "interactions") await mounts(session)
  if (only !== "mounts") await interactions(session)
}

export function check(results) {
  const failures = []
  for (const [scene, most] of Object.entries(ELEMENTS)) {
    const { nodesAdded, commits, layouts } = results[scene]
    const elements = Math.floor(nodesAdded / 100)
    if (elements > most)
      failures.push(`${scene} mounts ${elements} elements, at most ${most}`)
    if (commits > 1) failures.push(`${scene} took ${commits} commits to mount`)
    // A slow machine spreads a mount over more frames. One layout for each of
    // the hundred is what this catches.
    if (layouts > 20)
      failures.push(`${scene} laid the page out ${layouts} times to mount`)
  }
  for (const [name, limits] of Object.entries(LIMITS))
    for (const [metric, most] of Object.entries(limits))
      if (results[name][metric] > most)
        failures.push(
          `${name}: ${results[name][metric]} ${metric}, at most ${most}`
        )
  return failures
}
