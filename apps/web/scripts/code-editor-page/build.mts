// The page a React Native Code Editor draws its code in, as one offline file:
// the website's Code Editor from the registry's own source (page.tsx) with
// every language, its styles, its icons and the code font inside, so an app
// needs no network and no assets for it. The languages are in it as text, read
// when a file first needs one: they're over half of the page, and a phone would
// read all of them each time an editor opens.

import { existsSync } from "node:fs"
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { compile, optimize } from "@tailwindcss/node"
import type { BunPlugin } from "bun"

import {
  FABRICATOR_FOUNDATIONS,
  FABRICATOR_PALETTE,
  PALETTE_LINKS,
} from "@/registry/fabricator/foundations"
import { DEFAULT_LOOK } from "@/registry/fabricator/look"
import { getNativeRuntimeVariables } from "@/registry/fabricator/native-theme"
import { CODE_FONT_FAMILY } from "@/registry/fabricator/package-fonts"

import {
  CSS_LAYER_ORDER,
  getThemeCss,
  getUtilitiesCss,
  renderCss,
  splitTopLevel,
} from "../package-styles"

const web = path.resolve(import.meta.dirname, "../..")
const registry = path.join(web, "registry")
const entry = path.join(import.meta.dirname, "page.tsx")
const fonts = path.join(registry, "fabricator/assets/fonts/code")

const EXTENSIONS = [".tsx", ".ts"]
const BASE_FOLDERS = ["fabricator/base", "fabricator/shared", "bases/base"]

function find(folders: readonly string[], file: string) {
  for (const folder of folders) {
    for (const extension of EXTENSIONS) {
      const candidate = path.join(folder, file + extension)
      if (existsSync(candidate)) return candidate
    }
  }
  return undefined
}

// MARK: Script

/** The registry's source as it is, with the icons that `icons` names. */
function getRegistryPlugin(
  icons: ReadonlySet<string>,
  onSource: (source: string) => void
): BunPlugin {
  const names = [...icons].sort().join(", ")
  return {
    name: "registry",
    setup(build) {
      // The app draws the command menu and the list of languages itself.
      build.onResolve({ filter: /ui\/code-editor-commands$/ }, () => ({
        path: "commands",
        namespace: "stub",
      }))
      build.onResolve({ filter: /ui\/code-editor-language$/ }, () => ({
        path: "language",
        namespace: "stub",
      }))
      build.onResolve({ filter: /icon-placeholder$/ }, () => ({
        path: "icons",
        namespace: "stub",
      }))
      const bases = /^@\/registry\/bases\/__base__\//
      build.onResolve({ filter: bases }, ({ path: specifier }) => ({
        path: find(
          BASE_FOLDERS.map((folder) => path.join(registry, folder)),
          specifier.replace(bases, "")
        ),
      }))
      build.onResolve({ filter: /^@\// }, ({ path: specifier }) => ({
        path: find([web], specifier.slice(2)),
      }))
      // One engine: the native source finds the demo app's copy, once linked
      // to its packages, and the engine doesn't take another copy's text.
      build.onResolve({ filter: /^@codemirror\// }, ({ path: specifier }) => ({
        path: Bun.resolveSync(specifier, web),
      }))
      build.onLoad({ filter: /^commands$/, namespace: "stub" }, () => ({
        contents: "export default function CommandMenu() { return null }",
        loader: "tsx",
      }))
      build.onLoad({ filter: /^language$/, namespace: "stub" }, () => ({
        contents: "export function CodeEditorLanguage() { return null }",
        loader: "tsx",
      }))
      build.onLoad({ filter: /^icons$/, namespace: "stub" }, () => ({
        contents: `
          import * as React from "react"
          ${names ? `import { ${names} } from "@fabricator-ui/icons/themed"` : ""}
          const icons = { ${names} }
          export function IconPlaceholder({ lucide, tabler, hugeicons, phosphor, remixicon, ...props }) {
            const Icon = icons[lucide]
            return Icon ? <Icon {...props} /> : null
          }`,
        loader: "tsx",
        resolveDir: web,
      }))
      build.onLoad(
        { filter: /\/apps\/web\/(?:registry|scripts)\/.*\.tsx?$/ },
        async ({ path: file }) => {
          const contents = await readFile(file, "utf8")
          onSource(contents)
          return { contents, loader: file.endsWith(".tsx") ? "tsx" : "ts" }
        }
      )
    },
  }
}

