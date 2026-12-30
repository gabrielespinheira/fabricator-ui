// What records are sorted by, first to last: a property and a direction per
// row, held to drag or moved from their menus into another order.
import * as React from "react"
import { ArrowUpDownIcon, PlusIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { AccessibilityInfo, View } from "react-native"
import { GestureDetector } from "react-native-gesture-handler"
import Animated from "react-native-reanimated"

import { usePropertyTypes } from "@/registry/fabricator/shared/hooks/use-property-types"
import {
  SORT_MENU_SURFACE,
  type SortBuilderController,
  type SortCommandDetails,
  useSortBuilder,
  type UseSortBuilderOptions,
} from "@/registry/fabricator/shared/hooks/use-sort-builder"
import {
  getPropertyFilterKind,
  type PropertySort,
} from "@/registry/fabricator/shared/lib/property-model"
import { type PropertyDefinition } from "@/registry/fabricator/shared/lib/property-types"
import {
  BuilderCount,
  BuilderMenu,
  BuilderPanel,
  BuilderPicker,
  BuilderPopover,
  type BuilderPopoverProps,
  BuilderPropertyPicker,
  PickerText,
  useWideBuilder,
} from "@/registry/native/lib/filter-builder-controls"
import { PropertyIcon } from "@/registry/native/lib/property-marks"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/native/lib/sortable"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"

/** One sort, for a row of your own. */
type SortItem = {
  builder: SortBuilderController
  index: number
  sort: PropertySort
  /** None when it was deleted. */
  property: PropertyDefinition | undefined
  /** The property's name, for a label. */
  name: string
  /** By this first, or only when the ones above are equal. */
  isFirst: boolean
}

const SortBuilderContext = React.createContext<SortBuilderController | null>(
  null
)
const SortIndexContext = React.createContext(-1)

/** The sorts around a part, with everything it can do. */
function useSortBuilderContext() {
  const builder = React.use(SortBuilderContext)
  if (!builder)
    throw new Error("Sort builder parts go inside a SortBuilderRoot.")
  return builder
}

/** The sort around a part. */
function useSortItem(): SortItem {
  const builder = useSortBuilderContext()
  const index = React.use(SortIndexContext)
  const sort = builder.value[index]
  if (!sort) throw new Error("useSortItem goes inside a SortBuilderRow.")
  const property = builder.getProperty(sort.propertyId)
  return {
    builder,
    index,
    sort,
    property,
    name: property?.name ?? builder.labels.deletedProperty,
    isFirst: index === 0,
  }
}

type SortBuilderRootProps = UseSortBuilderOptions & {
  children?: React.ReactNode
}

/** Holds the sorts for the parts inside it, laid out as you like. */
function SortBuilderRoot({ children, ...options }: SortBuilderRootProps) {
  const builder = useSortBuilder(options)
  const { announcement } = builder
  React.useEffect(() => {
    if (announcement) AccessibilityInfo.announceForAccessibility(announcement)
  }, [announcement])
  return <SortBuilderContext value={builder}>{children}</SortBuilderContext>
}

type SortBuilderProps = Omit<SortBuilderRootProps, "children"> & {
  className?: string
}

/** The whole builder: its rows, and the buttons that add one and clear them. */
function SortBuilder({ className, ...root }: SortBuilderProps) {
  return (
    <SortBuilderRoot {...root}>
      <SortBuilderPanel className={className} />
    </SortBuilderRoot>
  )
}

/** The rows and the buttons, for a root of your own. */
function SortBuilderPanel({
  className,
  children = (
    <>
      <SortBuilderRows />
      <SortBuilderActions />
    </>
  ),
  ...props
}: React.ComponentProps<typeof View>) {
  const { labels } = useSortBuilderContext()
  return (
    <BuilderPanel
      role="group"
      accessibilityLabel={labels.sort}
      data-slot="sort-builder"
      className={cn("cn-filter-builder", className)}
      {...props}
    >
      {children}
    </BuilderPanel>
  )
}

type SortBuilderPopoverProps = Omit<
  BuilderPopoverProps,
  "label" | "triggerLabel" | "trigger" | "children"
> &
  SortBuilderRootProps & {
    /** What the button shows; a sort icon, its name and a count by default. */
    trigger?: React.ReactNode
  }

/** The builder in a drawer, behind a button that counts the sorts. */
function SortBuilderPopover({
  trigger,
  variant,
  size,
  align,
  className,
  open,
  onOpenChange,
  children = <SortBuilderPanel />,
  ...root
}: SortBuilderPopoverProps) {
  return (
    <SortBuilderRoot {...root}>
      <SortPopover
        trigger={trigger}
        variant={variant}
        size={size}
        align={align}
        className={className}
        open={open}
        onOpenChange={onOpenChange}
      >
        {children}
      </SortPopover>
    </SortBuilderRoot>
  )
}

function SortPopover({
  trigger,
  children,
  ...popover
}: Omit<BuilderPopoverProps, "label" | "triggerLabel" | "trigger"> & {
  trigger?: React.ReactNode
}) {
  const builder = useSortBuilderContext()
  const { labels, value } = builder
  return (
    <BuilderPopover
      {...popover}
      label={labels.sort}
      triggerLabel={
        value.length > 0 ? labels.sortCount(value.length) : labels.sort
      }
      trigger={
        trigger ?? (
          <>
            <ArrowUpDownIcon />
            <Text>{labels.sort}</Text>
            <BuilderCount count={value.length} />
          </>
        )
      }
    >
      {/* A sheet draws outside this tree, so the parts get the sort again. */}
      <SortBuilderContext value={builder}>{children}</SortBuilderContext>
    </BuilderPopover>
  )
}

/** The sorts in order, first to last. */
function SortBuilderRows({
  children,
}: {
  /** Draws a row in place of ours; `undefined` keeps it. */
  children?: (sort: PropertySort, index: number) => React.ReactNode
}) {
  const { labels, value, runCommand } = useSortBuilderContext()
  if (value.length === 0)
    return (
      <Text
        data-slot="filter-builder-empty"
        className="cn-filter-builder-empty"
      >
        {labels.noSorts}
      </Text>
    )
  return (
    <SortableProvider
      axis="y"
      onMove={({ fromIndex, toIndex }) =>
        runCommand("reorder", { index: fromIndex, toIndex, source: "pointer" })
      }
    >
      <View
        data-slot="sort-builder-rows"
        className="cn-filter-builder-rows flex-col"
      >
        {value.map((sort, index) => (
          <SortIndexContext key={sort.propertyId} value={index}>
            {children?.(sort, index) ?? <SortBuilderRow />}
          </SortIndexContext>
        ))}
      </View>
    </SortableProvider>
  )
}

/** One sort, held to drag: its property, its direction and its menu. */
function SortBuilderRow({
  className,
  children = (
    <>
      <SortBuilderProperty />
      <SortBuilderDirection />
      <SortBuilderMenu />
    </>
  ),
  ...props
}: Omit<React.ComponentProps<typeof View>, "style">) {
  const { builder, index, sort, isFirst } = useSortItem()
  const { labels } = builder
  const isWide = useWideBuilder()
  const { gesture, style, onLayout, isDragging } = useSortableItem({
    id: sort.propertyId,
    index,
    disabled: !builder.canRunCommand("reorder", { index }),
  })
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={style} onLayout={onLayout}>
        <View
          data-slot="sort-builder-row"
          data-dragging={isDragging}
          className={cn("cn-sort-builder-row flex-row items-center", className)}
          {...props}
        >
          {isWide && (
            <Text numberOfLines={1} className="cn-sort-builder-order">
              {isFirst ? labels.sortBy : labels.thenBy}
            </Text>
          )}
          {children}
        </View>
      </Animated.View>
    </GestureDetector>
  )
}

