// The mail block's controls: icon buttons named by a tooltip, menus with
// their triggers, the filter tabs, the compose overlay, the recipient picker,
// the sample files to attach, and the toasts. A touch screen has no keys, so
// the website's shortcut hints aren't shown anywhere.
import * as React from "react"
import { StarIcon } from "@fabricator-ui/icons-react-native"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { Keyboard } from "react-native"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  formatFileSize,
  type MailContact,
  type MailFilter,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import {
  MAIL_SAMPLE_FILES,
  type MailFile,
} from "@/registry/native/blocks/mail-01/lib/mail-sample-files"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/native/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import {
  MultiSelect,
  MultiSelectContent,
  MultiSelectEmpty,
  MultiSelectInput,
  MultiSelectItem,
  MultiSelectList,
  MultiSelectTrigger,
  MultiSelectValue,
} from "@/registry/native/ui/multi-select"
import { toast } from "@/registry/native/ui/sonner"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/native/ui/tabs"
import { Text } from "@/registry/native/ui/text"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

/** One of mailIcons: a component the control sizes and colours. */
export type MailIcon = React.ComponentType

export type MailMenuEntry = {
  id: string
  label: string
  icon: MailIcon
  /** Text at the end of the row: when a snooze ends, or a count. */
  detail?: string
  onSelect: () => void
}

/** Groups of rows, with an optional label per group. */
export type MailMenuGroup = {
  id: string
  label?: string
  entries: MailMenuEntry[]
}

/** A phone's controls take a thumb's target, as the website's coarse pointer does. */
function useIconSize() {
  const { size } = useAppShell()
  return size === "phone" ? "icon" : "icon-sm"
}

/** A star filled with the text's colour, for a starred thread. */
export function MailFilledStar({ size }: { size?: number }) {
  const { color } = useResolveClassNames("text-foreground")
  return (
    <StarIcon
      size={size}
      fill={typeof color === "string" ? color : undefined}
    />
  )
}

