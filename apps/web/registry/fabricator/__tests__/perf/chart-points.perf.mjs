// A line of 20,000 readings, updated: what it costs to draw new data, and what
// it leaves in the document. A line draws no more points than the plot has
// room for, and the hidden table holds a bounded share of the rows, so neither
// grows with the data. `updateMs` is the median of one update, render and
// layout, which is what blocks the page.

export const stylesheet = true

export const css = `
  [data-slot$=-chart] { height: 320px }
`

const wait = (page, time) =>
  page.evaluate(
    (delay) => new Promise((resolve) => setTimeout(resolve, delay)),
    time
  )

const median = (values) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]

const round = (value) => Math.round(value * 100) / 100

export async function run({ page, measure, results, settle }) {
  for (const [scene, times] of [
    ["line 200", 41],
    ["area 200", 41],
    ["line 20,000", 9],
    ["area 20,000", 9],
  ]) {
    await measure(`show ${scene}`, async () => {
      await page.evaluate((name) => window.__perf.show(name), scene)
      await page.waitForSelector("[data-slot=chart-series]")
    })
    // The first updates compile the code they run.
    await page.evaluate(() => void window.__perf.update(4))
    await settle()
    let durations = []
    await measure(`update ${scene} ×${times}`, async () => {
      durations = await page.evaluate(
        (count) => window.__perf.update(count),
        times
      )
    })
    results[`update ${scene} ×${times}`].updateMs = round(median(durations))
    results[`update ${scene} ×${times}`].pathKB = await page.$eval(
      "[data-slot=chart-series]",
      (path) => Math.round(path.getAttribute("d").length / 1024)
    )
  }
  for (const scene of ["morph 200", "morph 20,000"]) {
    await page.evaluate((name) => window.__perf.show(name), scene)
    await page.waitForSelector("[data-slot=chart-series]")
    await wait(page, 1500)
    await measure(`${scene}, one change`, async () => {
      await page.evaluate(() => window.__perf.morph())
      await wait(page, 700)
    })
  }
}

export function check(current) {
  const failures = []
  for (const scene of ["line 20,000", "area 20,000"]) {
    const { nodes, pathKB } = current[`update ${scene} ×9`]
    // 500 rows of three elements, the frame and the axes.
    if (nodes > 2000)
      failures.push(
        `${scene} left ${nodes} elements: the hidden table is growing with the data`
      )
    if (pathKB > 120)
      failures.push(
        `${scene} drew a path of ${pathKB} KB: the line isn't thinned to its plot`
      )
  }
  return failures
}