/** Which property a row sorts by. */
function SortBuilderProperty() {
  const { builder, index, sort, property, name } = useSortItem()
  const { labels, available, properties } = builder
  return (
    <BuilderPropertyPicker
      label={labels.property}
      triggerLabel={labels.named(labels.property, name)}
      className="cn-filter-builder-picker cn-filter-builder-property min-w-0 flex-1"
      // Its own and the ones no other row has.
      properties={properties.filter(
        (entry) => entry.id === sort.propertyId || available.includes(entry)
      )}
      selected={sort.propertyId}
      onSelect={({ id }) =>
        builder.runCommand("change", {
          index,
          next: { propertyId: id },
          source: "menu",
        })
      }
    >
      {property && <PropertyIcon property={property} size={16} />}
      <PickerText text={name} />
    </BuilderPropertyPicker>
  )
}

/** Which way a row sorts, in the words of what it sorts: "Latest first". */
function SortBuilderDirection() {
  const { builder, index, sort, property } = useSortItem()
  const types = usePropertyTypes()
  const { labels } = builder
  const kind = property ? getPropertyFilterKind(property, types) : "text"
  const name = labels.directionName(sort.direction, kind)
  return (
    <BuilderPicker
      label={labels.direction}
      triggerLabel={labels.named(labels.direction, name)}
      className="cn-filter-builder-picker cn-sort-builder-direction min-w-0 flex-1"
      groups={[
        {
          id: "direction",
          items: (["asc", "desc"] as const).map((direction) => ({
            type: "check",
            id: direction,
            label: labels.directionName(direction, kind),
            isChecked: sort.direction === direction,
            onSelect: () =>
              builder.runCommand("change", {
                index,
                next: { direction },
                source: "menu",
              }),
          })),
        },
      ]}
    >
      <PickerText text={name} />
    </BuilderPicker>
  )
}

