import { describe, expect, it } from "vitest"

import {
  getAppBackendEnv,
  getBackendDashboardUrl,
  getBackendPorts,
  getPublicEnvPrefix,
} from "./backend"
import { toCliArgs } from "./cli-args"
import { getNextSteps, getPrerequisites, planSetup } from "./plan"
import {
  DEFAULT_PROJECT_SETUP,
  getBackendSetupError,
  normalizeProjectSetup,
  type ProjectSetup,
} from "./setup"
import { getProjectTree, type ProjectTreeNode } from "./tree"

const setup = (changes: Partial<ProjectSetup> = {}): ProjectSetup => ({
  ...DEFAULT_PROJECT_SETUP,
  ...changes,
})

function paths(node: ProjectTreeNode): string[] {
  return [node.id, ...(node.children ?? []).flatMap(paths)]
}

describe("a backend's project", () => {
  it("is always a monorepo", () => {
    expect(
      normalizeProjectSetup(setup({ project: "new", backend: "convex" }))
    ).toMatchObject({ project: "monorepo", web: true, backend: "convex" })
  })

  it("keeps a lone Expo app in apps/mobile beside the backend", () => {
    expect(
      normalizeProjectSetup(
        setup({ project: "new", framework: "expo", backend: "hono" })
      )
    ).toMatchObject({
      project: "monorepo",
      web: false,
      mobile: true,
      backend: "hono",
    })
  })

  it("has none for Laravel or an existing project", () => {
    expect(
      normalizeProjectSetup(
        setup({ project: "new", framework: "laravel", backend: "supabase" })
      )
    ).toMatchObject({ project: "new", backend: "none" })
    expect(
      normalizeProjectSetup(setup({ project: "existing", backend: "convex" }))
        .backend
    ).toBe("none")
  })

  it("explains the combinations the CLI refuses", () => {
    expect(
      getBackendSetupError({
        project: "new",
        framework: "next",
        backend: "supabase",
      })
    ).toMatch(/--no-monorepo/)
    expect(
      getBackendSetupError({
        project: "new",
        framework: "laravel",
        backend: "convex",
      })
    ).toMatch(/Laravel/)
    expect(
      getBackendSetupError({
        project: "monorepo",
        framework: "next",
        backend: "hono",
      })
    ).toBeNull()
  })
})

describe("the command and the page", () => {
  it("names the backend, and never --no-monorepo with it", () => {
    const args = toCliArgs(
      setup({ project: "new", name: "acme", backend: "supabase" })
    )
    expect(args).toContain("--backend")
    expect(args).toContain("supabase")
    expect(args).not.toContain("--no-monorepo")
  })

  it("adds the backend's steps around the apps' wiring", () => {
    const ids = planSetup(setup({ backend: "convex" })).map(({ id }) => id)
    expect(ids.indexOf("scaffold-backend")).toBeLessThan(
      ids.indexOf("configure-workspace")
    )
    expect(ids.indexOf("wire-backend")).toBeGreaterThan(ids.indexOf("mount"))
    expect(planSetup(DEFAULT_PROJECT_SETUP).map(({ id }) => id)).not.toContain(
      "scaffold-backend"
    )
  })

  it("asks for Docker for Convex and Supabase only", () => {
    expect(
      getPrerequisites(setup({ backend: "supabase" })).map(({ id }) => id)
    ).toContain("docker")
    expect(
      getPrerequisites(setup({ backend: "hono" })).map(({ id }) => id)
    ).not.toContain("docker")
  })

  it("starts the backend with the web app, and links its dashboard", () => {
    const steps = getNextSteps(
      setup({ name: "acme", backend: "convex" }),
      "bun"
    )
    expect(steps).toContainEqual({
      label: "Start the backend and the web app",
      code: "bun dev",
    })
    expect(steps.map(({ code }) => code)).toContain(
      getBackendDashboardUrl("convex", "acme")
    )
  })

  it("starts the backend alone when there's no web app", () => {
    const steps = getNextSteps(
      setup({ framework: "expo", project: "new", backend: "hono" }),
      "npm"
    )
    expect(steps).toContainEqual({
      label: "Start the backend",
      code: "npm run dev:backend",
    })
  })

  it("shows packages/backend and each app's client in the tree", () => {
    const tree = paths(
      getProjectTree(setup({ name: "acme", mobile: true, backend: "hono" }))
    )
    expect(tree).toContain("acme/packages/backend/src/client.ts")
    expect(tree).toContain("acme/apps/web/lib/backend.ts")
    expect(tree).toContain("acme/apps/web/components/backend-status.tsx")
    expect(tree).toContain("acme/apps/mobile/src/lib/backend.ts")
  })

  it("shows packages/backend in a mobile-only monorepo", () => {
    const tree = paths(
      getProjectTree(
        setup({ name: "acme", framework: "expo", backend: "supabase" })
      )
    )
    expect(tree).toContain("acme/packages/backend/supabase/config.jsonc")
  })
})

describe("getBackendPorts", () => {
  it("gives a project the same ports every time", () => {
    expect(getBackendPorts("acme")).toEqual(getBackendPorts("acme"))
  })

  it("keeps every block clear of the apps' ports and of each other", () => {
    const names = Array.from({ length: 200 }, (_, index) => `app-${index}`)
    for (const name of names) {
      const ports = Object.values(getBackendPorts(name))
      expect(new Set(ports).size).toBe(ports.length)
      for (const port of ports) {
        expect(port).toBeGreaterThanOrEqual(21_000)
        expect(port).toBeLessThan(25_000)
      }
    }
  })

  it("spreads projects across blocks", () => {
    const blocks = new Set(
      ["acme", "todo", "shop", "blog", "crm"].map(
        (name) => getBackendPorts(name).api
      )
    )
    expect(blocks.size).toBeGreaterThan(1)
  })
})

describe("getAppBackendEnv", () => {
  it("uses each framework's public prefix", () => {
    expect(getPublicEnvPrefix("next")).toBe("NEXT_PUBLIC_")
    expect(getPublicEnvPrefix("astro")).toBe("PUBLIC_")
    expect(getPublicEnvPrefix("expo")).toBe("EXPO_PUBLIC_")
    expect(getPublicEnvPrefix("react-router")).toBe("VITE_")
  })

  it("gives Supabase's apps a key as well as the URL", () => {
    const env = getAppBackendEnv("supabase", "acme", "vite")
    expect(Object.keys(env)).toEqual(["VITE_BACKEND_URL", "VITE_BACKEND_KEY"])
    expect(env.VITE_BACKEND_URL).toBe(
      `http://127.0.0.1:${getBackendPorts("acme").supabaseApi}`
    )
  })
})
