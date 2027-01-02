"use client"

// Which cards are on the board and how they are arranged. Every control reads
// and writes the view, one plain object the app can save.
import * as React from "react"
import { cn } from "cn"

import {
  type KanbanController,
  useKanbanPart,
} from "@/registry/bases/__base__/hooks/use-kanban"
import { defer, useDeferred } from "@/registry/bases/__base__/lib/deferred"
import {
  getOptionFilter,
  isChoiceProperty,
  isMultiProperty,
  type PropertyDefinition,
  type PropertySort,
  readPropertyKeys,
  toggleOptionFilter,
} from "@/registry/bases/__base__/lib/property-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { InputSearch } from "@/registry/bases/__base__/ui/input-group"
import {
  ControlMenu,
  type ControlMenuGroup,
  type ControlMenuItem,
  ControlOptions,
  ControlPopover,
  ControlSwitch,
} from "@/registry/bases/__base__/ui/property-controls"
import {
  getPropertyChoices,
  PropertyIcon,
  PropertyMark,
} from "@/registry/bases/__base__/ui/property-icons"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type KanbanPartProps<Item> = {
  /** The board around it, by default. */
  board?: KanbanController<Item>
}

type KanbanOwnProps<Item> = { board: KanbanController<Item> }

/** How much room the toolbar has, for what CSS can't decide. */
type KanbanRoom = "wide" | "compact" | "narrow"

const KanbanRoomContext = React.createContext<KanbanRoom>("wide")

const COMPACT_BELOW = 960
const NARROW_BELOW = 560

function getKanbanRoom(width: number): KanbanRoom {
  if (width < NARROW_BELOW) return "narrow"
  return width < COMPACT_BELOW ? "compact" : "wide"
}

function useKanbanRoom(element: React.RefObject<HTMLElement | null>) {
  const [room, setRoom] = React.useState<KanbanRoom>("wide")
  React.useLayoutEffect(() => {
    if (!element.current) return
    setRoom(getKanbanRoom(element.current.offsetWidth))
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setRoom(getKanbanRoom(entry.contentRect.width))
    })
    observer.observe(element.current)
    return () => observer.disconnect()
  }, [element])
  return room
}

/**
 * One compact line over the board: what it is and what it is filtered by at the
 * start, how it is arranged at the end, then the app's own actions.
 */
