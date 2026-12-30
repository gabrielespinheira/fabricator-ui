// A copilot beside the page it helps with: a project's tasks in a Data
// Table, and a Thread that reads them. A desktop docks it in the App Shell's
// side panel; a tablet lays it over the page and a phone raises it in a
// drawer, both from the header's toggle. A reply can propose a change with
// Apply and Discard; Apply changes the table. createCopilotRun stands in for
// your agent, with the page as its context and proposeChange as a tool.
//
// The tasks and the conversation live above the layout, so turning the device
// or closing the panel keeps both.
import * as React from "react"
import { View } from "react-native"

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
  COPILOT_PANEL,
  CopilotPanel,
} from "@/registry/native/blocks/copilot-01/components/copilot-panel"
import { CopilotTasksTable } from "@/registry/native/blocks/copilot-01/components/copilot-tasks-table"
import {
  AppShell,
  AppShellBreadcrumb,
  AppShellHeader,
  AppShellMain,
  AppShellPageTitle,
  AppShellPanelTrigger,
} from "@/registry/native/ui/app-shell"

const TRAIL = [{ label: "Projects" }, { label: COPILOT_PROJECT }]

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
    <>
      <AppShellMain>
        <AppShellHeader>
          <AppShellBreadcrumb items={TRAIL} />
          <AppShellPanelTrigger panel={COPILOT_PANEL} className="ms-auto" />
        </AppShellHeader>
        {/* The table scrolls, not the page. */}
        <View className="pb-safe-offset-3 min-h-0 flex-1 gap-(--density-12) p-(--density-12)">
          <AppShellPageTitle>{COPILOT_PROJECT}</AppShellPageTitle>
          <CopilotTasksTable tasks={tasks} />
        </View>
      </AppShellMain>
      <CopilotPanel
        controller={thread}
        tasks={tasks}
        page={`${COPILOT_PROJECT} tasks`}
        suggestions={suggestions}
      />
    </>
  )
}

export function Copilot01() {
  return (
    <AppShell storage={null} storageKey="copilot-01">
      <Copilot />
    </AppShell>
  )
}
