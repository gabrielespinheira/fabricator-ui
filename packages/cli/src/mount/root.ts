// Adds the App Shell and the sounds to a project's root file. Each transform
// knows one exact shape; anything else returns null, and the caller prints the
// snippet instead of guessing at someone's code. `@/components` is where `add`
// writes them in every template.

import { type Framework, THEME_PACKAGE } from "@fabricator-ui/setup"

export type MountOptions = {
  shell: boolean
  sounds: boolean
  /** The project's `components` alias: `~/components` in React Router's template. */
  componentsAlias?: string
  /** Where `SoundEffects` comes from, when not the components folder: a package install. */
  soundsModule?: string
  /**
   * FabricatorRoot from `module` around the app, with the theme from
   * `themeImport` (`./fabricator.theme`) and the typefaces' stylesheets.
   */
  root?: {
    module: string
    themeImport: string
    /** The theme package, for Next.js's `getThemeAttributes` (`@fab-js/theme`). */
    themeModule?: string
    fontImports?: string[]
  }
}

const DEFAULT_COMPONENTS_ALIAS = "@/components"

const shellImport = (alias = DEFAULT_COMPONENTS_ALIAS) =>
  `import { AppShellRoot } from "${alias}/app-shell-root"`
const soundsImport = (
  alias = DEFAULT_COMPONENTS_ALIAS,
  module = `${alias}/sound-effects`
) => `import { SoundEffects } from "${module}"`
const ROOT_IMPORT =
  'import { FabricatorRoot } from "@/components/ui/fabricator-root"'

function addImports(source: string, imports: string[]) {
  const missing = imports.filter((line) => !source.includes(line))
  if (missing.length === 0) return source
  const lines = source.split("\n")
  // The line after the last top-level import ends a multi-line one too.
  let last = -1
  let inImport = false
  lines.forEach((line, index) => {
    if (line.startsWith("import ")) inImport = !isImportEnd(line)
    else if (inImport) inImport = !line.startsWith("}")
    else return
    last = index
  })
  lines.splice(last + 1, 0, ...missing)
  return lines.join("\n")
}

/** One more import, after the file's last. */
export function insertAfterImports(source: string, line: string) {
  return addImports(source, [line])
}

function isImportEnd(line: string) {
  return /from\s+['"][^'"]+['"];?$/.test(line) || /^import\s+['"]/.test(line)
}

function wrapElement(element: string, indent: string, options: MountOptions) {
  const pad = options.root ? `${indent}  ` : indent
  const inner = options.shell
    ? element === "{children}"
      ? [`${pad}<AppShellRoot>{children}</AppShellRoot>`]
      : [`${pad}<AppShellRoot>`, `${pad}  ${element}`, `${pad}</AppShellRoot>`]
    : [`${pad}${element}`]
  const body = [...inner, ...(options.sounds ? [`${pad}<SoundEffects />`] : [])]
  return options.root
    ? [
        `${indent}<FabricatorRoot theme={theme}>`,
        ...body,
        `${indent}</FabricatorRoot>`,
      ]
    : body
}

function neededImports(options: MountOptions) {
  return [
    ...(options.root
      ? [
          ...(options.root.fontImports ?? []).map((spec) => `import "${spec}"`),
          `import { FabricatorRoot } from "${options.root.module}"`,
          `import { theme } from "${options.root.themeImport}"`,
        ]
      : []),
    ...(options.shell ? [shellImport(options.componentsAlias)] : []),
    ...(options.sounds
      ? [soundsImport(options.componentsAlias, options.soundsModule)]
      : []),
  ]
}

function isMounted(source: string, options: MountOptions) {
  return (
    (!options.root || source.includes("<FabricatorRoot")) &&
    (!options.shell || source.includes("<AppShellRoot")) &&
    (!options.sounds || source.includes("<SoundEffects"))
  )
}

/** `{children}` on its own line, or as the only child of one element on a line. */
function mountChildren(source: string, options: MountOptions) {
  const lines = source.split("\n")
  const matches = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.includes("{children}"))
  const [match] = matches
  if (!match || matches.length !== 1) return null
  const shape = /^(\s*)(<(\w+)[^>]*>)?\{children\}(<\/\3>)?$/.exec(match.line)
  if (!shape) return null
  const [, indent = "", open, , close] = shape
  if (Boolean(open) !== Boolean(close)) return null
  const body = wrapElement("{children}", open ? `${indent}  ` : indent, options)
  lines.splice(
    match.index,
    1,
    ...(open ? [`${indent}${open}`, ...body, `${indent}${close}`] : body)
  )
  return addImports(lines.join("\n"), neededImports(options))
}

/** One `<App />` on its own line. */
function mountApp(source: string, options: MountOptions) {
  const lines = source.split("\n")
  const matches = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => /^\s*<App \/>$/.test(line))
  const [match] = matches
  if (!match || matches.length !== 1) return null
  const indent = /^\s*/.exec(match.line)?.[0] ?? ""
  lines.splice(match.index, 1, ...wrapElement("<App />", indent, options))
  return addImports(lines.join("\n"), neededImports(options))
}

