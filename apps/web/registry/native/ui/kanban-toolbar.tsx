// Which cards are on the board and how they are arranged, in one line. Every
// control reads and writes the view, one plain object the app can save.
import * as React from "react"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Columns3Icon,
  GripVerticalIcon,
  ListFilterIcon,
  PlusIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, ScrollView, View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  type KanbanController,
  useKanbanPart,
} from "@/registry/fabricator/shared/hooks/use-kanban"
import {
  getOptionFilter,
  isChoiceProperty,
  isMultiProperty,
  type PropertySort,
  toggleOptionFilter,
} from "@/registry/fabricator/shared/lib/property-model"
import type { PropertyDefinition } from "@/registry/fabricator/shared/lib/property-types"
import type {
  ControlMenuGroup,
  ControlMenuItem,
} from "@/registry/native/lib/control-sheet"
import { Button } from "@/registry/native/ui/button"
import { DensityScope } from "@/registry/native/ui/density"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { InputSearch } from "@/registry/native/ui/input-group"
import { KanbanSheetButton } from "@/registry/native/ui/kanban-actions"
import {
  PropertyAvatar,
  PropertyIcon,
  PropertyMark,
} from "@/registry/native/ui/properties"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"

type KanbanPartProps<Item> = {
  /** The board around it, by default. */
  board?: KanbanController<Item>
}

type KanbanOwnProps<Item> = { board: KanbanController<Item> }

/** How much room the toolbar has: the labels go first, then the filter's parts. */
type KanbanRoom = "wide" | "compact" | "narrow"

const KanbanRoomContext = React.createContext<KanbanRoom>("narrow")

const COMPACT_BELOW = 960
const NARROW_BELOW = 560

