"use client"

// Every emoji, by group or by search. Focus stays in the search field, which
// points at the highlighted emoji (WAI-ARIA's combobox with a grid popup), so
// typing, arrows and Enter all work without leaving it. Only the rows in view
// are in the page, and the names load when a picker first opens.
import * as React from "react"
import {
  defaultRangeExtractor,
  type Range,
  useVirtualizer,
} from "@tanstack/react-virtual"
import { cn } from "cn"

import {
  applySkinTone,
  EMOJI_GROUPS,
  EMOJI_SKIN_TONES,
  type EmojiEntry,
  type EmojiPosition,
  type EmojiRow,
  type EmojiSection,
  type EmojiSkinTone,
  getEmojiAt,
  getEmojiRows,
  getEmojiSections,
  getFirstEmoji,
  moveEmoji,
  parseEmojiData,
} from "@/registry/bases/__base__/lib/emoji-model"
import {
  EMOJI_PICKER_LABELS,
  type EmojiPickerLabels,
} from "@/registry/bases/__base__/lib/emoji-picker-labels"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/bases/__base__/ui/input-group"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const NO_RECENT: readonly string[] = []
const COLUMNS = 9
/** The hand that shows a skin tone. */
const HAND = { emoji: "✋", hasSkinTones: true }

const GROUP_ICONS: Record<
  Exclude<EmojiSection["id"], "results">,
  React.ReactNode
> = {
  recent: (
    <IconPlaceholder
      lucide="ClockIcon"
      tabler="IconClock"
      hugeicons="Clock01Icon"
      phosphor="ClockIcon"
      remixicon="RiTimeLine"
    />
  ),
  smileys: (
    <IconPlaceholder
      lucide="SmileIcon"
      tabler="IconMoodSmile"
      hugeicons="SmileIcon"
      phosphor="SmileyIcon"
      remixicon="RiEmotionLine"
    />
  ),
  people: (
    <IconPlaceholder
      lucide="UserIcon"
      tabler="IconUser"
      hugeicons="UserIcon"
      phosphor="UserIcon"
      remixicon="RiUserLine"
    />
  ),
  nature: (
    <IconPlaceholder
      lucide="LeafIcon"
      tabler="IconLeaf"
      hugeicons="Leaf01Icon"
      phosphor="LeafIcon"
      remixicon="RiLeafLine"
    />
  ),
  food: (
    <IconPlaceholder
      lucide="UtensilsIcon"
      tabler="IconToolsKitchen2"
      hugeicons="Restaurant01Icon"
      phosphor="ForkKnifeIcon"
      remixicon="RiRestaurantLine"
    />
  ),
  travel: (
    <IconPlaceholder
      lucide="PlaneIcon"
      tabler="IconPlane"
      hugeicons="Airplane01Icon"
      phosphor="AirplaneIcon"
      remixicon="RiPlaneLine"
    />
  ),
  activities: (
    <IconPlaceholder
      lucide="VolleyballIcon"
      tabler="IconBallFootball"
      hugeicons="FootballIcon"
      phosphor="SoccerBallIcon"
      remixicon="RiFootballLine"
    />
  ),
  objects: (
    <IconPlaceholder
      lucide="LightbulbIcon"
      tabler="IconBulb"
      hugeicons="BulbIcon"
      phosphor="LightbulbIcon"
      remixicon="RiLightbulbLine"
    />
  ),
  symbols: (
    <IconPlaceholder
      lucide="HashIcon"
      tabler="IconHash"
      hugeicons="GridIcon"
      phosphor="HashIcon"
      remixicon="RiHashtag"
    />
  ),
  flags: (
    <IconPlaceholder
      lucide="FlagIcon"
      tabler="IconFlag"
      hugeicons="Flag01Icon"
      phosphor="FlagIcon"
      remixicon="RiFlagLine"
    />
  ),
}

// ── Data ────────────────────────────────────────────────────────────────────

let loadedGroups: readonly EmojiSection[] | undefined

