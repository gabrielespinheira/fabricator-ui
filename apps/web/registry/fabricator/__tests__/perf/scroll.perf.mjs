import assert from "node:assert/strict"

export const stylesheet = true

// Synthetic wheel input lets us check who takes the event. Only an opted-in
// scroller with room to move should cancel the browser's default action.
function wheel(page, selector, options = {}) {
  return page.$eval(
    selector,
    (element, options) =>
      !element.dispatchEvent(
        new WheelEvent("wheel", {
          bubbles: true,
          cancelable: true,
          deltaY: 120,
          ...options,
        })
      ),
    options
  )
}

export async function run({ page, measure }) {
  await page.evaluate(() => window.__perf.show("nested"))
  await page.waitForSelector("#panel[data-overflow-y-end]")
  assert.equal(await page.$('[data-slot="scroll-area-blur"]'), null)
  assert.equal(await wheel(page, "#nested"), false)
  assert.equal(await wheel(page, "#editor"), false)
  assert.equal(await wheel(page, "#panel", { ctrlKey: true }), false)

  await measure("panel wheel burst", async () => {
    assert.equal(await wheel(page, "#panel"), true)
    assert.equal(await wheel(page, "#panel"), true)
    await page.waitForFunction(
      () => document.querySelector("#panel").scrollTop === 240
    )
  })
  assert.equal(await page.evaluate(() => window.scrollY), 0)
  await measure("document wheel", async () => {
    assert.equal(await wheel(page, "#body"), true)
    await page.waitForFunction(() => window.scrollY === 120)
  })

  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ])
  assert.equal(await wheel(page, "#panel"), false)
  assert.equal(await wheel(page, "#body"), false)
}

export function check(results) {
  return Object.entries(results).flatMap(([name, result]) => {
    const failures = []
    if (result.renders) failures.push(`${name} re-rendered scroll content`)
    // Base UI updates overflow and scrolling state at the edges of a burst.
    if (result.commits > 6)
      failures.push(`${name} took ${result.commits} commits`)
    return failures
  })
}
