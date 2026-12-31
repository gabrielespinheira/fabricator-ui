import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { MOTION_ROLES } from "../motion"
import { FABRICATOR_EXCLUDED_ITEMS } from "../registry"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "../../..")

// Every Fabricator style map and source times its motion with the motion
// roles (registry/fabricator/motion.ts): `motion-<surface>` utilities,
// `duration-<role>`, `delay-<role>` and `ease-<curve>`. Milliseconds, literal
// curves, hard-coded zooms and the retired tier names would ignore the speed
// a project picks, so they fail here. New components follow the same rule.

const ROOT = path.join(WEB, "registry")

const RULES: [string, RegExp][] = [
  [
    "the retired tier names (use a role: feedback, move, popup, …)",
    /\b(?:duration|delay)-(?:fast|moderate|slow)(?:-exit)?\b|\bease-spring(?:-bounce)?\b|--motion-(?:fast|moderate|slow|ease-spring)\b/,
  ],
  // 0 switches motion off, so it stays allowed.
  [
    "a fixed duration (use duration-<role>)",
    /\b(?:duration|delay)-(?!0\b)\d+\b/,
  ],
  [
    "milliseconds or seconds inside brackets",
    /\[[^\]\s]*?\d(?:\.\d+)?m?s\b[^\]\s]*\]/,
  ],
  ["a literal curve (use ease-<curve>)", /\bease-\[(?!var\()/],
  [
    "a fixed zoom (use motion-<surface> or --motion-<surface>-scale)",
    /\bzoom-(?:in|out)-(?:\[[\d.]+\]|(?!100\b)\d+)\b/,
  ],
]

// The search field's clear button pops in from 0.75: an icon swap, not a
// surface.
const ALLOWED = new Set(["zoom-in-75"])

// Upstream-derived sources that predate the roles. Moving them onto roles
// changes how they animate, so each leaves this list when it is ported.
const UPSTREAM_SOURCES_WITHOUT_ROLES = new Set([
  "bases/base/blocks/sidebar-07/components/nav-main.tsx",
  "bases/base/examples/sidebar-icon-example.tsx",
  "fabricator/shared/ui/item.tsx",
  "fabricator/shared/ui/message-scroller.tsx",
])

function listFiles(dir: string, extension: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name)
    if (statSync(file).isDirectory()) return listFiles(file, extension)
    return file.endsWith(extension) ? [file] : []
  })
}

function findViolations(files: string[], pick: (source: string) => string[]) {
  return files.flatMap((file) =>
    pick(readFileSync(file, "utf8")).flatMap((classes) =>
      classes
        .split(/\s+/)
        .filter((token) => !ALLOWED.has(token.split(":").at(-1) ?? token))
        .flatMap((token) =>
          RULES.filter(([, pattern]) => pattern.test(token)).map(
            ([reason]) => `${path.relative(ROOT, file)}: ${token} (${reason})`
          )
        )
    )
  )
}

const applyLines = (source: string) =>
  [...source.matchAll(/@apply ([^;]*);/g)].map((match) => match[1])

const stringLiterals = (source: string) =>
  [...source.matchAll(/"([^"\n]*)"/g)].map((match) => match[1])

describe("motion usage", () => {
  it("style maps time motion with roles", () => {
    const files = listFiles(path.join(ROOT, "styles/fabricator"), ".css")
    expect(findViolations(files, applyLines)).toEqual([])
  })

  // The blocks the library leaves out never ship.
  const isExcludedBlock = (file: string) => {
    const [folder, name] = path.relative(ROOT, file).split("/").slice(2)
    return (
      folder === "blocks" &&
      name !== undefined &&
      name in FABRICATOR_EXCLUDED_ITEMS
    )
  }
  const sources = ["bases/base", "fabricator/shared"]
    .flatMap((folder) => listFiles(path.join(ROOT, folder), ".tsx"))
    .filter((file) => !isExcludedBlock(file))
  const isUpstreamWithoutRoles = (file: string) =>
    UPSTREAM_SOURCES_WITHOUT_ROLES.has(path.relative(ROOT, file))

  it("sources time motion with roles", () => {
    const files = sources.filter((file) => !isUpstreamWithoutRoles(file))
    expect(findViolations(files, stringLiterals)).toEqual([])
  })

  // The tokens keep their length under Reduce Motion: --motion-scale is what
  // goes to 0, so a time read without it goes on moving.
  it("sources scale every time they read from a role", () => {
    const time = new RegExp(
      `var\\(--motion-(?:${MOTION_ROLES.join("|")})(?:-exit)?[,)]`
    )
    const files = listFiles(path.join(ROOT, "fabricator/shared"), "").filter(
      (file) => /(?<!\.test)\.tsx?$/.test(file)
    )
    const unscaled = files.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .filter(
          (line) =>
            time.test(line) && !/--motion-(?:essential-)?scale\b/.test(line)
        )
        .map((line) => `${path.relative(ROOT, file)}: ${line.trim()}`)
    )
    expect(unscaled).toEqual([])
  })

  it("lists only upstream sources that still lack roles", () => {
    const fixed = sources
      .filter(isUpstreamWithoutRoles)
      .filter((file) => findViolations([file], stringLiterals).length === 0)
      .map((file) => path.relative(ROOT, file))
    const listed = sources.filter(isUpstreamWithoutRoles).length
    expect(fixed).toEqual([])
    expect(listed).toBe(UPSTREAM_SOURCES_WITHOUT_ROLES.size)
  })
})