/** The ⋯ of a row: every command offered on it. */
function SortBuilderMenu({ className }: { className?: string }) {
  const { builder, index, name } = useSortItem()
  const details: SortCommandDetails = { index, source: "menu" }
  return (
    <BuilderMenu
      label={builder.labels.moreFor(name)}
      className={className}
      commands={builder.getCommands(SORT_MENU_SURFACE, details)}
      onRun={(id) =>
        builder.runCommand(id, { ...details, surface: SORT_MENU_SURFACE })
      }
    />
  )
}

/** The buttons under the rows: add a sort, clear them all. */
function SortBuilderActions({
  className,
  children = (
    <>
      <SortBuilderAdd />
      <SortBuilderClear />
    </>
  ),
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="sort-builder-actions"
      className={cn(
        "cn-filter-builder-actions flex-row flex-wrap items-center",
        className
      )}
      {...props}
    >
      {children}
    </View>
  )
}

function SortBuilderAdd() {
  const builder = useSortBuilderContext()
  const command = builder.getCommand("add")
  if (!command) return null
  return (
    <BuilderPropertyPicker
      label={command.label}
      variant="ghost"
      className="cn-filter-builder-add"
      properties={builder.available}
      onSelect={(property) =>
        builder.runCommand("add", { property, source: "button" })
      }
    >
      <PlusIcon />
      <Text>{command.label}</Text>
    </BuilderPropertyPicker>
  )
}

function SortBuilderClear() {
  const builder = useSortBuilderContext()
  const command = builder.getCommand("clear")
  if (!command) return null
  return (
    <Button
      variant="ghost"
      className="cn-filter-builder-clear"
      disabled={!command.canRun}
      onPress={() => builder.runCommand("clear", { source: "button" })}
    >
      {command.label}
    </Button>
  )
}

export {
  SortBuilder,
  SortBuilderActions,
  SortBuilderAdd,
  SortBuilderClear,
  SortBuilderDirection,
  SortBuilderMenu,
  SortBuilderPanel,
  SortBuilderPopover,
  SortBuilderProperty,
  SortBuilderRoot,
  SortBuilderRow,
  SortBuilderRows,
  useSortBuilderContext,
  useSortItem,
  type SortBuilderPopoverProps,
  type SortBuilderProps,
  type SortBuilderRootProps,
  type SortItem,
}
