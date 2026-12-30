"use client"

// The bar across the top of a Record View: where the record lives, and what
// can be done to it, drawn from the view's commands.
import * as React from "react"
import { cn } from "cn"

import {
  RECORD_VIEW_HEADER_SURFACE,
  RecordViewProvider,
  useRecordView,
  useRecordViewContext,
} from "@/registry/bases/__base__/hooks/use-record-view"
import {
  type CommandView,
  getAriaShortcut,
  getCommandMenu,
  isApplePlatform,
} from "@/registry/bases/__base__/lib/command-set"
import {
  type RecordViewMode,
  type RecordViewProps,
} from "@/registry/bases/__base__/lib/record-view-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { ControlMenu } from "@/registry/bases/__base__/ui/control-menu"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const modeIcons: Record<RecordViewMode, React.ReactNode> = {
  side: (
    <IconPlaceholder
      lucide="PanelLeftIcon"
      tabler="IconLayoutSidebar"
      hugeicons="SidebarLeftIcon"
      phosphor="SidebarIcon"
      remixicon="RiSideBarLine"
      className="rotate-180"
    />
  ),
  center: (
    <IconPlaceholder
      lucide="SquareIcon"
      tabler="IconPlayerStopFilled"
      hugeicons="StopIcon"
      phosphor="StopIcon"
      remixicon="RiStopFill"
    />
  ),
  page: (
    <IconPlaceholder
      lucide="MaximizeIcon"
      tabler="IconMaximize"
      hugeicons="ArrowExpandIcon"
      phosphor="CornersOutIcon"
      remixicon="RiFullscreenLine"
    />
  ),
}

/** The drawing of a mode, for its menu. */
function RecordViewModeIcon({ mode }: { mode: RecordViewMode }) {
  return modeIcons[mode]
}

/** The icon of a command of ours. */
function getRecordViewCommandIcon(
  id: string,
  mode: RecordViewMode
): React.ReactNode {
  switch (id) {
    case "copy-link":
      return (
        <IconPlaceholder
          lucide="LinkIcon"
          tabler="IconLink"
          hugeicons="LinkIcon"
          phosphor="LinkIcon"
          remixicon="RiLinksLine"
        />
      )
    case "change-mode":
      return modeIcons[mode]
    case "mode-side":
      return modeIcons.side
    case "mode-center":
      return modeIcons.center
    case "mode-page":
      return modeIcons.page
    case "close":
      return (
        <IconPlaceholder
          lucide="XIcon"
          tabler="IconX"
          hugeicons="Cancel01Icon"
          phosphor="XIcon"
          remixicon="RiCloseLine"
        />
      )
    default:
      return undefined
  }
}

type RecordViewHeaderProps = Omit<React.ComponentProps<"header">, "title"> &
  Pick<RecordViewProps, "context" | "description" | "actions"> & {
    /** Outside a `RecordViewRoot`, closes the record. */
    onOpenChange?: RecordViewProps["onOpenChange"]
    isReadOnly?: boolean
    onCopyLink?: RecordViewProps["onCopyLink"]
    /** A menu of modes of your own, before `actions`. */
    modeMenu?: React.ReactNode
  }

/**
 * The bar itself. What's inside replaces what it draws: `context`, or else the
 * `description`, and the header's commands.
 */
function RecordViewHeader({
  onOpenChange,
  isReadOnly,
  onCopyLink,
  ...props
}: RecordViewHeaderProps) {
  const bar = <RecordViewHeaderBar {...props} />
  return onOpenChange ? (
    <OwnRecordView
      onOpenChange={onOpenChange}
      isReadOnly={isReadOnly}
      onCopyLink={onCopyLink}
    >
      {bar}
    </OwnRecordView>
  ) : (
    bar
  )
}

/** A view for a header that stands on its own. */
function OwnRecordView({
  children,
  ...options
}: Pick<RecordViewHeaderProps, "isReadOnly" | "onCopyLink" | "children"> & {
  onOpenChange: RecordViewProps["onOpenChange"]
}) {
  const view = useRecordView({ open: true, title: "", ...options })
  return <RecordViewProvider view={view}>{children}</RecordViewProvider>
}

function RecordViewHeaderBar({
  context,
  description,
  actions,
  modeMenu,
  className,
  children,
  ...props
}: Omit<RecordViewHeaderProps, "onOpenChange" | "isReadOnly" | "onCopyLink">) {
  return (
    <header
      data-slot="record-view-header"
      className={cn(
        "cn-record-view-header flex shrink-0 items-center",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          <RecordViewHeaderContext>
            {context ?? description}
          </RecordViewHeaderContext>
          <RecordViewActions>
            {modeMenu}
            {actions}
          </RecordViewActions>
        </>
      )}
    </header>
  )
}