/** The groups once their names arrive, or why they didn't. */
function useEmojiGroups() {
  const [groups, setGroups] = React.useState(loadedGroups)
  const [hasFailed, setHasFailed] = React.useState(false)
  const isNeeded = !groups && !hasFailed

  React.useEffect(() => {
    if (!isNeeded) return
    let isCurrent = true
    import("@/registry/bases/__base__/lib/emoji-data").then(
      ({ EMOJI_DATA }) => {
        loadedGroups ??= parseEmojiData(EMOJI_DATA)
        if (isCurrent) setGroups(loadedGroups)
      },
      () => {
        if (isCurrent) setHasFailed(true)
      }
    )
    return () => {
      isCurrent = false
    }
  }, [isNeeded])

  const retry = React.useCallback(() => setHasFailed(false), [])
  return { groups, hasFailed, retry }
}

// ── Root ────────────────────────────────────────────────────────────────────

type RenderEmoji = (emoji: string) => React.ReactNode

type ScrollTarget = { row: number; align: "auto" | "start" }

type EmojiPickerContextValue = {
  gridId: string
  columns: number
  groups: readonly EmojiSection[] | undefined
  hasFailed: boolean
  retry: () => void
  hasRecent: boolean
  rows: readonly EmojiRow[]
  query: string
  search: (query: string) => void
  active: EmojiPosition | undefined
  setActive: (position: EmojiPosition | undefined) => void
  /** The row the list goes to next: a new object each time, even for the same row. */
  target: ScrollTarget | undefined
  goTo: (target: ScrollTarget) => void
  /** The group at the top of the list. */
  shownGroup: EmojiSection["id"] | undefined
  setShownGroup: (id: EmojiSection["id"] | undefined) => void
  skinTone: EmojiSkinTone
  setSkinTone: (tone: EmojiSkinTone) => void
  select: (entry: EmojiEntry) => void
  renderEmoji: RenderEmoji
  labels: EmojiPickerLabels
}

const EmojiPickerContext = React.createContext<EmojiPickerContextValue | null>(
  null
)

function useEmojiPicker(part: string) {
  const context = React.use(EmojiPickerContext)
  if (!context) throw new Error(`${part} must be used inside an EmojiPicker.`)
  return context
}

const drawCharacter: RenderEmoji = (emoji) => emoji

