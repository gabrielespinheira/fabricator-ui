import * as React from "react"
import { ScrollView, View } from "react-native"

import {
  type IdeBottom,
  useIdeContext,
} from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  getName,
  type IdeProblem,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import { ideIcons } from "@/registry/native/blocks/ide-01/components/ide-icons"
import {
  IdeIconButton,
  IdeRow,
  IdeSeverity,
} from "@/registry/native/blocks/ide-01/components/ide-parts"
import { IdeTerminal } from "@/registry/native/blocks/ide-01/components/ide-terminal"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/native/ui/tabs"
import { TestResults } from "@/registry/native/ui/test-results"
import { Text } from "@/registry/native/ui/text"

const VIEWS = [
  { id: "problems", label: "Problems" },
  { id: "tests", label: "Tests" },
  { id: "terminal", label: "Terminal" },
] as const satisfies readonly { id: IdeBottom; label: string }[]

const isBottom = (view: string): view is IdeBottom =>
  VIEWS.some(({ id }) => id === view)

/** What the project says back: its problems, its tests and a terminal. */
export function IdeBottomPanel({ isPage = false }: { isPage?: boolean }) {
  const { bottom, hideBottom, problems, runLine, runTests, showBottom, tests } =
    useIdeContext()
  const isRunning = tests.status === "running"
  return (
    <Tabs
      value={bottom.view}
      onValueChange={(view) => {
        if (isBottom(view)) showBottom(view)
      }}
      className="min-h-0 flex-1 gap-0"
    >
      <View className="h-(--density-48) shrink-0 flex-row items-center gap-(--density-4) px-(--density-8)">
        <TabsList variant="line" aria-label="Output" className="self-center">
          {VIEWS.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {id === "problems" && problems.length > 0
                ? `${label} ${problems.length}`
                : label}
            </TabsTrigger>
          ))}
        </TabsList>
        <View className="ms-auto flex-row items-center">
          {bottom.view === "terminal" ? (
            <IdeIconButton label="Clear" onPress={() => void runLine("clear")}>
              {ideIcons.trash}
            </IdeIconButton>
          ) : null}
          {bottom.view === "tests" ? (
            <IdeIconButton
              label="Run tests"
              disabled={isRunning}
              onPress={runTests}
            >
              {ideIcons.run}
            </IdeIconButton>
          ) : null}
          {isPage ? null : (
            <IdeIconButton label="Close" onPress={hideBottom}>
              {ideIcons.close}
            </IdeIconButton>
          )}
        </View>
      </View>
      <TabsContent value="problems" className="min-h-0 flex-1">
        <ScrollView contentContainerClassName="px-(--density-8) pb-(--density-12)">
          <IdeProblems />
        </ScrollView>
      </TabsContent>
      <TabsContent value="tests" className="min-h-0 flex-1">
        <ScrollView contentContainerClassName="grow px-(--density-12) pb-(--density-12)">
          <IdeTests />
        </ScrollView>
      </TabsContent>
      <TabsContent value="terminal" className="min-h-0 flex-1">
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
      <Text tone="muted" className="p-(--density-8)">
        No problems in any file.
      </Text>
    )
  const goTo = (problem: IdeProblem) => openFile(problem.path, { at: problem })
  return problems.map((problem) => (
    <IdeRow
      key={`${problem.path}:${problem.line}:${problem.message}`}
      isWrapped
      icon={<IdeSeverity severity={problem.severity} />}
      description={`${getName(problem.path)}:${problem.line}`}
      actions={
        problem.fix ? (
          <Button variant="outline" size="xs" onPress={() => void fix(problem)}>
            {problem.fix.label}
          </Button>
        ) : null
      }
      onPress={() => goTo(problem)}
    >
      {problem.message}
    </IdeRow>
  ))
}

function IdeTests() {
  const { openFile, runTests, tests } = useIdeContext()
  if (tests.status === "idle")
    return (
      <Empty className="grow">
        <EmptyHeader>
          <EmptyTitle>No test run yet</EmptyTitle>
          <EmptyDescription>
            Running them saves your files first.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onPress={runTests}>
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
