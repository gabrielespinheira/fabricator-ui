// Runs the component performance bench.
//
//   bun run perf                    every fixture, against its budgets
//   bun run perf spinner table      only those
//   bun run perf --compare          also at HEAD, printed side by side
//   bun run perf --base radix       another base's source (base, radix, aria)
//   bun run perf --throttle 4       CPU throttling, for the millisecond columns
//   bun run perf --json             machine-readable results
//
// A fixture is two files beside this one: `<name>.fixture.tsx` (the page) and
// `<name>.perf.mjs` (what to do on it and what it may cost).
import { readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"

import { bundleFixture, launchBrowser, openFixture } from "./harness.mjs"

const here = fileURLToPath(new URL(".", import.meta.url))
const args = process.argv.slice(2)
const option = (name) => {
  const index = args.indexOf(name)
  return index < 0 ? undefined : args[index + 1]
}
const flags = new Set(args.filter((arg) => arg.startsWith("--")))
const valueOptions = ["--base", "--throttle"]
const names = args.filter(
  (arg, index) =>
    !arg.startsWith("--") && !valueOptions.includes(args[index - 1] ?? "")
)
const base = option("--base") ?? "base"
const throttle = Number(option("--throttle") ?? 1)
const isComparing = flags.has("--compare")

const available = readdirSync(here)
  .filter((file) => file.endsWith(".perf.mjs"))
  .map((file) => file.replace(/\.perf\.mjs$/, ""))
  .sort()
const selected = names.length > 0 ? names : available
const unknown = selected.filter((name) => !available.includes(name))
if (unknown.length > 0)
  throw new Error(
    `No fixture named ${unknown.join(", ")}. There are: ${available.join(", ")}`
  )

const COLUMNS = [
  "commits",
  "renders",
  "nodes",
  "nodesAdded",
  "styleRecalcs",
  "layouts",
  "scriptMs",
  "styleMs",
  "layoutMs",
]

function printTable(name, current, before) {
  console.info(`\n${name} (${base})`)
  const rows = Object.entries(current).map(([scenario, values]) => ({
    scenario,
    ...Object.fromEntries(
      COLUMNS.map((column) => [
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
    const fixture = fileURLToPath(
      new URL(`./${name}.fixture.tsx`, import.meta.url)
    )
    const runOnce = async (baseline) => {
      const script = await bundleFixture(fixture, { base, baseline })
      const session = await openFixture(browser, script, {
        css: perf.css ?? "",
        throttle,
        base,
      })
      try {
        await perf.run(session)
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
    const current = await runOnce(false)
    report[name] = { current: current.results, before: before?.results }
    if (!flags.has("--json")) printTable(name, current.results, before?.results)
    for (const error of current.errors)
      failures.push(`${name}: page error: ${error}`)
    for (const failure of perf.check?.(current.results) ?? [])
      failures.push(`${name}: ${failure}`)
  }
} finally {
  await browser.close()
}

if (flags.has("--json")) console.info(JSON.stringify(report, null, 2))
if (failures.length > 0) {
  console.error(`\n${failures.join("\n")}`)
  process.exitCode = 1
} else if (!flags.has("--json")) {
  console.info("\nEvery fixture is within its budget.")
}
