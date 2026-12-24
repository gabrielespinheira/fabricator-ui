import assert from "node:assert/strict"

// Fluid Hover finds the item under the pointer on every pointer frame. With
// 2,000 rows that must not read every row's layout or render the list.

export const css = `
  :root { --motion-spring-lead: 620 36; --motion-spring-trail: 190 19 }
  [data-strip] { position: relative; display: flex; isolation: isolate }
  #list, [data-slot=table-container] { position: relative; isolation: isolate; height: 600px; overflow: auto }
  [data-slot=row] { display: block; width: 300px; height: 28px; margin: 0 0 4px; border: 0; background: none }
  [data-slot=fluid-hover-highlight] { background: #cfe3ff }
  [data-slot=fluid-hover-highlight][data-visible] { opacity: 1 }
  td { height: 28px; padding: 0 12px }
`

const STEPS = 40

async function sweep(page, settle, first) {
  // From the first row down.
  const box = await page.$eval(first, (node) => {
    const rect = node.getBoundingClientRect()
    return { x: rect.x + 60, y: rect.y + 10 }
  })
  // Enter first: the session starts outside what is measured.
  await page.mouse.move(box.x, box.y)
  await settle()
  const lit = []
  const move = async () => {
    for (let step = 1; step <= STEPS; step += 1) {
      // Rows and the gaps between them, both.
      await page.mouse.move(box.x, box.y + step * 13)
      await settle()
      lit.push(
        await page.evaluate(
          () =>
            document.querySelector("[data-fluid-hover-active]")?.textContent ??
            null
        )
      )
    }
  }
  return { move, lit }
}

export async function run({ page, measure, settle, results }) {
  await measure("mount 300 strips of 3", () =>
    page.evaluate(() => window.__perf.show("strips"))
  )
  await measure("unmount them", () =>
    page.evaluate(() => window.__perf.show(null))
  )
  await page.evaluate(() => window.__perf.show("list"))
  await page.waitForSelector("[data-slot=row]")
  await settle()
  const list = await sweep(page, settle, "[data-slot=row]")
  await measure("sweep 40 pointer frames over 2,000 rows", list.move)
  results["sweep 40 pointer frames over 2,000 rows"].lit = list.lit
  // The highlight travels on springs: a frame of it must not lay the list out.
  const from = await page.$eval("[data-slot=row]", (node) => {
    const rect = node.getBoundingClientRect()
    return { x: rect.x + 60, y: rect.y + 10 }
  })
  await page.mouse.move(from.x, from.y)
  await new Promise((resolve) => setTimeout(resolve, 700))
  await measure("the highlight glides 12 rows down", async () => {
    await page.mouse.move(from.x, from.y + 12 * 32)
    await new Promise((resolve) => setTimeout(resolve, 700))
  })
  // A disabled, non-button item still owns clicks on its children.
  const clicks = await page.evaluate(() => {
    const list = document.querySelector("#list")
    const lit = list.querySelector("[data-fluid-hover-active]")
    let count = 0
    lit.addEventListener("click", () => count++)
    const disabled = document.createElement("div")
    disabled.dataset.slot = "row"
    disabled.setAttribute("aria-disabled", "true")
    const child = disabled.appendChild(document.createElement("span"))
    list.append(disabled)
    child.click()
    const afterItem = count
    list.click()
    return [afterItem, count]
  })
  assert.deepEqual(clicks, [0, 1])

  await page.mouse.move(900, 900)
  await page.evaluate(() => window.__perf.show("table"))
  await page.waitForSelector("tbody tr")
  await settle()
  const table = await sweep(page, settle, "tbody tr")
  await measure("sweep 40 pointer frames over a 2,000-row table", table.move)
  results["sweep 40 pointer frames over a 2,000-row table"].lit = table.lit
}

export function check(results, before) {
  const failures = []
  const list = results["sweep 40 pointer frames over 2,000 rows"]
  if (list.renders > 0)
    failures.push(`the sweep rendered the rows ${list.renders} times`)
  if (list.lit.at(-1) !== "Row 16")
    failures.push(`the sweep ended on "${list.lit.at(-1)}", not on Row 16`)
  const table = results["sweep 40 pointer frames over a 2,000-row table"]
  if (!table.lit.at(-1)?.startsWith("Row 1"))
    failures.push(`the table sweep ended on "${table.lit.at(-1)}"`)
  // Against HEAD, every frame lights the same row as before.
  for (const [name, result] of Object.entries(results)) {
    const was = before?.[name]?.lit
    if (was && was.join() !== result.lit.join())
      failures.push(
        `${name}: lit ${result.lit.join()} where HEAD lit ${was.join()}`
      )
  }
  return failures
}
