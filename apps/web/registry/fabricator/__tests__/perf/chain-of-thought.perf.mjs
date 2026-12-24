// Chain of Thought: a 500-step run with 25 sub-agents, the last one still at
// work, its newest step streaming at 30 deltas a second. A delta may render
// the step it lands in and the agent around it; every other step stays put,
// the browser restyles no more than it does for the same step streaming on
// its own, and a folded body holds no DOM.
export const stylesheet = true
export const countsRestyles = true

const DELTAS = 60
const LIVE = "a24-live"
// The streaming step and the agent whose `steps` it changes.
const ACTIVE = new Set([LIVE, "a24"])

/** Streams `count` words into a step, one every 33 ms. */
function streamWords(page, id, count) {
  return page.evaluate(
    (id, count) =>
      new Promise((resolve) => {
        let sent = 0
        const timer = setInterval(() => {
          window.__perf.apply([
            { type: "step-delta", id, text: `word${sent} ` },
          ])
          sent += 1
          if (sent < count) return
          clearInterval(timer)
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        }, 33)
      }),
    id,
    count
  )
}

/** Elements inside folded bodies, past each body's two wrappers. */
function countFolded(page) {
  return page.evaluate(() => {
    let nodes = 0
    let bodies = 0
    for (const panel of document.querySelectorAll("[role=region][inert]")) {
      if (panel.parentElement?.closest("[role=region][inert]")) continue
      bodies += 1
      nodes += Math.max(0, panel.querySelectorAll("*").length - 2)
    }
    return { bodies, nodes }
  })
}

const snapshot = (page) =>
  page.evaluate(() => ({ ...window.__perf.stepRenders }))

const wait = (page, ms) =>
  page.evaluate((ms) => new Promise((resolve) => setTimeout(resolve, ms)), ms)

const ALONE = `stream ${DELTAS} deltas into the same step alone`

export async function run({ page, measure, settle, results }) {
  // Streaming Markdown restyles its own subtree about twice a delta, so the
  // step alone is the ceiling, not its element count.
  await page.evaluate(() => window.__perf.show("alone"))
  await settle()
  await measure(ALONE, () => streamWords(page, "alone", DELTAS))
  results[ALONE].restyledPerDelta = Math.round(results[ALONE].restyled / DELTAS)

  await page.evaluate(() => window.__perf.show("chain"))
  await page.waitForSelector("[data-slot=chain-of-thought]")
  await page.evaluate((id) => {
    window.__perf.apply([
      {
        type: "step-start",
        parentId: "a24",
        step: { id, type: "message", text: "" },
      },
    ])
  }, LIVE)
  await settle()
  await wait(page, 500)

  const name = `stream ${DELTAS} deltas into a sub-agent's step`
  const before = await snapshot(page)
  await measure(name, () => streamWords(page, LIVE, DELTAS))
  const after = await snapshot(page)
  const outside = Object.entries(after)
    .filter(([id]) => !ACTIVE.has(id))
    .reduce((sum, [id, count]) => sum + count - (before[id] ?? 0), 0)
  const folded = await countFolded(page)
  Object.assign(results[name], {
    deltas: DELTAS,
    rendersOutside: outside,
    rendersOutsidePerDelta: Math.round((outside / DELTAS) * 100) / 100,
    restyledPerDelta: Math.round(results[name].restyled / DELTAS),
    foldedBodies: folded.bodies,
    foldedNodes: folded.nodes,
  })

  await measure("end the run: the chain folds", async () => {
    await page.evaluate((id) => {
      window.__perf.apply([
        { type: "step-end", id },
        { type: "step-end", id: "a24" },
        { type: "run-end" },
      ])
    }, LIVE)
    await wait(page, 1500)
  })
  const end = await countFolded(page)
  Object.assign(results["end the run: the chain folds"], {
    foldedBodies: end.bodies,
    foldedNodes: end.nodes,
  })
}

export function check(results) {
  const failures = []
  const stream = results[`stream ${DELTAS} deltas into a sub-agent's step`]
  if (stream.rendersOutsidePerDelta > 2)
    failures.push(
      `a delta rendered ${stream.rendersOutsidePerDelta} steps outside the one streaming; budget is 2`
    )
  // What the step costs alone, plus slack for the header's clock, which
  // ticks once a second.
  const alone = results[ALONE]
  if (stream.restyledPerDelta > alone.restyledPerDelta + 10)
    failures.push(
      `a delta restyled ${stream.restyledPerDelta} elements; the step alone restyles ${alone.restyledPerDelta}`
    )
  for (const [name, result] of Object.entries(results)) {
    if (result.foldedNodes > 0)
      failures.push(
        `${name}: ${result.foldedBodies} folded bodies hold ${result.foldedNodes} elements`
      )
  }
  return failures
}