function KanbanToolbar<Item>({
  board: ownBoard,
  title,
  controls,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> &
  KanbanPartProps<Item> & {
    /** What the board is, at the start. */
    title?: React.ReactNode
    /**
     * How the board is arranged: grouping, sorting and view options. Pass your
     * own, or null for a board that has one arrangement.
     */
    controls?: React.ReactNode
    /** The app's actions, last in the line. */
    children?: React.ReactNode
  }) {
  const board = useKanbanPart("KanbanToolbar", ownBoard)
  const root = React.useRef<HTMLDivElement>(null)
  const room = useKanbanRoom(root)
  const [isSearching, setIsSearching] = React.useState(false)
  const isSearchOpen = isSearching || !!board.view.search
  return (
    <KanbanRoomContext value={room}>
      <div
        ref={root}
        data-slot="kanban-toolbar"
        data-room={room}
        data-searching={(room !== "wide" && isSearchOpen) || undefined}
        className={cn("cn-kanban-toolbar @container/kanban-toolbar", className)}
        {...props}
      >
        <div className="cn-kanban-toolbar-row flex items-center">
          <div
            data-slot="kanban-toolbar-start"
            className="cn-kanban-toolbar-start flex min-w-0 flex-1 items-center"
          >
            {title && (
              <div
                data-slot="kanban-toolbar-title"
                className="cn-kanban-toolbar-title min-w-0 truncate"
              >
                {title}
              </div>
            )}
            <KanbanFilter board={board} />
          </div>
          <div
            data-slot="kanban-toolbar-end"
            className="cn-kanban-toolbar-end flex min-w-0 items-center"
          >
            {board.isSaving && (
              <span role="status" className="cn-kanban-saving">
                {board.labels.saving}
              </span>
            )}
            <KanbanSearch
              board={board}
              collapsible={room !== "wide"}
              open={isSearchOpen}
              onOpenChange={setIsSearching}
            />
            {controls !== null && (
              <div className="cn-kanban-toolbar-controls flex shrink-0 items-center">
                {controls ?? (
                  <>
                    <KanbanGroup board={board} />
                    <KanbanSort board={board} />
                    <KanbanViewOptions board={board} />
                  </>
                )}
              </div>
            )}
            {children && (
              <div className="cn-kanban-toolbar-actions flex shrink-0 items-center">
                {children}
              </div>
            )}
          </div>
        </div>
      </div>
    </KanbanRoomContext>
  )
}

function KanbanSearch<Item>({
  board: ownBoard,
  placeholder,
  collapsible = false,
  open,
  onOpenChange,
}: KanbanPartProps<Item> & {
  placeholder?: string
  /** A button that opens into the field, where there is no room for it. */
  collapsible?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const board = useKanbanPart("KanbanSearch", ownBoard)
  const label = placeholder ?? board.labels.search
  const value = board.view.search ?? ""
  if (!board.getCommand("search")) return null
  if (collapsible && !open)
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        aria-expanded={false}
        data-kanban-search=""
        className="cn-kanban-search-trigger"
        onClick={() => onOpenChange?.(true)}
      >
        <IconPlaceholder
          lucide="SearchIcon"
          tabler="IconSearch"
          hugeicons="SearchIcon"
          phosphor="MagnifyingGlassIcon"
          remixicon="RiSearchLine"
        />
      </Button>
    )
  return (
    <InputSearch
      aria-label={label}
      placeholder={label}
      data-kanban-search=""
      className="cn-kanban-search"
      // Opened from its button, the field takes the focus.
      autoFocus={collapsible}
      value={value}
      onValueChange={(search) =>
        board.runCommand("search", { value: search, source: "key" })
      }
      onKeyDown={(event) => {
        if (!collapsible || event.key !== "Escape" || value) return
        onOpenChange?.(false)
      }}
      onBlur={() => {
        if (collapsible && !value) onOpenChange?.(false)
      }}
    />
  )
}

// Only a board as narrow as a phone opens one.
const drawerFile = defer(() => import("@/registry/bases/__base__/ui/drawer"))

/** A popover, or a drawer where a popover would have no room. */
function KanbanPanel({
  label,
  trigger,
  className,
  align,
  layout,
  open,
  onOpenChange,
  children,
}: {
  label: string
  trigger: React.ReactNode
  className?: string
  align?: "start" | "end"
  layout: "filter" | "view"
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}) {
  const isDrawer = React.use(KanbanRoomContext) === "narrow"
  const drawer = useDeferred(drawerFile, isDrawer)
  if (!isDrawer)
    return (
      <ControlPopover
        label={label}
        triggerLabel={null}
        trigger={trigger}
        size="sm"
        align={align}
        className={className}
        layout={layout}
        open={open}
        onOpenChange={onOpenChange}
      >
        {children}
      </ControlPopover>
    )
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={className}
        onClick={() => onOpenChange(true)}
      >
        {trigger}
      </Button>
      {drawer && (
        <drawer.Drawer
          open={open}
          onOpenChange={(next: boolean) => onOpenChange(next)}
        >
          <drawer.DrawerContent
            data-kanban-drawer={layout}
            className="cn-kanban-drawer"
          >
            <drawer.DrawerTitle className="sr-only">{label}</drawer.DrawerTitle>
            {children}
          </drawer.DrawerContent>
        </drawer.Drawer>
      )}
    </>
  )
}

/** How many loaded cards hold each option. */
function countOptions<Item>(
  board: KanbanController<Item>,
  property: PropertyDefinition
) {
  const counts = new Map<string, number>()
  for (const item of board.byId.values())
    for (const key of readPropertyKeys(board.getValue(item, property.id)))
      counts.set(key, (counts.get(key) ?? 0) + 1)
  return counts
}

function getFilterProperties<Item>(board: KanbanController<Item>) {
  return board.properties.filter((property) =>
    isChoiceProperty(property, board.types)
  )
}

function toggleFilter<Item>(
  board: KanbanController<Item>,
  property: PropertyDefinition,
  key: string
) {
  board.setView({
    ...board.view,
    filters: toggleOptionFilter(board.view.filters, property, key, board.types),
  })
}

