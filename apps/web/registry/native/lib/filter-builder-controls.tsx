// What the filter builder and the sort builder share: the button that opens a
// sheet of choices, the picker of a property, the row's menu, and the button
// that opens a whole builder in a drawer.
import * as React from "react"
import {
  ChevronDownIcon,
  EllipsisIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { ScrollView, View } from "react-native"

import {
  type CommandView,
  getCommandMenu,
} from "@/registry/fabricator/shared/lib/command-set"
import { type PropertyDefinition } from "@/registry/fabricator/shared/lib/property-types"
import {
  type ControlMenuGroup,
  ControlSheet,
} from "@/registry/native/lib/control-sheet"
import {
  PropertyIcon,
  useMutedColor,
} from "@/registry/native/lib/property-marks"
import { Button } from "@/registry/native/ui/button"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { Text } from "@/registry/native/ui/text"

/** From here a row has room for one line: the website's `@lg`. */
const WIDE_BUILDER = 512

const BuilderWidthContext = React.createContext(0)

/**
 * Lays its rows out by its own width, on one line where there is room. It
 * takes its parent's width: hugging its rows, one line would make it narrow.
 */
function BuilderPanel({
  className,
  children,
  onLayout,
  ...props
}: React.ComponentProps<typeof View>) {
  const [width, setWidth] = React.useState(0)
  return (
    <View
      className={cn("flex-col self-stretch", className)}
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width)
        onLayout?.(event)
      }}
      {...props}
    >
      <BuilderWidthContext value={width}>{children}</BuilderWidthContext>
    </View>
  )
}

/** Whether a row fits on one line. */
function useWideBuilder() {
  return React.use(BuilderWidthContext) >= WIDE_BUILDER
}

function PickerChevron() {
  return <ChevronDownIcon size={14} color={useMutedColor()} />
}

/** What a picker shows, cut at its end, and its chevron. */
function PickerText({
  text,
  placeholder,
}: {
  text?: string
  placeholder?: string
}) {
  return (
    <>
      <Text
        numberOfLines={1}
        data-placeholder={!text}
        className="cn-filter-builder-text min-w-0 flex-1"
      >
        {text || placeholder}
      </Text>
      <PickerChevron />
    </>
  )
}

type BuilderPickerProps = {
  /** Names the sheet. */
  label: string
  /** The button's name, with what is picked. */
  triggerLabel?: string
  groups: readonly ControlMenuGroup[]
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  className?: string
  children: React.ReactNode
}

/** A button that opens a sheet of choices. */
function BuilderPicker({
  label,
  triggerLabel = label,
  groups,
  variant = "outline",
  size,
  className,
  children,
}: BuilderPickerProps) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <Button
        variant={variant}
        size={size}
        accessibilityLabel={triggerLabel}
        aria-haspopup="menu"
        className={className}
        onPress={() => setOpen(true)}
      >
        {children}
      </Button>
      <ControlSheet
        open={open}
        onOpenChange={setOpen}
        label={label}
        groups={groups}
      />
    </>
  )
}

/** Every property with its icon, to pick one. */
function BuilderPropertyPicker({
  properties,
  selected,
  onSelect,
  ...picker
}: Omit<BuilderPickerProps, "groups"> & {
  properties: readonly PropertyDefinition[]
  selected?: string
  onSelect: (property: PropertyDefinition) => void
}) {
  return (
    <BuilderPicker
      {...picker}
      groups={[
        {
          id: "properties",
          items: properties.map((property) => ({
            type: "check",
            id: property.id,
            label: property.name,
            icon: <PropertyIcon property={property} />,
            isChecked: property.id === selected,
            onSelect: () => onSelect(property),
          })),
        },
      ]}
    />
  )
}

/** The ⋯ of a row; nothing while no command is offered in it. */
function BuilderMenu({
  label,
  commands,
  onRun,
  className,
}: {
  label: string
  commands: readonly CommandView[]
  onRun: (id: string) => void
  className?: string
}) {
  const color = useMutedColor()
  if (commands.length === 0) return null
  return (
    <View
      data-slot="filter-builder-menu"
      className={cn("ms-auto shrink-0", className)}
    >
      <BuilderPicker
        label={label}
        variant="ghost"
        size="icon"
        groups={getCommandMenu(commands, onRun)}
      >
        <EllipsisIcon color={color} />
      </BuilderPicker>
    </View>
  )
}

type BuilderPopoverProps = {
  /** Names the drawer. */
  label: string
  /** The button's name, with how many are on. */
  triggerLabel: string
  /** What the button shows. */
  trigger: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  /** Kept so code moves across: a drawer has no side to line up with. */
  align?: "start" | "center" | "end"
  className?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}

/** A button that opens a builder in a drawer. */
function BuilderPopover({
  label,
  triggerLabel,
  trigger,
  variant = "ghost",
  size = "sm",
  align: _align,
  className,
  open: ownOpen,
  onOpenChange,
  children,
}: BuilderPopoverProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const open = ownOpen ?? isOpen
  function setOpen(next: boolean) {
    setIsOpen(next)
    onOpenChange?.(next)
  }
  return (
    <>
      <Button
        variant={variant}
        size={size}
        accessibilityLabel={triggerLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn("cn-filter-builder-trigger", className)}
        onPress={() => setOpen(true)}
      >
        {trigger}
      </Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <View className="cn-filter-builder-drawer shrink flex-col">
            <DrawerTitle className="cn-filter-builder-drawer-title">
              {label}
            </DrawerTitle>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              className="shrink grow-0"
            >
              {children}
            </ScrollView>
          </View>
        </DrawerContent>
      </Drawer>
    </>
  )
}

/** How many are on, beside a button's name, which says it in words. */
function BuilderCount({ count }: { count: number }) {
  if (count === 0) return null
  return (
    <View
      data-slot="filter-builder-count"
      className="cn-filter-builder-count items-center justify-center"
    >
      <Text className="cn-filter-builder-count-text">{count}</Text>
    </View>
  )
}

export {
  BuilderCount,
  BuilderMenu,
  BuilderPanel,
  BuilderPicker,
  BuilderPopover,
  BuilderPropertyPicker,
  PickerChevron,
  PickerText,
  useWideBuilder,
  type BuilderPopoverProps,
}
