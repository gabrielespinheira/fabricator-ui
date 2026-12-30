"use client"

import * as React from "react"
import { cn } from "cn"

import { ideIcons } from "@/registry/bases/__base__/blocks/ide-01/components/ide-icons"
import type { FileTreeStatus } from "@/registry/bases/__base__/lib/file-tree-model"
import { FILE_TREE_STATUSES } from "@/registry/bases/__base__/lib/file-tree-model"
import {
  AppShellContent,
  AppShellHeader,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useAppShell,
  useShellPanel,
  useShortcutLabel,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { toast } from "@/registry/bases/__base__/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

/** A short report of what just happened, with a way back. */
export function notifyIde(
  message: string,
  action?: { label: string; onSelect: () => void }
) {
  const id = toast.add({
    title: message,
    actionProps: action && {
      children: action.label,
      onClick: () => {
        action.onSelect()
        toast.close(id)
      },
    },
  })
}

/** The id of the column beside the code, which the rail switches. */
export const SIDE_PANEL = "side"
export const useSidePanel = () => useShellPanel(SIDE_PANEL)

/** A list with its title and actions: a column's, or a phone's whole page. */
export function IdeSideFrame({
  title,
  actions,
  children,
}: {
  title: string
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  const { size } = useAppShell()
  if (size === "phone")
    return (
      <>
        <AppShellHeader trigger="never">
          <h1 className="min-w-0 flex-1 truncate ps-(--density-4) text-(length:--type-lg-size) leading-(--type-lg-leading) font-semibold">
            {title}
          </h1>
          {actions}
        </AppShellHeader>
        <AppShellContent key={title}>{children}</AppShellContent>
      </>
    )
  return (
    <>
      <AppShellPanelHeader className="[--app-shell-control-inset:var(--density-8)] [--app-shell-panel-trigger-room:0px]">
        <AppShellPanelTitle role="heading" aria-level={2}>
          {title}
        </AppShellPanelTitle>
        <div className="ms-auto flex items-center">{actions}</div>
      </AppShellPanelHeader>
      <AppShellPanelContent>{children}</AppShellPanelContent>
    </>
  )
}

/** An icon button named by a tooltip, with its keys. */
export function IdeIconButton({
  label,
  keys,
  isPressed,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "aria-label"> & {
  label: string
  /** As the shell writes them: "mod+j". */
  keys?: string
  isPressed?: boolean
}) {
  const shortcut = useShortcutLabel({ keys: keys ?? null })
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-pressed={isPressed}
            {...props}
          />
        }
      />
      <TooltipContent>
        {label}
        {shortcut && <Kbd>{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  )
}

const STATUS_COLORS: Record<FileTreeStatus, string> = {
  modified: "text-warning-text",
  added: "text-success-text",
  untracked: "text-success-text",
  renamed: "text-info-text",
  deleted: "text-destructive-text",
  conflict: "text-destructive-text",
}

/** What happened to a file, as the letter git uses. */
export function IdeStatusMark({ status }: { status: FileTreeStatus }) {
  const { letter, label } = FILE_TREE_STATUSES[status]
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        "w-[1.25em] shrink-0 text-center font-medium",
        STATUS_COLORS[status]
      )}
    >
      {letter}
    </span>
  )
}

/** One line of a list: what it is, and what to do to it while it's pointed at. */
export function IdeRow({
  icon,
  description,
  actions,
  end,
  isCurrent = false,
  isWrapped = false,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & {
  icon?: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  /** Stays at the end, after the actions. */
  end?: React.ReactNode
  isCurrent?: boolean
  /** Shows all of a sentence, on as many lines as it takes. */
  isWrapped?: boolean
}) {
  return (
    <div
      data-current={isCurrent ? "" : undefined}
      className="group/row flex min-h-(--density-28) items-center rounded-(--radius-control) pe-(--density-6) text-(length:--type-base-size) leading-(--type-base-leading) hover:bg-hover has-[>button:focus-visible]:ring-2 has-[>button:focus-visible]:ring-ring data-current:bg-active pointer-coarse:min-h-(--density-40)"
    >
      <button
        type="button"
        aria-current={isCurrent ? "true" : undefined}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-(--density-6) self-stretch ps-(--density-8) pe-(--density-4) text-start outline-none [&_svg]:size-(--density-icon-16) [&_svg]:shrink-0",
          className
        )}
        {...props}
      >
        {icon}
        <span
          className={cn(
            "min-w-0",
            isWrapped ? "py-(--density-4) text-pretty" : "truncate"
          )}
        >
          {children}
          {description && (
            <span
              className={cn(
                "text-muted-foreground",
                isWrapped ? "inline-block" : "ms-(--density-6)"
              )}
            >
              {isWrapped && <>&nbsp;</>}
              {description}
            </span>
          )}
        </span>
      </button>
      {actions && (
        <div className="hidden shrink-0 items-center group-focus-within/row:flex group-hover/row:flex pointer-coarse:flex">
          {actions}
        </div>
      )}
      {end}
    </div>
  )
}

const ROWS = ["58%", "44%", "66%", "38%", "52%", "60%"] as const

/** Rows where a list will be, while the project opens. */
export function IdeListSkeleton() {
  return (
    <div className="px-(--density-8)">
      {ROWS.map((width) => (
        <div
          key={width}
          className="flex h-(--density-28) items-center px-(--density-8) pointer-coarse:h-(--density-40)"
        >
          <Skeleton className="h-(--density-12)" style={{ width }} />
        </div>
      ))}
    </div>
  )
}

/** A list's title, how many are in it, and what to do to all of them. */
export function IdeListTitle({
  count,
  children,
  actions,
}: {
  count?: number
  children: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="flex min-h-(--density-32) items-center gap-(--density-6) ps-(--density-8) pe-(--density-6) text-(length:--type-sm-size) leading-(--type-sm-leading) font-medium">
      <h3>{children}</h3>
      {count !== undefined && (
        <span className="text-muted-foreground tabular-nums">{count}</span>
      )}
      {actions && <div className="ms-auto flex items-center">{actions}</div>}
    </div>
  )
}

/** An error's or a warning's mark, named. */
export function IdeSeverity({ severity }: { severity: "error" | "warning" }) {
  return (
    <span
      role="img"
      aria-label={severity === "error" ? "Error" : "Warning"}
      className={cn(
        "flex shrink-0 [&_svg]:size-(--density-icon-16)",
        severity === "error" ? "text-destructive-text" : "text-warning-text"
      )}
    >
      {ideIcons[severity]}
    </span>
  )
}