async function build(plugins: BunPlugin[], isMeasured = false) {
  const result = await Bun.build({
    entrypoints: ["entry"],
    target: "browser",
    format: "iife",
    minify: true,
    metafile: isMeasured,
    define: { "process.env.NODE_ENV": '"production"' },
    plugins,
  })
  if (!result.success)
    throw new Error(result.logs.map(({ message }) => message).join("\n"))
  if (result.metafile) printSizes(result.metafile)
  return result.outputs[0].text()
}

async function bundle(icons: ReadonlySet<string>, isMeasured = false) {
  const sources: string[] = []
  const languages = new Set<string>()
  const script = await build(
    [
      getEntryPlugin(getPageEntry()),
      getPackedPlugin(languages),
      getRegistryPlugin(icons, (source) => sources.push(source)),
    ],
    isMeasured
  )
  return { script, languages, sources: sources.join("\n") }
}

/** What the page is made of, largest first. */
function printSizes({ outputs }: NonNullable<Bun.BuildOutput["metafile"]>) {
  const sizes = new Map<string, number>()
  for (const { inputs } of Object.values(outputs)) {
    for (const [file, { bytesInOutput }] of Object.entries(inputs)) {
      const [, name = "ours"] =
        /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(file) ?? []
      sizes.set(name, (sizes.get(name) ?? 0) + bytesInOutput)
    }
  }
  const rows = [...sizes].sort(([, left], [, right]) => right - left)
  for (const [name, bytes] of rows.slice(0, 40)) {
    console.log(`${String(Math.round(bytes / 1024)).padStart(6)} KB  ${name}`)
  }
}

// MARK: Languages

/** What every grammar is built on. The page and the languages share one copy. */
const SHARED = [
  "@codemirror/autocomplete",
  "@codemirror/language",
  "@codemirror/state",
  "@codemirror/view",
  "@lezer/common",
  "@lezer/highlight",
  "@lezer/lr",
]

/** They read each other, and others are built on them: one piece of text. */
const WEB = [
  "@codemirror/lang-css",
  "@codemirror/lang-html",
  "@codemirror/lang-javascript",
  "@codemirror/lang-markdown",
]

/** An entry that is written here, not read from a file. */
const getEntryPlugin = (contents: string): BunPlugin => ({
  name: "entry",
  setup(build) {
    build.onResolve({ filter: /^entry$/ }, () => ({
      path: "entry",
      namespace: "entry",
    }))
    build.onLoad({ filter: /./, namespace: "entry" }, () => ({
      contents,
      loader: "js",
      resolveDir: web,
    }))
  },
})

/** The page, with what the languages take from it and what reads them. */
const getPageEntry = () => `
  ${SHARED.map((name, index) => `import * as shared${index} from "${name}"`).join("\n")}
  import ${JSON.stringify(entry)}
  window.codeShared = { ${SHARED.map((name, index) => `"${name}": shared${index}`).join(", ")} }
  window.codeLanguages = {}
  window.readCodeLanguage = (name) => {
    if (!window.codeLanguages[name]) {
      const text = document.querySelector(\`[data-languages~="\${name}"]\`)
      const script = document.createElement("script")
      script.text = text.textContent
      text.remove()
      document.head.append(script)
    }
    return window.codeLanguages[name]()
  }`

/** Takes the languages out of the page's script, and says which they are. */
const getPackedPlugin = (languages: Set<string>): BunPlugin => ({
  name: "packed-languages",
  setup(build) {
    build.onResolve(
      { filter: /^@codemirror\/(?:lang-|legacy-modes\/)/ },
      ({ path: specifier, kind }) => {
        if (kind !== "dynamic-import") return undefined
        languages.add(specifier)
        return { path: specifier, namespace: "packed" }
      }
    )
    build.onLoad({ filter: /./, namespace: "packed" }, ({ path: name }) => ({
      contents: `module.exports = window.readCodeLanguage(${JSON.stringify(name)})`,
      loader: "js",
    }))
  },
})

