// The official skills for a project's stack, written beside Fabricator UI's.
// GitHub skills come from the commits `agent-skills.lock.json` pins, file by
// file from raw.githubusercontent.com: no `skills` CLI, no telemetry, and the
// same files on every machine. Package skills are copied from node_modules.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import {
  type Assistant,
  getSkillDirectories,
  type PackageManifest,
  type StackSkill,
} from "@fabricator-ui/setup"

import lock from "./agent-skills.lock.json" with { type: "json" }

export type SkillLock = {
  /** The commit each repository's skills are fetched at. */
  repos: Record<string, string>
  /** Each GitHub skill's files, relative to its folder. */
  skills: Record<string, string[]>
}

export const SKILL_LOCK: SkillLock = lock

type Fetch = (url: string) => Promise<{
  ok: boolean
  status: number
  arrayBuffer: () => Promise<ArrayBuffer>
}>

export type SkillResult = { name: string; error?: string }

/** At most this many downloads at once, across every skill. */
const CONCURRENCY = 16

/** Runs tasks with at most `limit` in flight. */
function createLimiter(limit: number) {
  let active = 0
  const queue: (() => void)[] = []
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active >= limit)
      await new Promise<void>((resolve) => queue.push(resolve))
    active++
    try {
      return await task()
    } finally {
      active--
      queue.shift()?.()
    }
  }
}

type GitHubSkill = StackSkill & { source: { kind: "github" } }

/** A GitHub skill's files, in memory: nothing is written unless all arrive. */
async function downloadSkill(
  skill: GitHubSkill,
  fetchFile: Fetch,
  skillLock: SkillLock,
  limit: ReturnType<typeof createLimiter>
) {
  const { repo, path: folder } = skill.source
  const commit = skillLock.repos[repo]
  const files = skillLock.skills[skill.name]
  if (!commit || !files?.length) {
    throw new Error("it isn't in the CLI's skill lock")
  }
  return Promise.all(
    files.map((file) =>
      limit(async () => {
        const url = `https://raw.githubusercontent.com/${repo}/${commit}/${folder}/${file}`
        const response = await fetchFile(url)
        if (!response.ok) throw new Error(`${url} answered ${response.status}`)
        return { file, content: Buffer.from(await response.arrayBuffer()) }
      })
    )
  )
}

/** Where an installed package lives, searching node_modules up from each folder. */
export function findPackageDir(name: string, from: readonly string[]) {
  for (const start of from) {
    let dir = path.resolve(start)
    while (true) {
      const candidate = path.join(dir, "node_modules", name)
      if (existsSync(path.join(candidate, "package.json"))) {
        return realpathSync(candidate)
      }
      const parent = path.dirname(dir)
      if (parent === dir) break
      dir = parent
    }
  }
  return undefined
}

function writeFiles(
  target: string,
  files: { file: string; content: Buffer }[]
) {
  rmSync(target, { recursive: true, force: true })
  for (const { file, content } of files) {
    const destination = path.join(target, file)
    mkdirSync(path.dirname(destination), { recursive: true })
    writeFileSync(destination, content)
  }
}

export type InstallSkillsOptions = {
  /** Where the apps live, to find package skills from. */
  appDirs: readonly string[]
  fetch?: Fetch
  lock?: SkillLock
}

/**
 * Writes each skill into every folder the assistants read, replacing an older
 * copy. A skill that can't be fetched is reported, not thrown: the project is
 * fine without it, and `agents add` tries again.
 */
export async function installStackSkills(
  root: string,
  assistants: readonly Assistant[],
  skills: readonly StackSkill[],
  {
    appDirs,
    fetch: fetchFile = globalThis.fetch,
    lock: skillLock = SKILL_LOCK,
  }: InstallSkillsOptions
): Promise<SkillResult[]> {
  // Every GitHub skill downloads at once; the files are written in order after.
  const limit = createLimiter(CONCURRENCY)
  const downloads = new Map(
    skills.flatMap((skill) =>
      skill.source.kind === "github"
        ? [
            [
              skill.name,
              downloadSkill(skill as GitHubSkill, fetchFile, skillLock, limit),
            ] as const,
          ]
        : []
    )
  )
  // Settled here, so a failure is read in order below rather than unhandled.
  for (const download of downloads.values()) download.catch(() => {})

  // A package skill's own dependencies sit beside it under pnpm, so later
  // packages are searched for from the earlier ones too.
  const searchFrom = [...appDirs, root]
  const results: SkillResult[] = []
  for (const skill of skills) {
    const targets = getSkillDirectories(assistants, skill.name).map(
      (directory) => path.join(root, directory)
    )
    try {
      if (skill.source.kind === "package") {
        const packageDir = findPackageDir(skill.source.package, searchFrom)
        const source = packageDir && path.join(packageDir, skill.source.path)
        if (!source || !existsSync(source)) {
          throw new Error(
            `${skill.source.package} isn't installed or ships no ${skill.name} skill`
          )
        }
        searchFrom.unshift(packageDir)
        for (const target of targets) {
          rmSync(target, { recursive: true, force: true })
          cpSync(source, target, { recursive: true })
        }
      } else {
        const files = await downloads.get(skill.name)
        if (files) for (const target of targets) writeFiles(target, files)
      }
      results.push({ name: skill.name })
    } catch (error) {
      results.push({
        name: skill.name,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
  return results
}

function readManifest(file: string): PackageManifest | undefined {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as PackageManifest
  } catch {
    return undefined
  }
}

/**
 * The package.json files of a project: the root's, and each one a folder deep
 * in `apps/` and `packages/`, where a monorepo keeps its workspaces.
 */
export function readProjectManifests(root: string) {
  const files = [path.join(root, "package.json")]
  for (const group of ["apps", "packages"]) {
    const dir = path.join(root, group)
    if (!existsSync(dir) || !statSync(dir).isDirectory()) continue
    for (const entry of readdirSync(dir)) {
      files.push(path.join(dir, entry, "package.json"))
    }
  }
  return files
    .filter((file) => existsSync(file))
    .map((file) => ({ dir: path.dirname(file), manifest: readManifest(file) }))
    .filter(
      (entry): entry is { dir: string; manifest: PackageManifest } =>
        entry.manifest !== undefined
    )
}
