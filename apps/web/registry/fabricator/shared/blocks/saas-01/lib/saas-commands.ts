import {
  getDiffLines,
  type SaasFile,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"

// What the terminal in Files answers. It reads the same files as the editor,
// so a command tells the truth about them. Send commands to your own shell or
// sandbox from here instead.

export type TerminalLine = {
  text: string
  /** Colours the line, or its mark alone when it has one. */
  tone?: "success" | "danger" | "muted"
  /** A sign before the text, like the tick of a test that passed. */
  mark?: string
}

export type TerminalEntry = {
  id: number
  branch: string
  command: string
  /** Empty while the command runs. */
  lines?: TerminalLine[]
}

export const TEST_COMMAND = "bun test"
/** How long a test run takes, in milliseconds. */
export const TEST_TIME = 900
export const TERMINAL_PATH = "~/acme/web"

const HELP: readonly [string, string][] = [
  [TEST_COMMAND, "Run the tests"],
  ["git status", "Files that differ from main"],
  ["git diff [file]", "What changed in them"],
  ["ls [folder]", "List files"],
  ["cat <file>", "Print a file"],
  ["clear", "Empty the terminal"],
]

export function getBranch(isMerged: boolean) {
  return isMerged ? "main" : "fix/stream-export"
}

export function getTestLines(): TerminalLine[] {
  return [
    { text: "src/export/export.test.ts", tone: "muted" },
    {
      mark: "✓",
      tone: "success",
      text: "exports 200,000 rows without loading them at once [412ms]",
    },
    { text: "212 pass, 0 fail", tone: "success" },
    { text: "Ran 212 tests across 31 files [0.90s]", tone: "muted" },
  ]
}

/** Files that differ from the main branch, with the lines added and removed. */
export function getChangedFiles(files: readonly SaasFile[]) {
  return files.flatMap(({ path, main, saved }) => {
    if (main === saved) return []
    // A new file has no old lines, not one empty one.
    const lines =
      main === null
        ? saved
            .split("\n")
            .map((content) => ({ kind: "added" as const, content }))
        : getDiffLines(main, saved)
    return [
      {
        path,
        isNew: main === null,
        lines,
        added: lines.filter(({ kind }) => kind === "added").length,
        removed: lines.filter(({ kind }) => kind === "removed").length,
      },
    ]
  })
}

export function runCommand(
  command: string,
  { files, isMerged }: { files: readonly SaasFile[]; isMerged: boolean }
): TerminalLine[] {
  const [name = "", ...words] = command.trim().split(/\s+/)
  const target = words.at(-1)?.replace(/^\.\/|\/$/g, "")

  if (name === "") return []
  if (command === "help")
    return HELP.map(([usage, text]) => ({ text: `${usage.padEnd(18)}${text}` }))
  if (name === "ls") return listFolder(files, words.length ? target : "")
  if (name === "cat") {
    const file = files.find(({ path }) => path === target)
    if (!file) return [missing("cat", target ?? "")]
    return file.saved
      .trimEnd()
      .split("\n")
      .map((text) => ({ text }))
  }
  if (name === "git" && words[0] === "status")
    return getStatus(files, getBranch(isMerged))
  if (name === "git" && words[0] === "diff")
    return getDiff(files, words.length > 1 ? target : undefined)
  return [
    { text: `zsh: command not found: ${command}`, tone: "danger" },
    { text: "Type help to see what runs here.", tone: "muted" },
  ]
}

function missing(name: string, path: string): TerminalLine {
  return { text: `${name}: ${path}: No such file`, tone: "danger" }
}

function listFolder(files: readonly SaasFile[], folder = ""): TerminalLine[] {
  const prefix = folder && folder !== "." ? `${folder}/` : ""
  const names = files.flatMap(({ path }) => {
    if (!path.startsWith(prefix)) return []
    const [first = "", ...rest] = path.slice(prefix.length).split("/")
    return [rest.length ? `${first}/` : first]
  })
  if (names.length === 0) return [missing("ls", folder)]
  return [{ text: [...new Set(names)].toSorted().join("  ") }]
}

function getStatus(files: readonly SaasFile[], branch: string) {
  const changed = getChangedFiles(files)
  const lines: TerminalLine[] = [{ text: `On branch ${branch}` }]
  if (changed.length === 0)
    return [...lines, { text: "Nothing differs from main" }]
  return [
    ...lines,
    { text: "Differs from main:", tone: "muted" as const },
    ...changed.map(({ path, isNew }) => ({
      mark: isNew ? "A" : "M",
      tone: "success" as const,
      text: path,
    })),
  ]
}

function getDiff(files: readonly SaasFile[], path?: string): TerminalLine[] {
  const only = path === "main" ? undefined : path
  if (only && !files.some((file) => file.path === only))
    return [missing("git diff", only)]
  return getChangedFiles(files)
    .filter((file) => !only || file.path === only)
    .flatMap((file): TerminalLine[] => [
      { text: file.path, tone: "muted" },
      ...file.lines.flatMap(({ kind, content }): TerminalLine[] => {
        if (kind === "added") return [{ text: `+ ${content}`, tone: "success" }]
        if (kind === "removed")
          return [{ text: `- ${content}`, tone: "danger" }]
        return []
      }),
    ])
}
