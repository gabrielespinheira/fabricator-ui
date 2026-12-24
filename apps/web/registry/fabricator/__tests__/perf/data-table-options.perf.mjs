import assert from "node:assert/strict"

export const stylesheet = true
const row = '[data-slot="data-table-filter-option"]'
const input = 'input[aria-label="Search Stage"]'

export async function run({ page, measure }) {
  await page.evaluate(() => window.__perf.show("selection"))
  const checkbox = (n) => `[aria-label="Select row ${n}"]`
  await page.waitForSelector(checkbox(3))
  assert.equal(await page.$eval(checkbox(2), (node) => node.disabled), true)
  await page.click(checkbox(1))
  await page.keyboard.down("Shift")
  await page.click(checkbox(3))
  await page.keyboard.up("Shift")
  await page.waitForSelector(checkbox(3) + '[aria-checked="true"]')
  assert.deepEqual(
    await page.$$eval('[aria-label^="Select row "]', (nodes) =>
      nodes.map((node) => node.getAttribute("aria-checked"))
    ),
    ["true", "false", "true"]
  )
  await page.evaluate(() => window.__perf.show(null))

  await measure("open 2,000 facet values", async () => {
    await page.evaluate(() => window.__perf.show("filter"))
    await page.waitForSelector(row)
  })
  await page.focus(input)
  await page.keyboard.press("Tab")
  for (let index = 0; index < 32; index++) await page.keyboard.press("Tab")
  assert.match(
    await page.evaluate(
      () => document.activeElement?.closest("label")?.textContent
    ),
    /Stage 0033/
  )
  await page.keyboard.down("Shift")
  await page.keyboard.press("Tab")
  await page.keyboard.up("Shift")
  assert.match(
    await page.evaluate(
      () => document.activeElement?.closest("label")?.textContent
    ),
    /Stage 0032/
  )
  await measure("find the final facet", async () => {
    await page.type(input, "2000")
    await page.waitForFunction(
      (row) =>
        document.querySelectorAll(row).length === 1 &&
        document.querySelector(row)?.textContent.includes("Stage 2000"),
      {},
      row
    )
  })
  await page.click(row + ' [data-slot="checkbox"]')
  await page.waitForSelector(row + ' :is([aria-checked="true"], input:checked)')
}

export function check(results) {
  const { nodes } = results["open 2,000 facet values"]
  return nodes < 900 ? [] : [`A 2,000-value facet mounted ${nodes} elements`]
}
