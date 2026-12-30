import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { PLACEHOLDER_PAGE_NOTE } from "../mount/pages"
import {
  type BlockImports,
  type BlockItem,
  getBlockUrl,
  getSourceImports,
  toBlockFiles,
} from "./block-files"
import {
  mountVitePages,
  withFramelessRoutes,
  writeBlockRoutes,
} from "./block-routes"
import { getMissingDependencies, getPackageIcons } from "./install-blocks"

let dir: string
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "fab-blocks-"))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

function put(file: string, content: string) {
  const target = path.join(dir, file)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, content)
}
const get = (file: string) => readFileSync(path.join(dir, file), "utf8")

const ITEM: BlockItem = {
  name: "demo-01",
  type: "registry:block",
  registryDependencies: ["@fabricator/button"],
  files: [
    {
      path: "registry/base-fabricator/blocks/demo-01/page.tsx",
      target: "app/demo/page.tsx",
      content: `import * as React from "react"

import { Button } from "@/registry/base-fabricator/ui/button"
import { Row } from "@/registry/base-fabricator/blocks/demo-01/components/row"

export default function Page() {
  return <Row><Button /></Row>
}
`,
    },
    {
      path: "registry/base-fabricator/blocks/demo-01/components/row.tsx",
      content: `import * as React from "react"\n\nexport const Row = React.Fragment\n`,
    },
  ],
}

describe("toBlockFiles", () => {
  const files = (imports: BlockImports) =>
    Object.fromEntries(
      toBlockFiles(ITEM, imports).map(({ path: name, content }) => [
        name,
        content,
      ])
    )

  it("imports components from the package, and its own files by path", () => {
    const written = files({ kind: "package", packageName: "@fab-js/react" })
    expect(written["page.tsx"]).toContain('from "@fab-js/react/button"')
    expect(written["page.tsx"]).toContain('from "./components/row"')
    expect(written["page.tsx"]).not.toContain("@/registry")
  })

  it("imports through a copy-in app's aliases", () => {
    const written = files({
      kind: "source",
      iconLibrary: "lucide",
      aliases: {
        ui: "@workspace/ui/components",
        components: "@/components",
        hooks: "@/hooks",
        lib: "@/lib",
      },
    })
    expect(written["page.tsx"]).toContain(
      'from "@workspace/ui/components/button"'
    )
  })

  it("drops the React import a file doesn't use", () => {
    const written = files({ kind: "package", packageName: "@fab-js/react" })
    expect(written["page.tsx"]).not.toContain("import * as React")
    expect(written["components/row.tsx"]).toContain("import * as React")
  })
})

