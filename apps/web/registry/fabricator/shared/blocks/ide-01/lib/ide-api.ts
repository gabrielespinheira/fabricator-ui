import { checkProject } from "@/registry/bases/__base__/blocks/ide-01/lib/ide-checks"
import { PROJECT } from "@/registry/bases/__base__/blocks/ide-01/lib/ide-data"
import type {
  IdeProblem,
  IdeProjectData,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import { getTestRun } from "@/registry/bases/__base__/blocks/ide-01/lib/ide-tests"
import type { TestSuite } from "@/registry/bases/__base__/lib/test-results-model"

// The one file to replace. It answers like a machine with the project on it
// would, from the sample in lib/ide-data: point these functions at your own
// sandbox, server or desktop process, and the loading and failed states
// follow. The terminal's answers are in lib/ide-commands.

type Source = { path: string; text: string }

const wait = (delay: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, delay))

/**
 * Every file with its text, and its last commit's. For a project too large to
 * send at once, load the paths here and each text as its file opens, and
 * search on the server.
 */
export async function loadProject(): Promise<IdeProjectData> {
  await wait(500)
  return PROJECT
}

/** Writes a file to disk; `null` deletes it. */
export async function saveFile(
  _path: string,
  _text: string | null
): Promise<void> {
  await wait(120)
}

export async function commitFiles(
  _message: string,
  _files: readonly { path: string; text: string | null }[]
): Promise<void> {
  await wait(250)
}

/** Takes the last commit back, and keeps what was in it. */
export async function undoCommit(): Promise<void> {
  await wait(250)
}

export async function pushCommits(): Promise<void> {
  await wait(900)
}

/** What a compiler and a linter find. Called after each pause in typing. */
export async function findProblems(
  files: readonly Source[]
): Promise<IdeProblem[]> {
  return checkProject(files)
}

export async function runTests(files: readonly Source[]): Promise<TestSuite[]> {
  await wait(900)
  return getTestRun(files, checkProject(files))
}
