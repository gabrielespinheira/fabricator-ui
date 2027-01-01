// The shapes a Data Table takes, in a real browser: more columns than fit,
// rows under rows, columns under a shared header (data-table-shape.fixture.tsx).
//
// bun registry/fabricator/__tests__/data-table-shape.browser.mjs [scene]
import assert from "node:assert/strict"

import { openFixtures, runAxe } from "./fixture-page.mjs"

const fixtures = await openFixtures("data-table-shape", { stylesheet: true })

const only = process.argv[2]
const failures = []
async function scene(name, title, run, options) {
  if (only && only !== name) return
  const page = await fixtures.open(name, options)
  try {
    await run(page)
    assert.deepEqual(await runAxe(page), [])
    console.log(`  ${title}`)
  } catch (error) {
    failures.push(`${title}: ${error.message}`)
  }
  await page.close()
}

const VIEWPORT = '[data-slot="data-table-viewport"]'
const ROW = '[data-slot="data-table-row"]'
const HEAD = '[data-slot="data-table-head"]'
const TOGGLE = '[data-slot="data-table-row-toggle"]'
const INPUT = '[data-slot="data-table-edit-input"]'
const labelled = (name) => `[aria-label="${name}"]`
const rowOf = (name) =>
  `xpath/.//tr[@data-slot="data-table-row"][.//*[normalize-space()="${name}"]]`
const heard = (page, kind) =>
  page.evaluate(
    (kind) =>
      window.__heard.filter(([name]) => name === kind).map(([, ...of]) => of),
    kind
  )
/** The names of the rows drawn, stepped in by how deep they are. */
const tree = (page) =>
  page.$$eval(ROW, (rows) =>
    rows.map((row) => {
      const cell = row.querySelector(
        '[data-primary] [data-slot="data-table-tree"] > :last-child'
      )
      return "  ".repeat(Number(row.dataset.depth ?? 0)) + cell.textContent
    })
  )
const waitForTree = async (page, count, wanted) => {
  await page
    .waitForFunction(
      (row, count, text) => {
        const names = [...document.querySelectorAll(row)]
          .slice(0, count)
          .map(
            (line) =>
              "  ".repeat(Number(line.dataset.depth ?? 0)) +
              line.querySelector(
                '[data-primary] [data-slot="data-table-tree"] > :last-child'
              ).textContent
          )
        return JSON.stringify(names) === text
      },
      { timeout: 3000 },
      ROW,
      count,
      JSON.stringify(wanted)
    )
    .catch(async () =>
      assert.deepEqual((await tree(page)).slice(0, count), wanted)
    )
}
/** The heads drawn, by label. */
const heads = (page) =>
  page.$$eval(HEAD, (cells) =>
    cells.map((cell) => cell.getAttribute("data-column-id"))
  )
const scrollAcross = async (page, to) => {
  await page.$eval(
    VIEWPORT,
    (viewport, to) => {
      const isRtl = getComputedStyle(viewport).direction === "rtl"
      viewport.scrollLeft = isRtl ? -to : to
    },
    to
  )
  await page.settle()
}
/** Every cell drawn stands under its own head, and the view has no holes. */
async function expectAligned(page) {
  const report = await page.$eval(VIEWPORT, (viewport) => {
    const view = viewport.getBoundingClientRect()
    const box = (element) => element.getBoundingClientRect()
    const headOf = new Map(
      [...viewport.querySelectorAll("thead [data-column-id]")].map((head) => [
        head.getAttribute("aria-colindex"),
        box(head),
      ])
    )
    const problems = []
    const rows = [
      ...viewport.querySelectorAll('[data-slot="data-table-row"]'),
      ...viewport.querySelectorAll("tfoot tr"),
    ]
    for (const row of rows.slice(0, 3).concat(rows.at(-1))) {
      const cells = [...row.querySelectorAll("td[aria-colindex]")]
      for (const cell of cells) {
        const head = headOf.get(cell.getAttribute("aria-colindex"))
        if (!head) problems.push(`${cell.textContent} has no head`)
        else if (Math.abs(head.left - box(cell).left) > 0.5)
          problems.push(
            `${cell.textContent} is at ${box(cell).left}, its head at ${head.left}`
          )
      }
      // What's under the middle of the row, across the whole view.
      const y = box(row).top + box(row).height / 2
      for (let x = view.left + 4; x < view.right - 4; x += 20) {
        const at = document.elementFromPoint(x, y)?.closest("td")
        if (at?.hasAttribute("data-gap")) problems.push(`a hole at ${x}`)
      }
    }
    return problems
  })
  assert.deepEqual(report, [])
}

