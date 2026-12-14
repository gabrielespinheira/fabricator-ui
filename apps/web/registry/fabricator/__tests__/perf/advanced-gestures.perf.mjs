import assert from "node:assert/strict"

export const stylesheet = true

export async function run({ page, measure, settle, results }) {
  await page.evaluate(() => window.__perf.show("compare"))
  const slider = await page.waitForSelector('[data-slot="image-compare"]')
  const box = await slider.boundingBox()
  await page.mouse.move(box.x + 80, box.y + 100)
  await page.mouse.down()
  await page.mouse.move(box.x + 100, box.y + 100)
  await measure("move the uncontrolled slider 30 times", async () => {
    await page.mouse.move(box.x + 520, box.y + 100, { steps: 30 })
  })
  assert.ok(
    Number(await slider.evaluate((el) => el.getAttribute("aria-valuenow"))) > 80
  )
  await page.mouse.up()
  assert.equal(
    await page.evaluate(() => Math.round(window.__perf.committed)),
    Number(await slider.evaluate((el) => el.getAttribute("aria-valuenow")))
  )

  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ])
  await page.evaluate(() => window.__perf.show("board"))
  const item = await page.waitForSelector("[data-kanban-id]")
  const from = await item.boundingBox()
  const id = await item.evaluate((el) => el.dataset.kanbanId)
  const destination = await page.$eval("[data-kanban-id]", (card) => {
    const current = card.closest("[data-kanban-column]")
    const lane =
      current.nextElementSibling?.closest("[data-kanban-column]") ??
      [...document.querySelectorAll("[data-kanban-column]")].find(
        (el) => el !== current
      )
    const target = lane
      .querySelector("[data-slot=kanban-column-body]")
      .getBoundingClientRect()
    return {
      x: target.left + target.width / 2,
      y: target.top + Math.min(target.height / 2, 120),
      column: lane.dataset.kanbanColumn,
    }
  })
  await page.mouse.move(from.x + 20, from.y + 18)
  await page.mouse.down()
  await page.mouse.move(from.x + 32, from.y + 18)
  await page.mouse.move(destination.x, destination.y, { steps: 8 })
  await page.waitForSelector('[data-slot="kanban-drag-overlay"]')
  await settle()
  await measure("hold a card over the destination", async () => {
    await page.evaluate(async () => {
      let reads = 0
      const lanes = [...document.querySelectorAll("[data-kanban-column]")]
      for (const lane of lanes) {
        const read = lane.getBoundingClientRect.bind(lane)
        lane.getBoundingClientRect = () => {
          reads++
          return read()
        }
      }
      for (let frame = 0; frame < 12; frame++)
        await new Promise(requestAnimationFrame)
      for (const lane of lanes) delete lane.getBoundingClientRect
      window.__perf.laneReads = reads
    })
  })
  await page.mouse.up()
  await page.waitForFunction(
    (id, column) =>
      document
        .querySelector('[data-kanban-id="' + CSS.escape(id) + '"]')
        ?.closest("[data-kanban-column]")?.dataset.kanbanColumn === column,
    {},
    id,
    destination.column
  )
  results["hold a card over the destination"].laneReads = await page.evaluate(
    () => window.__perf.laneReads
  )
}

export function check(results) {
  return [
    ...(results["move the uncontrolled slider 30 times"].commits > 1
      ? ["The slider rerendered during an uncontrolled drag."]
      : []),
    ...(results["hold a card over the destination"].laneReads > 0
      ? ["A stationary drag remeasured the columns."]
      : []),
  ]
}
