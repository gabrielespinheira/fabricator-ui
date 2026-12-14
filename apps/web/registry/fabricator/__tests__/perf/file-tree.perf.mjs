import assert from "node:assert/strict"

export const stylesheet = true

export async function run({ page, measure }) {
  await measure("mount 5,000 files", async () => {
    await page.evaluate(() => window.__perf.show("tree"))
    await page.waitForSelector('[role="treeitem"]')
  })
  await page.focus('[role="treeitem"][tabindex="0"]')
  await measure("select ten files with the keyboard", async () => {
    for (let index = 0; index < 10; index++) {
      await page.keyboard.press("ArrowDown")
    }
  })
  assert.deepEqual(
    await page.evaluate(() => [
      document.activeElement?.getAttribute("aria-label"),
      document.activeElement?.getAttribute("aria-selected"),
    ]),
    ["File 11.tsx", "true"]
  )
  await page.keyboard.press("End")
  await page.waitForFunction(
    () =>
      document.activeElement?.getAttribute("aria-label") === "File 5000.tsx",
    { timeout: 5000 }
  )
  assert.deepEqual(
    await page.evaluate(() => [
      document.activeElement?.getAttribute("aria-posinset"),
      document.activeElement?.getAttribute("aria-setsize"),
    ]),
    ["5000", "5000"]
  )
  await page.keyboard.press("Home")
  await page.waitForFunction(
    () => document.activeElement?.getAttribute("aria-label") === "File 1.tsx",
    { timeout: 5000 }
  )

  await page.evaluate(() => {
    document.getElementById("root").style.transform = "scale(0.75)"
    return window.__perf.show("folder")
  })
  const folder = '[role="treeitem"][aria-label="Project files"]'
  await page.waitForSelector(folder)
  await page.focus(folder)
  for (const [key, expanded] of [
    ["ArrowLeft", "false"],
    ["ArrowRight", "true"],
  ]) {
    await page.keyboard.press(key)
    await page.waitForFunction(
      (selector, value) =>
        document.activeElement?.matches(selector) &&
        document.activeElement.getAttribute("aria-expanded") === value,
      { timeout: 5000 },
      folder,
      expanded
    )
  }
  await page.waitForSelector('[role="treeitem"][aria-label="File 1.tsx"]')
  const rowGap = await page.evaluate(() => {
    const first = document.querySelector(
      '[role="treeitem"][aria-label="File 1.tsx"]'
    )
    const second = document.querySelector(
      '[role="treeitem"][aria-label="File 2.tsx"]'
    )
    return (
      second.getBoundingClientRect().top - first.getBoundingClientRect().bottom
    )
  })
  assert.ok(
    Math.abs(rowGap) < 0.5,
    `Rows inside a scaled surface have a ${rowGap}px gap`
  )
}

export function check(results) {
  const { renders } = results["select ten files with the keyboard"]
  const { nodes } = results["mount 5,000 files"]
  return [
    ...(renders > 10 ? [`File Tree redrew ${renders} unchanged icons.`] : []),
    ...(nodes > 250
      ? [`File Tree mounted ${nodes} nodes; budget is 250.`]
      : []),
  ]
}