describe("writeBlockRoutes", () => {
  const page = {
    route: "/settings/members",
    file: "blocks/members-01/page.tsx",
  }

  it("writes a page for each framework", () => {
    expect(writeBlockRoutes(dir, "next", [page])).toEqual([])
    expect(get("app/settings/members/page.tsx")).toContain(
      'from "../../../blocks/members-01/page"'
    )
    expect(
      writeBlockRoutes(dir, "start", [
        { ...page, file: "src/blocks/members-01/page.tsx" },
      ])
    ).toEqual([])
    expect(get("src/routes/settings/members/index.tsx")).toContain(
      'createFileRoute("/settings/members/")'
    )
  })

  it("takes a sample page's place, and leaves a page of the app's own", () => {
    put("app/settings/page.tsx", `<p>${PLACEHOLDER_PAGE_NOTE}</p>`)
    put("app/dashboard/page.tsx", "mine")
    const notes = writeBlockRoutes(dir, "next", [
      { route: "/settings", file: "blocks/settings-01/page.tsx" },
      { route: "/dashboard", file: "blocks/finance-01/page.tsx" },
    ])
    expect(get("app/settings/page.tsx")).toContain("blocks/settings-01/page")
    expect(get("app/dashboard/page.tsx")).toBe("mine")
    expect(notes).toEqual([
      "/dashboard already has a page. Render blocks/finance-01/page.tsx wherever you want it.",
    ])
  })

  it("adds to a Vite app's pages, once each", () => {
    put("src/main.tsx", 'import App from "./app"\n\nrender(\n  <App />\n)\n')
    const mail = { route: "/mail", file: "src/blocks/mail-01/page.tsx" }
    const tasks = { route: "/tasks", file: "src/blocks/copilot-01/page.tsx" }
    expect(writeBlockRoutes(dir, "vite", [mail])).toEqual([])
    expect(writeBlockRoutes(dir, "vite", [mail, tasks])).toEqual([])
    expect(get("src/pages.tsx").match(/lazy\(\(\) =>/g)).toHaveLength(2)
    expect(get("src/main.tsx").match(/<Pages>/g)).toHaveLength(1)
  })

  it("draws a native block's screen in Expo, and takes its links", () => {
    const pages = ["/settings", "/calendar", "/sketch"].map((route, index) => {
      const name = ["settings-01", "calendar-app-01", "sketch-01"][index]
      return { route, file: `src/blocks/${name}/${name}.tsx` }
    })
    put("src/app/index.tsx", "home")
    put(
      "src/blocks/settings-01/settings-01.tsx",
      `type Settings01Props = {
  onNavigate?: (href: string) => void
  onSignOut?: () => void
}

function Row({
  onBack,
}: {
  onBack?: () => void
}) {
  return null
}

export function Settings01(props: Settings01Props) {
  return null
}
`
    )
    put(
      "src/blocks/calendar-app-01/calendar-app-01.tsx",
      "export function CalendarApp01() {\n  return null\n}\n"
    )
    put(
      "src/blocks/sketch-01/sketch-01.tsx",
      `export function Sketch01({
  onBack,
}: {
  /** Leaves the sketch. */
  onBack?: () => void
}) {
  return null
}
`
    )
    expect(writeBlockRoutes(dir, "expo", pages)).toEqual([])
    const settings = get("src/app/settings.tsx")
    expect(settings).toContain(
      'import { Settings01 } from "../blocks/settings-01/settings-01"'
    )
    expect(settings).toContain("<Settings01 onNavigate={push} />")
    expect(settings).not.toContain("goBack")
    expect(get("src/app/calendar.tsx")).toContain("<CalendarApp01 />")
    expect(get("src/app/calendar.tsx")).not.toContain("expo-router")
    expect(get("src/app/sketch.tsx")).toContain("<Sketch01 onBack={goBack} />")
  })

  it("says so where it knows no router", () => {
    expect(writeBlockRoutes(dir, "laravel", [page])).toEqual([
      "Render blocks/members-01/page.tsx at /settings/members in your router.",
    ])
  })
})

describe("mountVitePages", () => {
  it("refuses an entry it doesn't know", () => {
    expect(mountVitePages("createRouter()\n")).toBeNull()
  })
})

describe("withFramelessRoutes", () => {
  const ROOT = `export function AppShellRoot({ children }) {
  const pathname = usePathname()

  return (
    <AppShellLayout
      pathname={pathname}
    >
      {children}
    </AppShellLayout>
  )
}
`
  it("steps aside for the routes, and adds to them later", () => {
    const first = withFramelessRoutes(ROOT, ["/auth"]) ?? ""
    expect(first).toContain("if (OWN_FRAME.includes(pathname)) return children")
    const second = withFramelessRoutes(first, ["/mail", "/auth"]) ?? ""
    expect(second).toContain('const OWN_FRAME = [\n  "/auth",\n  "/mail",\n]')
    expect(second.match(/OWN_FRAME\.includes/g)).toHaveLength(1)
  })

  it("refuses a shell it doesn't know", () => {
    expect(withFramelessRoutes("export default null\n", ["/auth"])).toBeNull()
  })
})

describe("getMissingDependencies", () => {
  it("adds what the sources import and the app lacks", () => {
    put("package.json", JSON.stringify({ dependencies: { react: "19.0.0" } }))
    const missing = getMissingDependencies(dir, [
      'import * as React from "react"\nimport { x } from "input-otp"\nimport y from "./y"\nimport z from "@/lib/z"',
    ])
    expect(Object.keys(missing)).toEqual(["input-otp"])
    expect(missing["input-otp"]).not.toBe("latest")
  })

  it("asks npm for the native modules this repo publishes, at this release", () => {
    put(
      "package.json",
      JSON.stringify({ dependencies: { "react-native": "0.88.2" } })
    )
    const missing = getMissingDependencies(dir, [
      'import { Editor } from "@fab-js/react-native/editor"',
    ])
    expect(missing["@fabricator-ui/editor-native"]).toMatch(/^\d+\.\d+\.\d+/)
    expect(Object.values(missing).join()).not.toContain("workspace:")
  })
})

describe("a block's icons", () => {
  const url = (iconLibrary: string, isNative = false) =>
    getBlockUrl("https://x.dev", "mail-01", { iconLibrary, isNative }).split(
      "/mail-01.json"
    )[1]

  it("come from the copy the project reads", () => {
    expect(url("fabricator")).toBe("?icons=fabricator")
    expect(url("fabricator-themed")).toBe("?icons=fabricator-themed")
    expect(url("tabler")).toBe("")
    expect(url("fabricator", true)).toBe("")
    expect(url("fabricator-themed", true)).toBe("?icons=fabricator-themed")
  })

  it("are the ones its components.json asks for", () => {
    const imports = (icons: string) =>
      getSourceImports({
        registries: {
          "@fabricator": {
            url: "https://x.dev/{name}.json",
            params: { icons },
          },
        },
      })
    expect(imports("fabricator")).toMatchObject({ iconLibrary: "fabricator" })
    expect(imports("fabricator-themed")).toMatchObject({
      iconLibrary: "fabricator-themed",
    })
  })

  it("follow the theme in a package app, unless its icons are too old to", () => {
    const appDir = mkdtempSync(path.join(tmpdir(), "fabricator-icons-"))
    const install = (exports: Record<string, string>) => {
      const directory = path.join(appDir, "node_modules/@fab-js/icons")
      mkdirSync(directory, { recursive: true })
      writeFileSync(
        path.join(directory, "package.json"),
        JSON.stringify({ name: "@fab-js/icons", exports })
      )
    }
    writeFileSync(
      path.join(appDir, "package.json"),
      JSON.stringify({ dependencies: { "@fab-js/react": "0.13.1" } })
    )
    expect(getPackageIcons(appDir)).toBe("fabricator-themed")
    const manifest = { "./package.json": "./package.json" }
    install(manifest)
    expect(getPackageIcons(appDir)).toBe("fabricator")
    install({ ...manifest, "./themed": "./themed.js" })
    expect(getPackageIcons(appDir)).toBe("fabricator-themed")
    rmSync(appDir, { recursive: true, force: true })
  })
})
