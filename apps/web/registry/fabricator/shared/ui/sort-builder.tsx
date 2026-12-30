"use client"

// What records are sorted by, first to last: a property and a direction per
// row, dragged or moved with the keyboard into another order.
import * as React from "react"
import { cn } from "cn"

import { usePropertyTypes } from "@/registry/bases/__base__/hooks/use-property-types"
import {
  SORT_MENU_SURFACE,
  type SortBuilderController,
  type SortCommandDetails,
  useSortBuilder,
  type UseSortBuilderOptions,
} from "@/registry/bases/__base__/hooks/use-sort-builder"
import {
  getPropertyFilterKind,
  type PropertySort,
} from "@/registry/bases/__base__/lib/property-model"
import { type PropertyDefinition } from "@/registry/bases/__base__/lib/property-types"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/bases/__base__/lib/sortable"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  BuilderCount,
  BuilderMenu,
  BuilderPopover,
  type BuilderPopoverProps,
  BuilderPropertyPicker,
  findRowMenu,
  PickerChevron,
  useBuilderSurface,
  useFocusAfter,
} from "@/registry/bases/__base__/ui/filter-builder-controls"
import { ControlMenu } from "@/registry/bases/__base__/ui/property-controls"
import { PropertyIcon } from "@/registry/bases/__base__/ui/property-icons"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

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

type SortScope = {
  builder: SortBuilderController
  panel: React.RefObject<HTMLDivElement | null>
  leave: ReturnType<typeof useFocusAfter>
}

const SortBuilderContext = React.createContext<SortScope | null>(null)
const SortIndexContext = React.createContext(-1)

function useSortScope() {
  const scope = React.use(SortBuilderContext)
  if (!scope) throw new Error("Sort builder parts go inside a SortBuilderRoot.")
  return scope
}

/** The sorts around a part, with everything it can do. */
function useSortBuilderContext() {
  return useSortScope().builder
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
  const panel = React.useRef<HTMLDivElement>(null)
  const leave = useFocusAfter(builder.value)
  const scope = { builder, panel, leave }
  return <SortBuilderContext value={scope}>{children}</SortBuilderContext>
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
}: React.ComponentProps<"div">) {
  const { builder, panel } = useSortScope()
  return (
    <div
      ref={panel}
      role="group"
      aria-label={builder.labels.sort}
      data-slot="sort-builder"
      className={cn(
        "cn-filter-builder @container/filter-builder flex min-w-0 flex-col",
        className
      )}
      {...props}
    >
      {children}
      <span role="status" className="sr-only">
        {builder.announcement}
      </span>
    </div>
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

/** The builder behind a button that counts the sorts; a drawer on a phone. */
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
  const { labels, value } = useSortBuilderContext()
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
            <IconPlaceholder
              lucide="ArrowUpDownIcon"
              tabler="IconArrowsSort"
              hugeicons="ArrowUpDownIcon"
              phosphor="ArrowsDownUpIcon"
              remixicon="RiArrowUpDownLine"
            />
            {labels.sort} <BuilderCount count={value.length} />
          </>
        )
      }
    >
      {children}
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
      <p data-slot="filter-builder-empty" className="cn-filter-builder-empty">
        {labels.noSorts}
      </p>
    )
  return (
    <SortableProvider
      axis="y"
      onMove={({ fromIndex, toIndex }) =>
        runCommand("reorder", { index: fromIndex, toIndex, source: "pointer" })
      }
    >
      <ol
        data-slot="sort-builder-rows"
        className="cn-filter-builder-rows flex list-none flex-col"
      >
        {value.map((sort, index) => (
          <SortIndexContext key={sort.propertyId} value={index}>
            {children?.(sort, index) ?? <SortBuilderRow />}
          </SortIndexContext>
        ))}
      </ol>
    </SortableProvider>
  )
}

