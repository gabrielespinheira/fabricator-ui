// Runs the component performance bench.
//
//   bun run perf                    every fixture, against its budgets
//   bun run perf spinner table      only those
//   bun run perf --compare          also at HEAD, printed side by side
//   bun run perf --base base        a base's source (default: base)
//   bun run perf --throttle 4       CPU throttling, for the millisecond columns
//   bun run perf syntax-highlight --installed  built copy-in item with Fabricator icons
//   bun run perf --json             machine-readable results
//   bun run perf --counts           without the budgets in milliseconds, for CI
//   bun run perf --shard 1/3        a third of them, to split between machines
//   bun run perf table --profile    where the script time goes, by function
//
// A fixture is two files beside this one: `<name>.fixture.tsx` (the page) and
// `<name>.perf.mjs` (what to do on it and what it may cost).
import { readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { bundleFixture, launchBrowser, openFixture } from "./harness.mjs"
import { buildStylesheet } from "./stylesheet.mjs"

const here = fileURLToPath(new URL(".", import.meta.url))
const args = process.argv.slice(2)
const option = (name) => {
  const index = args.indexOf(name)
  return index < 0 ? undefined : args[index + 1]
}
const flags = new Set(args.filter((arg) => arg.startsWith("--")))
const valueOptions = ["--base", "--throttle", "--shard"]
const names = args.filter(
  (arg, index) =>
    !arg.startsWith("--") && !valueOptions.includes(args[index - 1] ?? "")
)
const base = option("--base") ?? "base"
const throttle = Number(option("--throttle") ?? 1)
const isComparing = flags.has("--compare")
const installed = flags.has("--installed")
if (installed && isComparing)
  throw new Error("Rebuild each revision to compare installed registry items.")
const isProfiling = flags.has("--profile")
/** Whether this machine is quiet enough to hold a fixture to a time. */
const isTimed = !flags.has("--counts")

// Self time by function over a whole fixture run, from an unminified bundle.
function printProfile({ nodes, timeDeltas, samples }) {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const selfTime = new Map()
  samples.forEach((id, index) => {
    const { functionName, lineNumber } = byId.get(id).callFrame
    const name = `${functionName || "(anonymous)"}:${lineNumber + 1}`
    selfTime.set(name, (selfTime.get(name) ?? 0) + timeDeltas[index] / 1000)
  })
  console.table(
    [...selfTime]
      .filter(([name]) => !/^\((idle|program|garbage collector)\)/.test(name))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([name, ms]) => ({
        function: name,
        selfMs: Math.round(ms * 10) / 10,
      }))
  )
}

/**
 * `measure`, also counting the elements each scenario restyles: the number
 * that tells a rule that restyles the page from one that restyles a row. A
 * light trace, for the fixtures that ask for it with `countsRestyles`.
 */
function countRestyles(session) {
  return async (name, action) => {
    const events = []
    const collect = ({ value }) => events.push(...value)
    session.client.on("Tracing.dataCollected", collect)
    await session.client.send("Tracing.start", {
      transferMode: "ReportEvents",
      traceConfig: { includedCategories: ["devtools.timeline"] },
    })
    await session.measure(name, action)
    const done = new Promise((resolve) =>
      session.client.once("Tracing.tracingComplete", resolve)
    )
    await session.client.send("Tracing.end")
    await done
    session.client.off("Tracing.dataCollected", collect)
    session.results[name].restyled = events
      .filter(
        (event) =>
          (event.name === "UpdateLayoutTree" || event.name === "RecalcStyle") &&
          event.ph === "X"
      )
      .reduce((sum, event) => sum + (event.args?.elementCount ?? 0), 0)
  }
}

/**
 * `measure`, also adding up what each scenario allocates, kept or not. It
 * grows with the work done, and a busy machine doesn't change it. For the
 * fixtures that ask for it with `countsAllocations`.
 */
function countAllocations({ client, results }, measure) {
  return async (name, action) => {
    await client.send("HeapProfiler.enable")
    await client.send("HeapProfiler.startSampling", {
      samplingInterval: 4096,
      includeObjectsCollectedByMajorGC: true,
      includeObjectsCollectedByMinorGC: true,
    })
    await measure(name, action)
    const { profile } = await client.send("HeapProfiler.stopSampling")
    const add = ({ selfSize, children }) =>
      children.reduce((sum, child) => sum + add(child), selfSize)
    results[name].allocatedKB = Math.round(add(profile.head) / 1024)
  }
}

