// The agent skills a setup installs beside Fabricator UI's own: the official
// ones each framework, backend and tool publishes, picked by the project's stack.
// Only skills their makers publish: no community skills, so Tauri and Electron
// get none.

import {
  hasExpoApp,
  hasWebApp,
  normalizeProjectSetup,
  type ProjectSetup,
} from "./setup"

/** Where a skill's files come from. */
export type SkillSource =
  /** A folder in a GitHub repository, at the commit the CLI pins. */
  | { kind: "github"; repo: string; path: string }
  /** A folder inside an npm package, matching the version the project installs. */
  | { kind: "package"; package: string; path: string }

export type StackSkill = {
  /** The skill's folder in the project, which agents know it by. */
  name: string
  source: SkillSource
}

export type SkillSet = {
  id: string
  /** What it's for, as the page lists it. */
  label: string
  /** Dependencies that show a project uses it, for `init` and `agents add`. */
  packages: readonly string[]
  skills: readonly StackSkill[]
}

function fromGitHub(repo: string, folder: string, names: string[]) {
  return names.map((name): StackSkill => ({
    name,
    source: { kind: "github", repo, path: `${folder}/${name}` },
  }))
}

export const SKILL_SETS = [
  {
    id: "react",
    label: "React",
    packages: ["react-dom"],
    skills: [
      {
        // The folder matches the skill's `name`, as agents expect.
        name: "vercel-react-best-practices",
        source: {
          kind: "github",
          repo: "vercel-labs/agent-skills",
          path: "skills/react-best-practices",
        },
      },
    ],
  },
  {
    id: "react-router",
    label: "React Router",
    packages: ["@react-router/dev"],
    skills: fromGitHub("remix-run/agent-skills", "skills", [
      "react-router-framework-mode",
    ]),
  },
  {
    id: "tanstack-start",
    label: "TanStack Start",
    packages: ["@tanstack/react-start"],
    // TanStack ships its skills inside its packages. They come from the
    // installed versions, so they match the code the agent writes against.
    skills: [
      ["react-start", "@tanstack/react-start"],
      ["start-core", "@tanstack/start-client-core"],
      ["router-core", "@tanstack/router-core"],
      ["react-router", "@tanstack/react-router"],
    ].map(([name = "", packageName = ""]): StackSkill => ({
      name,
      source: {
        kind: "package",
        package: packageName,
        path: `skills/${name}`,
      },
    })),
  },
  {
    id: "expo",
    label: "Expo",
    packages: ["expo"],
    // Not expo-native-ui, expo-ui or expo-design-system: they steer agents to
    // @expo/ui and a theme of their own, in place of Fabricator UI's.
    skills: fromGitHub("expo/skills", "plugins/expo/skills", [
      "expo-overview",
      "expo-router",
      "expo-animation",
      "expo-data-fetching",
      "expo-dev-client",
      "expo-upgrade",
    ]),
  },
  {
    id: "convex",
    label: "Convex",
    packages: ["convex"],
    // `convex` routes code under convex/ to `convex-expert` first.
    skills: fromGitHub("convex/agent-skills", "skills", [
      "convex",
      "convex-expert",
      "convex-docs",
      "convex-deploy-guard",
      "convex-test",
      "convex-reviewer",
    ]),
  },
  {
    id: "supabase",
    label: "Supabase",
    packages: ["supabase", "@supabase/supabase-js"],
    skills: fromGitHub("supabase/agent-skills", "skills", [
      "supabase",
      "supabase-postgres-best-practices",
    ]),
  },
  {
    id: "hono",
    label: "Hono",
    packages: ["hono"],
    skills: fromGitHub("honojs/skills", "skills", ["hono"]),
  },
  {
    id: "turborepo",
    label: "Turborepo",
    packages: ["turbo"],
    skills: fromGitHub("vercel/turborepo", "skills", ["turborepo"]),
  },
] as const satisfies readonly SkillSet[]

export type SkillSetId = (typeof SKILL_SETS)[number]["id"]

function pick(ids: SkillSetId[]): SkillSet[] {
  return SKILL_SETS.filter((set) => ids.includes(set.id))
}

/**
 * The skill sets a new project's choices call for. An existing project's come
 * from its dependencies when the CLI runs (detectSkillSets).
 */
export function getSkillSets(rawSetup: ProjectSetup): SkillSet[] {
  const setup = normalizeProjectSetup(rawSetup)
  if (setup.project === "existing") return []
  const hasWeb = hasWebApp(setup)
  return pick([
    ...(hasWeb ? (["react"] as const) : []),
    ...(hasWeb && setup.framework === "react-router"
      ? (["react-router"] as const)
      : []),
    ...(hasWeb && setup.framework === "start"
      ? (["tanstack-start"] as const)
      : []),
    ...(hasExpoApp(setup) ? (["expo"] as const) : []),
    ...(setup.backend === "none" ? [] : [setup.backend]),
    // A monorepo's web app runs its tasks on Turborepo unless it chose Vite+.
    ...(setup.project === "monorepo" && hasWeb && setup.runner === "turborepo"
      ? (["turborepo"] as const)
      : []),
  ])
}

export type PackageManifest = {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

function dependencyNames(manifest: PackageManifest) {
  return new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
  ])
}

/** The skill sets a project's package.json files show it uses. */
export function detectSkillSets(
  manifests: readonly PackageManifest[]
): SkillSet[] {
  const packages = manifests.map(dependencyNames)
  return SKILL_SETS.filter((set) =>
    packages.some((names) => {
      if (!set.packages.some((name) => names.has(name))) return false
      // Expo apps list react-dom for the web, but React Native is no web app.
      return set.id !== "react" || !names.has("react-native")
    })
  )
}

export function getStackSkills(sets: readonly SkillSet[]): StackSkill[] {
  return sets.flatMap((set) => set.skills)
}
