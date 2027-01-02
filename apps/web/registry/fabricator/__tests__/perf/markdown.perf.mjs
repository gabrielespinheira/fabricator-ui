// Markdown: a 20,000 character reply arrives 100 characters at a time. A
// token should cost what it adds, not what the reply already holds.

const CHUNK = 100
const frame = (page) =>
  page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))

async function stream(page, from, to) {
  for (let length = from; length <= to; length += CHUNK) {
    await page.evaluate((next) => window.__perf.stream(next), length)
    await frame(page)
  }
}

export async function run({ page, measure, settle, results }) {
  await page.evaluate(() => window.__perf.show("reply"))
  await settle()
  await measure("stream the first 2,000 characters", () =>
    stream(page, CHUNK, 2000)
  )
  await stream(page, 2100, 18000)
  await measure("stream the last 2,000 characters", () =>
    stream(page, 18100, 20000)
  )
  results["stream the last 2,000 characters"].html = await page.$eval(
    "[data-slot=markdown]",
    (node) => node.outerHTML
  )
  await page.evaluate(() => window.__perf.show("response"))
  await settle()
  await measure("stream a reply with mentions, first 2,000 characters", () =>
    stream(page, CHUNK, 2000)
  )
  await stream(page, 2100, 18000)
  await measure("stream a reply with mentions, last 2,000 characters", () =>
    stream(page, 18100, 20000)
  )
  await page.evaluate(() => window.__perf.show("thread"))
  await settle()
  await measure("render a thread of 5 replies again 10 times", async () => {
    for (let step = 0; step < 10; step += 1) {
      await page.evaluate(() => window.__perf.render())
      await frame(page)
    }
  })
}

export function check(results, before, { isTimed }) {
  const failures = []
  if (
    before &&
    before["stream the last 2,000 characters"].html !==
      results["stream the last 2,000 characters"].html
  )
    failures.push("the finished reply's HTML changed")
  if (!isTimed) return failures
  const first = results["stream the first 2,000 characters"]
  const last = results["stream the last 2,000 characters"]
  const thread = results["render a thread of 5 replies again 10 times"]
  if (last.scriptMs > first.scriptMs * 1.5)
    failures.push(
      `the end of a long reply costs ${last.scriptMs} ms of script, the start ${first.scriptMs}`
    )
  const responseFirst =
    results["stream a reply with mentions, first 2,000 characters"]
  const responseLast =
    results["stream a reply with mentions, last 2,000 characters"]
  if (responseLast.scriptMs > responseFirst.scriptMs * 1.5)
    failures.push(
      `the end of a reply with mentions costs ${responseLast.scriptMs} ms of script, the start ${responseFirst.scriptMs}`
    )
  if (responseLast.scriptMs > last.scriptMs * 1.5)
    failures.push(
      `a reply with mentions costs ${responseLast.scriptMs} ms of script, plain Markdown ${last.scriptMs}`
    )
  if (thread.scriptMs > 40)
    failures.push(
      `rendering finished replies again costs ${thread.scriptMs} ms of script`
    )
  return failures
}
