// Thread: 1,000 turns with folded chains, then a reply streaming at 60 tokens
// a second while the person types the next question, and the same with one
// reply that has 2,000 steps behind it. No task on the main
// thread runs past a frame, no earlier turn renders, and a keystroke reaches
// the screen within half a frame of an empty thread doing the same: React and
// layout still pass 2,000 settled rows, and the profiling build adds to it.
export const stylesheet = true

const QUESTION = "Why does upload retry once?"
// About 150 keys: each lands somewhere in a frame, so it takes many to
// average that wait out of the comparison.
const TYPED =
  "And what about the download path, does it retry the same way, or does it give up on the first failure and leave the file half written on disk?"

/** Main-thread tasks over `ms` while `action` runs, from a trace. */
async function traceTasks(client, action, ms) {
  const events = []
  const collect = ({ value }) => events.push(...value)
  client.on("Tracing.dataCollected", collect)
  await client.send("Tracing.start", {
    transferMode: "ReportEvents",
    traceConfig: { includedCategories: ["toplevel", "devtools.timeline"] },
  })
  await action()
  const done = new Promise((resolve) =>
    client.once("Tracing.tracingComplete", resolve)
  )
  await client.send("Tracing.end")
  await done
  client.off("Tracing.dataCollected", collect)
  const main = new Set(
    events
      .filter(
        (event) =>
          event.name === "thread_name" && event.args?.name === "CrRendererMain"
      )
      .map((event) => `${event.pid}:${event.tid}`)
  )
  const tasks = events
    .filter(
      (event) =>
        event.ph === "X" &&
        (event.name === "RunTask" ||
          event.name === "ThreadControllerImpl::RunTask") &&
        main.has(`${event.pid}:${event.tid}`)
    )
    .map((event) => (event.dur ?? 0) / 1000)
  const restyled = events
    .filter(
      (event) =>
        (event.name === "UpdateLayoutTree" || event.name === "RecalcStyle") &&
        event.ph === "X"
    )
    .reduce((sum, event) => sum + (event.args?.elementCount ?? 0), 0)
  return {
    restyled,
    longTasks: tasks.filter((duration) => duration > ms).length,
    longestTaskMs: Math.round(Math.max(0, ...tasks) * 10) / 10,
  }
}

/** Keystroke to the frame after it, per key, from the page's own clock. */
function watchKeys(page) {
  return page.evaluate(() => {
    window.__perf.keys = []
    if (window.__perf.isWatchingKeys) return
    window.__perf.isWatchingKeys = true
    document.addEventListener(
      "keydown",
      (event) => {
        const start = event.timeStamp
        requestAnimationFrame(() =>
          setTimeout(() => window.__perf.keys.push(performance.now() - start))
        )
      },
      { capture: true }
    )
  })
}

function readKeys(page) {
  return page.evaluate(() => {
    const keys = [...window.__perf.keys].sort((a, b) => a - b)
    const at = (fraction) =>
      keys[Math.min(keys.length - 1, Math.floor(keys.length * fraction))] ?? 0
    const mean = keys.reduce((sum, key) => sum + key, 0) / (keys.length || 1)
    return {
      keys: keys.length,
      keyMeanMs: Math.round(mean * 10) / 10,
      keyMedianMs: Math.round(at(0.5) * 10) / 10,
      keyP95Ms: Math.round(at(0.95) * 10) / 10,
    }
  })
}

const sumRenders = (page) =>
  page.evaluate(() =>
    Object.entries(window.__perf.rowRenders ?? {})
      .filter(([id]) => id.startsWith("turn-"))
      .reduce((sum, [, count]) => sum + count, 0)
  )

async function typeWhileStreaming(
  { page, client, measure, settle, results },
  scene
) {
  await page.evaluate((scene) => window.__perf.show(scene), scene)
  await page.waitForSelector("[data-slot=thread] textarea")
  await settle()
  await page.click("[data-slot=thread] textarea")
  await page.keyboard.type(QUESTION)
  await page.evaluate(() => {
    window.__perf.streamed = false
  })
  await page.keyboard.press("Enter")
  await page.waitForSelector("[data-slot=thread][data-status=streaming]")
  await settle()
  await watchKeys(page)
  const name = `${scene}: type while a reply streams`
  const before = await sumRenders(page)
  const readStatus = () =>
    page.$eval("[data-slot=thread]", (thread) => thread.dataset.status)
  const statusAtStart = await readStatus()
  let tasks
  await measure(name, async () => {
    tasks = await traceTasks(
      client,
      () => page.keyboard.type(TYPED, { delay: 40 }),
      16
    )
  })
  Object.assign(results[name], tasks, await readKeys(page), {
    earlierRenders: (await sumRenders(page)) - before,
    streamed: statusAtStart === "streaming",
  })
  await page.waitForFunction(() => window.__perf.streamed, { timeout: 20000 })
}

export async function run(session) {
  await typeWhileStreaming(session, "empty")
  await typeWhileStreaming(session, "long")
  await typeWhileStreaming(session, "steps")
}

// Elements restyled each time a token or a key changes the page. A rule that
// asks `:has()` of the message restyles all of it, and adds half as many again.
const RESTYLED_PER_PASS = 28
const HALF_FRAME_MS = 8

export function check(results, _before, { isTimed }) {
  const failures = []
  // Everything but the turns that rendered depends on how often the machine
  // finds time for a frame.
  for (const [name, { earlierRenders }] of Object.entries(results))
    if (earlierRenders > 0)
      failures.push(`${name} rendered earlier turns ${earlierRenders} times`)
  if (!isTimed) return failures
  for (const [name, { restyled, styleRecalcs, streamed }] of Object.entries(
    results
  )) {
    if (!streamed)
      failures.push(
        `${name}: the reply ended before the typing began, so this measured nothing; run it on a quieter machine`
      )
    const perPass = Math.round(restyled / styleRecalcs)
    if (perPass > RESTYLED_PER_PASS)
      failures.push(`${name} restyles ${perPass} elements at a time`)
  }
  const empty = results["empty: type while a reply streams"]
  for (const [scene, where] of [
    ["long", "in a 1,000-turn thread"],
    ["steps", "after 2,000 steps"],
  ]) {
    const { longTasks, longestTaskMs, keyMeanMs } =
      results[`${scene}: type while a reply streams`]
    if (longTasks > 0)
      failures.push(
        `${longTasks} main-thread tasks ran over 16 ms ${where}, the longest ${longestTaskMs} ms`
      )
    if (keyMeanMs > empty.keyMeanMs + HALF_FRAME_MS)
      failures.push(
        `a keystroke takes ${keyMeanMs} ms to reach the screen ${where}, ${empty.keyMeanMs} ms in an empty thread`
      )
  }
  return failures
}
