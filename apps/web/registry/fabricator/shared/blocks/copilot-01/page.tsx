"use client"

import * as React from "react"

import { CopilotPanel } from "@/registry/bases/__base__/blocks/copilot-01/components/copilot-panel"
import { CopilotTasksProvider } from "@/registry/bases/__base__/blocks/copilot-01/components/copilot-proposal"
import { CopilotTasksTable } from "@/registry/bases/__base__/blocks/copilot-01/components/copilot-tasks-table"
import { createCopilotRun } from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-replies"
import {
  applyChanges,
  COPILOT_PROJECT,
  COPILOT_TASKS,
  type CopilotTask,
  getPageSuggestions,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-tasks"
import { useLocalThread } from "@/registry/bases/__base__/hooks/use-local-thread"
import {
  AppShell,
  AppShellBreadcrumb,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPageTitle,
  AppShellPanelTrigger,
} from "@/registry/bases/__base__/ui/app-shell"

// A copilot beside the page it helps with: a project's tasks in a Data
// Table, and a Thread in the App Shell's side panel that reads them.
// Suggestions come from the page, and a reply can propose a change with
// Apply and Discard; Apply changes the table. createCopilotRun stands in for
// your agent, with the page as its context and proposeChange as a tool.

function Copilot() {
  const [tasks, setTasks] =
    React.useState<readonly CopilotTask[]>(COPILOT_TASKS)
  const tasksRef = React.useRef(tasks)
  tasksRef.current = tasks

  const run = React.useMemo(
    () =>
      createCopilotRun({
        getTasks: () => tasksRef.current,
        onApply: (changes) =>
          setTasks((current) => applyChanges(current, changes)),
      }),
    []
  )
  const thread = useLocalThread({ run })
  const suggestions = React.useMemo(() => getPageSuggestions(tasks), [tasks])

  return (
    <CopilotTasksProvider tasks={tasks}>
      <AppShellMain>
        <AppShellHeader>
          <AppShellBreadcrumb
            items={[{ label: "Projects" }, { label: COPILOT_PROJECT }]}
          />
          <AppShellPanelTrigger panel="copilot" className="ms-auto" />
        </AppShellHeader>
        <AppShellContent className="flex min-h-0 flex-col gap-(--density-12) p-(--density-12)">
          <AppShellPageTitle>{COPILOT_PROJECT}</AppShellPageTitle>
          <CopilotTasksTable tasks={tasks} />
        </AppShellContent>
      </AppShellMain>
      <CopilotPanel
        controller={thread}
        page={`${COPILOT_PROJECT} tasks`}
        suggestions={suggestions}
      />
    </CopilotTasksProvider>
  )
}

export default function CopilotPage() {
  return (
    <AppShell storageKey="copilot-01">
      <Copilot />
    </AppShell>
  )
}
