// A panel of two hundred rows. Dragging one of them, changing one from the
// canvas and searching must each reach only the rows they are about.
import assert from "node:assert/strict"

export const stylesheet = true
export const countsRestyles = true

const ROWS = 200
const FRAMES = 30

/** Drags the first label sideways, a point a frame. */
async function scrub(page) {
  const label = await page.waitForSelector("[data-slot=control-label]")
  const { x, y } = await label.boundingBox()
  await page.mouse.move(x + 10, y + 10)
  await page.mouse.down()
  // Past the threshold: from here on every move is the drag's.
  await page.mouse.move(x + 14, y + 10)
  await page.evaluate(
    (frames) =>
      new Promise((resolve) => {
        let frame = 0
        const step = () => {
          // Three reports a frame, as a fast mouse sends them.
          for (let part = 1; part <= 3; part++)
            window.dispatchEvent(
              new PointerEvent("pointermove", {
                pointerId: 1,
                pointerType: "mouse",
                clientX: 40 + (frame + part / 3) * 2,
                movementX: 1,
                buttons: 1,
              })
            )
          frame += 1
          if (frame < frames) requestAnimationFrame(step)
          else resolve()
        }
        requestAnimationFrame(step)
      }),
    FRAMES
  )
  await page.mouse.up()
}

const readFirst = (page) =>
  page.evaluate(() =>
    Number(document.querySelector("[data-slot=control-input]").value)
  )

export async function run({ page, measure }) {
  await page.evaluate(() => window.__perf.show("warm"))
  await page.evaluate(() => window.__perf.show(null))
  await measure("mount 200 rows", () =>
    page.evaluate(() => window.__perf.show("panel"))
  )
  await measure("scrub 30 frames", () => scrub(page))
  assert.ok((await readFirst(page)) > 40, "The drag didn't change the number")
  await measure("set one from outside", () =>
    page.evaluate(() => window.__perf.set("value100", 7))
  )
  await page.focus("[data-slot=controls-search] input")
  await measure("search for one row", () => page.keyboard.type("Setting 150"))
  assert.equal(
    await page.evaluate(
      () =>
        [...document.querySelectorAll("[data-slot=control]")].filter(
          (row) => row.offsetParent
        ).length
    ),
    1
  )
  await page.evaluate(() => window.__perf.show(null))
  await page.evaluate(() => window.__perf.show("controlled"))
  await measure("scrub 30 frames, controlled", () => scrub(page))
  assert.ok((await readFirst(page)) > 40, "The drag didn't change the number")
}

export function check(results) {
  const failures = []
  const limit = (scenario, metric, most) => {
    const value = results[scenario][metric]
    if (value > most)
      failures.push(`${scenario}: ${metric} is ${value}, its budget is ${most}`)
  }
  // A number is six elements, a color nine, a segmented control of three
  // fifteen; this panel's mix comes to ten.
  limit("mount 200 rows", "nodes", ROWS * 10.5)
  limit("scrub 30 frames", "renders", FRAMES + 4)
  limit("set one from outside", "renders", 2)
  // Every row's props are the same on a parent's render: none is drawn but
  // the dragged one, so the page restyles as little as it does without a
  // parent in between.
  limit("scrub 30 frames, controlled", "commits", FRAMES * 2 + 4)
  return failures
}
