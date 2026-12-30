// Opens a page of the app's own at a route, in each framework's way: a thin file
// that renders it, and the generated App Shell stepping aside, since blocks
// bring their own frame.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import type { Framework } from "@fabricator-ui/setup"

import { addRoutesToConfig, PLACEHOLDER_PAGE_NOTE } from "../mount/pages"
import { insertAfterImports } from "../mount/root"
import { relativeImport } from "./block-files"

/**
 * A page: where it opens, and the file that draws it, with its default export
 * or, in Expo, with the component named after the file.
 */
export type BlockPage = { route: string; file: string }

const toPosix = (file: string) => file.split(path.sep).join("/")

function read(file: string) {
  return existsSync(file) ? readFileSync(file, "utf8") : undefined
}

function write(file: string, content: string) {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, content)
}

/** The App Shell's sample pages make way; a page of the app's own stays. */
function canWrite(file: string, content: string) {
  const current = read(file)
  return (
    current === undefined ||
    current === content ||
    current.includes(PLACEHOLDER_PAGE_NOTE)
  )
}

function renderPage(from: string, page: BlockPage) {
  return `import Page from "${relativeImport(from, page.file)}"\n`
}

/** `blocks/calendar-app-01/calendar-app-01.tsx` → `CalendarApp01`. */
function getScreenName(file: string) {
  return path.posix
    .basename(file, ".tsx")
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("")
}

/** The props a block's screen takes, as its source declares them. */
function getScreenProps(source: string, name: string) {
  const [signature = ""] =
    new RegExp(`^export function ${name}\\([\\s\\S]*?\\) \\{$`, "m").exec(
      source
    ) ?? []
  const type = /\(props: (\w+)\)/.exec(signature)?.[1]
  const [declaration = signature] = type
    ? (new RegExp(`type ${type} = \\{[\\s\\S]*?^\\}`, "m").exec(source) ?? [])
    : []
  return [...declaration.matchAll(/^\s+(\w+)\?: /gm)].map(([, prop]) => prop)
}

/** A native block is one screen, which says where it leads. The route does it. */
function renderScreen(from: string, page: BlockPage, source: string) {
  const name = getScreenName(page.file)
  const props = getScreenProps(source, name)
  const hasBack = props.includes("onBack")
  const hasLinks = props.includes("onNavigate")
  const imports = `import { ${name} } from "${relativeImport(from, page.file)}"\n`
  if (!hasBack && !hasLinks) {
    return `${imports}\nexport default function Page() {\n  return <${name} />\n}\n`
  }
  return `import { router } from "expo-router"

${imports}${
    hasLinks
      ? `
// Expo Router types its routes; the block's links are plain paths.
const push = router.push as (href: string) => void
`
      : ""
  }${
    hasBack
      ? `
function goBack() {
  if (router.canGoBack()) router.back()
  else router.replace("/")
}
`
      : ""
  }
export default function Page() {
  return <${name}${hasBack ? " onBack={goBack}" : ""}${hasLinks ? " onNavigate={push}" : ""} />
}
`
}

type RouteFile = { file: string; content: string; replaces?: string }

function getRouteFile(
  appDir: string,
  framework: Framework,
  page: BlockPage
): RouteFile | undefined {
  const name = page.route.slice(1)
  if (framework === "next") {
    const root = existsSync(path.join(appDir, "src/app")) ? "src/app" : "app"
    const file = `${root}/${name}/page.tsx`
    return {
      file,
      content: `${renderPage(file, page)}\nexport default Page\n`,
    }
  }
  if (framework === "start") {
    // `settings.tsx` would be the layout of settings/members.
    const file = `src/routes/${name}/index.tsx`
    return {
      file,
      replaces: `src/routes/${name}.tsx`,
      content: `import { createFileRoute } from "@tanstack/react-router"\n\n${renderPage(file, page)}\nexport const Route = createFileRoute("${page.route}/")({ component: Page })\n`,
    }
  }
  if (framework === "react-router") {
    const file = `app/routes/${name.replaceAll("/", ".")}.tsx`
    return {
      file,
      content: `${renderPage(file, page)}\nexport default Page\n`,
    }
  }
  if (framework === "expo") {
    const root = existsSync(path.join(appDir, "src/app")) ? "src/app" : "app"
    const file = `${root}/${name}.tsx`
    const source = read(path.join(appDir, page.file)) ?? ""
    return { file, content: renderScreen(file, page, source) }
  }
  if (framework === "astro") {
    const file = `src/pages/${name}.astro`
    const layout = "src/layouts/main.astro"
    const hasLayout = existsSync(path.join(appDir, layout))
    const up = path.posix.relative(path.posix.dirname(file), layout)
    return {
      file,
      content: hasLayout
        ? `---\nimport Layout from "${up}"\n${renderPage(file, page)}---\n\n<Layout>\n  <Page client:only="react" />\n</Layout>\n`
        : `---\n${renderPage(file, page)}---\n\n<Page client:only="react" />\n`,
    }
  }
  return undefined
}