// MARK: More columns than fit

await scene("wide", "a wide table draws the columns in view", async (page) => {
  const count = await page.$$eval(HEAD, (cells) => cells.length)
  assert.ok(count < 25, `${count} heads for 64 columns`)
  assert.equal(
    await page.$eval("table", (table) => table.getAttribute("aria-colcount")),
    "64"
  )
  const width = await page.$eval(VIEWPORT, (viewport) => viewport.scrollWidth)
  await expectAligned(page)
  for (const to of [700, 2600, 2650, 5000, 99_999, 0]) {
    await scrollAcross(page, to)
    await expectAligned(page)
  }
  // The room for what isn't drawn is exact: nothing got wider on the way.
  assert.equal(
    await page.$eval(VIEWPORT, (viewport) => viewport.scrollWidth),
    width
  )
  await scrollAcross(page, 99_999)
  const last = await heads(page)
  assert.ok(
    last.includes("m60") && last.includes("name") && last.includes("note")
  )
  assert.ok(!last.includes("m2"))
})

await scene(
  "wide",
  "focus stays in a column that scrolls away",
  async (page) => {
    const trigger = `${ROW}:first-of-type [data-slot="data-table-edit-trigger"]`
    await page.click(trigger)
    await page.waitForSelector(INPUT)
    await page.keyboard.type("77")
    await scrollAcross(page, 4000)
    await expectAligned(page)
    assert.equal(await page.evaluate(() => document.activeElement?.value), "77")
    await page.keyboard.press("Enter")
    assert.deepEqual(await heard(page, "change"), [["a1", "m2", 77]])
  }
)

await scene(
  "wide",
  "arrows reach an editable cell out of view",
  async (page) => {
    const trigger = `${ROW}:first-of-type [data-slot="data-table-edit-trigger"]`
    const focus = () =>
      page.evaluate(() => {
        const { activeElement } = document
        const cell = activeElement.closest("td")
        const view = document
          .querySelector('[data-slot="data-table-viewport"]')
          .getBoundingClientRect()
        const { left, right } = activeElement.getBoundingClientRect()
        return [
          cell?.getAttribute("aria-colindex"),
          left >= view.left && right <= view.right,
        ]
      })
    await page.focus(trigger)
    const near = await focus()
    await page.keyboard.press("ArrowRight")
    await page.settle()
    await page.settle()
    assert.deepEqual(await focus(), ["42", true])
    await expectAligned(page)
    await page.keyboard.press("ArrowDown")
    assert.equal(
      await page.evaluate(() =>
        document.activeElement.closest("tr").getAttribute("aria-rowindex")
      ),
      "3"
    )
    await page.keyboard.press("ArrowLeft")
    await page.settle()
    await page.settle()
    assert.deepEqual(await focus(), [near[0], true])
  }
)

await scene("wide", "a column out of view can be resized to", async (page) => {
  await scrollAcross(page, 3000)
  const before = await page.$eval(`${HEAD}[data-column-id="m25"]`, (head) =>
    head.getBoundingClientRect().toJSON()
  )
  await page.mouse.move(before.right - 1, before.top + 20)
  await page.mouse.down()
  await page.mouse.move(before.right + 60, before.top + 20, { steps: 4 })
  await page.mouse.up()
  await page.settle()
  const after = await page.$eval(
    `${HEAD}[data-column-id="m25"]`,
    (head) => head.getBoundingClientRect().width
  )
  assert.ok(
    Math.abs(after - before.width - 61) < 2,
    `${before.width} → ${after}`
  )
  await expectAligned(page)
})

await scene("rtl", "a wide table reads from the right", async (page) => {
  await expectAligned(page)
  for (const to of [900, 4000, 99_999]) {
    await scrollAcross(page, to)
    await expectAligned(page)
  }
  assert.ok((await heads(page)).includes("m60"))
})

await scene("years", "groups of columns stay over theirs", async (page) => {
  const groups = () =>
    page.$$eval('[data-slot="data-table-head-group"]', (cells) =>
      cells.map((cell) => {
        const { left, right } = cell.getBoundingClientRect()
        const label = cell
          .querySelector('[data-slot="data-table-head-group-label"]')
          .getBoundingClientRect()
        return {
          name: cell.textContent,
          left,
          right,
          isIn: label.left >= left - 1 && label.right <= right + 1,
        }
      })
    )
  for (const to of [0, 1500, 3200]) {
    await scrollAcross(page, to)
    await expectAligned(page)
    for (const { name, isIn } of await groups())
      assert.ok(isIn, `${name} left its group at ${to}`)
  }
  const [{ name, left }] = await groups()
  const months = await page.$$eval(HEAD, (cells) =>
    cells
      .filter((cell) => /^m\d+$/.test(cell.dataset.columnId))
      .map((cell) => [cell.dataset.columnId, cell.getBoundingClientRect().left])
  )
  const first = months.find(([id]) => Number(id.slice(1)) % 12 === 1)
  assert.ok(first && name && left <= first[1])
})

