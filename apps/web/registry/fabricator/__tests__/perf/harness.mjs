// The component performance bench: bundles real registry source for a fixture,
// runs it in headless Chrome and reports what each scenario cost. Counts
// (commits, renders inside <Counted>, style recalcs, layouts, nodes) are the
// gates: they are the same on
// a loaded machine. Milliseconds are printed to compare against HEAD in the
// same session, never against a stored number.
//
// A baseline bundle loads every registry file as it is at HEAD, so one session
// gives a before and an after.
import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import puppeteer from "puppeteer-core"

import { openInstalledRegistry } from "./installed-registry.mjs"

const root = fileURLToPath(new URL("../../../../../../", import.meta.url))
const web = path.join(root, "apps/web")
const registry = path.join(web, "registry")

const BASE_FOLDERS = {
  base: ["fabricator/base", "fabricator/shared", "bases/base"],
}

const ICON_STUB =
  'import * as React from "react"; export function IconPlaceholder(props) { return <svg data-icon-placeholder="" className={props.className} /> }'

function readAtHead(file) {
  try {
    return execFileSync("git", ["show", `HEAD:${path.relative(root, file)}`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    })
  } catch {
    // New since HEAD: the baseline has no older version to load.
    return null
  }
}

function resolveIn(folders, suffix) {
  for (const folder of folders) {
    for (const extension of [".tsx", ".ts"]) {
      const candidate = path.join(registry, folder, suffix + extension)
      if (existsSync(candidate)) return candidate
    }
  }
  return undefined
}

/**
 * Bundles a fixture against one base's source, as it is now or at HEAD.
 * `development` keeps React's own warnings, for a test that reads them, and
 * `server` makes a module for Bun to import instead of a script for a page.
 */
export async function bundleFixture(
  fixture,
  {
    base = "base",
    baseline = false,
    development = false,
    minify = !development,
    installed = false,
    server = false,
  } = {}
) {
  const folders = BASE_FOLDERS[base]
  if (!folders) throw new Error(`Unknown base "${base}"`)
  const registryFiles = installed ? openInstalledRegistry(base) : undefined
  try {
    const result = await Bun.build({
      entrypoints: [fixture],
      target: server ? "bun" : "browser",
      format: server ? "esm" : "iife",
      minify,
      define: {
        "process.env.NODE_ENV": development ? '"development"' : '"production"',
      },
      plugins: [
        ...(registryFiles ? [registryFiles.plugin] : []),
        {
          name: "registry",
          setup(build) {
            // Source and the built styles trees (what the docs examples
            // import, some through an upstream style's name) all resolve to
            // this base's source.
            const bases = /^@\/(?:registry\/bases\/[\w-]+|styles\/[\w-]+)\//
            build.onResolve({ filter: bases }, ({ path: specifier }) => {
              const file = resolveIn(folders, specifier.replace(bases, ""))
              return file ? { path: file } : undefined
            })
            build.onResolve(
              { filter: /^@\/registry\// },
              ({ path: specifier }) => {
                const file = resolveIn(
                  [""],
                  specifier.replace(/^@\/registry\//, "")
                )
                return file ? { path: file } : undefined
              }
            )
            build.onResolve({ filter: /^@\// }, ({ path: specifier }) => {
              // A docs example is written once per base: a fixture imports
              // the Base UI one and gets the running base's.
              const suffix = specifier
                .slice(2)
                .replace(/^examples\/base\//, `examples/${base}/`)
              for (const extension of [".tsx", ".ts"]) {
                const candidate = path.join(web, suffix + extension)
                if (existsSync(candidate)) return { path: candidate }
              }
              return undefined
            })
            build.onResolve({ filter: /icon-placeholder$/ }, () => ({
              path: "icons",
              namespace: "stub",
            }))
            build.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
              contents: ICON_STUB,
              loader: "tsx",
            }))
            // The profiling build reports commits to <Profiler> in production.
            if (!development)
              build.onResolve({ filter: /^react-dom\/client$/ }, () => ({
                path: Bun.resolveSync("react-dom/profiling", web),
              }))
            // Docs examples too: one written since HEAD imports what HEAD's
            // registry doesn't export.
            if (baseline)
              build.onLoad(
                {
                  filter:
                    /\/apps\/web\/(?:registry\/(?!fabricator\/__tests__\/)|examples\/).*\.tsx?$/,
                },
                ({ path: file }) => {
                  const contents = readAtHead(file)
                  if (contents === null) return undefined
                  return {
                    contents,
                    loader: file.endsWith(".tsx") ? "tsx" : "ts",
                  }
                }
              )
          },
        },
      ],
    })
    if (!result.success) throw new Error(result.logs.join("\n"))
    return await result.outputs[0].text()
  } finally {
    registryFiles?.close()
  }
}

