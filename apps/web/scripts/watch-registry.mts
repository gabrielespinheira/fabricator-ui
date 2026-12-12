/*
 * Keeps the compiled registry in step with its source, so the website and the
 * demos never run a component older than registry/. They all read compiled
 * output (styles/<style>, styles/native, the examples and catalogs), which is
 * generated and gitignored; without this it changed only when someone ran a
 * build by hand.
 *
 *   bun ./scripts/watch-registry.mts --style base-fabricator
 *     [--registry base-fabricator] [--native]
 *     [--once | --watch-only] [--parent <pid>] [-- <command…>]
 *
 * It builds everything it was asked for, then rebuilds what each change needs
 * (registry-watch-model). --once stops after the first build; --watch-only skips
 * it, for a dev server that ran --once before serving. --parent exits
 * with the process that started it (Metro, Vite). After `--`, it runs the
 * command alongside and exits with it (the website's `next dev`). Builds wait
 * on each other through the registry lock.
 */

import { spawn, type ChildProcess } from "node:child_process"
import { watch } from "node:fs"
import path from "node:path"
import { parseArgs } from "node:util"

import {
  getFullRegistryBuildPlan,
  getRegistryBuildPlan,
  type RegistryBuildPlan,
  type RegistryWatchTargets,
} from "./registry-watch-model"

const ROOT = process.cwd()
const WATCHED = ["registry", "examples", "content/docs/components"]
const DEBOUNCE_MS = 300
const PARENT_POLL_MS = 2000

const separator = process.argv.indexOf("--")
const ownArgs =
  separator === -1 ? process.argv.slice(2) : process.argv.slice(2, separator)
const command = separator === -1 ? [] : process.argv.slice(separator + 1)

const { values } = parseArgs({
  args: ownArgs,
  options: {
    style: { type: "string", multiple: true },
    registry: { type: "string", multiple: true },
    native: { type: "boolean" },
    "native-previews": { type: "boolean" },
    once: { type: "boolean" },
    "watch-only": { type: "boolean" },
    parent: { type: "string" },
  },
  strict: true,
})

const targets: RegistryWatchTargets = {
  styles: (values.style ?? []).flatMap((style) => style.split(",")),
  registries: (values.registry ?? []).flatMap((style) => style.split(",")),
  native: Boolean(values.native || values["native-previews"]),
}

function run(args: string[]) {
  return new Promise<boolean>((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: ROOT,
      stdio: ["ignore", "inherit", "inherit"],
    })
    child.on("exit", (code) => resolve(code === 0))
  })
}

async function build(plan: RegistryBuildPlan) {
  let isOk = true
  const [first, ...rest] = plan.styles
  if (plan.indexes || plan.examples || first) {
    isOk &&= await run([
      "./scripts/build-registry.mts",
      ...(plan.indexes ? ["--indexes"] : []),
      ...(plan.examples ? ["--examples"] : []),
      ...(first ? ["--style", first] : []),
    ])
  }
  for (const style of rest) {
    isOk &&= await run(["./scripts/build-registry.mts", "--style", style])
  }
  for (const style of plan.registries) {
    isOk &&= await run(["./scripts/build-registry.mts", "--registry", style])
  }
  if (plan.native) {
    isOk &&= await run(["./scripts/build-native-registry.mts"])
  }
  if (values["native-previews"] && (plan.native || plan.examples)) {
    isOk &&= await run(["./scripts/build-native-previews.mts"])
  }
  if (!isOk) {
    console.warn(
      "⚠️ A registry build failed; what runs is what compiled last. Fix the error above and save again."
    )
  }
  return isOk
}

function exitWith(code: number, child?: ChildProcess) {
  child?.kill()
  process.exit(code)
}

if (!values["watch-only"]) {
  const isFirstBuildOk = await build(getFullRegistryBuildPlan(targets))
  if (values.once) exitWith(isFirstBuildOk ? 0 : 1)
}

// Changes land here while a build runs and go into the next one.
const changed = new Set<string>()
let isBuilding = false
let timer: ReturnType<typeof setTimeout> | undefined

async function flush() {
  if (isBuilding) return
  isBuilding = true
  while (changed.size > 0) {
    const files = [...changed]
    changed.clear()
    const plan = getRegistryBuildPlan(files, targets)
    if (
      plan.indexes ||
      plan.examples ||
      plan.styles.length > 0 ||
      plan.registries.length > 0 ||
      plan.native
    ) {
      await build(plan)
    }
  }
  isBuilding = false
}

for (const folder of WATCHED) {
  watch(path.join(ROOT, folder), { recursive: true }, (_event, file) => {
    if (!file) return
    changed.add(path.join(folder, file))
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), DEBOUNCE_MS)
  })
}

const child =
  command.length > 0
    ? spawn(command[0], command.slice(1), { cwd: ROOT, stdio: "inherit" })
    : undefined
child?.on("exit", (code) => exitWith(code ?? 0))
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => exitWith(0, child))
}

const parent = Number(values.parent)
if (parent) {
  setInterval(() => {
    try {
      process.kill(parent, 0)
    } catch {
      exitWith(0, child)
    }
  }, PARENT_POLL_MS)
}

console.log(
  `👀 Watching the registry for ${[...targets.styles, ...(targets.native ? ["native"] : [])].join(", ")}`
)