/** The filter without one property's part, or without any. */
function clearFilter<Item>(
  board: KanbanController<Item>,
  property?: PropertyDefinition
) {
  const filters = property
    ? (board.view.filters?.filters.filter(
        (entry) => !("propertyId" in entry) || entry.propertyId !== property.id
      ) ?? [])
    : []
  board.setView({
    ...board.view,
    filters: filters.length
      ? { match: board.view.filters?.match ?? "all", filters }
      : undefined,
  })
}

/**
 * The whole filter in one control. It says what it is on, each part opens where
 * it is changed, and one press clears it. With less room it is a count.
 */
function KanbanFilter<Item>({ board: ownBoard }: KanbanPartProps<Item>) {
  const board = useKanbanPart("KanbanFilter", ownBoard)
  const { labels } = board
  const [open, setOpen] = React.useState(false)
  const [propertyId, setPropertyId] = React.useState<string | null>(null)
  const properties = getFilterProperties(board)
  if (!properties.length) return null
  const active = properties.filter(
    ({ id }) => getOptionFilter(board.view.filters, id).length > 0
  )
  return (
    <span
      data-slot="kanban-filter"
      data-active={active.length > 0 || undefined}
      className="cn-kanban-filter inline-flex min-w-0 items-center"
      // A press on one part of the filter opens that part.
      onPointerDownCapture={(event) => {
        const part =
          event.target instanceof Element
            ? event.target.closest<HTMLElement>("[data-filter]")
            : null
        if (!open) setPropertyId(part?.dataset.filter ?? null)
      }}
      onKeyDownCapture={() => {
        if (!open) setPropertyId(null)
      }}
    >
      <KanbanPanel
        label={labels.filterCards}
        layout="filter"
        className="cn-kanban-filter-trigger min-w-0"
        open={open}
        onOpenChange={setOpen}
        trigger={
          <>
            <IconPlaceholder
              lucide="ListFilterIcon"
              tabler="IconFilter"
              hugeicons="FilterHorizontalIcon"
              phosphor="FunnelSimpleIcon"
              remixicon="RiFilter3Line"
            />
            {active.length === 0 ? (
              <span className="@max-2xl/kanban-toolbar:sr-only">
                {labels.filter}
              </span>
            ) : (
              <>
                <span className="sr-only">
                  {labels.filteredBy(active.map(({ name }) => name).join(", "))}
                </span>
                <span className="cn-kanban-filter-parts flex min-w-0 items-center @max-4xl/kanban-toolbar:sr-only">
                  {active.map((property) => (
                    <KanbanFilterPart
                      key={property.id}
                      board={board}
                      property={property}
                    />
                  ))}
                </span>
                <span
                  aria-hidden="true"
                  className="cn-kanban-filter-count hidden items-center justify-center tabular-nums @max-4xl/kanban-toolbar:inline-flex"
                >
                  {board.formatCount(active.length)}
                </span>
              </>
            )}
          </>
        }
      >
        <KanbanFilterPanel
          board={board}
          properties={properties}
          property={properties.find(({ id }) => id === propertyId)}
          onPropertyChange={(property) => setPropertyId(property?.id ?? null)}
        />
      </KanbanPanel>
      {active.length > 0 && (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={labels.clearFilters}
          className="cn-kanban-filter-clear shrink-0"
          onClick={() => clearFilter(board)}
        >
          <IconPlaceholder
            lucide="XIcon"
            tabler="IconX"
            hugeicons="Cancel01Icon"
            phosphor="XIcon"
            remixicon="RiCloseLine"
          />
        </Button>
      )}
    </span>
  )
}

/** What one property is filtered to. */
function KanbanFilterValue<Item>({
  board,
  property,
}: KanbanOwnProps<Item> & { property: PropertyDefinition }) {
  const picked = getOptionFilter(board.view.filters, property.id)
  const choices = getPropertyChoices(property, picked).filter(({ value }) =>
    picked.includes(value)
  )
  if (!choices.length) return null
  const onlyChoice = choices.length === 1 ? choices[0] : undefined
  return (
    <span className="cn-kanban-filter-value inline-flex min-w-0 items-center">
      <span className="cn-kanban-filter-marks inline-flex shrink-0 items-center">
        {choices.slice(0, 3).map((choice) => (
          <span key={choice.value} className="inline-flex">
            {choice.icon}
          </span>
        ))}
      </span>
      <span className="truncate">
        {onlyChoice
          ? onlyChoice.label
          : board.labels.picked(board.formatCount(choices.length))}
      </span>
    </span>
  )
}

