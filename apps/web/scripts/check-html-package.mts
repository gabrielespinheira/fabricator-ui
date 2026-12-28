/**
 * Render every converted docs example through the built @fabricator-ui/html, the
 * way a wireframe author would, and fail on what a static page would hide.
 *
 * Usage (after `bun run html:build`):
 *   bun run html:smoke                     # every snippet, light and dark
 *   bun run html:smoke button card         # snippets whose name starts with these
 *   bun run html:smoke --update-axe        # rewrite the axe baseline from this run
 *
 * Fails a snippet that never becomes ready, logs a console error, renders a
 * runtime error box, or renders no component at all. Axe violations fail only
 * when packages/html/axe-baseline.json doesn't list them: the baseline holds
 * what the docs examples and registry components already break on the website.
 * A full run also renders one stress page with every snippet at once, and
 * compares the initial download against packages/html/size-baseline.json.
 * Uses your installed Chrome through puppeteer-core (CHROME_PATH overrides).
 */
import { existsSync, readFileSync } from "node:fs"
import { readdir, readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"
import { gzipSync } from "node:zlib"
import puppeteer, { type Browser, TimeoutError } from "puppeteer-core"

import {
  type AxeBaseline,
  findNewViolations,
  findStaticImports,
  isOverBudget,
  type SizeBaseline,
} from "./html-package/baselines"

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].flatMap((candidate) => (candidate ? [candidate] : []))
const THEMES = ["light", "dark"] as const
const READY_TIMEOUT = 20_000
const STRESS_TIMEOUT = 120_000
// Every third snippet on one page: far past a real wireframe, without paying for all of them.
// Each island's commit makes Base UI's lists re-read computed styles, so cost grows with the page.
const STRESS_EVERY = 3
const WORKERS = 4
// Page settings on <html>, each over every Nth snippet: providers wrap every island, so a
// sample catches a provider that fails to load.
const PAGE_SETTINGS = [
  { density: "compact" },
  { density: "spacious", dir: "rtl" },
  // The runtime reads ?look= itself (the theme contract's text form).
  { look: "primary=260_0.15,radius=large,motion=snappy" },
] as const
const SETTINGS_EVERY = 25

const SITE_URL = "https://fabricator.sharphaw.com"
const repo = path.resolve(import.meta.dirname, "../../..")
const publicDirectory = path.join(repo, "apps/web/public")
const dist = path.join(repo, "packages/html/dist")
const sizeBaselinePath = path.join(repo, "packages/html/size-baseline.json")
const axeBaselinePath = path.join(repo, "packages/html/axe-baseline.json")

type Snippet = { name: string; html: string }
type Problem = { page: string; message: string }
type PageResult = { problems: Problem[]; violations: string[] }

function renderPage(body: string, settings: URLSearchParams) {
  const density = settings.get("density")
  const attributes = [
    density && /^[a-z]+$/.test(density) ? ` data-density="${density}"` : "",
    settings.get("dir") === "rtl" ? ` dir="rtl"` : "",
  ].join("")
  return `<!doctype html>
<html lang="en"${attributes}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Smoke</title>
    <style>:not(:defined){visibility:hidden}</style>
    <script type="module" src="/fabricator.js"></script>
  </head>
  <body class="p-6">
${body}
  </body>
</html>
`
}

async function readSnippets(prefixes: readonly string[]) {
  const directory = path.join(dist, "snippets")
  const names = (await readdir(directory))
    .filter((file) => file.endsWith(".html"))
    .map((file) => file.slice(0, -".html".length))
    .filter(
      (name) =>
        prefixes.length === 0 ||
        prefixes.some((prefix) => name.startsWith(prefix))
    )
    .sort()
  return Promise.all(
    names.map(async (name) => ({
      name,
      html: await readFile(path.join(directory, `${name}.html`), "utf8"),
    }))
  )
}

function getStressSnippets(pages: ReadonlyMap<string, string>) {
  return [...pages.values()].filter((_, index) => index % STRESS_EVERY === 0)
}

