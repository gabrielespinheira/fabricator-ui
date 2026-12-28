import assert from "node:assert/strict"

export const stylesheet = true

// What a person feels: a keystroke in the middle of a 5,000-line file, from
// the key to the page laid out.
const KEYSTROKE_BUDGET = 16
let keystroke = 0

export async function run({ page, measure }) {
  await measure("mount 5,000 lines", async () => {
    await page.evaluate(() => window.__perf.show("code"))
    await page.waitForSelector('[data-slot="code-editor-line-number"]')
  })
  await measure("type 30 characters", async () => {
    keystroke = await page.$eval(
      '[data-slot="code-editor-input"]',
      async (input) => {
        input.focus()
        input.setSelectionRange(120_000, 120_000)
        const times = []
        for (let index = 0; index < 30; index += 1) {
          const start = performance.now()
          document.execCommand("insertText", false, "x")
          void input.offsetHeight
          times.push(performance.now() - start)
          await new Promise((resolve) => setTimeout(resolve, 30))
        }
        return times.sort((a, b) => a - b)[Math.floor(times.length / 2)]
      }
    )
  })
  console.log(`  a keystroke takes ${keystroke.toFixed(1)}ms`)
  assert.match(
    await page.$eval('[data-slot="code-editor-lines"]', (n) => n.textContent),
    /x{30}/
  )
}

export function check(results) {
  const problems = Object.entries(results).flatMap(([name, result]) =>
    result.nodes > 1200
      ? [`${name} mounted ${result.nodes} elements for a 480px pane`]
      : []
  )
  if (keystroke > KEYSTROKE_BUDGET) {
    problems.push(`a keystroke takes ${keystroke.toFixed(1)}ms`)
  }
  return problems
}
