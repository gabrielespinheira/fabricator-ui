"use client"

// What the filter builder and the sort builder share: the picker of a
// property, the row's menu, and the popover that is a drawer on a phone.
import * as React from "react"
import { cn } from "cn"

import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import {
  type CommandView,
  getCommandMenu,
} from "@/registry/bases/__base__/lib/command-set"
import { type FilterBuilderLabels } from "@/registry/bases/__base__/lib/filter-builder-labels"
import { type PropertyDefinition } from "@/registry/bases/__base__/lib/property-types"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
} from "@/registry/bases/__base__/ui/drawer"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  ControlMenu,
  ControlOptions,
  ControlPopover,
} from "@/registry/bases/__base__/ui/property-controls"
import { PropertyIcon } from "@/registry/bases/__base__/ui/property-icons"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** Where a builder is drawn, for the popups it opens. */
type BuilderSurface = "page" | "popover" | "drawer"

const BuilderSurfaceContext = React.createContext<BuilderSurface>("page")

function BuilderSurfaceProvider({
  surface,
  children,
}: {
  surface: BuilderSurface
  children: React.ReactNode
}) {
  return (
    <BuilderSurfaceContext value={surface}>{children}</BuilderSurfaceContext>
  )
}

function useBuilderSurface() {
  const surface = React.use(BuilderSurfaceContext)
  return {
    // On a popover or a drawer, a popup at its usual level sinks into it.
    isRaised: surface !== "page",
    // The keyboard would cover the list on a phone.
    hasFocus: surface !== "drawer",
  }
}

function PickerChevron() {
  return (
    <IconPlaceholder
      lucide="ChevronDownIcon"
      tabler="IconChevronDown"
      hugeicons="ArrowDown01Icon"
      phosphor="CaretDownIcon"
      remixicon="RiArrowDownSLine"
      data-slot="filter-builder-chevron"
    />
  )
}

type BuilderPropertyPickerProps = {
  /** Names the popup and its search. */
  label: string
  triggerLabel: string | null
  trigger: React.ReactNode
  labels: FilterBuilderLabels
  properties: readonly PropertyDefinition[]
  selected?: string
  onSelect: (property: PropertyDefinition) => void
  className?: string
  variant?: React.ComponentProps<typeof Button>["variant"]
  finalFocus?: () => HTMLElement | null | undefined
}