// MARK: Rows under rows

await scene("tree", "rows open to the ones under them", async (page) => {
  await waitForTree(page, 5, [
    "Website refresh",
    "  Rewrite the landing page",
    "  Build the pages",
    "  Ship it",
    "Mobile app",
  ])
  await page.click(labelled("Rows under Build the pages"))
  await waitForTree(page, 7, [
    "Website refresh",
    "  Rewrite the landing page",
    "  Build the pages",
    "    Home",
    "    Pricing",
    "    Documentation",
    "  Ship it",
  ])
  // The chevron opens the row under it and not the record.
  assert.deepEqual(await heard(page, "open"), [])
  assert.deepEqual(await heard(page, "expanded"), [
    [{ site: true, "site-build": true }],
  ])
  const levels = await page.$$eval(ROW, (rows) =>
    rows.slice(0, 7).map((row) => row.getAttribute("aria-rowindex"))
  )
  assert.deepEqual(levels, ["2", "3", "4", "5", "6", "7", "8"])
  await page.click(labelled("Rows under Website refresh"))
  await waitForTree(page, 2, ["Website refresh", "Mobile app"])
  // What was open under it opens again with it.
  await page.click(labelled("Rows under Website refresh"))
  await waitForTree(page, 4, [
    "Website refresh",
    "  Rewrite the landing page",
    "  Build the pages",
    "    Home",
  ])
})

await scene("tree", "arrows walk a tree", async (page) => {
  await page.focus(`${ROW}:nth-of-type(3)`)
  await page.keyboard.press("ArrowRight")
  await waitForTree(page, 4, [
    "Website refresh",
    "  Rewrite the landing page",
    "  Build the pages",
    "    Home",
  ])
  const name = () =>
    page.evaluate(
      () =>
        document.activeElement
          .closest("tr")
          .querySelector('[data-slot="data-table-tree"] > :last-child')
          .textContent
    )
  assert.equal(await name(), "Build the pages")
  await page.keyboard.press("ArrowLeft")
  await page.settle()
  await page.keyboard.press("ArrowLeft")
  assert.equal(await name(), "Website refresh")
  await page.keyboard.press("ArrowLeft")
  await waitForTree(page, 2, ["Website refresh", "Mobile app"])
  // The same from the chevron.
  await page.focus(labelled("Rows under Mobile app"))
  await page.keyboard.press("ArrowRight")
  await waitForTree(page, 3, [
    "Website refresh",
    "Mobile app",
    "  Sign in with a passkey",
  ])
  await page.keyboard.press("Enter")
  await waitForTree(page, 3, [
    "Website refresh",
    "Mobile app",
    "Hire a designer",
  ])
})

await scene("tree", "picking a row picks what is under it", async (page) => {
  // Rows at the top go by their number, the others by their name.
  const box = (name) => labelled(`Select row ${name}`)
  const state = (name) =>
    page.$eval(box(name), (node) => node.getAttribute("aria-checked"))
  await page.click(box("1"))
  await page.settle()
  const [picked] = (await heard(page, "picked")).at(-1)
  assert.deepEqual(picked.toSorted(), [
    "site",
    "site-build",
    "site-copy",
    "site-docs",
    "site-home",
    "site-price",
    "site-ship",
  ])
  await page.click(box("Ship it"))
  await page.settle()
  assert.equal(await state("1"), "mixed")
  assert.equal(await state("Build the pages"), "true")
  await page.click(box("Ship it"))
  await page.settle()
  assert.equal(await state("1"), "true")
})

await scene(
  "tree",
  "a search shows a row with the ones it is under",
  async (page) => {
    await page.type('[data-slot="data-table-toolbar"] input', "pricing")
    await waitForTree(page, 4, [
      "Website refresh",
      "  Build the pages",
      "    Pricing",
    ])
    // Folding one away still works while it searches.
    await page.click(labelled("Rows under Build the pages"))
    await waitForTree(page, 4, ["Website refresh", "  Build the pages"])
    const input = '[data-slot="data-table-toolbar"] input'
    await page.click(input, { count: 3 })
    await page.keyboard.press("Backspace")
    await waitForTree(page, 5, [
      "Website refresh",
      "  Rewrite the landing page",
      "  Build the pages",
      "  Ship it",
      "Mobile app",
    ])
  }
)