const available = readdirSync(here)
  .filter((file) => file.endsWith(".perf.mjs"))
  .map((file) => file.replace(/\.perf\.mjs$/, ""))
  .sort()
const [shard, shards] = (option("--shard") ?? "1/1").split("/").map(Number)
if (!(shard >= 1 && shard <= shards)) throw new Error("--shard takes 1/3.")
const selected = (names.length > 0 ? names : available).filter(
  (_, index) => index % shards === shard - 1
)
const unknown = selected.filter((name) => !available.includes(name))
if (unknown.length > 0)
  throw new Error(
    `No fixture named ${unknown.join(", ")}. There are: ${available.join(", ")}`
  )

const COLUMNS = [
  "commits",
  "renders",
  "renderMs",
  "updateMs",
  "nodes",
  "nodesAdded",
  "allocatedKB",
  "styleRecalcs",
  "restyled",
  "layouts",
  "scriptMs",
  "styleMs",
  "layoutMs",
  "frames",
  "frameP95Ms",
  "frameMaxMs",
  "longFrames",
  "shift",
  "moved",
  "dropped",
  "tooltips",
  "pathKB",
]

function printTable(name, current, before) {
  console.info(`\n${name} (${base})`)
  const columns = COLUMNS.filter((column) =>
    Object.values(current).some((values) => values[column] !== undefined)
  )
  const rows = Object.entries(current).map(([scenario, values]) => ({
    scenario,
    ...Object.fromEntries(
      columns.map((column) => [
        column,
        before?.[scenario]
          ? `${before[scenario][column]} → ${values[column]}`
          : values[column],
      ])
    ),
  }))
  console.table(rows)
}

const browser = await launchBrowser()
const report = {}
const failures = []
try {
  for (const name of selected) {
    const perf = await import(`./${name}.perf.mjs`)
    if (perf.needsBaseline && !isComparing) {
      console.info(`\n${name}: nothing to compare with; add --compare.`)
      continue
    }
    const fixture = fileURLToPath(
      new URL(`./${name}.fixture.tsx`, import.meta.url)
    )
    const runOnce = async (baseline) => {
      const isProfiled = isProfiling && !baseline
      const script = await bundleFixture(fixture, {
        base,
        baseline,
        installed,
        minify: !isProfiled,
      })
      const stylesheet = perf.stylesheet
        ? await buildStylesheet(script, { baseline })
        : ""
      const session = await openFixture(browser, script, {
        css: `${stylesheet}\n${perf.css ?? ""}`,
        isStyled: Boolean(perf.stylesheet),
        throttle,
        base,
      })
      try {
        if (isProfiled) {
          await session.client.send("Profiler.enable")
          await session.client.send("Profiler.start")
        }
        let { measure } = session
        if (perf.countsRestyles) measure = countRestyles(session)
        if (perf.countsAllocations) measure = countAllocations(session, measure)
        await perf.run({ ...session, measure })
        if (isProfiled) {
          const { profile } = await session.client.send("Profiler.stop")
          printProfile(profile)
        }
        return { results: session.results, errors: session.errors }
      } catch (error) {
        // A scenario that can't find its elements usually follows a crash.
        throw new Error(
          [error.message, ...session.errors].join("\n\nPage error: "),
          { cause: error }
        )
      } finally {
        await session.page.close()
      }
    }
    // A scenario may be impossible at HEAD (it waits on what the change adds).
    const before = isComparing
      ? await runOnce(true).catch((error) => {
          console.warn(`${name}: no baseline, HEAD failed: ${error.message}`)
          return undefined
        })
      : undefined
    // One that can't finish fails, and the others still run.
    const current = await runOnce(false).catch((error) => {
      failures.push(`${name}: couldn't finish: ${error.message}`)
    })
    if (!current) continue
    report[name] = { current: current.results, before: before?.results }
    if (!flags.has("--json")) printTable(name, current.results, before?.results)
    for (const error of current.errors)
      failures.push(`${name}: page error: ${error}`)
    for (const failure of perf.check?.(current.results, before?.results, {
      isTimed,
    }) ?? [])
      failures.push(`${name}: ${failure}`)
  }
} finally {
  await browser.close()
}

if (flags.has("--json")) console.info(JSON.stringify(report, null, 2))
if (failures.length > 0) console.error(`\n${failures.join("\n")}`)
else if (!flags.has("--json"))
  console.info("\nEvery fixture is within its budget.")
// After a dozen fixtures something still holds Bun open with the browser gone.
process.exit(failures.length > 0 ? 1 : 0)
