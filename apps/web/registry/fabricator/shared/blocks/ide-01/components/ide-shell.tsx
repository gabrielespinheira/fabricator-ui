"use client"

import * as React from "react"

import { useShowSide } from "@/registry/bases/__base__/blocks/ide-01/components/ide-command"
import { ideIcons } from "@/registry/bases/__base__/blocks/ide-01/components/ide-icons"
import {
  IdeIconButton,
  useSidePanel,
} from "@/registry/bases/__base__/blocks/ide-01/components/ide-parts"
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
import {
  AppShellBottomNav,
  AppShellBottomNavItem,
  AppShellStatusBar,
  AppShellTitlebar,
  useShortcutLabel,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/registry/bases/__base__/ui/sidebar"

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
  const keys = useShortcutLabel({ keys: "mod+p" })
  return (
    <AppShellTitlebar className="max-md:hidden">
      <div className="grid w-full grid-cols-[1fr_minmax(0,26rem)_1fr] items-center gap-(--density-16)">
        <h1 className="truncate ps-(--density-8) text-(length:--type-base-size) leading-(--type-base-leading) font-medium">
          {project?.name ?? "Opening the project"}
        </h1>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start gap-(--density-8) font-normal text-muted-foreground"
          onClick={onSearch}
        >
          {ideIcons.search}
          <span className="truncate">Search files and commands</span>
          <Kbd className="ms-auto">{keys}</Kbd>
        </Button>
        <div className="flex items-center justify-end">
          <IdeIconButton
            label="Run tests"
            disabled={tests.status === "running" || !project}
            focusableWhenDisabled
            onClick={runTests}
          >
            {ideIcons.run}
          </IdeIconButton>
          <IdeIconButton
            label={bottom.isOpen ? "Hide the panel" : "Show the panel"}
            keys="mod+j"
            aria-expanded={bottom.isOpen}
            onClick={() =>
              bottom.isOpen ? hideBottom() : showBottom(bottom.view)
            }
          >
            {ideIcons.bottom}
          </IdeIconButton>
        </div>
      </div>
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
                    isActive={isOpen}
                    aria-label={
                      count > 0
                        ? `${label}, ${formatCount(count, "file")}`
                        : label
                    }
                    aria-expanded={isOpen}
                    aria-controls={panel.domId}
                    onClick={() => panel.select(id)}
                  >
                    {ideIcons[icon]}
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {count > 0 && (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute end-0 bottom-0 grid h-[1.125em] min-w-[1.125em] place-items-center rounded-full bg-primary px-[0.25em] text-(length:--type-xs-size) leading-none font-medium text-primary-foreground tabular-nums"
                    >
                      {count}
                    </span>
                  )}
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
    <span className="px-(--density-8) tabular-nums">
      Ln {place.line}, Col {place.column}
      {place.selected > 0 && ` (${place.selected} selected)`}
    </span>
  )
}

/** A number beside its icon, with its word for who can't see that. */
function Counted({ count, one }: { count: number; one: string }) {
  return (
    <span className="tabular-nums">
      {count}
      <span className="sr-only">{count === 1 ? ` ${one}` : ` ${one}s`}</span>
    </span>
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
    <AppShellStatusBar className="text-(length:--type-sm-size)">
      {project && (
        <>
          <Button
            variant="ghost"
            size="xs"
            aria-label={
              ahead > 0
                ? `${project.branch} ↑${ahead}, ${formatCount(ahead, "commit")} to push`
                : `${project.branch}, the branch`
            }
            onClick={() => showSide("changes")}
          >
            {ideIcons.changes}
            {project.branch}
            {ahead > 0 && <span className="tabular-nums">↑{ahead}</span>}
          </Button>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => showBottom("problems")}
          >
            {ideIcons.error}
            <Counted count={errors} one="error" />
            {ideIcons.warning}
            <Counted count={warnings} one="warning" />
          </Button>
        </>
      )}
      <div className="ms-auto flex items-center text-muted-foreground">
        {active?.view === "file" && <CaretLabel />}
        {active && (
          <span className="px-(--density-8)">
            {getLanguageLabel(getCodeLanguage(undefined, getName(active.path)))}
          </span>
        )}
      </div>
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
          onClick={() => setSide(id)}
        />
      ))}
      <AppShellBottomNavItem
        label="Run"
        icon={ideIcons.run}
        isActive={side === "run"}
        badge={problems.length > 0 ? problems.length : undefined}
        onClick={() => setSide("run")}
      />
    </AppShellBottomNav>
  )
}