/** `return <Outlet />`, on one line. */
function mountOutlet(source: string, options: MountOptions) {
  const lines = source.split("\n")
  const index = lines.findIndex((line) =>
    /^\s*return <Outlet \/>;?$/.test(line)
  )
  if (index === -1) return null
  const indent = /^\s*/.exec(lines[index] ?? "")?.[0] ?? ""
  const needsFragment = !options.root && options.shell && options.sounds
  const body = wrapElement(
    "<Outlet />",
    `${indent}${needsFragment ? "    " : "  "}`,
    options
  )
  lines.splice(
    index,
    1,
    `${indent}return (`,
    ...(needsFragment ? [`${indent}  <>`, ...body, `${indent}  </>`] : body),
    `${indent})`
  )
  return addImports(lines.join("\n"), neededImports(options))
}

const WEB_MOUNTS: Partial<
  Record<Framework, (source: string, options: MountOptions) => string | null>
> = {
  next: mountChildren,
  start: mountChildren,
  vite: mountApp,
  "react-router": mountOutlet,
}

/** Next.js renders the theme on <html>, so the first paint has it. */
function withThemeAttributes(source: string, themeModule = THEME_PACKAGE) {
  if (source.includes("getThemeAttributes(")) return source
  const html = /<html(?=[\s>])/.exec(source)
  if (!html) return source
  return addImports(
    source.replace(html[0], "<html {...getThemeAttributes(theme)}"),
    [`import { getThemeAttributes } from "${themeModule}"`]
  )
}

export function mountWebRoot(
  source: string,
  framework: Framework,
  options: MountOptions
) {
  const mount = WEB_MOUNTS[framework]
  if (!mount) return null
  const mounted = isMounted(source, options) ? source : mount(source, options)
  return mounted && options.root && framework === "next"
    ? withThemeAttributes(mounted, options.root.themeModule)
    : mounted
}

/** Astro renders the sounds as an island, just before the body ends. */
export function mountAstroRoot(
  source: string,
  componentsAlias = DEFAULT_COMPONENTS_ALIAS
) {
  if (source.includes("<SoundEffects")) return source
  const frontmatter = /^---\n([\s\S]*?)---\n/.exec(source)
  const body = /^(\s*)<\/body>$/m.exec(source)
  if (!frontmatter || !body) return null
  return source
    .replace(
      frontmatter[0],
      `---\n${frontmatter[1]}${soundsImport(componentsAlias)}\n---\n`
    )
    .replace(
      body[0],
      `${body[1]}  <SoundEffects client:load />\n${body[1]}</body>`
    )
}

function nativeBody(
  navigator: string,
  options: MountOptions,
  indent: string
): string[] {
  const shell = options.shell
    ? [
        `${indent}<AppShellRoot>`,
        `${indent}  ${navigator}`,
        `${indent}</AppShellRoot>`,
      ]
    : [`${indent}${navigator}`]
  return options.sounds
    ? [
        `${indent}<SoundEffects>`,
        ...shell.map((line) => `  ${line}`),
        `${indent}</SoundEffects>`,
      ]
    : shell
}

function nativeTree(
  navigator: string,
  options: MountOptions & { themeImport?: string }
) {
  return [
    options.themeImport
      ? "    <FabricatorRoot theme={theme}>"
      : "    <FabricatorRoot>",
    ...nativeBody(navigator, options, "      "),
    "    </FabricatorRoot>",
  ]
}

const NATIVE_DEMO = /from ['"]@\/components\/app-tabs['"]/

/** An Expo Router root layout: the template's demo, or `return <Stack />`. */
export function mountNativeRoot(
  source: string,
  options: MountOptions & {
    cssImport: string
    rootImport?: string
    replaceDemo?: boolean
    /** `./fabricator.theme`, for `<FabricatorRoot theme={theme}>`. */
    themeImport?: string
  }
) {
  if (source.includes("<FabricatorRoot")) return source
  const imports = [
    `import "${options.cssImport}"`,
    "",
    ...(options.shell ? [shellImport()] : []),
    ...(options.sounds ? [soundsImport(undefined, options.soundsModule)] : []),
    options.rootImport ?? ROOT_IMPORT,
    ...(options.themeImport
      ? [`import { theme } from "${options.themeImport}"`]
      : []),
  ]
  if (NATIVE_DEMO.test(source) && options.replaceDemo !== false) {
    return [
      `import "${options.cssImport}"`,
      "",
      'import { Slot } from "expo-router"',
      "",
      ...imports.slice(2),
      "",
      "export default function RootLayout() {",
      "  return (",
      ...nativeTree("<Slot />", options),
      "  )",
      "}",
      "",
    ].join("\n")
  }
  const lines = source.split("\n")
  const index = lines.findIndex((line) =>
    /^\s*return <(Stack|Slot|Tabs) \/>;?$/.test(line)
  )
  if (index === -1) return null
  const navigator = /<(Stack|Slot|Tabs) \/>/.exec(lines[index] ?? "")?.[0] ?? ""
  lines.splice(index, 1, "  return (", ...nativeTree(navigator, options), "  )")
  return addImports(lines.join("\n"), imports.filter(Boolean))
}