function EmojiPicker({
  onEmojiSelect,
  recent = NO_RECENT,
  skinTone: skinToneProp,
  defaultSkinTone = "default",
  onSkinToneChange,
  columns = COLUMNS,
  renderEmoji = drawCharacter,
  size = "default",
  labels: ownLabels,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "onSelect"> & {
  /** Called with the picked emoji, in the chosen skin tone. */
  onEmojiSelect?: (emoji: string, details: { name: string }) => void
  /** Emoji to offer first. Keep them with `addRecentEmoji`. */
  recent?: readonly string[]
  skinTone?: EmojiSkinTone
  defaultSkinTone?: EmojiSkinTone
  onSkinToneChange?: (tone: EmojiSkinTone) => void
  /** How many emoji a row holds. */
  columns?: number
  /** Draws an emoji, in place of the system's own character. */
  renderEmoji?: RenderEmoji
  /** Pins a density: sm compact, lg spacious. */
  size?: "sm" | "default" | "lg"
  /** Its words, over the ones set at the root. */
  labels?: Partial<EmojiPickerLabels>
}) {
  const labels = useLabels(EMOJI_PICKER_LABELS, ownLabels)
  const gridId = React.useId()
  const { groups, hasFailed, retry } = useEmojiGroups()
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState<EmojiPosition>()
  const [target, goTo] = React.useState<ScrollTarget>()
  const [shownGroup, setShownGroup] =
    React.useState<EmojiPickerContextValue["shownGroup"]>()
  const [ownTone, setOwnTone] = React.useState(defaultSkinTone)
  const skinTone = skinToneProp ?? ownTone

  const rows = React.useMemo(
    () =>
      groups
        ? getEmojiRows(getEmojiSections(groups, { query, recent }), columns)
        : [],
    [groups, query, recent, columns]
  )
  // Enter picks the first match without an arrow, once the names are there.
  const shownActive = React.useMemo(
    () => active ?? (query.trim() ? getFirstEmoji(rows) : undefined),
    [active, query, rows]
  )
  const hasRecent = recent.length > 0

  // The parts call the latest handlers, so new ones don't draw the grid again.
  const handlers = React.useRef({ onEmojiSelect, onSkinToneChange })
  React.useLayoutEffect(() => {
    handlers.current = { onEmojiSelect, onSkinToneChange }
  })
  const context = React.useMemo<EmojiPickerContextValue>(
    () => ({
      gridId,
      columns,
      groups,
      hasFailed,
      retry,
      hasRecent,
      rows,
      query,
      search: (next) => {
        setQuery(next)
        setActive(undefined)
        goTo({ row: 0, align: "start" })
      },
      active: shownActive,
      setActive,
      target,
      goTo,
      shownGroup,
      setShownGroup,
      skinTone,
      setSkinTone: (tone) => {
        setOwnTone(tone)
        handlers.current.onSkinToneChange?.(tone)
      },
      select: (entry) =>
        handlers.current.onEmojiSelect?.(applySkinTone(entry, skinTone), {
          name: entry.name,
        }),
      renderEmoji,
      labels,
    }),
    [
      columns,
      gridId,
      groups,
      hasFailed,
      hasRecent,
      labels,
      query,
      renderEmoji,
      retry,
      rows,
      shownActive,
      shownGroup,
      skinTone,
      target,
    ]
  )

  return (
    <EmojiPickerContext value={context}>
      <div
        data-slot="emoji-picker"
        data-size={size}
        className={cn("cn-emoji-picker flex flex-col", className)}
        {...props}
        style={
          { "--emoji-columns": columns, ...props.style } as React.CSSProperties
        }
      >
        {children ?? (
          <>
            <EmojiPickerSearch />
            <EmojiPickerGroups />
            <EmojiPickerContent />
            <EmojiPickerFooter />
          </>
        )}
      </div>
    </EmojiPickerContext>
  )
}

// ── Search ──────────────────────────────────────────────────────────────────

const cellId = (gridId: string, { row, column }: EmojiPosition) =>
  `${gridId}-${row}-${column}`

function EmojiPickerSearch({
  className,
  placeholder: ownPlaceholder,
  onKeyDown,
  ...props
}: Omit<
  React.ComponentProps<typeof InputGroupInput>,
  "value" | "defaultValue" | "onChange"
>) {
  const picker = useEmojiPicker("EmojiPickerSearch")
  const { rows, active, query, gridId } = picker
  const placeholder = ownPlaceholder ?? picker.labels.search
  // Left and Right belong to the text until Up or Down enters the grid.
  const [isInGrid, setIsInGrid] = React.useState(false)

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented || isImeComposing(event.nativeEvent)) return
    if (event.key === "Enter") {
      const entry = getEmojiAt(rows, active)
      if (!entry) return
      event.preventDefault()
      picker.select(entry)
      return
    }
    const isVertical = event.key === "ArrowDown" || event.key === "ArrowUp"
    const isSideways = event.key === "ArrowLeft" || event.key === "ArrowRight"
    if (!isVertical && !(isSideways && (isInGrid || !query))) return
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    setIsInGrid(true)
    const next = moveEmoji(rows, active, event.key)
    picker.setActive(next)
    if (next) picker.goTo({ row: next.row, align: "auto" })
  }

  return (
    <InputGroup className="cn-emoji-picker-search">
      <InputGroupAddon align="inline-start">
        <IconPlaceholder
          lucide="SearchIcon"
          tabler="IconSearch"
          hugeicons="Search01Icon"
          phosphor="MagnifyingGlassIcon"
          remixicon="RiSearchLine"
          aria-hidden
        />
      </InputGroupAddon>
      <InputGroupInput
        data-slot="emoji-picker-search"
        role="combobox"
        aria-label={placeholder}
        aria-expanded
        aria-haspopup="grid"
        aria-controls={gridId}
        aria-autocomplete="list"
        aria-activedescendant={active ? cellId(gridId, active) : undefined}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder={placeholder}
        value={query}
        onChange={(event) => {
          setIsInGrid(false)
          picker.search(event.target.value)
        }}
        onKeyDown={handleKeyDown}
        className={className}
        {...props}
      />
    </InputGroup>
  )
}

