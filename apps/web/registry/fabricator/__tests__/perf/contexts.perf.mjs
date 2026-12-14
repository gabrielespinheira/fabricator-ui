// A provider that builds its value while rendering hands every consumer a new
// object each time the provider renders. A group's hover highlight or a
// carousel's snap must not re-render the items they don't change.

export const css = `
  [data-slot=toggle-group] { display: flex; gap: 4px }
  [data-slot=toggle-group-item] { width: 40px; height: 32px }
  [data-slot=carousel-content] { overflow: hidden }
`

export async function run({ page, measure, settle }) {
  await page.evaluate(() => window.__perf.show("toggles"))
  await settle()
  const boxes = await page.$$eval("[data-slot=toggle-group-item]", (nodes) =>
    nodes.map((node) => {
      const box = node.getBoundingClientRect()
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    })
  )
  await page.mouse.move(boxes[0].x, boxes[0].y)
  await settle()
  await measure("sweep the pointer across 12 toggles", async () => {
    for (const box of boxes) {
      await page.mouse.move(box.x, box.y)
      await settle()
    }
  })
  await page.mouse.move(600, 600)
  await page.evaluate(() => window.__perf.show("carousel"))
  await page.waitForSelector("[data-slot=carousel-next]:not([disabled])")
  await settle()
  await measure("page a carousel of 12 slides five times", async () => {
    for (let step = 0; step < 5; step += 1) {
      await page.click("[data-slot=carousel-next]")
      await settle()
    }
  })
}

export function check(results) {
  const failures = []
  const sweep = results["sweep the pointer across 12 toggles"]
  // React Aria keeps each item's own hover state: in and out is two renders
  // of that item. A group that fans out renders all twelve on every move.
  if (sweep.renders > 24)
    failures.push(
      `hovering a toggle group re-rendered items ${sweep.renders} times`
    )
  const paging = results["page a carousel of 12 slides five times"]
  if (paging.renders > 0)
    failures.push(
      `paging a carousel re-rendered slides ${paging.renders} times`
    )
  return failures
}
