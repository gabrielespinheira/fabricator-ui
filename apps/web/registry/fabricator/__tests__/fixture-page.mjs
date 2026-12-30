// Opens a component fixture in a real browser, bundled straight from the
// registry source: a browser check that needs an app of its own (a save that
// fails, a rule, a replaced part) doesn't need a page on the site, or the site.
//
// Run with Bun, which bundles the fixture.
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"

import { bundleFixture, launchBrowser, openFixture } from "./perf/harness.mjs"
import { buildStylesheet } from "./perf/stylesheet.mjs"

const require = createRequire(import.meta.url)
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8")

/**
 * Bundles `<name>.fixture.tsx` once. `open(scene)` gives a page showing one of
 * its scenes and closes the one before; `close()` ends the browser and fails on
 * any error a page threw. `sheets` are the stylesheets a component's packages
 * ship, by import name. `now` is the time a scene starts at.
 */
export async function openFixtures(
  name,
  { stylesheet = false, sheets = [], now } = {}
) {
  const file = fileURLToPath(new URL(`./${name}.fixture.tsx`, import.meta.url))
  const script = await bundleFixture(file, { minify: false })
  // The sheets a package brings come first, as an app's bundler puts them.
  const css = [
    ...sheets.map((sheet) => readFileSync(require.resolve(sheet), "utf8")),
    stylesheet ? await buildStylesheet(script) : "",
  ].join("\n")
  const browser = await launchBrowser()
  const opened = []
  let current
  return {
    async open(scene, { width = 1280, height = 900, dark = false } = {}) {
      // A page left behind keeps its timers and its share of the frames.
      if (current?.isClosed() === false) await current.close()
      const { page, errors, settle } = await openFixture(browser, script, {
        css,
        isStyled: stylesheet,
      })
      current = page
      opened.push({ scene, errors })
      page.setDefaultTimeout(8000)
      await page.setViewport({ width, height })
      if (dark)
        await page.evaluate(() =>
          document.documentElement.classList.add("dark")
        )
      if (now) await page.evaluate(startClock, Date.parse(now))
      await page.evaluate((name) => window.__perf.show(name), scene)
      await settle()
      if (errors.length) throw new Error(`${scene}: ${errors[0]}`)
      return Object.assign(page, { settle })
    },
    screenshot: (path) => current?.screenshot({ path }),
    async close() {
      await browser.close()
      const failed = opened.filter(({ errors }) => errors.length)
      if (failed.length)
        throw new Error(
          failed.map(({ scene, errors }) => `${scene}: ${errors[0]}`).join("\n")
        )
    },
  }
}

/** Runs in the page: its time starts at `now` and goes on from there. */
function startClock(now) {
  const Real = Date
  const ahead = now - Real.now()
  globalThis.Date = class extends Real {
    constructor(...parts) {
      super(...(parts.length ? parts : [Real.now() + ahead]))
    }
    static now() {
      return Real.now() + ahead
    }
    // Dates made as the script loaded are dates too.
    static [Symbol.hasInstance](value) {
      return value instanceof Real
    }
  }
}

/** Serious and critical axe violations in the page. */
export async function runAxe(page, root = "#root") {
  // Halfway through a fade, text is measured paler than it is. What never ends
  // isn't waited for: a spinner, or an edge that fades with the scroll.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.timeline === document.timeline &&
            animation.playState === "running" &&
            animation.effect?.getComputedTiming().endTime !== Infinity
        )
        .map((animation) => animation.finished)
    )
  )
  await page.evaluate(axeSource)
  const { violations } = await page.evaluate(
    (selector) =>
      globalThis.axe.run(document.querySelector(selector), {
        resultTypes: ["violations"],
      }),
    root
  )
  return violations
    .filter(({ impact }) => ["serious", "critical"].includes(impact))
    .map(({ id, nodes }) => `${id}: ${nodes[0]?.target.join(" ")}`)
}