function serve(snippets: readonly Snippet[]) {
  const pages = new Map(snippets.map((snippet) => [snippet.name, snippet.html]))
  return Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url)
      if (url.pathname === "/favicon.ico")
        return new Response(null, { status: 204 })
      if (url.pathname === "/stress")
        return new Response(
          renderPage(getStressSnippets(pages).join("\n"), url.searchParams),
          {
            headers: { "content-type": "text/html" },
          }
        )
      const page = url.pathname.match(/^\/page\/(.+)$/)?.[1]
      if (page) {
        const html = pages.get(page)
        if (html === undefined)
          return new Response("Not found", { status: 404 })
        return new Response(renderPage(html, url.searchParams), {
          headers: { "content-type": "text/html" },
        })
      }
      const file = Bun.file(path.join(dist, path.normalize(url.pathname)))
      if (!(await file.exists()))
        return new Response("Not found", { status: 404 })
      return new Response(file)
    },
  })
}

async function checkPage(
  browser: Browser,
  url: string,
  label: string,
  axeSource: string,
  timeout: number
): Promise<PageResult> {
  const problems: Problem[] = []
  const add = (message: string) => problems.push({ page: label, message })
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 900 })
  // Snippets point at the website's public files; serve them from the checkout, offline.
  await page.setRequestInterception(true)
  const pending = new Set<string>()
  page.on("requestfinished", (request) => pending.delete(request.url()))
  page.on("requestfailed", (request) => pending.delete(request.url()))
  page.on("request", (request) => {
    pending.add(request.url())
    if (!request.url().startsWith(`${SITE_URL}/`))
      return void request.continue()
    const file = path.join(
      publicDirectory,
      path.normalize(new URL(request.url()).pathname)
    )
    if (!existsSync(file)) return void request.respond({ status: 404 })
    return void request.respond({
      status: 200,
      contentType: Bun.file(file).type,
      body: readFileSync(file),
    })
  })
  // Error examples load a file that doesn't exist on purpose (missing-video.mp4).
  const isIntended = (url: string) => /\/missing-[^/]*$/.test(url)
  page.on("console", (message) => {
    if (message.type() !== "error") return
    if (isIntended(message.location().url ?? "")) return
    // Browsers only load caption tracks from the page's own origin; the skill says so.
    if (/^Unsafe attempt to load URL \S+\.vtt /.test(message.text())) return
    add(`console: ${message.text()}`)
  })
  page.on("pageerror", (error) => add(`page error: ${String(error)}`))
  page.on("response", (response) => {
    if (response.status() >= 400 && !isIntended(response.url()))
      add(`HTTP ${response.status()} ${response.url()}`)
  })
  try {
    await page.goto(url, { waitUntil: "load", timeout })
    await page.waitForFunction(
      () => document.documentElement.dataset.fabReady !== undefined,
      // The default polls on animation frames, which hidden tabs never run.
      { timeout, polling: 100 }
    )
  } catch (error) {
    if (!(error instanceof TimeoutError)) throw error
    const islands = await page.evaluate(
      () => document.querySelectorAll("[data-fab-island=pending]").length
    )
    add(
      `never became ready (${islands} islands pending; requests open: ${[...pending].map((url) => url.replace(/^https?:\/\/[^/]+/, "")).join(", ") || "none"})`
    )
    await page.close()
    return { problems, violations: [] }
  }
  if ((await page.evaluate(() => document.visibilityState)) !== "visible")
    add(
      "ran in a hidden tab, so transitions didn't run; results are unreliable"
    )
  const state = await page.evaluate(() => ({
    errorBoxes: Array.from(
      document.querySelectorAll("[data-fab-error]"),
      (box) => box.textContent ?? ""
    ),
    slots: document.querySelectorAll("[data-slot]").length,
    rendered: document.querySelectorAll("[data-fab-island]").length,
    radius: document.documentElement.dataset.radius,
  }))
  for (const box of state.errorBoxes) add(`error box: ${box}`)
  // The default theme writes no attributes; the settings page's look has one.
  if (page.url().includes("look=") && !state.radius)
    add("<html> has no data-radius: the look wasn't applied")
  if (state.rendered > 0 && state.slots === 0)
    add("rendered islands, but no element has a data-slot")
  // Images (avatars) swap their fallback out when they arrive.
  await page.waitForNetworkIdle({ idleTime: 250, timeout })
  // Axe reads colours as painted: let entrance transitions finish first. Endless
  // ones (skeleton pulses, spinners) never do, so they're skipped; a cancelled
  // animation rejects `finished`, which only means it's over.
  await page.evaluate(() =>
    Promise.race([
      Promise.all(
        document
          .getAnimations()
          .filter(
            (animation) =>
              animation.effect?.getComputedTiming().iterations !== Infinity
          )
          .map((animation) => animation.finished.catch(() => undefined))
      ),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ])
  )
  await page.evaluate(axeSource)
  // Page-level rules judge the smoke page, not the snippet. Each finding is
  // "rule<TAB>(count) at target: summary", split again in main().
  const violations: unknown = await page.evaluate(`
    axe.run(document.body, {
      resultTypes: ["violations"],
      rules: {
        region: { enabled: false },
        "landmark-one-main": { enabled: false },
        "page-has-heading-one": { enabled: false },
      },
    }).then((result) =>
      result.violations.map((violation) => {
        const first = violation.nodes[0]
        const summary = (first.failureSummary || "").split("\\n").slice(1).join(" ").trim()
        return violation.id + "\\t(" + violation.nodes.length + ") at " + first.target.join(" ") + ": " + summary
      })
    )
  `)
  if (
    !Array.isArray(violations) ||
    !violations.every((violation) => typeof violation === "string")
  )
    throw new Error(`axe returned ${JSON.stringify(violations)} on ${label}`)
  await page.close()
  return { problems, violations }
}

