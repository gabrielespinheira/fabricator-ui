import assert from "node:assert/strict"

export const stylesheet = true
export const countsRestyles = true

const GRID = "[data-slot=resource-timeline-grid]"

/** Scrolls a step per frame; the worst frame and any blank middle. */
const scroll = (page, axis, step, frames) =>
  page.evaluate(
    async (selector, axis, step, frames) => {
      const grid = document.querySelector(selector)
      const box = grid.getBoundingClientRect()
      let blanks = 0
      let worst = 0
      let last = performance.now()
      for (let index = 0; index < frames; index += 1) {
        grid[axis] += step
        await new Promise((resolve) => requestAnimationFrame(resolve))
        const now = performance.now()
        if (index > 0) worst = Math.max(worst, now - last)
        last = now
        for (const y of [0.3, 0.6, 0.95]) {
          const hit = document.elementFromPoint(
            box.x + 60,
            box.y + box.height * y
          )
          if (!hit?.closest("[role=row]")) blanks += 1
        }
      }
      return { blanks, worst: Math.round(worst * 10) / 10 }
    },
    GRID,
    axis,
    step,
    frames
  )

const facts = {}

export async function run({ page, measure }) {
  await measure("mount 1,000 resources, 100,000 events", async () => {
    await page.evaluate(() => window.__perf.show("timeline"))
    await page.waitForSelector(`${GRID}[data-ready] [data-event-id]`)
  })
  await measure("fling through rows, 40 frames", async () => {
    facts.rows = await scroll(page, "scrollTop", 420, 40)
  })
  await page.$eval(GRID, (grid) => {
    grid.scrollTop = 0
  })
  await measure("scroll through time, 40 frames", async () => {
    await page.$eval(GRID, (grid) => {
      grid.scrollLeft = 0
    })
    facts.time = await scroll(page, "scrollLeft", 30, 40)
  })
  await measure("next day", () =>
    page.evaluate(() => window.timeline.current.next())
  )
  await measure("previous day", () =>
    page.evaluate(() => window.timeline.current.previous())
  )
  await measure("zoom", () =>
    page.evaluate(() => window.timeline.current.setZoom(1.4))
  )
  await page.evaluate(() => window.timeline.current.setZoom(1))
  await measure("collapse all", () =>
    page.evaluate(() => window.timeline.current.collapseAll())
  )
  await measure("expand all", () =>
    page.evaluate(() => window.timeline.current.expandAll())
  )

  await page.$eval(GRID, (grid) => {
    grid.scrollLeft = 0
    grid.scrollTop = 0
  })
  await new Promise((resolve) => setTimeout(resolve, 200))
  const bar = await page.evaluate((selector) => {
    const grid = document.querySelector(selector).getBoundingClientRect()
    const found = [...document.querySelectorAll("[data-event-id]")].find(
      (element) => {
        const box = element.getBoundingClientRect()
        return (
          box.x > grid.x + 220 &&
          box.right < grid.right - 400 &&
          box.width > 40 &&
          box.y > grid.y + 100 &&
          box.bottom < grid.bottom - 100
        )
      }
    )
    const box = found.getBoundingClientRect()
    return {
      id: found.dataset.eventId,
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
    }
  }, GRID)
  await page.mouse.move(bar.x, bar.y)
  await page.mouse.down()
  await page.mouse.move(bar.x + 8, bar.y)
  await measure("drag a bar, 40 moves", async () => {
    for (let index = 1; index <= 40; index += 1) {
      await page.mouse.move(bar.x + 8 + index * 4, bar.y + index)
    }
  })
  assert.equal(
    await page.$eval(
      "[data-slot=resource-timeline-drag-preview]",
      (element) => element.hidden
    ),
    false
  )
  await measure("drop it", () => page.mouse.up())
  const { nodes } = await page.evaluate(
    (selector) => ({
      nodes: document.querySelectorAll(`${selector} *`).length,
    }),
    GRID
  )
  facts.gridNodes = nodes
  console.log("resource-timeline", JSON.stringify(facts))
}

export function check(results) {
  const failures = []
  const limit = (name, field, most) => {
    const value = results[name]?.[field]
    if (value > most)
      failures.push(`${name}: ${value} ${field}, budget ${most}`)
  }
  if (facts.rows.blanks)
    failures.push(`${facts.rows.blanks} blank rows in a fling`)
  if (facts.gridNodes > 1600)
    failures.push(`${facts.gridNodes} grid nodes, budget 1600`)
  limit("drag a bar, 40 moves", "commits", 1)
  limit("drag a bar, 40 moves", "renders", 0)
  limit("drop it", "renders", 12)
  limit("zoom", "renders", 60)
  return failures
}
