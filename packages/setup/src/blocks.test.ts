import { describe, expect, it } from "bun:test"

import { type Auth, getAuthConfirmation, getAuthSetupError } from "./blocks"
import { toCliArgs } from "./cli-args"
import { planSetup } from "./plan"
import {
  DEFAULT_PROJECT_SETUP,
  normalizeProjectSetup,
  type ProjectSetup,
} from "./setup"

const setup = (changes: Partial<ProjectSetup> = {}): ProjectSetup => ({
  ...DEFAULT_PROJECT_SETUP,
  name: "app",
  ...changes,
})
const steps = (changes: Partial<ProjectSetup>) =>
  planSetup(setup(changes)).map(({ id }) => id)

describe("sign-in", () => {
  it("brings the backend it signs in with", () => {
    const { auth, backend } = normalizeProjectSetup(setup({ auth: "convex" }))
    expect({ auth, backend }).toEqual({ auth: "convex", backend: "convex" })
  })

  it("leaves an existing project's backend alone", () => {
    const existing = setup({ project: "existing", auth: "supabase" })
    expect(normalizeProjectSetup(existing)).toMatchObject({
      auth: "supabase",
      backend: "none",
    })
    expect(toCliArgs(existing).join(" ")).toContain("--auth supabase")
  })

  it.each<[string, Partial<ProjectSetup> & { auth: Auth }]>([
    ["another backend", { auth: "convex", backend: "supabase" }],
    ["a backend without sign-in", { auth: "convex", backend: "hono" }],
    ["Astro", { auth: "convex", framework: "astro" }],
    ["a single project", { auth: "convex", project: "new" }],
  ])("is refused with %s, and dropped from the setup", (_name, changes) => {
    expect(getAuthSetupError(setup(changes))).toBeString()
    expect(normalizeProjectSetup(setup(changes)).auth).toBe("none")
  })

  it("goes in before the install, and connects once the apps are mounted", () => {
    const ids = steps({ auth: "convex" })
    expect(ids.indexOf("add-blocks")).toBeGreaterThan(-1)
    expect(ids.indexOf("add-blocks")).toBeLessThan(ids.indexOf("install"))
    expect(ids.indexOf("connect-blocks")).toBeGreaterThan(
      ids.indexOf("install")
    )
    expect(steps({})).not.toContain("add-blocks")
  })

  it("emails what each backend can check", () => {
    expect(getAuthConfirmation("convex")).toBe("link")
    expect(getAuthConfirmation("supabase")).toBe("code")
  })
})

describe("blocks", () => {
  it("keep one order, without repeats", () => {
    const { blocks } = normalizeProjectSetup(
      setup({ blocks: ["mail-01", "finance-01", "mail-01"] })
    )
    expect(blocks).toEqual(["finance-01", "mail-01"])
  })

  it("need an app the CLI writes routes for", () => {
    const blocks: ProjectSetup["blocks"] = ["mail-01"]
    const kept = (changes: Partial<ProjectSetup>) =>
      normalizeProjectSetup(setup({ blocks, ...changes })).blocks
    expect(kept({ framework: "astro" })).toEqual(blocks)
    expect(kept({ project: "existing" })).toEqual(blocks)
    expect(kept({ web: false, mobile: true })).toEqual(blocks)
    expect(kept({ framework: "expo" })).toEqual(blocks)
    expect(kept({ project: "new", framework: "laravel" })).toEqual([])
  })

  it("open once the Expo app has its layout", () => {
    const ids = steps({ framework: "expo", blocks: ["mail-01"] })
    expect(ids).toContain("add-blocks")
    expect(ids.indexOf("connect-blocks")).toBeGreaterThan(ids.indexOf("mount"))
  })
})