function getKanbanRoom(width: number): KanbanRoom {
  if (width < NARROW_BELOW) return "narrow"
  return width < COMPACT_BELOW ? "compact" : "wide"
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
  onLayout,
  ...props
}: React.ComponentProps<typeof View> &
  KanbanPartProps<Item> & {
    /** What the board is, at the start. Text is drawn as the title. */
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
  const [room, setRoom] = React.useState<KanbanRoom>("narrow")
  const [isSearching, setIsSearching] = React.useState(false)
  const isSearchOpen = isSearching || !!board.view.search
  const isLineSearch = room === "narrow" && isSearchOpen
  return (
    <KanbanRoomContext value={room}>
      <DensityScope density="compact">
        <View
          data-slot="kanban-toolbar"
          className={cn("cn-kanban-toolbar flex-row items-center", className)}
          onLayout={(event) => {
            setRoom(getKanbanRoom(event.nativeEvent.layout.width))
            onLayout?.(event)
          }}
          {...props}
        >
          {!isLineSearch && (
            <View
              data-slot="kanban-toolbar-start"
              className="cn-kanban-toolbar-start min-w-0 flex-1 flex-row items-center"
            >
              {typeof title === "string" ? (
                <Text
                  data-slot="kanban-toolbar-title"
                  numberOfLines={1}
                  accessibilityRole="header"
                  className="cn-kanban-toolbar-title shrink"
                >
                  {title}
                </Text>
              ) : (
                title
              )}
              <KanbanFilter board={board} />
            </View>
          )}
          <View
            data-slot="kanban-toolbar-end"
            className={cn(
              "cn-kanban-toolbar-end flex-row items-center",
              isLineSearch && "flex-1"
            )}
          >
            {/* On a phone the cards being saved say so themselves. */}
            {board.isSaving && room !== "narrow" && (
              <Text className="cn-kanban-saving">{board.labels.saving}</Text>
            )}
            <KanbanSearch
              board={board}
              collapsible={room !== "wide"}
              open={isSearchOpen}
              onOpenChange={setIsSearching}
              isFilling={isLineSearch}
            />
            {!isLineSearch && (
              <>
                {controls !== null && (
                  <View className="cn-kanban-toolbar-controls flex-row items-center">
                    {controls ?? (
                      <>
                        <KanbanGroup board={board} />
                        <KanbanSort board={board} />
                        <KanbanViewOptions board={board} />
                      </>
                    )}
                  </View>
                )}
                {children && (
                  <View className="cn-kanban-toolbar-actions flex-row items-center">
                    {children}
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </DensityScope>
    </KanbanRoomContext>
  )
}

function KanbanSearch<Item>({
  board: ownBoard,
  placeholder,
  collapsible = false,
  open,
  onOpenChange,
  isFilling = false,
}: KanbanPartProps<Item> & {
  placeholder?: string
  /** A button that opens into the field, where there is no room for it. */
  collapsible?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Takes the whole line while it is open. */
  isFilling?: boolean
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
        accessibilityLabel={label}
        aria-expanded={false}
        onPress={() => onOpenChange?.(true)}
      >
        <SearchIcon />
      </Button>
    )
  return (
    <InputSearch
      accessibilityLabel={label}
      placeholder={label}
      className={cn("cn-kanban-search", isFilling && "flex-1")}
      groupProps={{ style: isFilling ? undefined : { width: 200 } }}
      // Opened from its button, the field takes the focus.
      autoFocus={collapsible}
      value={value}
      onValueChange={(search) =>
        board.runCommand("search", { value: search, source: "key" })
      }
      onBlur={() => {
        if (collapsible && !value) onOpenChange?.(false)
      }}
    />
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

function getOptionIcon(
  property: PropertyDefinition,
  option: NonNullable<PropertyDefinition["options"]>[number]
) {
  return property.type === "person" ? (
    <PropertyAvatar person={option} />
  ) : (
    <PropertyMark mark={option} />
  )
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
 * it is changed, and one tap clears it. With less room it is a count.
 */
function KanbanFilter<Item>({ board: ownBoard }: KanbanPartProps<Item>) {
  const board = useKanbanPart("KanbanFilter", ownBoard)
  const { labels } = board
  const room = React.use(KanbanRoomContext)
  const [open, setOpen] = React.useState(false)
  const [propertyId, setPropertyId] = React.useState<string | null>(null)
  const properties = board.properties.filter((property) =>
    isChoiceProperty(property, board.types)
  )
  if (!properties.length) return null
  const active = properties.filter(
    ({ id }) => getOptionFilter(board.view.filters, id).length > 0
  )
  function show(id: string | null) {
    setPropertyId(id)
    setOpen(true)
  }
  return (
    <View
      data-slot="kanban-filter"
      data-active={active.length > 0}
      className="cn-kanban-filter shrink flex-row items-center"
    >
      <Button
        variant="ghost"
        size="sm"
        accessibilityHint={labels.filterHint}
        accessibilityLabel={
          active.length
            ? labels.filteredBy(active.map(({ name }) => name).join(", "))
            : labels.filterCards
        }
        aria-haspopup="dialog"
        className="cn-kanban-filter-trigger"
        onPress={() => show(null)}
      >
        <ListFilterIcon />
        {active.length === 0
          ? room !== "narrow" && <Text>{labels.filter}</Text>
          : room !== "wide" && (
              <View className="cn-kanban-filter-count items-center justify-center">
                <Text className="cn-kanban-filter-count-text">
                  {board.formatCount(active.length)}
                </Text>
              </View>
            )}
      </Button>
      {room === "wide" && active.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="cn-kanban-filter-parts shrink"
        >
          {active.map((property) => (
            <Pressable
              key={property.id}
              data-slot="kanban-filter-part"
              accessibilityRole="button"
              accessibilityLabel={labels.changeFilter(property.name)}
              className="cn-kanban-filter-part flex-row items-center"
              onPress={() => show(property.id)}
            >
              <Text className="cn-kanban-filter-name">{property.name}</Text>
              <KanbanFilterValue board={board} property={property} />
            </Pressable>
          ))}
        </ScrollView>
      )}
      {active.length > 0 && (
        <Button
          variant="ghost"
          size="icon-xs"
          accessibilityLabel={labels.clearFilters}
          className="cn-kanban-filter-clear"
          onPress={() => clearFilter(board)}
        >
          <XIcon />
        </Button>
      )}
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <KanbanFilterPanel
            board={board}
            properties={properties}
            property={properties.find(({ id }) => id === propertyId)}
            onPropertyChange={(property) => setPropertyId(property?.id ?? null)}
          />
        </DrawerContent>
      </Drawer>
    </View>
  )
}

/** What one property is filtered to. */
function KanbanFilterValue<Item>({
  board,
  property,
}: KanbanOwnProps<Item> & { property: PropertyDefinition }) {
  const picked = getOptionFilter(board.view.filters, property.id)
  const options = (property.options ?? []).filter(({ value }) =>
    picked.includes(value)
  )
  if (!options.length) return null
  return (
    <View className="cn-kanban-filter-value shrink flex-row items-center">
      <View className="cn-kanban-filter-marks flex-row items-center">
        {options.slice(0, 3).map((option) => (
          <React.Fragment key={option.value}>
            {getOptionIcon(property, option)}
          </React.Fragment>
        ))}
      </View>
      <Text numberOfLines={1} className="cn-kanban-view-text shrink">
        {options.length === 1
          ? options[0]!.label
          : board.labels.picked(board.formatCount(options.length))}
      </Text>
    </View>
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
  const [muted] = useCSSVariable(["--muted-foreground"])
  const picked = property
    ? getOptionFilter(board.view.filters, property.id)
    : []
  const isActive = property ? picked.length > 0 : !!board.view.filters
  const { labels } = board
  return (
    <View
      data-slot="kanban-filter-panel"
      className="cn-kanban-filter-panel flex-col"
    >
      <View className="cn-kanban-filter-header flex-row items-center">
        {property && (
          <Button
            variant="ghost"
            size="icon-sm"
            accessibilityLabel={labels.allFilters}
            onPress={() => onPropertyChange(null)}
          >
            <ChevronLeftIcon />
          </Button>
        )}
        <DrawerTitle className="cn-kanban-filter-title flex-1">
          {property?.name ?? labels.filter}
        </DrawerTitle>
        {isActive && (
          <Button
            variant="ghost"
            size="sm"
            className="cn-kanban-filter-reset"
            onPress={() => clearFilter(board, property)}
          >
            {property ? labels.clear : labels.clearAll}
          </Button>
        )}
      </View>
      <ScrollView className="cn-kanban-filter-list max-h-96">
        {property
          ? (property.options ?? [])
              .filter(
                ({ value, isArchived }) => !isArchived || picked.includes(value)
              )
              .map((option) => (
                <Button
                  key={option.value}
                  variant="ghost"
                  accessibilityState={{
                    selected: picked.includes(option.value),
                  }}
                  className="cn-kanban-filter-row justify-start"
                  onPress={() => toggleFilter(board, property, option.value)}
                >
                  {getOptionIcon(property, option)}
                  <Text
                    numberOfLines={1}
                    className="cn-kanban-view-text flex-1"
                  >
                    {option.label}
                  </Text>
                  {picked.includes(option.value) && <CheckIcon />}
                </Button>
              ))
          : properties.map((entry) => (
              <Button
                key={entry.id}
                variant="ghost"
                className="cn-kanban-filter-row justify-start"
                onPress={() => onPropertyChange(entry)}
              >
                <PropertyIcon property={entry} />
                <Text numberOfLines={1} className="cn-kanban-view-text flex-1">
                  {entry.name}
                </Text>
                <KanbanFilterValue board={board} property={entry} />
                <ChevronRightIcon
                  size={16}
                  color={typeof muted === "string" ? muted : undefined}
                />
              </Button>
            ))}
      </ScrollView>
    </View>
  )
}

function KanbanGroup<Item>({ board: ownBoard }: KanbanPartProps<Item>) {
  const board = useKanbanPart("KanbanGroup", ownBoard)
  const { labels } = board
  const isWide = React.use(KanbanRoomContext) === "wide"
  const choices = board.properties.filter(
    (property) =>
      (isChoiceProperty(property, board.types) && !isMultiProperty(property)) ||
      property.type === "checkbox" ||
      property.type === "switch"
  )
  if (choices.length < 2) return null
  return (
    <KanbanSheetButton
      label={
        board.group ? labels.groupCardsBy(board.group.name) : labels.groupCards
      }
      size={isWide ? "sm" : "icon-sm"}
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
      <Columns3Icon />
      {isWide && <Text>{board.group?.name ?? labels.group}</Text>}
    </KanbanSheetButton>
  )
}

const DIRECTIONS = ["asc", "desc"] as const

/** What cards are sorted by: one property, then others where it ties. */
function KanbanSort<Item>({ board: ownBoard }: KanbanPartProps<Item>) {
  const board = useKanbanPart("KanbanSort", ownBoard)
  const { labels, properties } = board
  const isWide = React.use(KanbanRoomContext) === "wide"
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
          icon: <GripVerticalIcon />,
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
                        icon: <XIcon />,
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
                    icon: <PlusIcon />,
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
    <KanbanSheetButton
      label={
        names.length ? labels.sortCardsBy(names.join(", ")) : labels.sortCards
      }
      size={isWide ? "sm" : "icon-sm"}
      className="cn-kanban-control"
      groups={groups}
    >
      <ArrowUpDownIcon />
      {isWide && <Text>{(first && getName(first)) ?? labels.sort}</Text>}
    </KanbanSheetButton>
  )
}

function SortDirectionIcon({
  direction,
}: {
  direction: PropertySort["direction"]
}) {
  return direction === "asc" ? <ArrowUpIcon /> : <ArrowDownIcon />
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
    <View
      data-slot="kanban-view-option"
      className="cn-kanban-view-option flex-row items-center"
    >
      {icon}
      <Text numberOfLines={1} className="cn-kanban-view-text flex-1">
        {label}
      </Text>
      <Switch
        size="sm"
        accessibilityLabel={label}
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    </View>
  )
}

/** Which pictures cover the cards, when there are any to choose from. */
function KanbanCoverOptions<Item>({ board }: KanbanOwnProps<Item>) {
  const { labels, view } = board
  const sources = board.properties.filter(({ type }) => type === "files")
  if (!sources.length) return null
  const { cover } = board
  return (
    <View className="cn-kanban-view-group">
      <Text className="cn-kanban-view-label">{labels.cover}</Text>
      <View
        data-slot="kanban-view-option"
        className="cn-kanban-view-option flex-row items-center"
      >
        <Text numberOfLines={1} className="cn-kanban-view-text flex-1">
          {labels.picture}
        </Text>
        <KanbanSheetButton
          label={labels.coverPicture(cover?.name ?? labels.none)}
          size="sm"
          className="cn-kanban-view-choice"
          groups={[
            {
              id: "sources",
              items: [
                {
                  type: "check" as const,
                  id: "none",
                  label: labels.none,
                  isChecked: !cover,
                  onSelect: () => board.setCover(null),
                },
                ...sources.map((property) => ({
                  type: "check" as const,
                  id: property.id,
                  label: property.name,
                  icon: <PropertyIcon property={property} />,
                  isChecked: property.id === cover?.id,
                  onSelect: () => board.setCover(property.id),
                })),
              ],
            },
          ]}
        >
          {cover?.name ?? labels.none}
        </KanbanSheetButton>
      </View>
      {cover && (
        <KanbanOption
          label={labels.fitPicture}
          checked={view.coverFit === "fit"}
          onCheckedChange={(isFit) =>
            board.setView({ ...view, coverFit: isFit ? "fit" : "fill" })
          }
        />
      )}
    </View>
  )
}

function KanbanViewOptions<Item>({ board: ownBoard }: KanbanPartProps<Item>) {
  const board = useKanbanPart("KanbanViewOptions", ownBoard)
  const { labels } = board
  const isWide = React.use(KanbanRoomContext) === "wide"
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
    <>
      <Button
        variant="ghost"
        size={isWide ? "sm" : "icon-sm"}
        accessibilityLabel={labels.viewOptions}
        className="cn-kanban-control"
        onPress={() => setOpen(true)}
      >
        <SlidersHorizontalIcon />
        {isWide && <Text>{labels.view}</Text>}
      </Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <View
            data-slot="kanban-view-options"
            className="cn-kanban-view-groups"
          >
            <DrawerTitle>{labels.viewOptions}</DrawerTitle>
            <ScrollView className="max-h-96">
              <View className="cn-kanban-view-group">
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
              </View>
              <KanbanCoverOptions board={board} />
              {fields.length > 0 && (
                <View className="cn-kanban-view-group">
                  <Text className="cn-kanban-view-label">{labels.onCards}</Text>
                  {fields.map((property) => (
                    <KanbanOption
                      key={property.id}
                      label={property.name}
                      icon={<PropertyIcon property={property} size={16} />}
                      checked={board.isOnCard(property) ?? false}
                      onCheckedChange={(isOn) =>
                        board.setOnCard(property.id, isOn)
                      }
                    />
                  ))}
                </View>
              )}
              {columns.length > 0 && (
                <View className="cn-kanban-view-group">
                  <Text className="cn-kanban-view-label">{labels.columns}</Text>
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
                </View>
              )}
            </ScrollView>
          </View>
        </DrawerContent>
      </Drawer>
    </>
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
// The web file exports them too.
export {
  KanbanNotices,
  KanbanSelectionBar,
} from "@/registry/native/ui/kanban-messages"
