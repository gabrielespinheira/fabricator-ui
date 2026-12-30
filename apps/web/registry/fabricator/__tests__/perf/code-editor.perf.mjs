import assert from "node:assert/strict"

export const stylesheet = true
export const countsRestyles = true
export const countsAllocations = true

// What a person feels: opening an editor, a key in the middle of a file, a
// frame of scrolling. Each is done in 5,000 lines and in 50,000, and may not
// cost much more in the long one.
//
// The gates are what a busy machine doesn't change: elements restyled and
// memory allocated. Milliseconds are printed to compare with HEAD.
const LINES = { short: 5000, long: 50_000 }
const KEYS = "const total = count"
const FRAMES = 40
const UPDATES = 40

/** Elements styled as one 60-line editor opens. It was 2,627 in five passes. */
const OPEN_BUDGET = 950
/** Elements styled a frame while every frame shows another screen of code. */
const FLING_BUDGET = 920
/** How much more a long file's action may allocate than a short one's. */
const GROWTH = 1.6
/** What a search of the long file goes through on each key: its text. */
const LONG_FILE_KB = 2800
/** Under this many KB an action's allocations say little. */
const FLOOR_KB = 400

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** The scenes a key is typed in, by what they add to plain code. */
const TYPED = ["plain", "conflict", "original", "split", "unified"]

export async function run({ page, client, measure }) {
  /** Until the file has been read for its colours, in the background. */
  const rest = async () => {
    const read = async () => {
      const { metrics } = await client.send("Performance.getMetrics")
      return metrics.find(({ name }) => name === "ScriptDuration").value
    }
    let last = await read()
    for (let quiet = 0, turns = 0; quiet < 3 && turns < 60; turns += 1) {
      await wait(120)
      const next = await read()
      quiet = next - last < 0.004 ? quiet + 1 : 0
      last = next
    }
  }
  const open = async (scene) => {
    await page.evaluate((name) => window.__perf.show(name), scene)
    await page.waitForSelector(".cm-content")
  }
  const close = () => page.evaluate(() => window.__perf.show(null))
  const focus = (line) =>
    page.evaluate((target) => {
      window.editor.reveal({ line: target, column: 200 })
      window.editor.focus()
    }, line)
  const type = async (text) => {
    for (const key of text) {
      await page.keyboard.type(key)
      await wait(25)
    }
  }
  const scroll = (step) =>
    page.evaluate(
      ([by, frames]) =>
        new Promise((resolve) => {
          const scroller = document.querySelector(
            "[data-slot=code-editor-scroller]"
          )
          let left = frames
          const tick = () => {
            scroller.scrollTop += by
            left -= 1
            if (left > 0) requestAnimationFrame(tick)
            else resolve()
          }
          requestAnimationFrame(tick)
        }),
      [step, FRAMES]
    )

  // The first one also loads the engine's code.
  await open("one")
  await rest()
  await close()
  for (const scene of ["one", "ten"]) {
    await measure(`open ${scene}`, async () => {
      await open(scene)
      await rest()
    })
    await close()
  }
  for (const [size, count] of Object.entries(LINES)) {
    for (const scene of TYPED) {
      await open(`${scene} ${size}`)
      await focus(count / 2)
      await rest()
      // The first change this far down has the older text read up to it.
      await type(" ")
      await rest()
      await measure(`type, ${scene} ${size}`, () => type(KEYS))
      assert.match(
        await page.$eval(".cm-focused", (element) => element.textContent),
        /const total = count/
      )
      if (scene === "plain") {
        await measure(`scroll ${size}`, () => scroll(120))
        await rest()
        await measure(`fling ${size}`, () => scroll(900))
        await rest()
      }
      await close()
    }
    await open(`find ${size}`)
    await focus(1)
    await rest()
    await page.evaluate(() => window.editor.run("find"))
    await page.waitForSelector("[data-slot=code-editor-find] input")
    await measure(`find ${size}`, async () => {
      await type("entry")
      await rest()
    })
    await close()

    await open(`proposal ${size}`)
    await rest()
    await page.evaluate(() => window.write(20))
    await page.waitForSelector("[data-slot=code-editor-proposal]")
    await rest()
    await measure(`proposal ${size}`, () =>
      page.evaluate(async (updates) => {
        for (let update = 2; update < updates + 2; update += 1) {
          window.write(update * 20)
          await new Promise(requestAnimationFrame)
        }
      }, UPDATES)
    )
    await close()
  }
  await open("minimap short")
  await rest()
  await measure("scroll with a minimap", () => scroll(120))
}

const getCount = (name) => {
  if (name.startsWith("type")) return KEYS.length
  if (name.startsWith("find")) return "entry".length
  if (name.startsWith("proposal")) return UPDATES
  return /^(?:scroll|fling)/.test(name) ? FRAMES : 1
}

export function check(results, before) {
  const problems = []
  const each = (result, name, read) => read(result) / getCount(name)
  const getMs = ({ scriptMs, styleMs, layoutMs }) =>
    scriptMs + styleMs + layoutMs
  for (const [name, result] of Object.entries(results)) {
    const earlier = before?.[name]
    const [ms, restyled, memory] = [
      getMs,
      ({ restyled }) => restyled,
      ({ allocatedKB }) => allocatedKB,
    ].map((read) =>
      [earlier, result]
        .filter(Boolean)
        .map((values) => each(values, name, read).toFixed(1))
        .join(" → ")
    )
    console.log(`  ${name}: ${ms} ms, ${restyled} restyled, ${memory} KB each`)
    const short = results[name.replace("long", "short")]
    if (!name.endsWith("long") || !short) continue
    const text = name.startsWith("find") ? LONG_FILE_KB : 0
    const limit =
      Math.max(FLOOR_KB * getCount(name), short.allocatedKB) * GROWTH +
      text * getCount(name)
    if (result.allocatedKB > limit) {
      problems.push(
        `${name} allocates ${result.allocatedKB} KB, the short file ${short.allocatedKB}`
      )
    }
  }
  const opened = results["open one"].restyled
  if (opened > OPEN_BUDGET) {
    problems.push(`opening an editor restyles ${opened} elements`)
  }
  const flung = results["fling short"].restyled / FRAMES
  if (flung > FLING_BUDGET) {
    problems.push(`a flung frame restyles ${Math.round(flung)} elements`)
  }
  return problems
}
