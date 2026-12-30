import type { IdeProblem } from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import type {
  TestCase,
  TestSuite,
} from "@/registry/bases/__base__/lib/test-results-model"

// The sample's test run. It reads the tests' names from the files, so one you
// write shows up here, but it can't run them: it knows the one mistake the
// sample was left with, and that a file with a broken import never starts.
// Send the run to your own machine from lib/ide-api.ts instead.

type Source = { path: string; text: string }

const TEST = /^\s*(?:test|it)\("([^"]+)"/
/** What leaves "$13" where "$12.50" was meant. */
const MISTAKE = {
  path: "src/lib/format.ts",
  code: "maximumFractionDigits: 0",
  test: "keeps the cents",
  message:
    'expect(received).toBe(expected)\n\nExpected: "$12.50"\nReceived: "$13"',
}

export function getTestRun(
  files: readonly Source[],
  problems: readonly IdeProblem[]
): TestSuite[] {
  const isMistaken = files.some(
    ({ path, text }) => path === MISTAKE.path && text.includes(MISTAKE.code)
  )
  return files
    .filter(({ path }) => /\.test\.tsx?$/.test(path))
    .map(({ path, text }) => {
      const broken = problems.find(
        (problem) => problem.path === path && problem.severity === "error"
      )
      const lines = text.split(/\r?\n/)
      const tests = lines.flatMap((line, index): TestCase[] => {
        const name = TEST.exec(line)?.[1]
        if (!name) return []
        const at = { file: path, line: index + 2, column: 3 }
        const message = broken
          ? broken.message
          : isMistaken && name === MISTAKE.test
            ? MISTAKE.message
            : null
        const duration = 1 + ((name.length * 7) % 5)
        if (message === null)
          return [{ id: name, name, status: "passed", duration }]
        return [
          {
            id: name,
            name,
            status: "failed",
            duration,
            error: {
              message,
              location: broken
                ? { file: path, line: broken.line, column: broken.column }
                : at,
            },
          },
        ]
      })
      return { id: path, name: path, file: path, tests }
    })
    .filter(({ tests }) => tests.length > 0)
}
