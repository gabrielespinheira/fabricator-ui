// Long lists: a Combobox and a Multi-Select with 5,000 options. Opening one,
// typing into it and moving through it should cost what is on screen, not
// what the list holds.

export const stylesheet = true

const frame = (page) =>
  page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))

// The popup's entrance has to land before its box is read.
const landed = (page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      .every((animation) => animation.playState !== "running")
  )

/** Where the list is, how far it scrolls, and the options seen in it. */
function readGeometry() {
  const list = document.querySelector("[role=listbox]")
  const box = list.getBoundingClientRect()
  const seen = new Set()
  for (let y = box.top + 2; y < box.bottom; y += 6) {
    const option = document
      .elementFromPoint(box.left + box.width / 2, y)
      ?.closest("[role=option]")
    if (!option) continue
    const rect = option.getBoundingClientRect()
    seen.add(
      `${option.textContent} ${Math.round(rect.top - box.top)} ${Math.round(rect.height)} ${Math.round(rect.width)}`
    )
  }
  return {
    list: [box.width, box.height, list.scrollHeight, list.scrollTop].map(
      Math.round
    ),
    seen: [...seen],
  }
}

async function runOne(scene, { page, measure, settle, results }) {
  await page.evaluate((name) => window.__perf.show(name), scene)
  await settle()
  const input = `#root input:not([type=hidden])`
  await measure(`${scene}: open`, async () => {
    await page.click(input)
    await page.keyboard.press("ArrowDown")
    await page.waitForSelector("[role=option]")
    await settle()
  })
  results[`${scene}: open`].options = await page.$$eval(
    "[role=option]",
    (options) => options.length
  )
  await landed(page)
  results[`${scene}: open`].geometry = await page.evaluate(readGeometry)
  results[`${scene}: open`].place = await page.$$eval(
    "[role=option]",
    ([, option]) =>
      `${option.getAttribute("aria-posinset")} of ${option.getAttribute("aria-setsize")}`
  )
  await measure(`${scene}: scroll to the middle`, async () => {
    await page.$eval("[role=listbox]", (list) => {
      list.scrollTop = list.scrollHeight / 2
    })
    await settle()
    await settle()
  })
  await landed(page)
  results[`${scene}: scroll to the middle`].geometry =
    await page.evaluate(readGeometry)
  await page.$eval("[role=listbox]", (list) => {
    list.scrollTop = 0
  })
  await settle()
  await measure(`${scene}: type three characters`, async () => {
    for (const key of ["h", "a", "r"]) {
      await page.keyboard.type(key)
      await frame(page)
    }
    await settle()
  })
  results[`${scene}: type three characters`].shown = await page.$$eval(
    "[role=option]",
    (options) => options.slice(0, 5).map((option) => option.textContent)
  )
  await measure(`${scene}: clear the query`, async () => {
    for (let step = 0; step < 3; step += 1) {
      await page.keyboard.press("Backspace")
      await frame(page)
    }
    await settle()
  })
  await measure(`${scene}: arrow down 20 times`, async () => {
    for (let step = 0; step < 20; step += 1) {
      await page.keyboard.press("ArrowDown")
      await frame(page)
    }
    await settle()
  })
  results[`${scene}: arrow down 20 times`].highlighted = await page.$eval(
    "[role=option][data-highlighted]",
    (option) => option.textContent
  )
  // The gliding highlight lands on the option the keys highlighted.
  results[`${scene}: arrow down 20 times`].isHighlightOnOption = await page
    .waitForFunction(
      () => {
        const option = document.querySelector("[role=option][data-highlighted]")
        const highlight = document.querySelector(
          "[role=listbox] [data-slot=fluid-hover-highlight]"
        )
        if (!option || !highlight) return false
        const a = option.getBoundingClientRect()
        const b = highlight.getBoundingClientRect()
        return (
          Math.abs(a.top - b.top) < 1 &&
          Math.abs(a.height - b.height) < 1 &&
          Math.abs(a.left - b.left) < 1 &&
          Math.abs(a.width - b.width) < 1
        )
      },
      { timeout: 3000 }
    )
    .then(
      () => true,
      () => false
    )
  await measure(`${scene}: arrow up past the first option`, async () => {
    await page.keyboard.press("Home")
    await page.keyboard.press("ArrowUp")
    await settle()
  })
  results[`${scene}: arrow up past the first option`].highlighted =
    await page.$eval(
      "[role=option][data-highlighted]",
      (option) => option.textContent
    )
  await measure(`${scene}: pick the highlighted option`, async () => {
    await page.keyboard.press("Enter")
    await settle()
  })
  results[`${scene}: pick the highlighted option`].value = await page.$eval(
    "#root",
    (root) =>
      root.textContent +
      "|" +
      [...root.querySelectorAll("input")].map((input) => input.value).join(",")
  )
  await measure(`${scene}: close`, async () => {
    await page.keyboard.press("Escape")
    await page.waitForFunction(
      () => document.querySelectorAll("[role=option]").length === 0
    )
    await settle()
  })
}

export async function run(session) {
  await runOne("combobox", session)
  await runOne("multi-select", session)
}

// The same answers as HEAD: what typing shows, what the keys highlight, what
// a pick selects.
const ANSWERS = [
  "shown",
  "highlighted",
  "value",
  "geometry",
  "isHighlightOnOption",
]

export function check(results, before) {
  const failures = []
  for (const [name, result] of Object.entries(results)) {
    if (result.options > 60)
      failures.push(`${name}: ${result.options} options mounted`)
    // Only a window of options exists, so each says where it sits.
    if (result.place !== undefined && result.place !== "2 of 5000")
      failures.push(`${name}: the second option reads ${result.place}`)
    if (!before?.[name]) continue
    for (const key of ANSWERS) {
      const now = JSON.stringify(result[key])
      const then = JSON.stringify(before[name][key])
      if (now !== then) failures.push(`${name}: ${key} ${then} → ${now}`)
    }
  }
  return failures
}
