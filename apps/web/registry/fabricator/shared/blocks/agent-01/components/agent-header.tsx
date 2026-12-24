"use client"

import { AppShellHeader } from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import { useSidebar } from "@/registry/bases/__base__/ui/sidebar"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The session's name, which is the page's heading, with the repository and
// branch the agent works on. New session comes along while the sidebar that
// holds it is out of sight.

export function AgentHeader({
  title,
  repository,
  branch,
  onNewSession,
}: {
  title: string
  repository: string
  branch: string
  onNewSession: () => void
}) {
  const { isMobile, state } = useSidebar()
  const isSidebarHidden = isMobile || state === "collapsed"

  return (
    <AppShellHeader>
      <div className="flex min-w-0 flex-col">
        <h1 className="truncate text-(length:--type-base-size) leading-(--type-base-leading) weight-semibold">
          {title}
        </h1>
        <p className="flex min-w-0 items-center gap-(--density-4) text-(length:--type-xs-size) leading-(--type-xs-leading) text-muted-foreground">
          <IconPlaceholder
            lucide="GitBranchIcon"
            tabler="IconGitBranch"
            hugeicons="GitBranchIcon"
            phosphor="GitBranchIcon"
            remixicon="RiGitBranchLine"
            aria-hidden="true"
            className="size-(--density-icon-12) shrink-0"
          />
          <span className="truncate font-mono">
            {repository} · {branch}
          </span>
        </p>
      </div>
      {isSidebarHidden && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="New session"
          className="ms-auto"
          onClick={onNewSession}
        >
          <IconPlaceholder
            lucide="SquarePenIcon"
            tabler="IconEdit"
            hugeicons="PencilEdit02Icon"
            phosphor="NotePencilIcon"
            remixicon="RiEditBoxLine"
          />
        </Button>
      )}
    </AppShellHeader>
  )
}
