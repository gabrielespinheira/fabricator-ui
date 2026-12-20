// The members page's controls, on the native components: the website's
// members-controls with the same names, so each part reads as its website
// twin. The toasts are the native Sonner's.
import * as React from "react"
import { ScrollView, View } from "react-native"

import {
  type CheckedAddress,
  getRoleLabel,
  isMemberRole,
  isMembersView,
  MEMBER_ROLES,
  type MemberRole,
  MEMBERS_VIEWS,
  type MembersView,
} from "@/registry/bases/__base__/blocks/members-01/lib/members-model"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/registry/native/ui/alert-dialog"
import { Button } from "@/registry/native/ui/button"
import { Checkbox } from "@/registry/native/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/native/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import {
  MultiSelect,
  MultiSelectValue,
} from "@/registry/native/ui/multi-select"
import { RadioGroup, RadioGroupItem } from "@/registry/native/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import { toast } from "@/registry/native/ui/sonner"
import { Spinner } from "@/registry/native/ui/spinner"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/native/ui/tabs"
import { Text } from "@/registry/native/ui/text"

/** A button that can be off, or busy with what it started. */
export function MembersButton({
  isDisabled = false,
  isPending = false,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "disabled"> & {
  isDisabled?: boolean
  isPending?: boolean
}) {
  return (
    <Button disabled={isDisabled || isPending} aria-busy={isPending} {...props}>
      {isPending ? <Spinner /> : null}
      {children}
    </Button>
  )
}

export type MembersMenuItem = {
  id: string
  label: string
  icon: React.ComponentType
  isDestructive?: boolean
  onSelect: () => void
}

/** Groups of rows, for a menu button or a menu that is already open. */
export function MembersMenuItems({ groups }: { groups: MembersMenuItem[][] }) {
  return groups
    .filter((items) => items.length > 0)
    .map((items, index) => (
      <React.Fragment key={items[0]?.id}>
        {index > 0 ? <DropdownMenuSeparator /> : null}
        <DropdownMenuGroup>
          {items.map(({ id, label, icon: Icon, isDestructive, onSelect }) => (
            <DropdownMenuItem
              key={id}
              variant={isDestructive ? "destructive" : "default"}
              onPress={onSelect}
            >
              <Icon />
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </React.Fragment>
    ))
}

export function MembersMenuButton({
  label,
  icon: Icon,
  groups,
  size = "icon-sm",
  className,
}: {
  label: string
  icon: React.ComponentType
  groups: MembersMenuItem[][]
  size?: "icon" | "icon-sm"
  className?: string
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size={size}
            accessibilityLabel={label}
            className={className}
          />
        }
      >
        <Icon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <MembersMenuItems groups={groups} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** A role as text that opens the roles, each with what it can do. */
export function MembersRolePicker({
  label,
  value,
  note,
  isLocked = false,
  canBeOwner = true,
  onValueChange,
  trigger,
}: {
  label: string
  value: MemberRole | null
  /** Why the role can't change, above the roles. */
  note?: string
  isLocked?: boolean
  canBeOwner?: boolean
  onValueChange: (role: MemberRole) => void
  trigger: {
    variant: "ghost" | "outline"
    className?: string
    content: React.ReactNode
  }
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant={trigger.variant}
            size="sm"
            accessibilityLabel={
              value ? `${label}: ${getRoleLabel(value)}` : label
            }
            className={trigger.className}
          />
        }
      >
        {trigger.content}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72 max-w-full">
        <DropdownMenuGroup>
          {note ? <DropdownMenuLabel>{note}</DropdownMenuLabel> : null}
          <DropdownMenuRadioGroup
            value={value ?? ""}
            onValueChange={(next) => {
              if (isMemberRole(next)) onValueChange(next)
            }}
          >
            {MEMBER_ROLES.filter(
              (role) => canBeOwner || role.value !== "owner"
            ).map((role) => (
              <DropdownMenuRadioItem
                key={role.value}
                value={role.value}
                disabled={isLocked && role.value !== value}
                closeOnClick
                className="h-auto items-start py-(--density-6)"
              >
                <RoleText label={role.label} description={role.description} />
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function RoleText({
  label,
  description,
}: {
  label: string
  description: string
}) {
  return (
    <View className="min-w-0 flex-1 gap-(--density-2)">
      <Text>{label}</Text>
      <Text variant="sm" tone="muted" weight="regular">
        {description}
      </Text>
    </View>
  )
}

/** Which roles the list shows; none chosen is all of them. */
export function MembersRoleFilter({
  value,
  icon: Icon,
  onValueChange,
}: {
  value: MemberRole[]
  icon: React.ComponentType
  onValueChange: (roles: MemberRole[]) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            accessibilityLabel={
              value.length > 0 ? `Role, ${value.length} chosen` : "Role"
            }
          />
        }
      >
        <Icon />
        <Text>Role</Text>
        {value.length > 0 ? <Text tabular>· {value.length}</Text> : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Role</DropdownMenuLabel>
          {MEMBER_ROLES.map((role) => (
            <DropdownMenuCheckboxItem
              key={role.value}
              checked={value.includes(role.value)}
              onCheckedChange={(isOn) =>
                onValueChange(toggle(value, role.value, isOn))
              }
            >
              {role.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function toggle(roles: MemberRole[], role: MemberRole, isOn: boolean) {
  const rest = roles.filter((candidate) => candidate !== role)
  return isOn ? [...rest, role] : rest
}

export function MembersViewTabs({
  value,
  onValueChange,
  children,
}: {
  children: React.ReactNode
  value: MembersView
  onValueChange: (view: MembersView) => void
}) {
  return (
    <Tabs
      className="gap-(--density-12)"
      value={value}
      onValueChange={(next) => {
        if (isMembersView(next)) onValueChange(next)
      }}
    >
      {children}
    </Tabs>
  )
}

export function MembersViewList() {
  return (
    <TabsList accessibilityLabel="Show">
      {MEMBERS_VIEWS.map((view) => (
        <TabsTrigger key={view.value} value={view.value}>
          {view.label}
        </TabsTrigger>
      ))}
    </TabsList>
  )
}

export function MembersViewPanel({
  value,
  children,
}: {
  value: MembersView
  children: React.ReactNode
}) {
  return <TabsContent value={value}>{children}</TabsContent>
}

export function MembersCheckbox({
  label,
  checked,
  onCheckedChange,
}: {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <Checkbox
      accessibilityLabel={label}
      checked={checked}
      onCheckedChange={onCheckedChange}
      hitSlop={8}
    />
  )
}

/** A task over the page: a dialog, and a bottom drawer on phones. */
export function MembersDialog({
  open,
  onOpenChange,
  isPhone,
  title,
  description,
  footer,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  isPhone: boolean
  title: string
  description: string
  footer: React.ReactNode
  children: React.ReactNode
}) {
  if (isPhone) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <SheetSurfaceScrollView
            keyboardShouldPersistTaps="handled"
            className="shrink"
            contentContainerClassName="p-(--density-16)"
          >
            {children}
          </SheetSurfaceScrollView>
          {/* The task's own button first, under the thumb's reach. */}
          <DrawerFooter className="flex-col-reverse">{footer}</DrawerFooter>
        </DrawerContent>
      </Drawer>
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          className="shrink"
          contentContainerClassName="pb-(--density-4)"
        >
          {children}
        </ScrollView>
        <DialogFooter>{footer}</DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** A decision to confirm, with what it needs to know first. */
export function MembersConfirm({
  open,
  onOpenChange,
  title,
  description,
  cancelLabel,
  confirmLabel,
  isDestructive = false,
  isConfirmDisabled = false,
  onConfirm,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  cancelLabel: string
  confirmLabel: string
  isDestructive?: boolean
  isConfirmDisabled?: boolean
  onConfirm: () => void
  children?: React.ReactNode
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={isDestructive ? "destructive" : "default"}
            disabled={isConfirmDisabled}
            onPress={() => {
              onConfirm()
              onOpenChange(false)
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** The frame of the role cards; each card holds a `MembersRadio`. */
export function MembersRadioGroup({
  label,
  value,
  isDisabled = false,
  onValueChange,
  children,
}: {
  label: string
  value: MemberRole
  isDisabled?: boolean
  onValueChange: (value: MemberRole) => void
  children: React.ReactNode
}) {
  return (
    <RadioGroup
      accessibilityLabel={label}
      value={value}
      disabled={isDisabled}
      onValueChange={(next) => {
        if (isMemberRole(next)) onValueChange(next)
      }}
      className="gap-(--density-8)"
    >
      {children}
    </RadioGroup>
  )
}

export function MembersRadio({
  label,
  value,
}: {
  label: string
  value: MemberRole
}) {
  return <RadioGroupItem accessibilityLabel={label} value={value} />
}

// A separator or a pasted list adds what was typed, as the website's Enter,
// comma, semicolon and paste do. A space waits while a name is typed. A
// paste is several characters at once that hold an address and a separator:
// one pasted address waits for Add, as a typed one does.
function isEntered(previous: string, next: string) {
  if (!next.trim()) return false
  const isList = next.includes("@") && /[\s,;]/.test(next.trim())
  if (next.length - previous.length > 1 && isList) return true
  const last = next.slice(-1)
  return (
    last === "," ||
    last === ";" ||
    last === "\n" ||
    (last === " " && next.includes("@") && !next.includes("<"))
  )
}

/**
 * Addresses as chips, removed from their own button, and a field that adds
 * what is typed one at a time or pasted as a list. The website types in the
 * chips' own field; a touch keyboard has no Enter to add with, so here the
 * field has an Add button, as the settings' domains do.
 */
export function MembersAddressBox({
  label,
  addresses,
  draft,
  isDisabled = false,
  renderChip,
  onRemove,
  onDraftChange,
  onAdd,
}: {
  label: string
  addresses: CheckedAddress[]
  draft: string
  isDisabled?: boolean
  renderChip: (email: string) => React.ReactNode
  onRemove: (emails: string[]) => void
  onDraftChange: (draft: string) => void
  onAdd: (text: string) => void
}) {
  const emails = addresses.map(({ email }) => email)
  // The text as the field last reported it: keys can arrive faster than the
  // draft comes back, and a stale draft would read two keys as a paste.
  const typed = React.useRef(draft)
  const add = (text: string) => {
    typed.current = ""
    onAdd(text)
  }

  return (
    <MultiSelect<string>
      items={emails}
      open={false}
      value={emails}
      disabled={isDisabled}
      onValueChange={(next) =>
        onRemove(emails.filter((email) => !next.includes(email)))
      }
    >
      <View className="gap-(--density-8)">
        {emails.length > 0 ? (
          <MultiSelectValue<string> accessibilityLabel={label}>
            {renderChip}
          </MultiSelectValue>
        ) : null}
        <InputGroup>
          <InputGroupInput
            type="email"
            accessibilityLabel={label}
            accessibilityHint="Paste a list from anywhere, names included."
            value={draft}
            editable={!isDisabled}
            onChangeText={(next) => {
              const previous = typed.current
              typed.current = next
              if (isEntered(previous, next)) add(next)
              else onDraftChange(next)
            }}
            onSubmitEditing={() => add(draft)}
            onBlur={() => add(draft)}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
            placeholder="maya@acme.com, Tom Becker <tom@acme.com>"
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              disabled={isDisabled || !draft.trim()}
              onPress={() => add(draft)}
            >
              Add
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </View>
    </MultiSelect>
  )
}

export type MembersSelectOption = { value: string; label: string }

export function MembersSelect({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string
  value: string
  options: MembersSelectOption[]
  onValueChange: (value: string) => void
}) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next)
      }}
    >
      <SelectTrigger accessibilityLabel={label} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

/** A short report, with Undo when it can be undone. */
export function notifyMembers(title: string, undo?: () => void) {
  toast(title, undo && { action: { label: "Undo", onPress: undo } })
}
