// App Nav: 200 rows from data, each with a context menu, an actions menu and
// a tooltip. A rail drag, a page change and an opened branch each change a
// few rows; the others have nothing new to draw.

export const css = `
  [data-slot=sidebar-wrapper] { display: flex; --sidebar-width: 16rem }
  [data-slot=sidebar-container] { position: fixed; inset-block: 0; left: 0; width: var(--sidebar-width); display: flex }
  [data-slot=sidebar-gap] { width: var(--sidebar-width) }
  [data-slot=sidebar-inner] { width: 100%; overflow: auto }
  [data-slot=sidebar-rail] { position: absolute; inset-block: 0; right: -8px; width: 16px; display: flex }
  [data-slot=app-nav-item] { position: relative }
  svg { width: 16px; height: 16px }
  [data-slot=sidebar-menu-button] { display: flex; width: 100%; height: 32px }
  [data-slot=sidebar-menu-actions] { position: absolute; right: 0; top: 0; opacity: 1 }
  [data-slot=app-nav-toggle] { position: absolute; right: 48px; top: 0; width: 24px; height: 24px }
`

function readNav(page) {
  return page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "[data-slot=app-nav] [aria-current], [data-slot=app-nav] [aria-expanded=true]"
      ),
    ]
      .map((node) => `${node.getAttribute("data-slot")}:${node.textContent}`)
      .join("|")
  )
}

export async function run({ page, measure, settle, results }) {
  await measure("mount 200 rows", async () => {
    await page.evaluate(() => window.__perf.show("nav"))
    await page.waitForSelector("[data-slot=sidebar-rail]")
  })
  const rail = await page.$eval("[data-slot=sidebar-rail]", (node) => {
    const box = node.getBoundingClientRect()
    return box.x + box.width / 2
  })
  await measure("drag the rail 30 frames", async () => {
    await page.mouse.move(rail, 300)
    await page.mouse.down()
    for (let step = 1; step <= 30; step += 1) {
      await page.mouse.move(rail + step * 2, 300)
      await settle()
    }
    await page.mouse.up()
  })
  const states = []
  await measure("go to 10 pages", async () => {
    for (let step = 0; step < 10; step += 1) {
      await page.evaluate(
        (path) => window.__perf.navigate(path),
        step % 2 ? `/p/${step}-4/posts` : `/p/${step}-3`
      )
      await settle()
      states.push(await readNav(page))
    }
  })
  await measure("open and close a branch 5 times", async () => {
    for (let step = 0; step < 10; step += 1) {
      // The row's link covers the toggle in this bare page.
      await page.$eval("[data-slot=app-nav-toggle]", (node) => node.click())
      await settle()
      states.push(await readNav(page))
    }
  })
  await measure("open a row's menu", async () => {
    await page.click("[data-slot=sidebar-menu-actions] button")
    await page.waitForSelector("[role=menuitem]")
    states.push(
      await page.$$eval("[role=menuitem]", (nodes) =>
        nodes.map((node) => node.textContent).join(",")
      )
    )
  })
  await page.keyboard.press("Escape")
  results["go to 10 pages"].states = states.join("\n")
}

export function check(results, before) {
  const failures = []
  const drag = results["drag the rail 30 frames"]
  if (drag.renders > 0)
    failures.push(`dragging the rail re-rendered rows ${drag.renders} times`)
  // A page change draws the row that was the page, the row that is, and the
  // rows that hold them.
  const pages = results["go to 10 pages"]
  if (pages.renders > 60)
    failures.push(`10 page changes re-rendered rows ${pages.renders} times`)
  const branch = results["open and close a branch 5 times"]
  if (branch.renders > 20)
    failures.push(`opening a branch re-rendered rows ${branch.renders} times`)
  if (
    before &&
    before["go to 10 pages"].states !== results["go to 10 pages"].states
  )
    failures.push("the active and open rows changed")
  return failures
}