async function checkSize() {
  const entry = await readFile(path.join(dist, "fabricator.js"), "utf8")
  const files = new Map<string, string>([["fabricator.js", entry]])
  const queue = findStaticImports(entry, "fabricator.js")
  while (queue.length > 0) {
    const next = queue.shift()
    if (next === undefined || files.has(next)) continue
    const text = await readFile(path.join(dist, next), "utf8")
    files.set(next, text)
    queue.push(...findStaticImports(text, next))
  }
  const javascript = [...files.values()].reduce(
    (total, text) => total + gzipSync(text).length,
    0
  )
  const css = gzipSync(await readFile(path.join(dist, "fabricator.css"))).length
  const measured = { initialJavascriptGzip: javascript, cssGzip: css }
  const baseline: SizeBaseline = JSON.parse(
    await readFile(sizeBaselinePath, "utf8")
  )
  console.log(
    `Initial JS ${(javascript / 1024).toFixed(1)} KB gzipped in ${files.size} files, CSS ${(css / 1024).toFixed(1)} KB gzipped`
  )
  return isOverBudget(measured, baseline)
}

async function launchBrowser(executablePath: string) {
  const browser = await puppeteer.launch({ executablePath, headless: true })
  // checkPage opens its own page; the starting blank tab would push it to the background.
  for (const page of await browser.pages()) await page.close()
  return browser
}