function KanbanFilterPart<Item>({
  board,
  property,
}: KanbanOwnProps<Item> & { property: PropertyDefinition }) {
  return (
    <span
      data-slot="kanban-filter-part"
      data-filter={property.id}
      className="cn-kanban-filter-part inline-flex min-w-0 items-center"
    >
      <span className="cn-kanban-filter-name shrink-0">{property.name}</span>
      <KanbanFilterValue board={board} property={property} />
    </span>
  )
}

/** Every property that can be filtered, then one property's options in its place. */
function KanbanFilterPanel<Item>({
  board,
  properties,
  property,
  onPropertyChange,
}: KanbanOwnProps<Item> & {
  properties: readonly PropertyDefinition[]
  property: PropertyDefinition | undefined
  onPropertyChange: (property: PropertyDefinition | null) => void
}) {
  const isDrawer = React.use(KanbanRoomContext) === "narrow"
  const picked = property
    ? getOptionFilter(board.view.filters, property.id)
    : []
  const isActive = property ? picked.length > 0 : !!board.view.filters
  const { labels } = board
  return (
    <div
      data-slot="kanban-filter-panel"
      data-escape={property ? "back" : undefined}
      className="cn-kanban-filter-panel flex min-h-0 flex-col"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !property || isDrawer) return
        event.preventDefault()
        event.stopPropagation()
        onPropertyChange(null)
      }}
    >
      <div className="cn-kanban-filter-header flex items-center">
        {property && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={labels.allFilters}
            onClick={() => onPropertyChange(null)}
          >
            <IconPlaceholder
              lucide="ChevronLeftIcon"
              tabler="IconChevronLeft"
              hugeicons="ArrowLeft01Icon"
              phosphor="CaretLeftIcon"
              remixicon="RiArrowLeftSLine"
            />
          </Button>
        )}
        <span className="cn-kanban-filter-title min-w-0 flex-1 truncate">
          {property?.name ?? labels.filter}
        </span>
        {isActive && (
          <Button
            variant="ghost"
            size="xs"
            className="cn-kanban-filter-reset"
            onClick={() => clearFilter(board, property)}
          >
            {property ? labels.clear : labels.clearAll}
          </Button>
        )}
      </div>
      {property ? (
        <KanbanFilterOptions
          key={property.id}
          board={board}
          property={property}
          hasFocus={!isDrawer}
        />
      ) : (
        <div className="cn-kanban-filter-list flex flex-col overflow-y-auto">
          {properties.map((entry) => (
            <Button
              key={entry.id}
              variant="ghost"
              className="cn-kanban-filter-row w-full"
              onClick={() => onPropertyChange(entry)}
            >
              <PropertyIcon property={entry} />
              <span className="min-w-0 flex-1 truncate text-start">
                {entry.name}
              </span>
              <KanbanFilterValue board={board} property={entry} />
              <IconPlaceholder
                lucide="ChevronRightIcon"
                tabler="IconChevronRight"
                hugeicons="ArrowRight01Icon"
                phosphor="CaretRightIcon"
                remixicon="RiArrowRightSLine"
              />
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

function KanbanFilterOptions<Item>({
  board,
  property,
  hasFocus,
}: KanbanOwnProps<Item> & {
  property: PropertyDefinition
  hasFocus: boolean
}) {
  const picked = getOptionFilter(board.view.filters, property.id)
  const counts = countOptions(board, property)
  return (
    <ControlOptions
      label={property.name}
      placeholder={board.labels.searchIn(property.name)}
      hasFocus={hasFocus}
      selected={picked}
      options={getPropertyChoices(property, picked).map((option) => ({
        ...option,
        // Its check takes the place of the count.
        count: picked.includes(option.value)
          ? undefined
          : (counts.get(option.value) ?? 0),
      }))}
      onSelect={(key) => toggleFilter(board, property, key)}
    />
  )
}

function KanbanGroup<Item>({ board: ownBoard }: KanbanPartProps<Item>) {
  const board = useKanbanPart("KanbanGroup", ownBoard)
  const { labels } = board
  const choices = board.properties.filter(
    (property) =>
      (isChoiceProperty(property, board.types) && !isMultiProperty(property)) ||
      property.type === "checkbox" ||
      property.type === "switch"
  )
  if (choices.length < 2) return null
  return (
    <ControlMenu
      label={
        board.group ? labels.groupCardsBy(board.group.name) : labels.groupCards
      }
      variant="ghost"
      size="sm"
      align="end"
      className="cn-kanban-control"
      groups={[
        {
          id: "group",
          label: labels.columns,
          items: choices.map((property) => ({
            type: "check" as const,
            id: property.id,
            label: property.name,
            icon: <PropertyIcon property={property} />,
            isChecked: property.id === board.groupBy,
            onSelect: () =>
              board.setView({
                ...board.view,
                groupBy: property.id,
                hiddenColumns: [],
                collapsedColumns: [],
              }),
          })),
        },
      ]}
    >
      <IconPlaceholder
        lucide="Columns3Icon"
        tabler="IconLayoutColumns"
        hugeicons="LeftToRightListBulletIcon"
        phosphor="ColumnsIcon"
        remixicon="RiLayoutColumnLine"
      />
      <span className="@max-5xl/kanban-toolbar:sr-only">
        {board.group?.name ?? labels.group}
      </span>
    </ControlMenu>
  )
}

const DIRECTIONS = ["asc", "desc"] as const

/** What cards are sorted by: one property, then others where it ties. */
function KanbanSort<Item>({ board: ownBoard }: KanbanPartProps<Item>) {
  const board = useKanbanPart("KanbanSort", ownBoard)
  const { labels, properties } = board
  const sorts = board.view.sort ?? []
  const [first, ...others] = sorts
  const getName = ({ propertyId }: PropertySort) =>
    properties.find(({ id }) => id === propertyId)?.name
  if (!properties.length) return null
  const setSorts = (sort: readonly PropertySort[]) =>
    board.setView({ ...board.view, sort })
  /** One level written over, the property it takes let go of by the rest. */
  const setLevel = (index: number, level: PropertySort) =>
    setSorts([
      ...sorts
        .slice(0, index)
        .filter(({ propertyId }) => propertyId !== level.propertyId),
      level,
      ...sorts
        .slice(index + 1)
        .filter(({ propertyId }) => propertyId !== level.propertyId),
    ])
  const getProperties = (index: number): ControlMenuItem[] => {
    // A later level offers what the ones before it left.
    const taken = new Set(
      sorts
        .filter((_sort, at) => index > 0 && at !== index)
        .map(({ propertyId }) => propertyId)
    )
    return properties
      .filter(({ id }) => !taken.has(id))
      .map((property) => ({
        type: "check",
        id: property.id,
        label: property.name,
        icon: <PropertyIcon property={property} />,
        isChecked: property.id === sorts[index]?.propertyId,
        onSelect: () =>
          setLevel(index, {
            propertyId: property.id,
            direction: sorts[index]?.direction ?? "asc",
          }),
      }))
  }
  const getDirections = (index: number): ControlMenuItem[] => {
    const sort = sorts[index]
    if (!sort) return []
    return DIRECTIONS.map((direction) => ({
      type: "check",
      id: direction,
      label: direction === "asc" ? labels.ascending : labels.descending,
      icon: <SortDirectionIcon direction={direction} />,
      isChecked: sort.direction === direction,
      onSelect: () => setLevel(index, { ...sort, direction }),
    }))
  }
  const addable = getProperties(sorts.length)
  const groups: ControlMenuGroup[] = [
    {
      id: "manual",
      items: [
        {
          type: "check",
          id: "manual",
          label: labels.manualOrder,
          icon: (
            <IconPlaceholder
              lucide="GripVerticalIcon"
              tabler="IconGripVertical"
              hugeicons="DragDropVerticalIcon"
              phosphor="DotsSixVerticalIcon"
              remixicon="RiDraggable"
            />
          ),
          isChecked: !first,
          onSelect: () => setSorts([]),
        },
      ],
    },
    { id: "property", label: labels.sortBy, items: getProperties(0) },
    { id: "direction", items: getDirections(0) },
    {
      id: "then",
      items: first
        ? [
            ...others.map((sort, at): ControlMenuItem => {
              const index = at + 1
              return {
                type: "submenu",
                id: `then-${sort.propertyId}`,
                label: labels.thenByProperty(getName(sort) ?? sort.propertyId),
                icon: <SortDirectionIcon direction={sort.direction} />,
                groups: [
                  { id: "property", items: getProperties(index) },
                  { id: "direction", items: getDirections(index) },
                  {
                    id: "remove",
                    items: [
                      {
                        id: "remove",
                        label: labels.removeSort,
                        icon: (
                          <IconPlaceholder
                            lucide="XIcon"
                            tabler="IconX"
                            hugeicons="Cancel01Icon"
                            phosphor="XIcon"
                            remixicon="RiCloseLine"
                          />
                        ),
                        onSelect: () =>
                          setSorts(sorts.filter((entry) => entry !== sort)),
                      },
                    ],
                  },
                ],
              }
            }),
            ...(addable.length > 0
              ? [
                  {
                    type: "submenu" as const,
                    id: "then-by",
                    label: labels.thenBy,
                    icon: (
                      <IconPlaceholder
                        lucide="PlusIcon"
                        tabler="IconPlus"
                        hugeicons="PlusSignIcon"
                        phosphor="PlusIcon"
                        remixicon="RiAddLine"
                      />
                    ),
                    groups: [{ id: "then-by", items: addable }],
                  },
                ]
              : []),
          ]
        : [],
    },
  ]
  const names = sorts.flatMap((sort) => getName(sort) ?? [])
  return (
    <ControlMenu
      label={
        names.length ? labels.sortCardsBy(names.join(", ")) : labels.sortCards
      }
      variant="ghost"
      size="sm"
      align="end"
      className="cn-kanban-control"
      groups={groups}
    >
      <IconPlaceholder
        lucide="ArrowUpDownIcon"
        tabler="IconArrowsSort"
        hugeicons="ArrowUpDownIcon"
        phosphor="ArrowsDownUpIcon"
        remixicon="RiArrowUpDownLine"
      />
      <span className="@max-5xl/kanban-toolbar:sr-only">
        {(first && getName(first)) ?? labels.sort}
      </span>
    </ControlMenu>
  )
}

function SortDirectionIcon({
  direction,
}: {
  direction: PropertySort["direction"]
}) {
  return direction === "asc" ? (
    <IconPlaceholder
      lucide="ArrowUpIcon"
      tabler="IconArrowUp"
      hugeicons="ArrowUpIcon"
      phosphor="ArrowUpIcon"
      remixicon="RiArrowUpLine"
    />
  ) : (
    <IconPlaceholder
      lucide="ArrowDownIcon"
      tabler="IconArrowDown"
      hugeicons="ArrowDown02Icon"
      phosphor="ArrowDownIcon"
      remixicon="RiArrowDownLine"
    />
  )
}

function KanbanOption({
  label,
  icon,
  checked,
  onCheckedChange,
}: {
  label: string
  icon?: React.ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div
      data-slot="kanban-view-option"
      className="cn-kanban-view-option flex min-w-0 items-center"
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <ControlSwitch
        label={label}
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    </div>
  )
}

function KanbanViewOptions<Item>({ board: ownBoard }: KanbanPartProps<Item>) {
  const board = useKanbanPart("KanbanViewOptions", ownBoard)
  const { labels } = board
  const [open, setOpen] = React.useState(false)
  const { view } = board
  const fields = board.properties.filter(
    (property) => board.isOnCard(property) !== undefined
  )
  const hidden = view.hiddenColumns ?? []
  const columns = board.columns.filter((column) =>
    board.getCommand("hide-column", { column })
  )
  return (
    <KanbanPanel
      label={labels.viewOptions}
      align="end"
      className="cn-kanban-control"
      layout="view"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <>
          <IconPlaceholder
            lucide="SlidersHorizontalIcon"
            tabler="IconAdjustmentsHorizontal"
            hugeicons="SlidersHorizontalIcon"
            phosphor="SlidersHorizontalIcon"
            remixicon="RiEqualizerLine"
          />
          <span className="@max-5xl/kanban-toolbar:sr-only">{labels.view}</span>
        </>
      }
    >
      <div
        data-slot="kanban-view-options"
        className="cn-kanban-view-groups flex flex-col overflow-y-auto"
      >
        <div className="cn-kanban-view-group flex flex-col">
          <KanbanOption
            label={labels.colorColumns}
            checked={view.colorColumns ?? false}
            onCheckedChange={(colorColumns) =>
              board.setView({ ...view, colorColumns })
            }
          />
          <KanbanOption
            label={labels.hideEmptyColumns}
            checked={view.hideEmpty ?? false}
            onCheckedChange={(hideEmpty) =>
              board.setView({ ...view, hideEmpty })
            }
          />
        </div>
        <KanbanCoverOptions board={board} />
        {fields.length > 0 && (
          <div className="cn-kanban-view-group flex flex-col">
            <p className="cn-kanban-view-label">{labels.onCards}</p>
            {fields.map((property) => (
              <KanbanOption
                key={property.id}
                label={property.name}
                icon={<PropertyIcon property={property} />}
                checked={board.isOnCard(property) ?? false}
                onCheckedChange={(isOn) => board.setOnCard(property.id, isOn)}
              />
            ))}
          </div>
        )}
        {columns.length > 0 && (
          <div className="cn-kanban-view-group flex flex-col">
            <p className="cn-kanban-view-label">{labels.columns}</p>
            {columns.map((column) => (
              <KanbanOption
                key={column.id}
                label={column.name}
                icon={<PropertyMark mark={column} />}
                checked={!hidden.includes(column.id)}
                onCheckedChange={(isOn) => {
                  board.runCommand("hide-column", {
                    column,
                    value: !isOn,
                    source: "button",
                  })
                }}
              />
            ))}
          </div>
        )}
      </div>
    </KanbanPanel>
  )
}

/** Which pictures cover the cards, when there are any to choose from. */
function KanbanCoverOptions<Item>({ board }: KanbanOwnProps<Item>) {
  const { labels, view } = board
  const sources = board.properties.filter(({ type }) => type === "files")
  if (!sources.length) return null
  const { cover } = board
  return (
    <div className="cn-kanban-view-group flex flex-col">
      <p className="cn-kanban-view-label">{labels.cover}</p>
      <div
        data-slot="kanban-view-option"
        className="cn-kanban-view-option flex min-w-0 items-center"
      >
        <IconPlaceholder
          lucide="ImageIcon"
          tabler="IconPhoto"
          hugeicons="ImageIcon"
          phosphor="ImageIcon"
          remixicon="RiImageLine"
        />
        <span className="min-w-0 flex-1 truncate">{labels.picture}</span>
        <ControlMenu
          label={labels.coverPicture(cover?.name ?? labels.none)}
          size="sm"
          align="end"
          isRaised
          className="cn-kanban-view-choice"
          groups={[
            {
              id: "none",
              items: [
                {
                  type: "check",
                  id: "none",
                  label: labels.none,
                  isChecked: !cover,
                  onSelect: () => board.setCover(null),
                },
              ],
            },
            {
              id: "sources",
              items: sources.map((property) => ({
                type: "check" as const,
                id: property.id,
                label: property.name,
                icon: <PropertyIcon property={property} />,
                isChecked: property.id === cover?.id,
                onSelect: () => board.setCover(property.id),
              })),
            },
          ]}
        >
          <span className="truncate">{cover?.name ?? labels.none}</span>
          <IconPlaceholder
            lucide="ChevronDownIcon"
            tabler="IconChevronDown"
            hugeicons="ArrowDown01Icon"
            phosphor="CaretDownIcon"
            remixicon="RiArrowDownSLine"
          />
        </ControlMenu>
      </div>
      {cover && (
        <KanbanOption
          label={labels.fitPicture}
          checked={view.coverFit === "fit"}
          onCheckedChange={(isFit) =>
            board.setView({ ...view, coverFit: isFit ? "fit" : "fill" })
          }
        />
      )}
    </div>
  )
}

export {
  KanbanFilter,
  KanbanGroup,
  KanbanSearch,
  KanbanSort,
  KanbanToolbar,
  KanbanViewOptions,
}
// They were in this file before they got their own.
export {
  KanbanNotices,
  KanbanSelectionBar,
} from "@/registry/bases/__base__/ui/kanban-messages"
