// Pins the official stack skills (SKILL_SETS in @fabricator-ui/setup) to each
// repository's latest commit, and lists their files, in
// src/setup/agent-skills.lock.json. The CLI fetches exactly those files at
// those commits. Run it when a skill set changes or to take upstream updates:
// `bun run --cwd packages/cli skills:sync`. It reads GITHUB_TOKEN, or the gh CLI's token.

import { execFileSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { getStackSkills, SKILL_SETS } from "@fabricator-ui/setup"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const lockFile = path.join(root, "src/setup/agent-skills.lock.json")

function getToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN
  try {
    return execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim()
  } catch {
    return undefined
  }
}

const token = getToken()

async function github<T>(endpoint: string): Promise<T> {
  const response = await fetch(`https://api.github.com/${endpoint}`, {
    headers: {
      Accept: "application/vnd.github+json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} for ${endpoint}`)
  }
  return (await response.json()) as T
}

type Entry = { type: "file" | "dir"; path: string }

/** Every file under a folder at a commit, relative to the folder. */
async function listFiles(repo: string, commit: string, folder: string) {
  const files: string[] = []
  async function walk(dir: string) {
    const entries = await github<Entry[]>(
      `repos/${repo}/contents/${dir}?ref=${commit}`
    )
    for (const entry of entries) {
      if (entry.type === "dir") await walk(entry.path)
      else if (entry.type === "file") {
        files.push(path.posix.relative(folder, entry.path))
      }
    }
  }
  await walk(folder)
  return files.sort()
}

const skills = getStackSkills(SKILL_SETS).flatMap((skill) =>
  skill.source.kind === "github" ? [{ name: skill.name, ...skill.source }] : []
)
const repos: Record<string, string> = {}
for (const repo of [...new Set(skills.map((skill) => skill.repo))].sort()) {
  const { sha } = await github<{ sha: string }>(`repos/${repo}/commits/HEAD`)
  repos[repo] = sha
}

const files: Record<string, string[]> = {}
for (const skill of skills) {
  const commit = repos[skill.repo] ?? ""
  const list = await listFiles(skill.repo, commit, skill.path)
  if (!list.includes("SKILL.md")) {
    throw new Error(`${skill.repo}/${skill.path} has no SKILL.md`)
  }
  files[skill.name] = list
  console.log(`${skill.name}: ${list.length} files at ${commit.slice(0, 7)}`)
}

writeFileSync(
  lockFile,
  `${JSON.stringify({ repos, skills: files }, null, 2)}\n`
)
console.log(`Wrote ${path.relative(process.cwd(), lockFile)}`)