/** An icon button named by a tooltip; `isPressed` makes it a toggle. */
export function MailIconButton({
  label,
  onPress,
  isPressed,
  isDisabled = false,
  className,
  children,
}: {
  label: string
  onPress: () => void
  /** For a control that is on or off, such as a star. */
  isPressed?: boolean
  isDisabled?: boolean
  className?: string
  children: React.ReactNode
}) {
  const size = useIconSize()
  const isToggle = isPressed !== undefined
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size={size}
            accessibilityLabel={label}
            disabled={isDisabled}
            {...(isToggle
              ? {
                  accessibilityRole: "togglebutton" as const,
                  accessibilityState: {
                    checked: isPressed,
                    disabled: isDisabled,
                  },
                }
              : {})}
            onPress={onPress}
            className={className}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * A row's detail at its end: a time or a size. The menu's shortcut slot hides
 * on a phone, as keyboard shortcuts should, so a detail gets its own text in
 * the shortcut's look.
 */
function MailMenuDetail({ children }: { children: React.ReactNode }) {
  return (
    <Text className="ms-auto ps-(--density-16) text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
      {children}
    </Text>
  )
}

function MailMenuItems({ groups }: { groups: MailMenuGroup[] }) {
  return groups.map((group, index) => (
    <React.Fragment key={group.id}>
      {index > 0 && <DropdownMenuSeparator />}
      <DropdownMenuGroup>
        {group.label ? (
          <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
        ) : null}
        {group.entries.map(({ id, label, icon: Icon, detail, onSelect }) => (
          <DropdownMenuItem key={id} onPress={onSelect}>
            <Icon />
            {label}
            {detail ? <MailMenuDetail>{detail}</MailMenuDetail> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
    </React.Fragment>
  ))
}

/** An icon button that opens a menu. */
export function MailMenuButton({
  label,
  icon: Icon,
  groups,
  align = "end",
}: {
  label: string
  icon: MailIcon
  groups: MailMenuGroup[]
  align?: "start" | "end"
}) {
  const size = useIconSize()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size={size} accessibilityLabel={label} />
        }
      >
        <Icon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="min-w-60">
        <MailMenuItems groups={groups} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The files to attach: the sample mail's, as the website's file picker would
 * offer yours. `trigger` is the button that opens it. With the keyboard up
 * the menu would open under it, so the keyboard goes first and the menu opens
 * once it has, at the trigger's new place.
 */
export function MailAttachMenu({
  trigger,
  onPick,
  onPickingChange,
  className,
}: {
  trigger: React.ReactElement<{ children?: React.ReactNode }>
  onPick: (file: MailFile) => void
  /** True from the press until the menu closes, keyboard wait included. */
  onPickingChange?: (isPicking: boolean) => void
  /**
   * The menu's own box, around the trigger. An offset goes here: a negative
   * margin on the trigger inside it wraps the trigger's label.
   */
  className?: string
}) {
  const iconSize = parseNumber(useCSSVariable("--density-icon-16"), 16)
  const [open, setOpen] = React.useState(false)
  const isWaiting = React.useRef(false)

  React.useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidHide", () => {
      if (!isWaiting.current) return
      isWaiting.current = false
      setOpen(true)
    })
    return () => subscription.remove()
  }, [])

  const changeOpen = (next: boolean) => {
    onPickingChange?.(next)
    if (next && Keyboard.isVisible()) {
      isWaiting.current = true
      Keyboard.dismiss()
      return
    }
    setOpen(next)
  }

  return (
    <DropdownMenu open={open} onOpenChange={changeOpen} className={className}>
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent align="start" side="top" className="min-w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Sample files</DropdownMenuLabel>
          {MAIL_SAMPLE_FILES.map((file) => (
            <DropdownMenuItem key={file.uri} onPress={() => onPick(file)}>
              <FileTypeIcon name={file.name} size={iconSize} />
              {file.name}
              <MailMenuDetail>{formatFileSize(file.size)}</MailMenuDetail>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const FILTERS: { value: MailFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "starred", label: "Starred" },
]

function isMailFilter(value: unknown): value is MailFilter {
  return FILTERS.some((filter) => filter.value === value)
}

/** What the list shows: one of three, so tabs. */
export function MailFilterTabs({
  value,
  onValueChange,
  children,
}: {
  value: MailFilter
  onValueChange: (filter: MailFilter) => void
  children: React.ReactNode
}) {
  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        if (isMailFilter(next)) onValueChange(next)
      }}
      className="min-h-0 flex-1 gap-0"
    >
      {children}
    </Tabs>
  )
}

export function MailFilterList() {
  return (
    <TabsList accessibilityLabel="Show">
      {FILTERS.map((filter) => (
        <TabsTrigger key={filter.value} value={filter.value}>
          {filter.label}
        </TabsTrigger>
      ))}
    </TabsList>
  )
}

export function MailFilterPanel({
  value,
  children,
}: {
  value: MailFilter
  children: React.ReactNode
}) {
  return (
    <TabsContent value={value} className="min-h-0 flex-1">
      {children}
    </TabsContent>
  )
}

/** Where a message is written: a dialog, or a sheet on phones. */
export function MailComposeOverlay({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: React.ReactNode
}) {
  const { size } = useAppShell()
  if (size === "phone") {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          {children}
        </DrawerContent>
      </Drawer>
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-140">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

type RecipientOption = { value: string; label: string; email: string }

/** People to send to, chosen from contacts and shown as chips. */
export function MailRecipientPicker({
  contacts,
  value,
  onValueChange,
  isInvalid,
}: {
  contacts: MailContact[]
  value: string[]
  onValueChange: (ids: string[]) => void
  isInvalid: boolean
}) {
  const options = React.useMemo<RecipientOption[]>(
    () =>
      contacts.map((contact) => ({
        value: contact.id,
        label: contact.name,
        email: contact.email,
      })),
    [contacts]
  )
  const selected = options.filter((option) => value.includes(option.value))

  return (
    <MultiSelect
      items={options}
      value={selected}
      onValueChange={(next: RecipientOption[]) =>
        onValueChange(next.map((option) => option.value))
      }
    >
      <MultiSelectTrigger
        accessibilityLabel="To"
        aria-invalid={isInvalid || undefined}
      >
        <MultiSelectValue />
        <MultiSelectInput placeholder="Add people" />
      </MultiSelectTrigger>
      <MultiSelectContent>
        <MultiSelectEmpty>No one with that name.</MultiSelectEmpty>
        <MultiSelectList>
          {(option: RecipientOption) => (
            <MultiSelectItem key={option.value} value={option}>
              <Text numberOfLines={1} className="shrink-0">
                {option.label}
              </Text>
              <Text
                tone="muted"
                numberOfLines={1}
                className="ms-auto min-w-0 shrink"
              >
                {option.email}
              </Text>
            </MultiSelectItem>
          )}
        </MultiSelectList>
      </MultiSelectContent>
    </MultiSelect>
  )
}

/** A short report of what just happened, with a way back. */
export function notifyMail(
  message: string,
  action?: { label: string; onSelect: () => void }
) {
  toast(
    message,
    action && { action: { label: action.label, onPress: action.onSelect } }
  )
}