/** Writes the routes. Returns what's left for a person. */
export function writeBlockRoutes(
  appDir: string,
  framework: Framework | undefined,
  pages: BlockPage[]
): string[] {
  if (pages.length === 0) return []
  if (framework === "vite") return writeVitePages(appDir, pages)
  const notes: string[] = []
  const written: BlockPage[] = []
  for (const page of pages) {
    const route = framework && getRouteFile(appDir, framework, page)
    if (!route) {
      notes.push(`Render ${page.file} at ${page.route} in your router.`)
      continue
    }
    const target = path.join(appDir, route.file)
    const replaced = route.replaces && path.join(appDir, route.replaces)
    if (
      !canWrite(target, route.content) ||
      (replaced && !canWrite(replaced, ""))
    ) {
      notes.push(
        `${page.route} already has a page. Render ${page.file} wherever you want it.`
      )
      continue
    }
    if (replaced) rmSync(replaced, { force: true })
    write(target, route.content)
    written.push(page)
  }
  if (framework === "react-router") {
    notes.push(...addToRouteConfig(appDir, written))
  }
  return [
    ...notes,
    ...stepAside(
      appDir,
      written.map(({ route }) => route)
    ),
  ]
}

function addToRouteConfig(appDir: string, pages: BlockPage[]) {
  const file = path.join(appDir, "app/routes.ts")
  const source = read(file)
  const missing = pages
    .map(({ route }) => ({
      path: route.slice(1),
      file: `routes/${route.slice(1).replaceAll("/", ".")}.tsx`,
    }))
    .filter((entry) => !source?.includes(`"${entry.path}"`))
  if (missing.length === 0) return []
  const next = source && addRoutesToConfig(source, missing)
  if (!next) {
    return [
      `Add ${missing.map((entry) => `app/${entry.file}`).join(", ")} to app/routes.ts.`,
    ]
  }
  writeFileSync(file, next)
  return []
}

const PAGES_ENTRY = /^ {2}"(\/[^"]+)": lazy\(\(\) => import\("([^"]+)"\)\),$/gm

/** src/pages.tsx: Vite's template has no router, so the path picks the page. */
export function buildVitePages(pages: { route: string; module: string }[]) {
  const entries = pages
    .map(
      ({ route, module }) => `  "${route}": lazy(() => import("${module}")),`
    )
    .join("\n")
  return `import {
  type ComponentType,
  lazy,
  type ReactNode,
  Suspense,
  useSyncExternalStore,
} from "react"

// The pages with a frame of their own, by path. Use your router instead once you
// have one.
const PAGES: Record<string, ComponentType> = {
${entries}
}

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange)
  return () => window.removeEventListener("popstate", onChange)
}

/** The page at this address, or the app. */
export function Pages({ children }: { children: ReactNode }) {
  const pathname = useSyncExternalStore(
    subscribe,
    () => window.location.pathname
  )
  const Page = PAGES[pathname.replace(/(.)\\/$/, "$1")]
  return Page ? (
    <Suspense>
      <Page />
    </Suspense>
  ) : (
    children
  )
}
`
}

