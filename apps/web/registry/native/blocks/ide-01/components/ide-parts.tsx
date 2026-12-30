import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import {
  KeyboardAvoidingView,
  useKeyboardState,
} from "react-native-keyboard-controller"
import { useCSSVariable } from "uniwind"

import {
  FILE_TREE_STATUSES,
  type FileTreeStatus,
} from "@/registry/bases/__base__/lib/file-tree-model"
import { ideIcons } from "@/registry/native/blocks/ide-01/components/ide-icons"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShellContent,
  AppShellHeader,
  AppShellPageTitle,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useAppShell,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { SubSidebarPageInsetContext } from "@/registry/native/ui/sidebar"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { toast } from "@/registry/native/ui/sonner"
import { Text, TextStyle } from "@/registry/native/ui/text"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

/** A short report of what just happened, with a way back. */
export function notifyIde(
  message: string,
  action?: { label: string; onSelect: () => void }
) {
  toast(
    message,
    action && { action: { label: action.label, onPress: action.onSelect } }
  )
}

/** The id of the column beside the code, which the rail switches. */
export const SIDE_PANEL = "side"
export const useSidePanel = () => useShellPanel(SIDE_PANEL)

/** An icon beside text, where nothing sizes it. */
export function IdeIcon({ children }: { children: React.ReactNode }) {
  const size = parseNumber(useCSSVariable("--density-icon-16"), 16)
  return <IconProvider size={size}>{children}</IconProvider>
}

/** A page that fills its room and scrolls inside, clear of a phone's bar. */
export function IdePage({
  hasFields = false,
  children,
}: {
  /** It makes room for the keyboard. The code does that by itself. */
  hasFields?: boolean
  children: React.ReactNode
}) {
  const { size } = useAppShell()
  const clearance = React.use(SubSidebarPageInsetContext) ?? 0
  // The keyboard is over the bar, so the room is needed once.
  const isTyping = useKeyboardState(({ isVisible }) => isVisible) && hasFields
  const page = (
    <View
      className="min-h-0 flex-1"
      style={
        size === "phone" && !isTyping ? { paddingBottom: clearance } : undefined
      }
    >
      {children}
    </View>
  )
  if (!hasFields) return page
  return (
    <KeyboardAvoidingView
      behavior="padding"
      automaticOffset
      style={{ flex: 1, minHeight: 0 }}
    >
      {page}
    </KeyboardAvoidingView>
  )
}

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
          <AppShellPageTitle numberOfLines={1} className="min-w-0 flex-1">
            {title}
          </AppShellPageTitle>
          {actions}
        </AppShellHeader>
        <AppShellContent key={title}>{children}</AppShellContent>
      </>
    )
  return (
    <>
      <AppShellPanelHeader>
        <AppShellPanelTitle>{title}</AppShellPanelTitle>
        <View className="ms-auto shrink-0 flex-row items-center">
          {actions}
        </View>
      </AppShellPanelHeader>
      <AppShellPanelContent keyboardShouldPersistTaps="handled">
        {children}
      </AppShellPanelContent>
    </>
  )
}

/** An icon button, named by a tooltip on a long press. */
export function IdeIconButton({
  label,
  size,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "accessibilityLabel"> & {
  label: string
}) {
  const shell = useAppShell()
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            // A phone's controls take a thumb's target.
            size={size ?? (shell.size === "phone" ? "icon" : "icon-sm")}
            accessibilityLabel={label}
            {...props}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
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
    <Text
      weight="medium"
      accessibilityLabel={label}
      className={cn(
        "w-(--density-20) shrink-0 text-center",
        STATUS_COLORS[status]
      )}
    >
      {letter}
    </Text>
  )
}

/** One line of a list: what it is, and what to do to it. */
export function IdeRow({
  icon,
  description,
  actions,
  end,
  isCurrent = false,
  isWrapped = false,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  icon?: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  /** Stays at the end, after the actions. */
  end?: React.ReactNode
  isCurrent?: boolean
  /** Shows all of a sentence, on as many lines as it takes. */
  isWrapped?: boolean
  children: React.ReactNode
}) {
  return (
    <View
      data-current={isCurrent}
      className="min-h-11 flex-row items-center rounded-(--radius-control) pe-(--density-6) data-[current=true]:bg-active"
    >
      <Pressable
        role="button"
        accessibilityState={{ selected: isCurrent }}
        className="min-w-0 flex-1 flex-row items-center gap-(--density-6) self-stretch rounded-(--radius-control) ps-(--density-8) pe-(--density-4) active:bg-hover"
        {...props}
      >
        <IdeIcon>{icon}</IdeIcon>
        <Text
          numberOfLines={isWrapped ? undefined : 1}
          className={cn("min-w-0 flex-1", isWrapped && "py-(--density-6)")}
        >
          {children}
          {description ? (
            <Text tone="muted">
              {"  "}
              {description}
            </Text>
          ) : null}
        </Text>
      </Pressable>
      {actions}
      {end}
    </View>
  )
}

const ROWS = ["58%", "44%", "66%", "38%", "52%", "60%"] as const

/** Rows where a list will be, while the project opens. */
export function IdeListSkeleton() {
  return (
    <View className="px-(--density-8)">
      {ROWS.map((width) => (
        <View key={width} className="h-11 justify-center px-(--density-8)">
          <Skeleton className="h-(--density-12)" style={{ width }} />
        </View>
      ))}
    </View>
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
    <View className="min-h-(--density-36) flex-row items-center gap-(--density-6) ps-(--density-8) pe-(--density-6)">
      <Text role="heading" aria-level={3} variant="sm" weight="medium">
        {children}
      </Text>
      {count === undefined ? null : (
        <Text variant="sm" tone="muted" tabular>
          {count}
        </Text>
      )}
      <View className="ms-auto flex-row items-center">{actions}</View>
    </View>
  )
}

/** An error's or a warning's mark, named. */
export function IdeSeverity({ severity }: { severity: "error" | "warning" }) {
  return (
    <TextStyle
      className={
        severity === "error" ? "text-destructive-text" : "text-warning-text"
      }
    >
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={severity === "error" ? "Error" : "Warning"}
      >
        <IdeIcon>{ideIcons[severity]}</IdeIcon>
      </View>
    </TextStyle>
  )
}