/** One sort: a grip, its property, its direction and its menu. */
function SortBuilderRow({
  className,
  children = (
    <>
      <SortBuilderProperty />
      <SortBuilderDirection />
      <SortBuilderMenu />
    </>
  ),
  onKeyDown,
  ...props
}: React.ComponentProps<"li">) {
  const { builder, index, sort, isFirst } = useSortItem()
  const { labels } = builder
  const canMove = builder.canRunCommand("reorder", { index })
  const { attach, attachHandle, isDragging } = useSortableItem({
    id: sort.propertyId,
    index,
    disabled: !canMove,
  })
  return (
    <li
      ref={attach}
      data-slot="sort-builder-row"
      data-index={index}
      data-dragging={isDragging || undefined}
      className={cn("cn-sort-builder-row grid items-center", className)}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        // A key pressed in a menu is this row's child only in React.
        const isOwn =
          event.target instanceof Node &&
          event.currentTarget.contains(event.target)
        if (
          isOwn &&
          !event.defaultPrevented &&
          builder.runShortcut(event.nativeEvent, { index, source: "key" })
        )
          event.preventDefault()
      }}
      {...props}
    >
      <span
        ref={attachHandle}
        aria-hidden="true"
        data-disabled={!canMove || undefined}
        className="cn-sort-builder-grip inline-flex shrink-0 touch-none items-center justify-center"
      >
        <IconPlaceholder
          lucide="GripVerticalIcon"
          tabler="IconGripVertical"
          hugeicons="DragDropVerticalIcon"
          phosphor="DotsSixVerticalIcon"
          remixicon="RiDraggable"
        />
      </span>
      <span className="cn-sort-builder-order">
        {isFirst ? labels.sortBy : labels.thenBy}
      </span>
      {children}
    </li>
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
      className="cn-filter-builder-picker cn-filter-builder-property"
      labels={labels}
      // Its own and the ones no other row has.
      properties={properties.filter(
        (entry) => entry.id === sort.propertyId || available.includes(entry)
      )}
      selected={sort.propertyId}
      trigger={
        <>
          {property && <PropertyIcon property={property} />}
          <span className="min-w-0 flex-1 truncate text-start">{name}</span>
          <PickerChevron />
        </>
      }
      onSelect={({ id }) =>
        builder.runCommand("change", {
          index,
          next: { propertyId: id },
          source: "menu",
        })
      }
    />
  )
}

/** Which way a row sorts, in the words of what it sorts: "Latest first". */
function SortBuilderDirection() {
  const { builder, index, sort, property } = useSortItem()
  const { isRaised } = useBuilderSurface()
  const types = usePropertyTypes()
  const { labels } = builder
  const kind = property ? getPropertyFilterKind(property, types) : "text"
  const name = labels.directionName(sort.direction, kind)
  return (
    <ControlMenu
      label={labels.named(labels.direction, name)}
      variant="outline"
      size="default"
      isRaised={isRaised}
      className="cn-filter-builder-picker cn-sort-builder-direction"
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
      <span className="min-w-0 flex-1 truncate text-start">{name}</span>
      <PickerChevron />
    </ControlMenu>
  )
}

/** After a row left: the one in its place, the one before, or the button. */
function findNeighbour(
  panel: React.RefObject<HTMLDivElement | null>,
  index: number
) {
  return (
    findRowMenu(panel, `[data-index="${index}"]`) ??
    findRowMenu(panel, `[data-index="${index - 1}"]`) ??
    panel.current?.querySelector<HTMLElement>("[data-slot=popover-trigger]")
  )
}

/** The ⋯ of a row: every command offered on it. */
function SortBuilderMenu({ className }: { className?: string }) {
  const { panel, leave } = useSortScope()
  const { builder, index, name } = useSortItem()
  const details: SortCommandDetails = { index, source: "menu" }
  return (
    <BuilderMenu
      label={builder.labels.moreFor(name)}
      className={className}
      commands={builder.getCommands(SORT_MENU_SURFACE, details)}
      onRun={(id) => {
        leave(() => findNeighbour(panel, index))
        builder.runCommand(id, { ...details, surface: SORT_MENU_SURFACE })
      }}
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
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sort-builder-actions"
      className={cn(
        "cn-filter-builder-actions flex flex-wrap items-center",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

function SortBuilderAdd() {
  const builder = useSortBuilderContext()
  const command = builder.getCommand("add")
  if (!command) return null
  return (
    <BuilderPropertyPicker
      label={command.label}
      triggerLabel={null}
      variant="ghost"
      className="cn-filter-builder-add"
      labels={builder.labels}
      properties={builder.available}
      trigger={
        <>
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
            data-icon="inline-start"
          />
          {command.label}
        </>
      }
      onSelect={(property) =>
        builder.runCommand("add", { property, source: "button" })
      }
    />
  )
}

function SortBuilderClear() {
  const { builder, panel } = useSortScope()
  const command = builder.getCommand("clear")
  if (!command) return null
  return (
    <Button
      variant="ghost"
      className="cn-filter-builder-clear"
      disabled={!command.canRun}
      onClick={() => {
        // This button leaves with the rows, so the focus goes first.
        panel.current
          ?.querySelector<HTMLElement>(
            "[data-slot=sort-builder-actions] button"
          )
          ?.focus()
        builder.runCommand("clear", { source: "button" })
      }}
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