/** `<Pages>` around the App Shell, or around the app without one. */
export function mountVitePages(source: string) {
  if (source.includes("<Pages>")) return source
  const element =
    /^( *)<AppShellRoot>\n[\s\S]*?^\1<\/AppShellRoot>$/m.exec(source) ??
    /^( *)<App \/>$/m.exec(source)
  if (!element) return null
  const indent = element[1] ?? ""
  const inner = element[0].replace(/^/gm, "  ")
  const wrapped = source.replace(
    element[0],
    () => `${indent}<Pages>\n${inner}\n${indent}</Pages>`
  )
  return insertAfterImports(wrapped, 'import { Pages } from "./pages"')
}

function writeVitePages(appDir: string, pages: BlockPage[]) {
  const file = "src/pages.tsx"
  const target = path.join(appDir, file)
  const current = read(target)
  const existing = [...(current ?? "").matchAll(PAGES_ENTRY)].map(
    ([, route = "", module = ""]) => ({ route, module })
  )
  if (current && existing.length === 0) {
    return pages.map(
      (page) => `Render ${page.file} at ${page.route} in your router.`
    )
  }
  const added = pages
    .filter(({ route }) => !existing.some((entry) => entry.route === route))
    .map((page) => ({
      route: page.route,
      module: relativeImport(file, page.file),
    }))
  write(target, buildVitePages([...existing, ...added]))
  const entry = path.join(appDir, "src/main.tsx")
  const source = read(entry)
  const next = source && mountVitePages(source)
  if (!next) {
    return [
      `Wrap your app in <Pages> from ${file}, in the file that renders it.`,
    ]
  }
  writeFileSync(entry, next)
  return []
}

const FRAMELESS = /^const OWN_FRAME = \[([^\]]*)\]$/m

/** The shell's root, stepping aside for pages that bring their own frame. */
export function withFramelessRoutes(source: string, routes: string[]) {
  const existing = FRAMELESS.exec(source)
  if (existing) {
    const listed = [...(existing[1] ?? "").matchAll(/"([^"]+)"/g)].map(
      ([, route = ""]) => route
    )
    const all = [...new Set([...listed, ...routes])]
    return source.replace(existing[0], buildFrameless(all))
  }
  const start = /^ {2}return \(\n {4}<AppShellLayout$/m.exec(source)
  const component = /^export function AppShellRoot/m.exec(source)
  if (!start || !component) return null
  const bypass = "  if (OWN_FRAME.includes(pathname)) return children\n\n"
  return [
    source.slice(0, component.index),
    `// These pages bring their own frame.\n${buildFrameless(routes)}\n\n`,
    source.slice(component.index, start.index),
    bypass,
    source.slice(start.index),
  ].join("")
}

function buildFrameless(routes: string[]) {
  return `const OWN_FRAME = [\n${routes.map((route) => `  "${route}",`).join("\n")}\n]`
}

/** The generated App Shell every page is in, when the app has one. */
export function findShellRoot(appDir: string) {
  return [
    "components/app-shell-root.tsx",
    "src/components/app-shell-root.tsx",
    "app/components/app-shell-root.tsx",
  ].find((candidate) => existsSync(path.join(appDir, candidate)))
}

/** The routes of a block's own pages in a Next.js app, which `add` wrote. */
export function getWrittenRoutes(appDir: string, targets: string[]) {
  return targets.flatMap((target) => {
    const route = /^app\/(.+)\/page\.tsx$/.exec(target)?.[1]
    // One the person kept is still the sample page, which wants its shell.
    const page =
      read(path.join(appDir, target)) ?? read(path.join(appDir, "src", target))
    return route && page && !page.includes(PLACEHOLDER_PAGE_NOTE)
      ? [`/${route}`]
      : []
  })
}

export function stepAside(appDir: string, routes: string[]) {
  if (routes.length === 0) return []
  const relative = findShellRoot(appDir)
  if (!relative) return []
  const file = path.join(appDir, relative)
  const next = withFramelessRoutes(readFileSync(file, "utf8"), routes)
  if (!next) {
    return [
      `Render ${routes.join(", ")} without the App Shell: return children for them in ${toPosix(relative)}.`,
    ]
  }
  writeFileSync(file, next)
  return []
}