await scene("tree", "a sort keeps rows under theirs", async (page) => {
  await page.click(`${HEAD}[data-column-id="points"] button`)
  await page.settle()
  const sorted = `xpath/.//*[@role="menuitem" or @role="menuitemradio" or @role="menuitemcheckbox"][contains(., "9") or contains(., "high") or contains(., "Ascending")]`
  const item = await page.$(sorted)
  if (item) await item.click()
  await page.waitForFunction(
    (row) =>
      document.querySelectorAll(`${row}[data-depth="1"]`).length !== 0 ||
      document.querySelectorAll(row).length > 5,
    {},
    ROW
  )
  const points = await page.$$eval(ROW, (rows) =>
    rows.map((row) => [
      Number(row.dataset.depth ?? 0),
      Number(row.querySelector("td:nth-of-type(5)").textContent),
    ])
  )
  const top = points.filter(([depth]) => depth === 0).map(([, value]) => value)
  const isSorted = (values) =>
    values.every((value, at) => at === 0 || values[at - 1] <= value) ||
    values.every((value, at) => at === 0 || values[at - 1] >= value)
  assert.ok(isSorted(top), top.join())
})

await scene("editable", "a tree's names edit in place", async (page) => {
  await page.click(
    `${ROW}:nth-of-type(2) [data-slot="data-table-edit-trigger"]`
  )
  await page.waitForSelector(INPUT)
  await page.keyboard.type("New name")
  await page.keyboard.press("Enter")
  await page.settle()
  assert.deepEqual(await heard(page, "change"), [["site-copy", "New name"]])
})

await scene("own", "the chevron goes in a cell of yours", async (page) => {
  assert.equal(
    await page.$$eval('[data-slot="data-table-tree"]', (all) => all.length),
    0
  )
  const before = await page.$$eval(ROW, (rows) => rows.length)
  await page.click(`.own-toggle`)
  await page.waitForFunction(
    (row, before) => document.querySelectorAll(row)[1]?.dataset.depth !== "1",
    {},
    ROW,
    before
  )
})

await scene("grouped", "a tree goes in groups", async (page) => {
  const groups = await page.$$eval(
    '[data-slot="data-table-group-row"]',
    (rows) => rows.length
  )
  assert.ok(groups > 0)
  await page.click(TOGGLE)
  await page.settle()
  const order = await page.$$eval("tbody tr[aria-rowindex]", (rows) =>
    rows.map((row) => Number(row.getAttribute("aria-rowindex")))
  )
  assert.deepEqual(
    order,
    order.map((_, at) => (order[0] ?? 0) + at)
  )
})

await scene("paged", "a page counts the rows at the top", async (page) => {
  const top = () =>
    page.$$eval(ROW, (rows) => rows.filter((row) => !row.dataset.depth).length)
  assert.equal(await top(), 10)
  await page.click(labelled("Rows under Mobile app"))
  await page.settle()
  assert.equal(await top(), 10)
  await page.click(labelled("Next page"))
  await page.settle()
  assert.equal(await top(), 10)
})

await scene("lazy", "rows come when a row opens", async (page) => {
  await page.click(labelled("Rows under One"))
  await page.waitForSelector('[data-slot="data-table-skeleton-row"]')
  const height = (selector) =>
    page.$eval(selector, (row) => row.getBoundingClientRect().height)
  assert.equal(
    await height('[data-slot="data-table-skeleton-row"]'),
    await height(ROW)
  )
  await waitForTree(page, 4, ["One", "  Arrived", "Two", "Three"])
})

await scene("loaded", "a loader's rows open", async (page) => {
  await page.waitForSelector(ROW)
  await page.click(labelled("Rows under Website refresh"))
  await waitForTree(page, 5, [
    "Website refresh",
    "  Rewrite the landing page",
    "  Build the pages",
    "  Ship it",
    "Mobile app",
  ])
  // The windows further down still load at their own places.
  await page.$eval(VIEWPORT, (viewport) => {
    viewport.scrollTop = viewport.scrollHeight
  })
  await page.waitForSelector(rowOf("Project 27"))
})

// MARK: Columns under a header

