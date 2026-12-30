import {
  formatCount,
  getDiff,
  getFolder,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import type { IdeProject } from "@/registry/bases/__base__/blocks/ide-01/lib/ide-project"
import type { TestSuite } from "@/registry/bases/__base__/lib/test-results-model"

// What the terminal answers. It reads and changes the same project as the
// rest of the app, so `git commit` here empties Changes there. Send the lines
// to a shell of your own from lib/ide-api.ts instead.

export type IdeLine = {
  text: string
  /** Colours the line, or its mark alone when it has one. */
  tone?: "success" | "danger" | "muted"
  /** A sign before the text, like the tick of a test that passed. */
  mark?: string
}

export type IdeEntry = {
  id: number
  command: string
  /** Left out while the command runs. */
  lines?: readonly IdeLine[]
}

export const TEST_COMMAND = "bun test"

const HELP: readonly (readonly [string, string])[] = [
  [TEST_COMMAND, "Run the tests"],
  ["git status", "What changed, and what's staged"],
  ["git diff [file]", "The lines that changed"],
  ["git add <file>", "Stage a file, or . for all of them"],
  ['git commit -m "…"', "Commit what's staged"],
  ["git push", "Send your commits"],
  ["ls [folder]", "List files"],
  ["cat <file>", "Print a file"],
  ["clear", "Empty the terminal"],
]

const SIGNS = {
  added: "A",
  modified: "M",
  deleted: "D",
  untracked: "U",
  renamed: "R",
  conflict: "!",
} as const

/** A command as words, with quoted ones kept whole. */
export function getWords(command: string) {
  return [...command.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(
    ([, double, single, plain]) => double ?? single ?? plain ?? ""
  )
}

const fail = (text: string): IdeLine[] => [{ text, tone: "danger" }]

export function runCommand(
  command: string,
  project: IdeProject,
  actions: { commit: (message: string) => number; push: () => void }
): IdeLine[] {
  const [name, ...words] = getWords(command)
  const target = words.at(-1)?.replace(/^\.\/|\/$/g, "")
  switch (name) {
    case undefined:
      return []
    case "help":
      return HELP.map(([usage, text]) => ({
        text: `${usage.padEnd(20)}${text}`,
      }))
    case "ls":
      return list(project, words.length > 0 ? target : "")
    case "cat": {
      const text = project.getText(target ?? "")
      if (text === null) return fail(`cat: ${target ?? ""}: No such file`)
      return text
        .trimEnd()
        .split("\n")
        .map((line) => ({ text: line }))
    }
    case "git":
      return runGit(words, project, actions)
    default:
      return [
        ...fail(`zsh: command not found: ${name}`),
        { text: "Type help to see what runs here.", tone: "muted" },
      ]
  }
}

function runGit(
  [verb, ...words]: readonly string[],
  project: IdeProject,
  actions: { commit: (message: string) => number; push: () => void }
): IdeLine[] {
  const { files, ahead } = project.getSnapshot()
  const changed = files.filter(({ staged, unstaged }) => staged || unstaged)
  switch (verb) {
    case "status":
      return getStatus(project)
    case "diff": {
      const only = words.at(-1)
      if (only && !changed.some(({ path }) => path === only))
        return fail(`git diff: ${only}: nothing changed there`)
      return changed
        .filter(({ path, unstaged }) => (only ? path === only : unstaged))
        .flatMap(({ path }): IdeLine[] => [
          { text: path, tone: "muted" },
          ...getDiff(
            project.getStaged(path) ?? "",
            project.getText(path) ?? ""
          ).flatMap(({ kind, text }): IdeLine[] =>
            kind === "same"
              ? []
              : [
                  kind === "added"
                    ? { text: `+ ${text}`, tone: "success" }
                    : { text: `- ${text}`, tone: "danger" },
                ]
          ),
        ])
    }
    case "add": {
      const paths = changed
        .map(({ path }) => path)
        .filter((path) =>
          words.some(
            (word) =>
              word === "." || path === word || path.startsWith(`${word}/`)
          )
        )
      if (words.length === 0)
        return fail("Say what to add, or . for all of it.")
      if (paths.length === 0)
        return fail(`git add: ${words.join(" ")}: nothing changed there`)
      project.stage(paths)
      return [{ text: `Staged ${formatCount(paths.length, "file")}` }]
    }
    case "commit": {
      const message = words[words.indexOf("-m") + 1]
      if (!words.includes("-m") || !message)
        return fail('Say what changed: git commit -m "…"')
      if (!files.some(({ staged }) => staged))
        return fail("Nothing is staged. git add . takes everything.")
      const count = actions.commit(message)
      return [
        { text: `[${project.branch}] ${message}` },
        { text: `${formatCount(count, "file")} changed`, tone: "muted" },
      ]
    }
    case "push":
      if (ahead === 0) return [{ text: "Everything is up to date" }]
      actions.push()
      return [
        { text: `${formatCount(ahead, "commit")} sent to ${project.branch}` },
      ]
    default:
      return fail(`git ${verb ?? ""}: not something this terminal knows`)
  }
}

function getStatus(project: IdeProject): IdeLine[] {
  const { files } = project.getSnapshot()
  const staged = files.filter((file) => file.staged)
  const unstaged = files.filter((file) => file.unstaged)
  const lines: IdeLine[] = [{ text: `On branch ${project.branch}` }]
  if (staged.length + unstaged.length === 0)
    return [...lines, { text: "Nothing to commit" }]
  if (staged.length > 0) {
    lines.push({ text: "Staged:", tone: "muted" })
    for (const { path, staged: change } of staged)
      if (change)
        lines.push({ mark: SIGNS[change], tone: "success", text: path })
  }
  if (unstaged.length > 0) {
    lines.push({ text: "Not staged:", tone: "muted" })
    for (const { path, unstaged: change } of unstaged)
      if (change)
        lines.push({ mark: SIGNS[change], tone: "danger", text: path })
  }
  return lines
}

function list(project: IdeProject, folder = ""): IdeLine[] {
  const prefix = folder && folder !== "." ? `${folder}/` : ""
  const names = project.getSnapshot().files.flatMap(({ path, exists }) => {
    if (!exists || !path.startsWith(prefix)) return []
    const rest = path.slice(prefix.length)
    return [getFolder(rest) ? `${rest.split("/")[0]}/` : rest]
  })
  if (names.length === 0) return fail(`ls: ${folder}: No such folder`)
  return [{ text: [...new Set(names)].sort().join("  ") }]
}

/** A test run as a terminal prints it. */
export function getTestLines(
  suites: readonly TestSuite[],
  duration: number
): IdeLine[] {
  const tests = suites.flatMap((suite) => suite.tests)
  const failed = tests.filter(({ status }) => status === "failed").length
  return [
    ...suites.flatMap(({ name, tests }): IdeLine[] => [
      { text: `${name}:`, tone: "muted" },
      ...tests.flatMap(({ name, status, duration = 0, error }): IdeLine[] => [
        ...(error?.message.split("\n") ?? []).map((text) => ({ text })),
        {
          mark: status === "failed" ? "✗" : "✓",
          tone: status === "failed" ? "danger" : "success",
          text: `${name} [${duration.toFixed(2)}ms]`,
        },
      ]),
      { text: "" },
    ]),
    {
      text: `${tests.length - failed} pass, ${failed} fail`,
      tone: failed > 0 ? "danger" : "success",
    },
    {
      text: `Ran ${formatCount(tests.length, "test")} across ${formatCount(suites.length, "file")}. [${duration.toFixed(2)}ms]`,
      tone: "muted",
    },
  ]
}