async function main() {
  const isUpdatingAxe = process.argv.includes("--update-axe")
  const prefixes = process.argv
    .slice(2)
    .filter((argument) => !argument.startsWith("--"))
  const isFullRun = prefixes.length === 0
  const executablePath = CHROME_PATHS.find((candidate) => existsSync(candidate))
  if (!executablePath)
    throw new Error(
      "No Chrome found. Set CHROME_PATH to a Chrome or Chromium binary."
    )
  const require = createRequire(import.meta.url)
  const axeSource = await readFile(
    require.resolve("axe-core/axe.min.js"),
    "utf8"
  )
  const snippets = await readSnippets(prefixes)
  const server = serve(snippets)
  // One browser per worker, one page at a time: a background tab paints no frames, so
  // transitions stay at their first keyframe and axe reads faded-in text as hidden.
  const browsers = await Promise.all(
    Array.from({ length: WORKERS }, () => launchBrowser(executablePath))
  )
  const problems: Problem[] = []
  const found = new Map<string, Map<string, string>>()
  try {
    const jobs = [
      ...snippets.flatMap((snippet) =>
        THEMES.map((theme) => ({ snippet, theme, settings: "" }))
      ),
      ...snippets
        .filter((_, index) => index % SETTINGS_EVERY === 0)
        .flatMap((snippet) =>
          PAGE_SETTINGS.map((settings) => ({
            snippet,
            theme: "light" as const,
            settings: `&${new URLSearchParams(settings)}`,
          }))
        ),
    ]
    let next = 0
    await Promise.all(
      browsers.map(async (browser) => {
        while (next < jobs.length) {
          const job = jobs[next++]
          if (!job) break
          const result = await checkPage(
            browser,
            new URL(
              `/page/${job.snippet.name}?theme=${job.theme}${job.settings}`,
              server.url
            ).href,
            `${job.snippet.name} (${job.theme}${job.settings.replaceAll("&", " ")})`,
            axeSource,
            READY_TIMEOUT
          )
          problems.push(...result.problems)
          // Settings pages only look for crashes; the axe baseline is per snippet.
          if (job.settings) continue
          const rules = found.get(job.snippet.name) ?? new Map<string, string>()
          for (const violation of result.violations) {
            const [rule = violation, detail = ""] = violation.split("\t")
            if (!rules.has(rule)) rules.set(rule, `${detail} [${job.theme}]`)
          }
          found.set(job.snippet.name, rules)
        }
      })
    )
    if (isFullRun) {
      const started = Date.now()
      // Many examples repeat ids and labels, so on one page only crashes and load failures count.
      const [browser] = browsers
      if (!browser) throw new Error("No browser launched")
      const stress = await checkPage(
        browser,
        new URL("/stress", server.url).href,
        "stress page",
        axeSource,
        STRESS_TIMEOUT
      )
      problems.push(...stress.problems)
      console.log(
        `Stress page: ${getStressSnippets(new Map(snippets.map((snippet) => [snippet.name, snippet.html]))).length} snippets ready in ${Date.now() - started} ms`
      )
    }
  } finally {
    await Promise.all(browsers.map((browser) => browser.close()))
    await server.stop(true)
  }

  const foundRules: AxeBaseline = Object.fromEntries(
    [...found].map(([snippet, rules]) => [snippet, [...rules.keys()].sort()])
  )
  const axeBaseline: AxeBaseline = JSON.parse(
    await readFile(axeBaselinePath, "utf8")
  )
  if (isUpdatingAxe) {
    const updated = { ...axeBaseline, ...foundRules }
    const kept = Object.fromEntries(
      Object.entries(updated)
        .filter(([, rules]) => rules.length > 0)
        .sort(([a], [b]) => a.localeCompare(b))
    )
    await Bun.write(axeBaselinePath, `${JSON.stringify(kept, null, 2)}\n`)
    console.log(
      `Wrote the axe baseline: ${Object.keys(kept).length} snippets with known violations`
    )
  }
  const { added, fixed } = findNewViolations(foundRules, axeBaseline)
  for (const entry of isUpdatingAxe ? [] : added) {
    const [snippet = "", rule = ""] = entry.split(": ")
    problems.push({
      page: snippet,
      message: `axe: ${rule}${found.get(snippet)?.get(rule) ?? ""}`,
    })
  }
  if (!isUpdatingAxe && fixed.length > 0)
    console.log(
      `Now clean, so remove from packages/html/axe-baseline.json (or run --update-axe): ${fixed.join(", ")}`
    )

  const sizeProblems = isFullRun ? await checkSize() : []
  for (const problem of problems)
    console.error(`${problem.page}: ${problem.message}`)
  for (const problem of sizeProblems) console.error(problem)
  const pages = new Set(problems.map((problem) => problem.page)).size
  console.log(
    `Checked ${snippets.length} snippets in ${THEMES.length} themes: ${pages} with problems`
  )
  return problems.length > 0 || sizeProblems.length > 0 ? 1 : 0
}

// The browsers and server are closed, but Bun can retain request handles.
process.exit(await main())
