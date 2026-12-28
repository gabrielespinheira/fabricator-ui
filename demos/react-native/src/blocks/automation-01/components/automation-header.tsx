import * as React from "react"
import { CircleStopIcon, PlayIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { type AutomationRun } from "@/registry/bases/__base__/blocks/automation-01/lib/automation-model"
import {
  AppShellHeader,
  AppShellHeaderActions,
  AppShellPanelTrigger,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Badge } from "@/registry/native/ui/badge"
import { formatRunDuration } from "@/registry/native/ui/canvas-automation"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

export type AutomationMenuEntry = {
  id: string
  label: string
  icon: React.ReactNode
  onSelect: () => void
}

/** What the last test run did, in a few words. A phone has no room for it. */
function RunState({ run }: { run: AutomationRun | null }) {
  const isPhone = useAppShell().size === "phone"
  if (!run || isPhone) return null
  return (
    <View
      role="status"
      accessibilityLiveRegion="polite"
      className="min-w-0 shrink flex-row items-center gap-(--density-6)"
    >
      {run.status === "running" && <Spinner variant="ring" aria-hidden />}
      <Text tone="muted" tabular numberOfLines={1} className="shrink">
        {run.status === "running"
          ? "Testing"
          : run.status === "stopped"
            ? "Test run stopped"
            : `Test passed · ${run.path.length} steps · ${formatRunDuration(run.durationMs)}`}
      </Text>
    </View>
  )
}

function MenuItems({ groups }: { groups: AutomationMenuEntry[][] }) {
  return groups.map((entries, index) => (
    <React.Fragment key={entries[0]?.id}>
      {index > 0 && <DropdownMenuSeparator />}
      <DropdownMenuGroup>
        {entries.map(({ id, label, icon, onSelect }) => (
          <DropdownMenuItem key={id} onPress={onSelect}>
            {icon}
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
    </React.Fragment>
  ))
}

/** The workflow's name and state, Test run, and the workflow's menu. */
export function AutomationHeader({
  name,
  issueCount,
  run,
  menu,
  onRun,
  onStop,
}: {
  name: string
  issueCount: number
  run: AutomationRun | null
  menu: AutomationMenuEntry[][]
  onRun: () => void
  onStop: () => void
}) {
  return (
    <AppShellHeader>
      <View className="min-w-0 flex-1 flex-row items-center gap-(--density-8)">
        <Text
          role="heading"
          weight="semibold"
          numberOfLines={1}
          className="min-w-0 shrink"
        >
          {name}
        </Text>
        {issueCount > 0 ? (
          <Badge variant="warning" className="shrink-0">
            {issueCount === 1 ? "1 issue" : `${issueCount} issues`}
          </Badge>
        ) : (
          <Badge variant="success" className="shrink-0">
            Live
          </Badge>
        )}
        <RunState run={run} />
      </View>
      <AppShellHeaderActions
        primaryAction={
          run?.status === "running"
            ? {
                id: "stop",
                label: "Stop test",
                icon: CircleStopIcon,
                onSelect: onStop,
              }
            : { id: "run", label: "Test run", icon: PlayIcon, onSelect: onRun }
        }
        menuLabel="Workflow options"
        menu={<MenuItems groups={menu} />}
      />
      <AppShellPanelTrigger panel="step" />
    </AppShellHeader>
  )
}