function findBrowser() {
  const executablePath = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].find((candidate) => candidate && existsSync(candidate))
  if (!executablePath)
    throw new Error("Set CHROME_PATH to an installed Chromium browser.")
  return executablePath
}

/** A headless browser for the bench. The caller closes it. */
export function launchBrowser() {
  return puppeteer.launch({ executablePath: findBrowser(), headless: true })
}

const COUNTERS = {
  RecalcStyleCount: "styleRecalcs",
  LayoutCount: "layouts",
  ScriptDuration: "scriptMs",
  RecalcStyleDuration: "styleMs",
  LayoutDuration: "layoutMs",
}

async function readCounters(client, page) {
  const { metrics } = await client.send("Performance.getMetrics")
  const values = Object.fromEntries(
    metrics.map(({ name, value }) => [name, value])
  )
  const inPage = await page.evaluate(() => ({
    commits: window.__perf.commits,
    renders: window.__perf.renders,
    renderMs: window.__perf.renderMs,
    nodes: document.getElementsByTagName("*").length,
  }))
  return { ...values, ...inPage }
}

const round = (value) => Math.round(value * 100) / 100

/**
 * Opens a fixture page and returns `measure(name, action)`: it runs the action,
 * waits two frames for its effects and paint, and records what changed.
 */
export async function openFixture(
  browser,
  script,
  { css = "", isStyled = false, throttle = 1, base = "base" } = {}
) {
  const page = await browser.newPage()
  const errors = []
  page.on("pageerror", (error) => errors.push(String(error.stack ?? error)))
  await page.setViewport({ width: 1280, height: 1000 })
  await page.setContent(
    `<!doctype html><html${isStyled ? ' class="style-fabricator"' : ""}><head><style>${css}</style></head><body><div id="root"></div></body></html>`
  )
  const client = await page.createCDPSession()
  await client.send("Performance.enable")
  if (throttle > 1)
    await client.send("Emulation.setCPUThrottlingRate", { rate: throttle })
  await page.evaluate((base) => {
    window.__perf = { base, commits: 0, renders: 0, renderMs: 0 }
    // What a bundler gives the browser: some dependencies read it on load.
    window.process ??= { env: {}, browser: true }
    // React's profiling build draws a track of every component it renders for
    // the browser's Performance panel, which took longer than rendering them.
    console.timeStamp = undefined
    // The page has no origin, so it has no cookie jar: a sidebar that
    // remembers its state would throw on every toggle.
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get: () => "",
      set: () => {},
    })
  }, base)
  await page.addScriptTag({ content: script })
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    )
  await settle()
  const results = {}
  async function measure(name, action) {
    await settle()
    const before = await readCounters(client, page)
    await action(page)
    await settle()
    const after = await readCounters(client, page)
    results[name] = {
      commits: after.commits - before.commits,
      renders: after.renders - before.renders,
      renderMs: round(after.renderMs - before.renderMs),
      nodes: after.nodes,
      nodesAdded: after.nodes - before.nodes,
      ...Object.fromEntries(
        Object.entries(COUNTERS).map(([metric, label]) => [
          label,
          label.endsWith("Ms")
            ? round((after[metric] - before[metric]) * 1000)
            : after[metric] - before[metric],
        ])
      ),
    }
    return results[name]
  }
  return { page, client, measure, results, errors, settle }
}