/** Where the record lives, and that it's read only when it is. */
function RecordViewHeaderContext({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { isReadOnly, labels } = useRecordViewContext()
  return (
    <div
      data-slot="record-view-context"
      className={cn(
        "cn-record-view-context flex min-w-0 flex-1 items-center",
        className
      )}
      {...props}
    >
      {typeof children === "string" ? (
        <span className="truncate">{children}</span>
      ) : (
        children
      )}
      {isReadOnly && (
        <span role="status" className="cn-record-view-badge shrink-0">
          {labels.readOnly}
        </span>
      )}
    </div>
  )
}

/**
 * The commands of the header as buttons, in their order. What's inside goes
 * before Close.
 */
function RecordViewActions({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const view = useRecordViewContext()
  const commands = view.getCommands(RECORD_VIEW_HEADER_SURFACE, {
    surface: RECORD_VIEW_HEADER_SURFACE,
  })
  const isBeforeClose = commands.at(-1)?.id === "close"
  return (
    <div
      data-slot="record-view-actions"
      className={cn(
        "cn-record-view-actions flex shrink-0 items-center",
        className
      )}
      {...props}
    >
      {commands.map((command) => (
        <React.Fragment key={command.id}>
          {isBeforeClose && command.id === "close" && children}
          <RecordViewCommandButton command={command} />
        </React.Fragment>
      ))}
      {!isBeforeClose && children}
    </div>
  )
}

/** One command of the header: a button, or the menu of a command with items. */
function RecordViewCommandButton({ command }: { command: CommandView }) {
  const view = useRecordViewContext()
  const { id, label, shortcut, isToggle, isActive, canRun, items } = command
  const icon = command.icon ?? getRecordViewCommandIcon(id, view.mode)
  if (id === "change-mode" && items) return <RecordViewModeMenu />
  if (items)
    return (
      <ControlMenu
        label={label}
        size={icon ? "icon-sm" : "sm"}
        align="end"
        isRaised
        groups={getCommandMenu(items, (item) =>
          view.runCommand(item, {
            source: "menu",
            surface: RECORD_VIEW_HEADER_SURFACE,
          })
        )}
      >
        {icon ?? label}
      </ControlMenu>
    )
  if (id === "copy-link") return <RecordViewCopyLink command={command} />
  return (
    <Button
      size={icon ? "icon-sm" : "sm"}
      variant="ghost"
      aria-label={icon ? label : undefined}
      aria-pressed={isToggle ? isActive : undefined}
      aria-keyshortcuts={
        shortcut && getAriaShortcut(shortcut, { isMac: isApplePlatform() })
      }
      disabled={!canRun}
      onClick={() =>
        view.runCommand(id, {
          source: "button",
          surface: RECORD_VIEW_HEADER_SURFACE,
        })
      }
    >
      {icon ?? label}
    </Button>
  )
}

/** Says for a moment that the link was copied, once it was. */
function RecordViewCopyLink({ command }: { command: CommandView }) {
  const view = useRecordViewContext()
  const [isCopied, setIsCopied] = React.useState(false)
  React.useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), 1600)
    return () => clearTimeout(timer)
  }, [isCopied])
  async function copy() {
    await view.startCommand(command.id, {
      source: "button",
      surface: RECORD_VIEW_HEADER_SURFACE,
    })
    setIsCopied(true)
  }
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      aria-label={isCopied ? view.labels.linkCopied : command.label}
      disabled={!command.canRun}
      onClick={() => void copy()}
    >
      {isCopied ? (
        <IconPlaceholder
          lucide="CheckIcon"
          tabler="IconCheck"
          hugeicons="Tick02Icon"
          phosphor="CheckIcon"
          remixicon="RiCheckLine"
        />
      ) : (
        (command.icon ?? getRecordViewCommandIcon(command.id, view.mode))
      )}
    </Button>
  )
}

/** The menu that opens the record in another mode. */
function RecordViewModeMenu() {
  const view = useRecordViewContext()
  const details = {
    source: "menu",
    surface: RECORD_VIEW_HEADER_SURFACE,
  } as const
  const command = view.getCommand("change-mode", details)
  if (!command?.items) return null
  const modes = command.items.filter(({ isToggle }) => isToggle)
  const others = command.items.filter(({ isToggle }) => !isToggle)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={!command.canRun}
        render={
          <Button size="icon-sm" variant="ghost" aria-label={command.label} />
        }
      >
        {command.icon ?? <RecordViewModeIcon mode={view.mode} />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="cn-record-view-menu">
        <DropdownMenuRadioGroup
          value={modes.find(({ isActive }) => isActive)?.id ?? null}
        >
          {modes.map(({ id, label, icon, canRun }) => (
            <DropdownMenuRadioItem
              key={id}
              value={id}
              closeOnClick
              disabled={!canRun}
              onClick={() => view.runCommand(id, details)}
            >
              {icon ?? getRecordViewCommandIcon(id, view.mode)}
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {others.map(({ id, label, icon, canRun }) => (
          <DropdownMenuItem
            key={id}
            disabled={!canRun}
            onClick={() => view.runCommand(id, details)}
          >
            {icon}
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export {
  getRecordViewCommandIcon,
  RecordViewActions,
  RecordViewCommandButton,
  RecordViewHeader,
  RecordViewHeaderContext,
  RecordViewModeIcon,
  RecordViewModeMenu,
  type RecordViewHeaderProps,
}