/** What a language takes from the page, and from the pieces it's built on. */
const getSharedPlugin = (names: readonly string[]): BunPlugin => ({
  name: "shared",
  setup(build) {
    build.onResolve(
      { filter: /^@(?:codemirror|lezer)\// },
      ({ path: specifier, importer }) => {
        const isOther = WEB.includes(specifier) && !names.includes(specifier)
        if (isOther || SHARED.includes(specifier))
          return { path: specifier, namespace: "shared" }
        return importer.includes("node_modules")
          ? undefined
          : { path: Bun.resolveSync(specifier, web) }
      }
    )
    build.onLoad({ filter: /./, namespace: "shared" }, ({ path: name }) => {
      const from = WEB.includes(name)
        ? `window.readCodeLanguage("${name}")`
        : `window.codeShared["${name}"]`
      return { contents: `module.exports = ${from}`, loader: "js" }
    })
  },
})

/** The languages as elements the browser keeps and doesn't run. */
async function getLanguages(languages: ReadonlySet<string>) {
  const others = [...languages].filter((name) => !WEB.includes(name)).sort()
  const pieces = [WEB, ...others.map((name) => [name])]
  const elements = await Promise.all(
    pieces.map(async (names) => {
      const makers = names.map((name) => `"${name}": () => require("${name}")`)
      const script = await build([
        getEntryPlugin(
          `Object.assign(window.codeLanguages, { ${makers.join(", ")} })`
        ),
        getSharedPlugin(names),
      ])
      return `<script type="text/plain" data-languages="${names.join(" ")}">${toInline(script)}</script>`
    })
  )
  return elements.join("")
}

// MARK: Styles

/** The style map's rules for the placeholders the page draws with. */
async function getStyleMapCss(classes: ReadonlySet<string>) {
  const folder = path.join(registry, "styles/fabricator")
  const files = (await readdir(folder)).filter((file) => file.endsWith(".css"))
  const maps = await Promise.all(
    files.sort().map((file) => readFile(path.join(folder, file), "utf8"))
  )
  return maps
    .flatMap(splitTopLevel)
    .filter((rule) => {
      const names = rule.match(/(?<=\.)cn-[\w-]+/g) ?? []
      return names.length > 0 && names.every((name) => classes.has(name))
    })
    .join("\n")
}

/**
 * The page has no frame of its own: the app's view has the corners and the
 * ring. It's as tall as that view, less what the keyboard covers. The code has
 * the view's fill too: over a see-through page, Android draws tints too faint.
 * The app sets that fill on the root, and the editor's own class would reset it.
 */
const PAGE_CSS = `
html, body, #root { height: 100%; margin: 0; }
html { --code-editor-surface: var(--surface-2); background: transparent; -webkit-text-size-adjust: 100%; -webkit-tap-highlight-color: transparent; }
body { box-sizing: border-box; overflow: hidden; overscroll-behavior: none; background: transparent; color: var(--foreground); font-family: var(--font-sans); -webkit-touch-callout: none; }
.page-editor { --code-editor-surface: inherit; height: 100%; border-radius: 0; box-shadow: none; background: var(--code-editor-surface); opacity: 1; }
`

async function getCss(sources: string) {
  const candidates = new Set(sources.match(/[^\s"'`<>=,;]+/g))
  const { cssVars } = FABRICATOR_FOUNDATIONS
  const variables = (values: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(values).map(([name, value]) => [`--${name}`, value])
    )
  const { "@layer base": base, ...foundations } = FABRICATOR_FOUNDATIONS.css
  const rules = Object.fromEntries(
    Object.entries(foundations).filter(([key]) => !key.startsWith("@"))
  )
  const input = [
    CSS_LAYER_ORDER,
    '@import "tailwindcss/theme.css" layer(theme);',
    '@import "tailwindcss/preflight.css" layer(base);',
    '@import "tailwindcss/utilities.css" layer(utilities) source(none);',
    '@import "tw-animate-css";',
    "@custom-variant dark (&:where(.dark, .dark *));",
    getThemeCss(),
    "@theme inline{--font-sans:var(--font-sans);--font-heading:var(--font-sans);--font-mono:var(--font-mono)}",
    getUtilitiesCss(),
    renderCss({
      "@layer base": {
        ":root": variables({
          ...cssVars.light,
          ...FABRICATOR_PALETTE.light,
          ...PALETTE_LINKS.light,
        }),
        ".dark": variables({
          ...cssVars.dark,
          ...FABRICATOR_PALETTE.dark,
          ...PALETTE_LINKS.dark,
        }),
      },
    }),
    // Apart from the tokens: both have rules for `:root`.
    renderCss({
      "@layer base": {
        ...(typeof base === "object" ? base : {}),
        ...rules,
      },
    }),
    `@layer components {\n${await getStyleMapCss(candidates)}\n}`,
    PAGE_CSS,
  ]
  const compiler = await compile(input.join("\n"), {
    base: web,
    onDependency() {},
  })
  return optimize(compiler.build([...candidates]), { minify: true }).code
}

async function getFontCss() {
  const faces = await Promise.all(
    [
      ["GeistMonoCode.woff2", "normal"],
      ["GeistMonoCode-Italic.woff2", "italic"],
    ].map(async ([file, style]) => {
      const data = await readFile(path.join(fonts, file), "base64")
      return `@font-face{font-family:"${CODE_FONT_FAMILY}";font-style:${style};font-weight:100 900;src:url(data:font/woff2;base64,${data}) format("woff2")}`
    })
  )
  // The system's face for the page's own bars: the app's isn't there to load.
  const stacks = `:root{--font-sans:system-ui,sans-serif;--font-mono:"${CODE_FONT_FAMILY}",ui-monospace,monospace}`
  return [...faces, stacks].join("")
}

// MARK: The page

/** What React Native writes another way than CSS, or without a unit. */
const PAGE_OWN =
  /^--(?:motion|duration|ease|spring|font|icon|shadow|spinner)|stroke/

/**
 * The tokens the page reads whose values the app sends, so it wears the app's
 * theme at this device's sizes: colours, and lengths as numbers.
 */
function getTokens(source: string) {
  const known = new Set(
    Object.keys(getNativeRuntimeVariables("light", DEFAULT_LOOK))
  )
  const read = new Set(source.match(/--[\w-]+/g))
  return [...read]
    .filter((name) => known.has(name) && !PAGE_OWN.test(name))
    .sort()
}

/** ASCII only: Hermes stores any other text at two bytes a character. */
export function toAscii(text: string) {
  return text.replace(
    /[^\0-~]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`
  )
}

/** A script as a page can hold it: nothing in it ends the element early. */
const toInline = (script: string) =>
  toAscii(script)
    .replaceAll("</script", "<\\/script")
    .replaceAll("<!--", "\\x3c!--")

/** The page and the tokens it reads. `isMeasured` prints what it's made of. */
export async function buildCodeEditorPage({ isMeasured = false } = {}) {
  const { sources: drawn } = await bundle(new Set())
  const icons = new Set(
    [...drawn.matchAll(/\blucide="(\w+)"/g)].map(([, name]) => name)
  )
  const { script, languages, sources } = await bundle(icons, isMeasured)
  const [css, fontCss, grammars] = await Promise.all([
    getCss(sources),
    getFontCss(),
    getLanguages(languages),
  ])
  const html = [
    "<!doctype html><html lang=en><head><meta charset=utf-8>",
    // No zoom: a pinch over code selects or scrolls.
    '<meta name=viewport content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">',
    `<style>${css.replaceAll("</", "<\\/")}${fontCss}</style></head>`,
    "<body><div id=root></div>",
    grammars,
    `<script>${toInline(script)}</script>`,
    "</body></html>",
  ].join("")
  // The engine's own look is in the script.
  return { html, tokens: getTokens(css + script) }
}