// ── Groups ──────────────────────────────────────────────────────────────────

const RECENT_AND_GROUPS = ["recent", ...EMOJI_GROUPS] as const

/** A button for each group. Pressing one ends a search and goes there. */
function EmojiPickerGroups({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const picker = useEmojiPicker("EmojiPickerGroups")
  const { hasRecent, rows, query, labels } = picker
  // The group waits for its rows, which a search has taken out of the list.
  const [wanted, setWanted] = React.useState<EmojiSection["id"]>()
  const goToGroup = (id: EmojiSection["id"]) => {
    const row = rows.findIndex((item) => item.id === id)
    if (row >= 0) picker.goTo({ row, align: "start" })
    return row >= 0
  }
  React.useEffect(() => {
    if (wanted && goToGroup(wanted)) setWanted(undefined)
  })
  return (
    <div
      role="group"
      aria-label={labels.groups}
      data-slot="emoji-picker-groups"
      className={cn("cn-emoji-picker-groups flex", className)}
      {...props}
    >
      {(hasRecent ? RECENT_AND_GROUPS : EMOJI_GROUPS).map((id) => (
        <Button
          key={id}
          variant="ghost"
          size="icon-sm"
          aria-label={labels[id]}
          aria-current={!query && picker.shownGroup === id ? "true" : undefined}
          title={labels[id]}
          className="cn-emoji-picker-group"
          onClick={() => {
            if (query) picker.search("")
            setWanted(id)
          }}
        >
          {GROUP_ICONS[id]}
        </Button>
      ))}
    </div>
  )
}

// ── List ────────────────────────────────────────────────────────────────────

const INITIAL_VIEWPORT = { width: 324, height: 288 }

/** The heights the style gives a label and an emoji, at any density. */
function useRowHeights() {
  const labelRef = React.useRef<HTMLDivElement>(null)
  const cellRef = React.useRef<HTMLDivElement>(null)
  const [heights, setHeights] = React.useState({ label: 32, cell: 36 })
  React.useLayoutEffect(() => {
    const label = labelRef.current
    const cell = cellRef.current
    if (!label || !cell) return
    // Layout pixels, even while the popup around it scales in.
    const measure = () => {
      const next = { label: label.offsetHeight, cell: cell.offsetHeight }
      setHeights((current) =>
        next.label === 0 ||
        (current.label === next.label && current.cell === next.cell)
          ? current
          : next
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(label)
    observer.observe(cell)
    return () => observer.disconnect()
  }, [])
  return { labelRef, cellRef, heights }
}

function EmojiPickerContent({
  className,
  empty,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  /** What a search without matches says. */
  empty?: React.ReactNode
}) {
  const picker = useEmojiPicker("EmojiPickerContent")
  const { rows, groups, hasFailed, target, active, setShownGroup, labels } =
    picker
  const viewportRef = React.useRef<HTMLDivElement>(null)
  const { labelRef, cellRef, heights } = useRowHeights()

  // The label of the group at the top stays there while its emoji pass.
  const stuckRef = React.useRef(0)
  const rangeExtractor = (range: Range) => {
    let stuck = Math.min(range.startIndex, rows.length - 1)
    while (stuck > 0 && rows[stuck]?.type !== "label") stuck -= 1
    stuckRef.current = Math.max(0, stuck)
    const indexes = defaultRangeExtractor(range)
    return indexes[0] === stuckRef.current || indexes.length === 0
      ? indexes
      : [...new Set([stuckRef.current, ...indexes])].sort((a, b) => a - b)
  }
  const list = useVirtualizer({
    count: rows.length,
    getScrollElement: () => viewportRef.current,
    estimateSize: (index) =>
      rows[index]?.type === "label" ? heights.label : heights.cell,
    initialRect: INITIAL_VIEWPORT,
    overscan: 3,
    scrollPaddingStart: heights.label,
    rangeExtractor,
  })
  React.useLayoutEffect(() => {
    list.measure()
  }, [list, heights, rows])

  React.useLayoutEffect(() => {
    if (!target || target.row >= rows.length) return
    if (target.align === "start") {
      const [offset = 0] = list.getOffsetForIndex(target.row, "start") ?? []
      // Under its own label, not under the one the list keeps at the top.
      list.scrollToOffset(target.row === 0 ? 0 : offset + heights.label)
    } else {
      list.scrollToIndex(target.row, { align: "auto" })
    }
    // Only a new target scrolls: the rows change under it as a search narrows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  const items = list.getVirtualItems()
  const shownGroup = rows[stuckRef.current]?.id
  React.useEffect(() => {
    setShownGroup(shownGroup)
  }, [setShownGroup, shownGroup])
  const activeItem = active && items.find(({ index }) => index === active.row)

  return (
    <div
      ref={viewportRef}
      data-slot="emoji-picker-content"
      className={cn(
        "cn-emoji-picker-content relative overflow-y-auto",
        className
      )}
      {...props}
      // The grid is what scrolls: the search field moves through it.
      id={picker.gridId}
      role={rows.length > 0 ? "grid" : undefined}
      aria-label={rows.length > 0 ? labels.emoji : undefined}
      aria-busy={!groups && !hasFailed}
      aria-rowcount={rows.length > 0 ? rows.length : undefined}
      aria-colcount={rows.length > 0 ? picker.columns : undefined}
    >
      <div aria-hidden className="invisible absolute inset-x-0 top-0 -z-10">
        <div ref={labelRef} className="cn-emoji-picker-label" />
        <div ref={cellRef} className="cn-emoji-picker-row" />
      </div>
      {hasFailed ? (
        <div role="alert" className="cn-emoji-picker-empty">
          {labels.failed}
          <Button variant="outline" size="sm" onClick={picker.retry}>
            {labels.retry}
          </Button>
        </div>
      ) : groups && rows.length === 0 ? (
        <div role="status" className="cn-emoji-picker-empty">
          {empty ?? labels.empty}
        </div>
      ) : null}
      {!groups && !hasFailed ? <EmojiPickerLoading /> : null}
      <div
        role="rowgroup"
        className="relative w-full"
        style={{ height: list.getTotalSize() }}
        onPointerLeave={() => picker.setActive(undefined)}
      >
        {active && activeItem ? (
          <div
            role="presentation"
            className="cn-emoji-picker-highlight pointer-events-none absolute top-0 left-0"
            style={{
              width: `${100 / picker.columns}%`,
              height: heights.cell,
              transform: `translate(${active.column * 100}%, ${activeItem.start}px)`,
            }}
          />
        ) : null}
        {items.map(({ index, start }) => {
          const row = rows[index]
          if (!row) return null
          return row.type === "label" ? (
            <div
              key={`${row.id}-label`}
              role="row"
              aria-rowindex={index + 1}
              data-stuck={index === stuckRef.current ? "" : undefined}
              className="cn-emoji-picker-label top-0 left-0 z-10 flex w-full items-center"
              style={
                index === stuckRef.current
                  ? { position: "sticky" }
                  : {
                      position: "absolute",
                      transform: `translateY(${start}px)`,
                    }
              }
            >
              <span role="rowheader" aria-colspan={picker.columns}>
                {labels[row.id]}
              </span>
            </div>
          ) : (
            <EmojiPickerRow
              key={`${row.id}-${index}`}
              row={index}
              emojis={row.emojis}
              start={start}
            />
          )
        })}
      </div>
    </div>
  )
}

function EmojiPickerRow({
  row,
  emojis,
  start,
}: {
  row: number
  emojis: readonly EmojiEntry[]
  start: number
}) {
  const { gridId, active, setActive, skinTone, select, renderEmoji } =
    useEmojiPicker("EmojiPickerRow")
  return (
    <div
      role="row"
      aria-rowindex={row + 1}
      className="cn-emoji-picker-row absolute top-0 left-0 grid w-full grid-cols-[repeat(var(--emoji-columns),minmax(0,1fr))]"
      style={{ transform: `translateY(${start}px)` }}
    >
      {emojis.map((entry, column) => {
        const isActive = active?.row === row && active.column === column
        return (
          <div
            key={entry.emoji}
            id={cellId(gridId, { row, column })}
            role="gridcell"
            aria-label={entry.name}
            aria-selected={isActive}
            data-slot="emoji-picker-emoji"
            className="cn-emoji-picker-emoji flex items-center justify-center select-none"
            // The search field keeps the focus, and the keyboard its place.
            onPointerDown={(event) => event.preventDefault()}
            onPointerMove={(event) => {
              if (!isActive && event.pointerType !== "touch") {
                setActive({ row, column })
              }
            }}
            onClick={() => select(entry)}
          >
            <span aria-hidden>
              {renderEmoji(applySkinTone(entry, skinTone))}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** The grid's shape until the names arrive. */
function EmojiPickerLoading() {
  const { columns } = useEmojiPicker("EmojiPickerLoading")
  return (
    <div
      aria-hidden
      className="cn-emoji-picker-loading grid grid-cols-[repeat(var(--emoji-columns),minmax(0,1fr))]"
    >
      {Array.from({ length: columns * 6 }, (_, index) => (
        <Skeleton key={index} className="cn-emoji-picker-loading-emoji" />
      ))}
    </div>
  )
}

// ── Footer ──────────────────────────────────────────────────────────────────

/** The highlighted emoji's name, and the skin tone every hand comes in. */
function EmojiPickerFooter({
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children">) {
  const { rows, active, skinTone, setSkinTone, renderEmoji, labels } =
    useEmojiPicker("EmojiPickerFooter")
  const [isChoosing, setIsChoosing] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const entry = getEmojiAt(rows, active)

  // The tones gave their place back to the button that opened them.
  const isClosing = React.useRef(false)
  React.useLayoutEffect(() => {
    if (isChoosing || !isClosing.current) return
    isClosing.current = false
    triggerRef.current?.focus()
  }, [isChoosing])
  const close = () => {
    isClosing.current = true
    setIsChoosing(false)
  }

  return (
    <div
      data-slot="emoji-picker-footer"
      className={cn("cn-emoji-picker-footer flex items-center", className)}
      {...props}
    >
      {isChoosing ? (
        <div
          role="group"
          aria-label={labels.skinTone}
          className="cn-emoji-picker-tones ms-auto flex"
          onKeyDown={(event) => {
            if (event.key !== "Escape") return
            // Ends the choice, not the popover around the picker.
            event.stopPropagation()
            close()
          }}
        >
          {EMOJI_SKIN_TONES.map(({ value }) => (
            <Button
              key={value}
              variant="ghost"
              size="icon-sm"
              aria-label={labels.tone(value)}
              aria-pressed={value === skinTone}
              autoFocus={value === skinTone}
              className="cn-emoji-picker-tone"
              onClick={() => {
                setSkinTone(value)
                close()
              }}
            >
              <span aria-hidden>{renderEmoji(applySkinTone(HAND, value))}</span>
            </Button>
          ))}
        </div>
      ) : (
        <>
          {entry ? (
            <div className="flex min-w-0 flex-1 items-center gap-(--density-8)">
              <span aria-hidden className="cn-emoji-picker-preview shrink-0">
                {renderEmoji(applySkinTone(entry, skinTone))}
              </span>
              <span className="truncate first-letter:uppercase">
                {entry.name}
              </span>
            </div>
          ) : (
            <span className="cn-emoji-picker-hint min-w-0 flex-1 truncate">
              {labels.hint}
            </span>
          )}
          <Button
            ref={triggerRef}
            variant="ghost"
            size="icon-sm"
            aria-label={labels.tone(skinTone)}
            title={labels.skinTone}
            aria-expanded={false}
            className="cn-emoji-picker-tone"
            onClick={() => setIsChoosing(true)}
          >
            <span aria-hidden>
              {renderEmoji(applySkinTone(HAND, skinTone))}
            </span>
          </Button>
        </>
      )}
    </div>
  )
}

export {
  EMOJI_PICKER_LABELS,
  EmojiPicker,
  EmojiPickerContent,
  EmojiPickerFooter,
  EmojiPickerGroups,
  type EmojiPickerLabels,
  EmojiPickerSearch,
}
