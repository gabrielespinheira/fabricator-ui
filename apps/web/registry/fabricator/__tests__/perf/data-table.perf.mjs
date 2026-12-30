export const stylesheet = true
export const countsRestyles = true

const ROW = '[data-slot="data-table-row"]'
const VIEWPORT = '[data-slot="data-table-viewport"]'
const checkbox = (row) => `[aria-label="Select row ${row}"]`

/** Slow enough that rows draw as they come in, never as skeletons. */
function scroll(page, steps) {
  return page.$eval(
    VIEWPORT,
    async (viewport, steps) => {
      for (let step = 0; step < steps; step += 1) {
        viewport.scrollTop += 48
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
      await new Promise((resolve) => setTimeout(resolve, 200))
    },
    steps
  )
}

const settle = (page) =>
  page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)))

export async function run({ page, measure }) {
  await measure("mount 10,000 rows", async () => {
    await page.evaluate(() => window.__perf.show("table"))
    await page.waitForSelector(ROW)
    await settle(page)
  })
  await measure("scroll 60 rows", () => scroll(page, 60))
  await page.$eval(VIEWPORT, (viewport) => {
    viewport.scrollTop = 0
  })
  await page.waitForSelector(checkbox(2))
  await settle(page)
  await measure("check one row", async () => {
    await page.click(checkbox(2))
    await page.waitForSelector(`${checkbox(2)}[aria-checked="true"]`)
  })
  await measure("check all 10,000", async () => {
    await page.click('[aria-label="Select all rows"]')
    await page.waitForSelector(`${checkbox(3)}[aria-checked="true"]`)
  })
  await measure("sort by value", async () => {
    await page.click('[data-column-id="value"] [data-slot="data-table-sort"]')
    await page.waitForSelector('[data-column-id="value"][aria-sort]')
    await settle(page)
  })
}

export function check(results) {
  const failures = []
  const scrolled = results["scroll 60 rows"]
  // 60 rows of 9 cells came in. Drawing the ones in view again would add 18
  // rows to each step.
  if (scrolled.nodesAdded > 9000)
    failures.push(`60 rows added ${scrolled.nodesAdded} elements`)
  const checked = results["check one row"]
  if (checked.nodesAdded > 20)
    failures.push(`checking a row added ${checked.nodesAdded} elements`)
  return failures
}