/** Every property with its icon, to search and pick one. */
function BuilderPropertyPicker({
  label,
  triggerLabel,
  trigger,
  labels,
  properties,
  selected,
  onSelect,
  className,
  variant = "outline",
  finalFocus,
}: BuilderPropertyPickerProps) {
  const [open, setOpen] = React.useState(false)
  const { hasFocus, isRaised } = useBuilderSurface()
  return (
    <ControlPopover
      label={label}
      triggerLabel={triggerLabel}
      trigger={trigger}
      variant={variant}
      className={className}
      layout="picker"
      isRaised={isRaised}
      open={open}
      onOpenChange={setOpen}
      finalFocus={finalFocus}
    >
      <ControlOptions
        label={label}
        placeholder={labels.searchProperties}
        emptyText={labels.noProperties}
        hasFocus={hasFocus}
        selected={selected === undefined ? [] : [selected]}
        options={properties.map((property) => ({
          value: property.id,
          label: property.name,
          icon: <PropertyIcon property={property} />,
        }))}
        onSelect={(id) => {
          const property = properties.find((entry) => entry.id === id)
          if (property) onSelect(property)
          setOpen(false)
        }}
      />
    </ControlPopover>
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
  const { isRaised } = useBuilderSurface()
  if (commands.length === 0) return null
  return (
    <div data-slot="filter-builder-menu" className={cn("shrink-0", className)}>
      <ControlMenu
        label={label}
        align="end"
        size="icon-sm"
        isRaised={isRaised}
        groups={getCommandMenu(commands, onRun)}
      >
        <IconPlaceholder
          lucide="EllipsisIcon"
          tabler="IconDots"
          hugeicons="MoreHorizontalCircle01Icon"
          phosphor="DotsThreeIcon"
          remixicon="RiMoreLine"
        />
      </ControlMenu>
    </div>
  )
}

/** The menu of the row a selector names: a group's own is after its rows'. */
function findRowMenu(
  panel: React.RefObject<HTMLDivElement | null>,
  row: string
) {
  return [
    ...(panel.current?.querySelectorAll<HTMLElement>(
      `${row} [data-slot=filter-builder-menu] button`
    ) ?? []),
  ].at(-1)
}

type BuilderPopoverProps = {
  /** Names the popover. */
  label: string
  /** The button's name, with how many are on. */
  triggerLabel: string
  /** What the button shows. */
  trigger: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  align?: "start" | "center" | "end"
  className?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}

/** A button that opens a builder: in a popover, or a drawer on a phone. */
function BuilderPopover({
  label,
  triggerLabel,
  trigger,
  variant = "ghost",
  size = "sm",
  align = "start",
  className,
  open: ownOpen,
  onOpenChange,
  children,
}: BuilderPopoverProps) {
  const isMobile = useIsMobile()
  const [isOpen, setIsOpen] = React.useState(false)
  const open = ownOpen ?? isOpen
  function setOpen(next: boolean) {
    setIsOpen(next)
    onOpenChange?.(next)
  }
  const button = {
    variant,
    size,
    "aria-label": triggerLabel,
    className: cn("cn-filter-builder-trigger", className),
  }
  if (isMobile)
    return (
      <>
        <Button
          {...button}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          {trigger}
        </Button>
        <Drawer open={open} onOpenChange={(next: boolean) => setOpen(next)}>
          <DrawerContent>
            <div className="cn-filter-builder-drawer flex min-h-0 flex-col overflow-y-auto">
              <DrawerTitle className="cn-filter-builder-drawer-title">
                {label}
              </DrawerTitle>
              <BuilderSurfaceProvider surface="drawer">
                {children}
              </BuilderSurfaceProvider>
            </div>
          </DrawerContent>
        </Drawer>
      </>
    )
  return (
    <Popover open={open} onOpenChange={(next: boolean) => setOpen(next)}>
      <PopoverTrigger render={<Button {...button} />}>{trigger}</PopoverTrigger>
      <PopoverContent
        align={align}
        aria-label={label}
        className="cn-filter-builder-popover"
      >
        <BuilderSurfaceProvider surface="popover">
          {children}
        </BuilderSurfaceProvider>
      </PopoverContent>
    </Popover>
  )
}

/**
 * Keeps the focus when a row leaves with the menu that removed it: `leave` says
 * where to go on, and it goes there once the row is gone.
 */
function useFocusAfter(value: unknown) {
  const find = React.useRef<(() => HTMLElement | null | undefined) | null>(null)
  React.useEffect(() => {
    // Only when it is lost: a row still there kept it.
    if (document.activeElement === document.body) find.current?.()?.focus()
    find.current = null
  }, [value])
  return React.useCallback((next: () => HTMLElement | null | undefined) => {
    find.current = next
  }, [])
}

/** How many are on, beside a button's name, which says it in words. */
function BuilderCount({ count }: { count: number }) {
  if (count === 0) return null
  return (
    <span
      data-slot="filter-builder-count"
      aria-hidden
      className="cn-filter-builder-count inline-flex items-center justify-center tabular-nums"
    >
      {count}
    </span>
  )
}

export {
  BuilderCount,
  BuilderMenu,
  BuilderPopover,
  BuilderPropertyPicker,
  BuilderSurfaceProvider,
  findRowMenu,
  PickerChevron,
  useBuilderSurface,
  useFocusAfter,
  type BuilderPopoverProps,
  type BuilderSurface,
}
