"use client"

import { cn } from "cn"

import { ideIcons } from "@/registry/bases/__base__/blocks/ide-01/components/ide-icons"
import {
  IdeIconButton,
  IdeRow,
  IdeSeverity,
} from "@/registry/bases/__base__/blocks/ide-01/components/ide-parts"
import { IdeTerminal } from "@/registry/bases/__base__/blocks/ide-01/components/ide-terminal"
import {
  type IdeBottom,
  useIdeContext,
} from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  getName,
  type IdeProblem,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/bases/__base__/ui/tabs"
import { TestResults } from "@/registry/bases/__base__/ui/test-results"

const VIEWS = [
  { id: "problems", label: "Problems" },
  { id: "tests", label: "Tests" },
  { id: "terminal", label: "Terminal" },
] as const satisfies readonly { id: IdeBottom; label: string }[]

/** What the project says back: its problems, its tests and a terminal. */
export function IdeBottomPanel({ isPage = false }: { isPage?: boolean }) {
  const { bottom, hideBottom, problems, runLine, runTests, showBottom, tests } =
    useIdeContext()
  const isRunning = tests.status === "running"
  return (
    <Tabs
      value={bottom.view}
      onValueChange={(view) => showBottom(view)}
      className="min-h-0 flex-1 gap-0"
    >
      {isPage && <h1 className="sr-only">Run</h1>}
      <div
        className={cn(
          "flex shrink-0 items-center gap-(--density-4) px-(--density-8)",
          isPage ? "h-(--density-48)" : "h-(--density-40)"
        )}
      >
        <TabsList variant="line" aria-label="Output">
          {VIEWS.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {label}
              {id === "problems" && problems.length > 0 && (
                <span className="text-muted-foreground tabular-nums">
                  {problems.length}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="ms-auto flex items-center">
          {bottom.view === "terminal" && (
            <IdeIconButton label="Clear" onClick={() => void runLine("clear")}>
              {ideIcons.trash}
            </IdeIconButton>
          )}
          {bottom.view === "tests" && (
            <IdeIconButton
              label="Run tests"
              disabled={isRunning}
              focusableWhenDisabled
              onClick={runTests}
            >
              {ideIcons.run}
            </IdeIconButton>
          )}
          {!isPage && (
            <IdeIconButton label="Close" keys="mod+j" onClick={hideBottom}>
              {ideIcons.close}
            </IdeIconButton>
          )}
        </div>
      </div>
      <TabsContent
        value="problems"
        className="min-h-0 flex-1 overflow-y-auto px-(--density-8) pb-(--density-12)"
      >
        <IdeProblems />
      </TabsContent>
      <TabsContent
        value="tests"
        className="min-h-0 flex-1 overflow-y-auto px-(--density-12) pb-(--density-12)"
      >
        <IdeTests />
      </TabsContent>
      <TabsContent value="terminal" className="flex min-h-0 flex-1 flex-col">
        <IdeTerminal />
      </TabsContent>
    </Tabs>
  )
}

function IdeProblems() {
  const { fix, openFile, problems, status } = useIdeContext()
  if (status !== "ready") return null
  if (problems.length === 0)
    return (
      <p className="p-(--density-8) text-(length:--type-base-size) leading-(--type-base-leading) text-muted-foreground">
        No problems in any file.
      </p>
    )
  const goTo = (problem: IdeProblem) => openFile(problem.path, { at: problem })
  return (
    <ul>
      {problems.map((problem) => (
        <li key={`${problem.path}:${problem.line}:${problem.message}`}>
          <IdeRow
            isWrapped
            icon={<IdeSeverity severity={problem.severity} />}
            description={`${getName(problem.path)}:${problem.line}`}
            actions={
              problem.fix && (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => void fix(problem)}
                >
                  {problem.fix.label}
                </Button>
              )
            }
            onClick={() => goTo(problem)}
          >
            {problem.message}
          </IdeRow>
        </li>
      ))}
    </ul>
  )
}

function IdeTests() {
  const { openFile, runTests, tests } = useIdeContext()
  if (tests.status === "idle")
    return (
      <Empty className="min-h-full">
        <EmptyHeader>
          <EmptyTitle>No test run yet</EmptyTitle>
          <EmptyDescription>
            Running them saves your files first.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onClick={runTests}>
            Run tests
          </Button>
        </EmptyContent>
      </Empty>
    )
  return (
    <TestResults
      suites={tests.suites}
      status={tests.status}
      duration={tests.duration}
      collapseOnComplete={false}
      onRunAgain={runTests}
      onOpenLocation={({ file, line = 1, column = 1 }) =>
        openFile(file, { at: { line, column, endColumn: column } })
      }
    />
  )
}
