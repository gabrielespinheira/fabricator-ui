import { describe, expect, it } from "vitest"

import {
  detectSkillSets,
  getSkillSets,
  getStackSkills,
  SKILL_SETS,
} from "./agent-skills"
import { DEFAULT_PROJECT_SETUP, type ProjectSetup } from "./setup"

const setup = (changes: Partial<ProjectSetup> = {}): ProjectSetup => ({
  ...DEFAULT_PROJECT_SETUP,
  ...changes,
})

const ids = (changes: Partial<ProjectSetup>) =>
  getSkillSets(setup(changes)).map(({ id }) => id)

describe("the stack's skills", () => {
  it("names every skill once, so no two share a folder", () => {
    const names = getStackSkills(SKILL_SETS).map(({ name }) => name)
    expect(new Set(names).size).toBe(names.length)
  })

  it("gives every React web app Vercel's best practices", () => {
    expect(ids({})).toEqual(["react"])
    for (const framework of ["vite", "astro"] as const) {
      expect(ids({ framework })).toContain("react")
    }
    expect(ids({ framework: "react-router" })).toContain("react-router")
    expect(ids({ framework: "start" })).toContain("tanstack-start")
  })

  it("adds Expo's for a mobile app, and none for Tauri or Electron", () => {
    expect(ids({ web: false, mobile: true })).toEqual(["expo"])
    expect(
      ids({ framework: "vite", mobile: true, mobileRuntime: "tauri" })
    ).not.toContain("expo")
    expect(ids({ desktop: "electron" })).toEqual(["react"])
  })

  it("follows the backend and the task runner", () => {
    expect(ids({ backend: "convex" })).toContain("convex")
    expect(ids({ backend: "supabase" })).toContain("supabase")
    expect(ids({ backend: "hono" })).toContain("hono")
    expect(ids({ runner: "turborepo" })).toContain("turborepo")
    expect(ids({ runner: "vite-plus" })).not.toContain("turborepo")
    expect(ids({ project: "new", runner: "turborepo" })).toEqual(["react"])
  })

  it("leaves an existing project's to what the CLI finds in it", () => {
    expect(ids({ project: "existing" })).toEqual([])
  })
})

describe("detectSkillSets", () => {
  const detect = (...manifests: Record<string, string>[]) =>
    detectSkillSets(manifests.map((dependencies) => ({ dependencies }))).map(
      ({ id }) => id
    )

  it("finds the stack in a workspace's package.json files", () => {
    expect(
      detect(
        { turbo: "2" },
        { next: "16", "react-dom": "19" },
        { expo: "58", "react-dom": "19", "react-native": "0.84" },
        { convex: "1" }
      )
    ).toEqual(["react", "expo", "convex", "turborepo"])
  })

  it("doesn't take an Expo app's react-dom for a web app", () => {
    expect(
      detect({ expo: "58", "react-dom": "19", "react-native": "0.84" })
    ).toEqual(["expo"])
  })

  it("reads dev dependencies too", () => {
    expect(
      detectSkillSets([{ devDependencies: { "@react-router/dev": "7" } }]).map(
        ({ id }) => id
      )
    ).toEqual(["react-router"])
  })
})
