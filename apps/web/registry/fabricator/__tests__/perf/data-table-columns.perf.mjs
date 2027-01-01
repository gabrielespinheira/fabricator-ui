export const stylesheet = true

const VIEWPORT = '[data-slot="data-table-viewport"]'
const ROW = '[data-slot="data-table-row"]'
const COUNTS = ["12", "60", "200"]
const STEPS = 40

/** Steps a scroll once a frame, then waits for what it left to draw. */
function scroll(page, axis, by) {
  return page.$eval(
    VIEWPORT,
    async (viewport, axis, by, steps) => {
      const key = axis === "x" ? "scrollLeft" : "scrollTop"
      for (let step = 0; step < steps; step += 1) {
        viewport[key] += by
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
      await new Promise((resolve) => setTimeout(resolve, 200))
    },
    axis,
    by,
    STEPS
  )
}

const settle = (page) =>
  page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 150)))

export async function run({ page, measure }) {
  for (const count of COUNTS) {
    await measure(`${count}: mount`, async () => {
      await page.evaluate((name) => window.__perf.show(name), count)
      await page.waitForSelector(ROW)
      await settle(page)
    })
    await measure(`${count}: scroll down ${STEPS} rows`, () =>
      scroll(page, "y", 48)
    )
    await measure(`${count}: scroll across ${STEPS} steps`, () =>
      scroll(page, "x", 60)
    )
  }
}

export function check(results) {
  const failures = []
  const most = (name, limit) => {
    const { nodesAdded } = results[name]
    if (nodesAdded > limit)
      failures.push(`${name} added ${nodesAdded} elements, over ${limit}`)
  }
  // Past a screenful, more columns may not mean more cells.
  most("200: mount", results["60: mount"].nodesAdded + 600)
  most(
    `200: scroll down ${STEPS} rows`,
    results[`60: scroll down ${STEPS} rows`].nodesAdded * 1.1
  )
  // A table that draws every column pays nothing to move across them.
  most(`12: scroll across ${STEPS} steps`, 20)
  return failures
}
