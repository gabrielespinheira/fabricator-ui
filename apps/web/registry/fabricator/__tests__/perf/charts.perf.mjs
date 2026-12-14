// Charts: drawing in, and reading values under the pointer. Neither should
// cost a frame, however many points the plot holds.

export const stylesheet = true

export const css = `
  [data-slot$=-chart] { height: 320px }
`

const wait = (page, time) =>
  page.evaluate(
    (delay) => new Promise((resolve) => setTimeout(resolve, delay)),
    time
  )

async function sweep(page, settle) {
  const plot = await page.$("[data-slot=chart-plot], [data-slot=chart] svg")
  const box = await plot.boundingBox()
  for (let step = 0; step <= 40; step += 1) {
    await page.mouse.move(
      box.x + 40 + ((box.width - 80) * step) / 40,
      box.y + box.height / 2
    )
    await settle()
  }
  await page.mouse.move(0, 0)
}

export async function run({ page, measure, settle }) {
  for (const scene of ["line", "bars", "dashboard"]) {
    await measure(`draw in: ${scene}`, async () => {
      await page.evaluate((name) => window.__perf.show(name), scene)
      await wait(page, 1500)
    })
    if (scene === "dashboard") continue
    await measure(`sweep the pointer across: ${scene}`, () =>
      sweep(page, settle)
    )
    await wait(page, 400)
  }
}

export function check() {
  return []
}
