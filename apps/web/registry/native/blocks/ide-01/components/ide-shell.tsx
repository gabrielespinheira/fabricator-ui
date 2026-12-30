import * as React from "react"
import { View } from "react-native"

import {
  type IdeSide,
  useIdeContext,
} from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  formatCount,
  getName,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import {
  getCodeLanguage,
  getLanguageLabel,
} from "@/registry/bases/__base__/lib/syntax-language-model"
import { useShowSide } from "@/registry/native/blocks/ide-01/components/ide-command"
import { ideIcons } from "@/registry/native/blocks/ide-01/components/ide-icons"
import {
  IdeIconButton,
  useSidePanel,
} from "@/registry/native/blocks/ide-01/components/ide-parts"
import {
  AppShellBottomNav,
  AppShellBottomNavItem,
  AppShellStatusBar,
  AppShellTitlebar,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"

const SIDES = [
  { id: "files", label: "Files", icon: "files" },
  { id: "search", label: "Search", icon: "search" },
  { id: "changes", label: "Changes", icon: "changes" },
] as const satisfies readonly {
  id: IdeSide
  label: string
  icon: keyof typeof ideIcons
}[]

/** The row over everything: the project, and a way to anything in it. */
export function IdeTitlebar({ onSearch }: { onSearch: () => void }) {
  const { bottom, hideBottom, project, runTests, showBottom, tests } =
    useIdeContext()
  return (
    <AppShellTitlebar>
      <View className="flex-1 flex-row items-center gap-(--density-16)">
        <Text
          role="heading"
          aria-level={1}
          weight="medium"
          numberOfLines={1}
          className="min-w-0 flex-1 ps-(--density-8)"
        >
          {project?.name ?? "Opening the project"}
        </Text>
        <Button
          variant="outline"
          size="sm"
          className="w-full max-w-104 shrink justify-start"
          onPress={onSearch}
        >
          {ideIcons.search}
          <Text tone="muted" numberOfLines={1} className="min-w-0 flex-1">
            Search files and commands
          </Text>
        </Button>
        <View className="min-w-0 flex-1 flex-row items-center justify-end">
          <IdeIconButton
            label="Run tests"
            disabled={tests.status === "running" || !project}
            onPress={runTests}
          >
            {ideIcons.run}
          </IdeIconButton>
          <IdeIconButton
            label={bottom.isOpen ? "Hide the panel" : "Show the panel"}
            onPress={() =>
              bottom.isOpen ? hideBottom() : showBottom(bottom.view)
            }
          >
            {ideIcons.bottom}
          </IdeIconButton>
        </View>
      </View>
    </AppShellTitlebar>
  )
}

/** Switches the column beside the code, and closes it on a second press. */
export function IdeRail() {
  const { changes } = useIdeContext()
  const panel = useSidePanel()
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {SIDES.map(({ id, label, icon }) => {
              const count = id === "changes" ? changes.length : 0
              const isOpen = panel.open && panel.view === id
              return (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    tooltip={label}
                    icon={ideIcons[icon]}
                    isActive={isOpen}
                    aria-expanded={isOpen}
                    accessibilityLabel={
                      count > 0
                        ? `${label}, ${formatCount(count, "file")}`
                        : label
                    }
                    onPress={() => panel.select(id)}
                  >
                    {label}
                  </SidebarMenuButton>
                  {count > 0 ? (
                    <View
                      aria-hidden
                      pointerEvents="none"
                      className="absolute end-0 bottom-0 h-(--density-16) min-w-(--density-16) items-center justify-center rounded-full bg-primary px-(--density-4)"
                    >
                      <Text
                        variant="xs"
                        weight="medium"
                        tabular
                        className="text-primary-foreground"
                      >
                        {count}
                      </Text>
                    </View>
                  ) : null}
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}

/** Where the caret is. Alone, since it changes at every key. */
function CaretLabel() {
  const { caret } = useIdeContext()
  const place = React.useSyncExternalStore(
    caret.subscribe,
    caret.get,
    caret.get
  )
  if (!place) return null
  return (
    <Text variant="sm" tone="muted" tabular className="px-(--density-8)">
      {`Ln ${place.line}, Col ${place.column}`}
      {place.selected > 0 ? ` (${place.selected} selected)` : null}
    </Text>
  )
}

/** The row under everything: the branch, what's wrong and where you are. */
export function IdeStatusBar() {
  const { ahead, problems, project, showBottom, tabs } = useIdeContext()
  const showSide = useShowSide()
  const { active } = tabs
  const errors = problems.filter(({ severity }) => severity === "error").length
  const warnings = problems.length - errors
  return (
    <AppShellStatusBar>
      {project ? (
        <>
          <Button
            variant="ghost"
            size="xs"
            accessibilityLabel={
              ahead > 0
                ? `${project.branch}, ${formatCount(ahead, "commit")} to push`
                : `${project.branch}, the branch`
            }
            onPress={() => showSide("changes")}
          >
            {ideIcons.changes}
            {ahead > 0 ? `${project.branch} ↑${ahead}` : project.branch}
          </Button>
          <Button
            variant="ghost"
            size="xs"
            accessibilityLabel={`${formatCount(errors, "error")}, ${formatCount(warnings, "warning")}`}
            onPress={() => showBottom("problems")}
          >
            {ideIcons.error}
            {String(errors)}
            {ideIcons.warning}
            {String(warnings)}
          </Button>
        </>
      ) : null}
      <View className="ms-auto flex-row items-center">
        {active?.view === "file" ? <CaretLabel /> : null}
        {active ? (
          <Text variant="sm" tone="muted" className="px-(--density-8)">
            {getLanguageLabel(getCodeLanguage(undefined, getName(active.path)))}
          </Text>
        ) : null}
      </View>
    </AppShellStatusBar>
  )
}

/** A phone's places. A file that's open brings its own bar. */
export function IdeTabs() {
  const { changes, problems, setSide, side } = useIdeContext()
  return (
    <AppShellBottomNav>
      {SIDES.map(({ id, label, icon }) => (
        <AppShellBottomNavItem
          key={id}
          label={label}
          icon={ideIcons[icon]}
          isActive={side === id}
          badge={
            id === "changes" && changes.length > 0 ? changes.length : undefined
          }
          onPress={() => setSide(id)}
        />
      ))}
      <AppShellBottomNavItem
        label="Run"
        icon={ideIcons.run}
        isActive={side === "run"}
        badge={problems.length > 0 ? problems.length : undefined}
        onPress={() => setSide("run")}
      />
    </AppShellBottomNav>
  )
}
