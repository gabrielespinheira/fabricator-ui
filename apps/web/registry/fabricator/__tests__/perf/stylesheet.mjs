// The real stylesheet for a fixture: the site's globals (Tailwind, tokens,
// variants) with the Fabricator style map applied to the `cn-*` classes that
// registry source carries, the way the site's /view route styles source.
// A fixture opts in with `export const stylesheet = true`; its page then has
// `style-fabricator` on <html>.
//
// The baseline takes the style map as it is at HEAD, so a change to a style
// map file shows as a before and an after. Tokens and globals come from the
// working tree on both sides. Tailwind scans the fixture's own bundle, so
// the sheet holds the utilities that page can use and no others.
import { execFileSync } from "node:child_process"
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import tailwind from "@tailwindcss/postcss"
import postcss from "postcss"

import { fastChildSelectors } from "../../../../lib/fast-child-selectors.mjs"

const root = fileURLToPath(new URL("../../../../../../", import.meta.url))
const web = path.join(root, "apps/web")
const STYLE_MAP = "apps/web/registry/styles/fabricator"

function git(...args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
}

function readStyleMap(baseline) {
  const parts = baseline
    ? git("ls-tree", "--name-only", "HEAD", `${STYLE_MAP}/`)
        .split("\n")
        .filter((file) => file.endsWith(".css"))
        .sort()
        .map((file) => git("show", `HEAD:${file}`))
    : readdirSync(path.join(root, STYLE_MAP))
        .filter((file) => file.endsWith(".css"))
        .sort()
        .map((file) => readFileSync(path.join(root, STYLE_MAP, file), "utf8"))
  return `.style-fabricator {\n${parts.map((part) => part.trimEnd()).join("\n\n")}\n}\n`
}

/** The compiled stylesheet for one bundled fixture. */
export async function buildStylesheet(script, { baseline = false } = {}) {
  const folder = mkdtempSync(path.join(tmpdir(), "fabricator-perf-"))
  const styleMap = path.join(folder, "style-fabricator.css")
  writeFileSync(styleMap, readStyleMap(baseline))
  const bundle = path.join(folder, "bundle.js")
  writeFileSync(bundle, script)
  const globals = readFileSync(path.join(web, "app/globals.css"), "utf8")
    .split("\n")
    // The site scans the compiled trees; a fixture renders source.
    .filter((line) => !line.startsWith('@source "../styles/'))
    .join("\n")
    // Only the bundle: Tailwind would otherwise scan the whole app, with
    // the upstream styles and sources no Fabricator project ships.
    .replace('@import "tailwindcss";', '@import "tailwindcss" source(none);')
    .replace(
      '@import "./fabricator-site.css";',
      `@import "./fabricator-site.css";\n@import "${styleMap}" layer(base);`
    )
  const entry = `${globals}\n@source "${bundle}";`
  // The site's pipeline: postcss.config.mjs.
  const result = await postcss([
    tailwind({ optimize: false }),
    fastChildSelectors(),
  ]).process(entry, {
    from: path.join(web, "app/perf-fixture.css"),
  })
  return result.css
}
