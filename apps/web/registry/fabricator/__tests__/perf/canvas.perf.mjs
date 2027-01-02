import assert from "node:assert/strict"

export const stylesheet = true

const facts = {}

export async function run({ page, measure, settle }) {
  await measure("mount 1,000 steps", async () => {
    await page.evaluate(() => window.__perf.show("run"))
    await page.waitForFunction(
      () => document.querySelectorAll("[data-slot=canvas-node]").length === 1000
    )
  })
  await new Promise((resolve) => setTimeout(resolve, 500))
  const takeRendered = () => page.evaluate(() => window.__perf.takeRendered())
  await takeRendered()
  await measure("one step starts running", () =>
    page.evaluate(() => window.canvas.updateNode("n500", { status: "running" }))
  )
  facts.started = await takeRendered()
  await measure("and ends", () =>
    page.evaluate(() => window.canvas.updateNode("n500", { status: "success" }))
  )
  facts.ended = await takeRendered()

  // Opened where it was left, a canvas draws what's in view and measures the
  // rest while the page is idle.
  await page.evaluate(() => window.__perf.show(null))
  await settle()
  await measure("open 1,000 steps on a saved view", async () => {
    facts.opened = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame)
      const began = performance.now()
      const getMs = () => Math.round(performance.now() - began)
      await window.__perf.show("opened")
      const isShown = () =>
        [...document.querySelectorAll(".react-flow__node")].some(
          ({ style }) => style.visibility === "visible"
        )
      while (!isShown()) await frame()
      const countMeasured = () =>
        window.canvas.getNodes().filter(({ measured }) => measured?.width > 0)
          .length
      const opened = { shownMs: getMs(), measured: countMeasured() }
      let longestFrameMs = 0
      while (countMeasured() < 1000) {
        const from = performance.now()
        await frame()
        longestFrameMs = Math.max(longestFrameMs, performance.now() - from)
      }
      return {
        ...opened,
        allMs: getMs(),
        longestFrameMs: Math.round(longestFrameMs),
      }
    })
  })
  await settle()
  facts.leftDrawn = await page.evaluate(
    () => document.querySelectorAll("[data-slot=canvas-node]").length
  )

  await page.evaluate(() => window.__perf.show("beside"))
  await page.waitForSelector("[data-slot=canvas-node]")
  await new Promise((resolve) => setTimeout(resolve, 500))
  const box = await page.$eval("[data-slot=canvas]", (element) => {
    const { x, y } = element.getBoundingClientRect()
    return { x, y }
  })
  await page.mouse.move(box.x + 12, box.y + 12)
  const getX = () => page.evaluate(() => window.canvas.getViewport().x)
  const startX = await getX()
  await measure("pan for 30 frames", async () => {
    for (let frame = 0; frame < 30; frame++) {
      await page.mouse.wheel({ deltaX: 4, deltaY: 3 })
      await settle()
    }
  })
  assert.equal(Math.round(startX - (await getX())), 120)
  const from = await page.evaluate(() => {
    const { x, y, width, height } = window.canvas.getNodeBounds("s8")
    const at = window.canvas.canvasToScreen({
      x: x + width / 2,
      y: y + height / 2,
    })
    return { ...at, start: x }
  })
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 10, from.y + 4)
  await settle()
  await measure("drag for 30 frames", async () => {
    for (let frame = 1; frame <= 30; frame++) {
      await page.mouse.move(from.x + 10 + frame * 4, from.y + 4 + frame * 2)
      await settle()
    }
  })
  await page.mouse.up()
  await settle()
  assert.ok(
    (await page.evaluate(() => window.canvas.getNode("s8").position.x)) >
      from.start + 60,
    "the drag moved nothing"
  )
  await measure("select another", () =>
    page.evaluate(() => window.canvas.select({ nodeIds: ["s3"] }))
  )
  facts.route = await page.evaluate(() => window.__perf.route(300))
  console.log("canvas", JSON.stringify(facts))
}

export function check(results, _before, { isTimed }) {
  const failures = []
  for (const name of ["started", "ended"])
    if (String(facts[name]) !== "n500")
      failures.push(`one step ${name}: ${facts[name].length} of 1,000 rendered`)
  // About 40 steps are in view; before they were staged, all 1,000 were drawn.
  if (facts.opened.measured > 250)
    failures.push(
      `a saved view measured ${facts.opened.measured} of 1,000 steps before it showed`
    )
  if (facts.leftDrawn > 150)
    failures.push(`a saved view keeps ${facts.leftDrawn} steps drawn`)
  for (const name of ["pan for 30 frames", "drag for 30 frames"])
    if (results[name].renders > 0)
      failures.push(
        `${name}: the toolbar or the inspector rendered ${results[name].renders} times`
      )
  if (results["select another"].renders === 0)
    failures.push("the inspector didn't follow the selection")
  // Slow machines run this too: the budget is the plan's, not the usual time.
  if (isTimed && facts.route.p95 > 8)
    failures.push(
      `finding the lines of a dragged node: p95 ${facts.route.p95} ms`
    )
  return failures
}
