// Sidebar: 200 rows beside a page of 1,500 paragraphs. Dragging the rail
// changes one width; hovering changes one highlight. Neither is a reason for
// a row to render.

export const css = `
  [data-slot=sidebar-wrapper] { display: flex; --sidebar-width: 16rem }
  [data-slot=sidebar-container] { position: fixed; inset-block: 0; left: 0; width: var(--sidebar-width); display: flex }
  [data-slot=sidebar-gap] { width: var(--sidebar-width) }
  [data-slot=sidebar-inner] { width: 100%; overflow: auto }
  [data-slot=sidebar-rail] { position: absolute; inset-block: 0; right: -8px; width: 16px; display: flex }
  [data-slot=sidebar-menu-item] { position: relative }
  [data-slot=sidebar-menu-button] { display: flex; width: 100%; height: 32px }
`

async function boxOf(page, selector) {
  return page.$eval(selector, (node) => {
    const box = node.getBoundingClientRect()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  })
}

export async function run({ page, measure, settle }) {
  await measure("mount 200 rows", async () => {
    await page.evaluate(() => window.__perf.show("sidebar"))
    await page.waitForSelector("[data-slot=sidebar-rail]")
  })
  const rail = await boxOf(page, "[data-slot=sidebar-rail]")
  await measure("drag the rail 30 frames", async () => {
    await page.mouse.move(rail.x, 300)
    await page.mouse.down()
    for (let step = 1; step <= 30; step += 1) {
      await page.mouse.move(rail.x + step * 2, 300)
      await settle()
    }
    await page.mouse.up()
  })
  const first = await boxOf(page, "[data-slot=sidebar-menu-button]")
  await page.mouse.move(first.x, first.y)
  await settle()
  await measure("sweep the pointer down 20 rows", async () => {
    for (let step = 1; step <= 20; step += 1) {
      await page.mouse.move(first.x, first.y + step * 32)
      await settle()
    }
  })
  await page.mouse.move(900, 500)
  await settle()
  await measure("collapse to icons", async () => {
    await page.click("[data-slot=sidebar-trigger]")
  })
}

export function check(results) {
  const drag = results["drag the rail 30 frames"]
  if (drag.renders > 0)
    return [`dragging the rail re-rendered rows ${drag.renders} times`]
  return []
}
