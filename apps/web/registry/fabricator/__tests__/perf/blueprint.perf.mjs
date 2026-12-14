// Blueprint: what a sketch costs while it plays, frame by frame, and whether
// anything around it moves. Eleven sketches in one group stand for a landing
// section; a loading card holds, then reveals content its placeholders were
// sized for. The drawing must not restyle the page each frame, and nothing
// may shift: the overlay is out of flow and the content keeps its box.
export const stylesheet = true
export const countsRestyles = true

// A fixed reveal role, so the bench doesn't depend on the motion tokens.
export const css = `:root { --motion-reveal: 700ms; --motion-scale: 1; }`

/** Samples frames and layout shifts until every Blueprint is done. */
function untilDone(page, before) {
  return page.evaluate(async (action) => {
    const frames = []
    let shift = 0
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) shift += entry.value
    })
    observer.observe({ type: "layout-shift" })
    let last = performance.now()
    let isSampling = true
    const sample = (now) => {
      frames.push(now - last)
      last = now
      if (isSampling) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
    // What follows the Blueprints on the page: it must not move.
    const after = document.querySelector("[data-after]")
    const startTop = after?.getBoundingClientRect().top ?? 0
    await window.__perf[action]?.()
    const deadline = performance.now() + 15000
    await new Promise((resolve) => {
      const check = () => {
        const all = document.querySelectorAll("[data-slot=blueprint]")
        const done = [...all].every(
          (element) => element.getAttribute("data-state") === "done"
        )
        if ((all.length && done) || performance.now() > deadline) resolve()
        else setTimeout(check, 50)
      }
      check()
    })
    isSampling = false
    const moved = Math.abs((after?.getBoundingClientRect().top ?? 0) - startTop)
    observer.disconnect()
    const sorted = frames.slice(1).sort((a, b) => a - b)
    const at = (fraction) =>
      sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))]
    return {
      frames: sorted.length,
      frameP95Ms: Math.round((at(0.95) ?? 0) * 10) / 10,
      frameMaxMs: Math.round((sorted.at(-1) ?? 0) * 10) / 10,
      longFrames: sorted.filter((frame) => frame > 25).length,
      shift: Math.round(shift * 1000) / 1000,
      moved: Math.round(moved * 10) / 10,
    }
  }, before)
}

export async function run({ page, measure, results }) {
  let stats
  await measure("play 11 sketches in a group", async () => {
    await page.evaluate(() => window.__perf.show("set"))
    stats = await untilDone(page)
  })
  Object.assign(results["play 11 sketches in a group"], stats)
  await measure("unmount", () => page.evaluate(() => window.__perf.show(null)))
  await page.evaluate(() => window.__perf.show("loading"))
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 2500)))
  await measure("loaded: reveal the card", async () => {
    stats = await untilDone(page, "finishLoading")
  })
  Object.assign(results["loaded: reveal the card"], stats)
}

export function check(results) {
  const failures = []
  for (const [name, result] of Object.entries(results)) {
    if (result.shift > 0 || result.moved > 0)
      failures.push(
        `${name}: the page moved ${result.moved}px (layout shift ${result.shift})`
      )
  }
  const play = results["play 11 sketches in a group"]
  // Each frame may restyle what the drawing itself is, never the page.
  if (play.frames && play.restyled / play.frames > 40)
    failures.push(
      `a frame restyled ${Math.round(play.restyled / play.frames)} elements on average; budget is 40`
    )
  return failures
}