await scene("heads", "columns share a header", async (page) => {
  const rows = await page.$$eval("thead tr", (rows) =>
    rows.map((row) =>
      [...row.querySelectorAll("th:not([aria-hidden])")].map((cell) => [
        cell.textContent.trim().replace(/, sortable$/, ""),
        cell.colSpan,
        cell.rowSpan,
      ])
    )
  )
  // The checkboxes are before them, the settings after.
  assert.deepEqual(rows[0].slice(1, -1), [
    ["Work", 1, 2],
    ["State", 2, 1],
    ["Size", 3, 1],
    ["Code", 1, 2],
  ])
  assert.deepEqual(
    rows[1].map(([name]) => name),
    ["Stage", "Owner", "Points", "Hours", "Cost"]
  )
  // Both rows stay at the top.
  await page.$eval(VIEWPORT, (viewport) => {
    viewport.scrollTop = 600
  })
  await page.settle()
  const tops = await page.$eval(VIEWPORT, (viewport) => {
    const { top } = viewport.getBoundingClientRect()
    return [...viewport.querySelectorAll("thead th[data-slot]")].map((cell) =>
      Math.round(cell.getBoundingClientRect().top - top)
    )
  })
  assert.ok(
    tops.every((top) => top >= 0 && top < 90),
    tops.join()
  )
  // The first row of the body counts on from both.
  await page.$eval(VIEWPORT, (viewport) => {
    viewport.scrollTop = 0
  })
  // Rows are bars until a fast scroll settles.
  await page.settle()
  await page.waitForSelector(ROW)
  assert.equal(
    await page.$eval(ROW, (row) => row.getAttribute("aria-rowindex")),
    "3"
  )
})

await scene(
  "heads",
  "a column stays in its group as it moves",
  async (page) => {
    const box = (id) =>
      page.$eval(`${HEAD}[data-column-id="${id}"]`, (head) => {
        const { left, right, top, height } = head.getBoundingClientRect()
        return { left, right, y: top + height / 2 }
      })
    const drag = async (from, to) => {
      await page.mouse.move(from.left + 30, from.y)
      await page.mouse.down()
      await page.mouse.move(from.left + 50, from.y, { steps: 3 })
      await page.mouse.move(to, from.y, { steps: 10 })
      await page.settle()
      await page.mouse.up()
      await page.settle()
    }
    const points = await box("points")
    const cost = await box("cost")
    await drag(points, cost.right - 6)
    const order = () =>
      page.$$eval(HEAD, (cells) =>
        cells
          .map((cell) => cell.dataset.columnId)
          .filter((id) => id !== "select")
      )
    const sorted = (ids) => ids.toSorted()
    let now = await order()
    const size = now.slice(now.indexOf("hours"), now.indexOf("hours") + 3)
    assert.deepEqual(size, ["hours", "cost", "points"])
    // Dropped over another group it goes to the nearest place in its own.
    const stage = await box("stage")
    await drag(await box("points"), stage.left + 4)
    now = await order()
    const groups = [
      now.filter((id) => ["stage", "owner"].includes(id)),
      now.filter((id) => ["points", "hours", "cost"].includes(id)),
    ]
    assert.deepEqual(groups.map(sorted), [
      ["owner", "stage"],
      ["cost", "hours", "points"],
    ])
    assert.equal(
      await page.$$eval(
        '[data-slot="data-table-head-group"]',
        (all) => all.length
      ),
      2
    )
  }
)

await scene("narrow", "a group's name stays in view", async (page) => {
  const label = (at) =>
    page.$eval(
      `[data-slot="data-table-head-group"]:nth-of-type(${at}) [data-slot="data-table-head-group-label"]`,
      (node) => node.getBoundingClientRect().left
    )
  await scrollAcross(page, 420)
  const view = await page.$eval(
    VIEWPORT,
    (node) => node.getBoundingClientRect().left
  )
  const all = await page.$$eval(
    '[data-slot="data-table-head-group"]',
    (groups) =>
      groups.map((group) => {
        const box = group.getBoundingClientRect()
        const text = group
          .querySelector('[data-slot="data-table-head-group-label"]')
          .getBoundingClientRect()
        return [box.left, box.right, text.left, text.right]
      })
  )
  for (const [left, right, from, to] of all)
    assert.ok(from >= left - 1 && to <= right + 1, `${[left, right, from, to]}`)
  assert.ok(view > 0 && label)
})

// MARK: A feature we don't draw

await scene("cells", "another TanStack feature works", async (page) => {
  const cell = (row, column) =>
    `${ROW}:nth-of-type(${row}) td:nth-of-type(${column})`
  await page.click(cell(1, 2))
  await page.keyboard.down("Shift")
  await page.click(cell(3, 3))
  await page.keyboard.up("Shift")
  await page.waitForFunction(
    () => document.querySelector("output").textContent === "6 cells"
  )
  assert.equal(await page.$$eval("td[data-picked]", (cells) => cells.length), 6)
})

await fixtures.close()
assert.equal(failures.length, 0, failures.join("\n\n"))
console.log("A Data Table keeps its shape.")
