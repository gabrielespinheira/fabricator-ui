import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  insertAccountStatus,
  mountAccountMenu,
  mountAuthRoot,
} from "../mount/auth"
import { toProjectAuthBlock } from "./auth-app"
import {
  findAuthBackend,
  withAuthApp,
  withSupabaseAuth,
  withUsersTable,
  writeAuthBackend,
} from "./auth-backend"
import { keepSources } from "./block-steps"
import { getTemplatesRoot } from "./templates"

let dir: string
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "fab-auth-"))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

function put(file: string, content: string) {
  const target = path.join(dir, file)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, content)
}
const get = (file: string) => readFileSync(path.join(dir, file), "utf8")
const OPTIONS = { appName: "Acme", siteUrl: "http://localhost:3000" }

describe("findAuthBackend", () => {
  it("finds the one a project uses, and asks when it can't tell", () => {
    put("package.json", "{}")
    expect(() => findAuthBackend(dir)).toThrow("no Convex or Supabase yet")
    put("convex/schema.ts", "")
    expect(findAuthBackend(dir)).toMatchObject({ provider: "convex", dir })
    put("supabase/config.toml", "")
    expect(() => findAuthBackend(dir)).toThrow("Convex and Supabase")
    expect(findAuthBackend(dir, "supabase").provider).toBe("supabase")
  })
})

describe("writeAuthBackend with Convex", () => {
  const backend = () => findAuthBackend(dir, "convex")

  it("joins an app's own schema and components", () => {
    put("package.json", JSON.stringify({ dependencies: { convex: "1.40.0" } }))
    put(
      "convex/schema.ts",
      'import { defineSchema, defineTable } from "convex/server"\n\nexport default defineSchema({\n  tasks: defineTable({}),\n})\n'
    )
    expect(writeAuthBackend(backend(), OPTIONS)).toEqual([])
    expect(get("convex/schema.ts")).toContain("users: defineTable(")
    expect(get("convex/schema.ts")).toContain("tasks: defineTable(")
    expect(get("convex/auth.ts")).toContain("Acme <onboarding@resend.dev>")
    expect(existsSync(path.join(dir, "convex/_generated"))).toBe(false)
    expect(JSON.parse(get("package.json")).dependencies.convex).toBe("1.40.0")
  })

  it("changes nothing the second time", () => {
    put("package.json", "{}")
    put("convex/schema.ts", "export default defineSchema({})\n")
    writeAuthBackend(backend(), OPTIONS)
    const schema = get("convex/schema.ts")
    expect(writeAuthBackend(backend(), OPTIONS)).toEqual([])
    expect(get("convex/schema.ts")).toBe(schema)
  })

  it("stops at a sign-in the project already has", () => {
    put("package.json", "{}")
    put("convex/auth.ts", "export const { auth } = convexAuth({})")
    expect(() => writeAuthBackend(backend(), OPTIONS)).toThrow(
      "has its own sign-in"
    )
    expect(get("convex/auth.ts")).toBe("export const { auth } = convexAuth({})")
    expect(existsSync(path.join(dir, "convex/account.ts"))).toBe(false)
  })
})

describe("the backend's files", () => {
  it("keeps a users table and an app config it doesn't know", () => {
    expect(withUsersTable("defineSchema({ users: x })")).toBeNull()
    expect(withAuthApp("export default defineApp()")).toBeNull()
  })

  it("adds the components to an app's own config", () => {
    const next = withAuthApp(
      'import { defineApp } from "convex/server"\nimport resend from "@convex-dev/resend/convex.config.js"\n\nconst app = defineApp()\napp.use(resend)\n\nexport default app\n'
    )
    expect(next).toContain("app.use(authPassword)")
    expect(next?.match(/app\.use\(resend\)/g)).toHaveLength(1)
    expect(next).toContain('import { v } from "convex/values"')
  })

  it("turns on Supabase's codes in the config `create` writes", () => {
    const config = readFileSync(
      path.join(getTemplatesRoot(), "backend-supabase/supabase/config.jsonc"),
      "utf8"
    )
    const next = withSupabaseAuth(config, "http://localhost:3000") ?? ""
    expect(next).toContain('"enable_confirmations": true')
    expect(withSupabaseAuth(next, "http://localhost:3000")).toBeNull()
  })
})

describe("keepSources", () => {
  it("puts back code that was there, and keeps what is new", () => {
    put("src/lib/utils.ts", "mine")
    const restore = keepSources([dir, undefined])
    put("src/lib/utils.ts", "theirs")
    put("src/lib/new.ts", "new")
    restore()
    expect(get("src/lib/utils.ts")).toBe("mine")
    expect(get("src/lib/new.ts")).toBe("new")
  })
})

describe("the app's files", () => {
  it("wraps the app in the session once", () => {
    const layout =
      'import "./globals.css"\n\nexport default ({ children }) => (\n  <Root>\n    <AppShellRoot>{children}</AppShellRoot>\n  </Root>\n)\n'
    const next = mountAuthRoot(layout, "../components/auth-root") ?? ""
    expect(next).toContain(
      "    <AuthRoot>\n      <AppShellRoot>{children}</AppShellRoot>\n    </AuthRoot>"
    )
    expect(mountAuthRoot(next, "../components/auth-root")).toBe(next)
    expect(mountAuthRoot("export {}\n", "x")).toBeNull()
  })

  const SHELL = `import { UserMenu } from "@fab-js/react/user-menu"

const user = { name: "Gabs Fabricator", email: "gabs@fabricator.dev" }

function UserMenuItems() {
  return (
    <DropdownMenuItem>Sign out</DropdownMenuItem>
  )
}

export function AppShellLayout({
  pathname,
}: {
  pathname: string
}) {
  return <UserMenu user={user}><UserMenuItems /></UserMenu>
}
`
  it("shows the account in the App Shell's user menu", () => {
    const next = mountAccountMenu(SHELL, "../lib/account-menu", false) ?? ""
    expect(next).not.toContain("Gabs Fabricator")
    expect(next).toContain("<DropdownMenuItem onClick={signOut}>Sign out<")
    expect(next).toContain(
      "}) {\n  const { user } = useAccountMenu()\n  return <UserMenu"
    )
    expect(mountAccountMenu(next, "../lib/account-menu", false)).toBe(next)
  })

  it("leaves a shell someone edited, and uses the home page", () => {
    const edited = SHELL.replace(/const user = .*\n/, "const user = useMe()\n")
    expect(mountAccountMenu(edited, "x", false)).toBeNull()
    expect(
      insertAccountStatus("<main>\n  <BackendStatus />\n</main>\n", "x")
    ).toContain("  <BackendStatus />\n  <AccountStatus />")
  })

  it("puts the project's name on the sign-in pages, without the samples", () => {
    expect(
      toProjectAuthBlock({ path: "page.tsx", content: "" }, "Orbit")
    ).toBeUndefined()
    expect(
      toProjectAuthBlock(
        { path: "a.tsx", content: 'title: "Sign in to Acme"' },
        "Orbit"
      )
    ).toBe('title: "Sign in to Orbit"')
  })
})
