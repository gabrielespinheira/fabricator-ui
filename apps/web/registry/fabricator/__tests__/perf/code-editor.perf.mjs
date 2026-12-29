import assert from "node:assert/strict"

export const stylesheet = true

// What a person feels: the CPU one key takes in the middle of a long file,
// from the key to the page laid out, once the file has its colours.
const KEYS = 30
const KEY_BUDGET = 12
const LINES = { code: 5000, long: 50_000 }

const getKeyCost = ({ scriptMs, styleMs, layoutMs }) =>
  (scriptMs + styleMs + layoutMs) / KEYS

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export async function run({ page, client, measure }) {
  /** Until the file has been read for its colours, in the background. */
  const rest = async () => {
    const read = async () => {
      const { metrics } = await client.send("Performance.getMetrics")
      return metrics.find(({ name }) => name === "ScriptDuration").value
    }
    let last = await read()
    for (let quiet = 0, turns = 0; quiet < 4 && turns < 100; turns += 1) {
      await wait(150)
      const next = await read()
      quiet = next - last < 0.004 ? quiet + 1 : 0
      last = next
    }
  }
  for (const scene of Object.keys(LINES)) {
    await measure(`mount ${LINES[scene]} lines`, async () => {
      await page.evaluate((name) => window.__perf.show(name), scene)
      await page.waitForSelector("[data-slot=code-editor-line-number]")
    })
    const isEngine = await page.evaluate(
      () =>
        document.querySelector(".cm-content, textarea").tagName !== "TEXTAREA"
    )
    // The editor before the engine colours 5,000 lines, and stalls at 50,000.
    if (!isEngine && scene === "long") continue
    await rest()
    await page.evaluate((line) => {
      const input = document.querySelector("[data-slot=code-editor-input]")
      input.focus()
      if (input.tagName === "TEXTAREA") {
        const at = input.value.split("\n", line).join("\n").length
        input.setSelectionRange(at, at)
      } else {
        window.editor.reveal({ line, column: 200 })
      }
    }, LINES[scene] / 2)
    await rest()
    await measure(`type ${KEYS} in ${LINES[scene]} lines`, async () => {
      for (let index = 0; index < KEYS; index += 1) {
        await page.keyboard.press("x")
        await wait(30)
      }
    })
    assert.match(
      await page.$eval(
        "[data-slot=code-editor-lines], .cm-content",
        (element) => element.textContent
      ),
      /x{30}/
    )
  }
}

export function check(results, before) {
  return Object.entries(results).flatMap(([name, result]) => {
    const problems = []
    if (result.nodes > 1200) {
      problems.push(`${name} mounted ${result.nodes} elements for a 480px pane`)
    }
    if (!name.startsWith("type")) return problems
    const cost = getKeyCost(result)
    console.log(`  ${name}: ${cost.toFixed(1)}ms a key`)
    if (cost > KEY_BUDGET)
      problems.push(`${name} takes ${cost.toFixed(1)}ms a key`)
    const earlier = before?.[name] && getKeyCost(before[name])
    if (earlier) console.log(`    at HEAD: ${earlier.toFixed(1)}ms`)
    return problems
  })
}
