export const stylesheet = true
export const countsRestyles = true

const demos = {
  "heat-calendar": "heat-calendar-cell",
  "event-calendar": "event-calendar-engine",
  "status-bar": "status-bar-pill",
  kanban: "kanban-card",
  canvas: "canvas-node",
  calendar: "calendar",
  "data-table": "data-table-row",
}

export async function run({ page, measure }) {
  for (const [demo, slot] of Object.entries(demos)) {
    await measure(`mount: ${demo}`, async () => {
      await page.evaluate((name) => window.__perf.show(name), demo)
      await page.waitForSelector(`[data-slot="${slot}"]`, { timeout: 8000 })
      await page.evaluate(async () => {
        await new Promise((resolve) => setTimeout(resolve, 1200))
      })
    })
    if (demo === "event-calendar") {
      await measure("pan: event-calendar", () =>
        page.$eval(`[data-slot="${slot}"]`, async (engine) => {
          // Return to the same date so the trace measures panning by itself.
          for (let frame = 0; frame < 36; frame += 1) {
            await new Promise((resolve) => requestAnimationFrame(resolve))
            engine.dispatchEvent(
              new WheelEvent("wheel", {
                bubbles: true,
                cancelable: true,
                deltaX: frame < 18 ? 4 : -4,
              })
            )
          }
          await new Promise((resolve) => requestAnimationFrame(resolve))
        })
      )
    }
  }
}

export function check(results) {
  const failures = ["heat-calendar", "status-bar"].flatMap((demo) => {
    const { commits } = results[`mount: ${demo}`]
    return commits > 8
      ? [`${demo} committed ${commits} times while revealing; budget is 8.`]
      : []
  })
  const { restyled } = results["pan: event-calendar"]
  if (restyled > 216) {
    failures.push(
      `Event Calendar panning restyled ${restyled} elements across 36 frames. Budget is 216.`
    )
  }
  return failures
}
