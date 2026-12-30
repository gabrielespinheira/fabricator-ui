import * as React from "react"
import {
  ClockIcon,
  FlagIcon,
  HashIcon,
  type IconProps,
  LeafIcon,
  LightbulbIcon,
  PlaneIcon,
  SearchIcon,
  SmileIcon,
  UserIcon,
  UtensilsIcon,
  VolleyballIcon,
} from "@fabricator-ui/icons-react-native"
import { LegendList, type LegendListRef } from "@legendapp/list/react-native"
import { cn } from "cn"
import { type LayoutChangeEvent, Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { EMOJI_DATA } from "@/registry/fabricator/shared/lib/emoji-data"
import {
  applySkinTone,
  EMOJI_GROUPS,
  EMOJI_SKIN_TONES,
  type EmojiEntry,
  type EmojiRow,
  type EmojiSection,
  type EmojiSkinTone,
  getEmojiRows,
  getEmojiSections,
  parseEmojiData,
} from "@/registry/fabricator/shared/lib/emoji-model"
import {
  EMOJI_PICKER_LABELS,
  type EmojiPickerLabels,
} from "@/registry/fabricator/shared/lib/emoji-picker-labels"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import { useFeedback } from "@/registry/native/lib/feedback"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  SheetSurfaceScrollView,
  useIsInSheet,
} from "@/registry/native/lib/sheet-surface"
import { Button } from "@/registry/native/ui/button"
import { type Density, DensityScope } from "@/registry/native/ui/density"
import { Input } from "@/registry/native/ui/input"
import { Text } from "@/registry/native/ui/text"

// The website's picker for a finger: rows hold as many emoji as the width has
// room for, a touch picks without a highlight first, and the six skin tones
// are always in reach, since there is no name to preview beside them.

const NO_RECENT: readonly string[] = []
/** The hand that shows a skin tone. */
const HAND = { emoji: "✋", hasSkinTones: true }
const SIZE_DENSITY: Record<"sm" | "lg", Density> = {
  sm: "compact",
  lg: "spacious",
}

const GROUP_ICONS: Record<
  Exclude<EmojiSection["id"], "results">,
  React.ComponentType<IconProps>
> = {
  recent: ClockIcon,
  smileys: SmileIcon,
  people: UserIcon,
  nature: LeafIcon,
  food: UtensilsIcon,
  travel: PlaneIcon,
  activities: VolleyballIcon,
  objects: LightbulbIcon,
  symbols: HashIcon,
  flags: FlagIcon,
}

let parsedGroups: readonly EmojiSection[] | undefined

/** Read on the first picker's mount, then kept. */
const getGroups = () => (parsedGroups ??= parseEmojiData(EMOJI_DATA))

// ── Root ────────────────────────────────────────────────────────────────────

type RenderEmoji = (emoji: string) => React.ReactNode

type EmojiPickerContextValue = {
  /** Undefined while the picker fits them to its width. */
  columns: number | undefined
  query: string
  setQuery: (query: string) => void
  recent: readonly string[]
  /** The group the list goes to next: a new object for each press. */
  target: { id: EmojiSection["id"] } | undefined
  goTo: (id: EmojiSection["id"]) => void
  shownGroup: EmojiSection["id"] | undefined
  setShownGroup: (id: EmojiSection["id"]) => void
  skinTone: EmojiSkinTone
  setSkinTone: (tone: EmojiSkinTone) => void
  select: (entry: EmojiEntry) => void
  renderEmoji: RenderEmoji | undefined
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

function EmojiPicker({
  onEmojiSelect,
  recent = NO_RECENT,
  skinTone: skinToneProp,
  defaultSkinTone = "default",
  onSkinToneChange,
  columns,
  renderEmoji,
  size = "default",
  labels: ownLabels,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  /** Called with the picked emoji, in the chosen skin tone. */
  onEmojiSelect?: (emoji: string, details: { name: string }) => void
  /** Emoji to offer first. Keep them with `addRecentEmoji`. */
  recent?: readonly string[]
  skinTone?: EmojiSkinTone
  defaultSkinTone?: EmojiSkinTone
  onSkinToneChange?: (tone: EmojiSkinTone) => void
  /** How many emoji a row holds. Left out, as many as fit a finger. */
  columns?: number
  /** Draws an emoji, in place of the system's own character. */
  renderEmoji?: RenderEmoji
  /** Pins a density: sm compact, lg spacious. */
  size?: "sm" | "default" | "lg"
  /** Its words, over the ones set at the root. */
  labels?: Partial<EmojiPickerLabels>
}) {
  const labels = useLabels(EMOJI_PICKER_LABELS, ownLabels)
  const [query, setQuery] = React.useState("")
  const [target, setTarget] =
    React.useState<EmojiPickerContextValue["target"]>()
  const [shownGroup, setShownGroup] = React.useState<EmojiSection["id"]>()
  const [ownTone, setOwnTone] = React.useState(defaultSkinTone)
  const skinTone = skinToneProp ?? ownTone
  // In a sheet, the sheet is the card.
  const isInSheet = useIsInSheet()

  // The parts call the latest handlers, so new ones don't draw the grid again.
  const handlers = React.useRef({ onEmojiSelect, onSkinToneChange })
  React.useLayoutEffect(() => {
    handlers.current = { onEmojiSelect, onSkinToneChange }
  })
  const context = React.useMemo<EmojiPickerContextValue>(
    () => ({
      columns,
      query,
      setQuery,
      recent,
      target,
      goTo: (id) => {
        setQuery("")
        setTarget({ id })
      },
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
    [columns, labels, query, recent, renderEmoji, shownGroup, skinTone, target]
  )
  return (
    <EmojiPickerContext value={context}>
      <DensityScope
        density={size === "default" ? undefined : SIZE_DENSITY[size]}
      >
        <View
          data-slot="emoji-picker"
          data-size={size}
          data-card={!isInSheet}
          className={cn("cn-emoji-picker min-h-0 min-w-0", className)}
          {...props}
        >
          {children ?? (
            <>
              <EmojiPickerSearch />
              <EmojiPickerGroups />
              <EmojiPickerContent />
              <EmojiPickerFooter />
            </>
          )}
        </View>
      </DensityScope>
    </EmojiPickerContext>
  )
}

/** The emoji as text at the size the grid draws it, or the app's drawing. */
function EmojiGlyph({
  emoji,
  className,
}: {
  emoji: string
  className: string
}) {
  const { renderEmoji } = useEmojiPicker("EmojiGlyph")
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {renderEmoji ? (
        renderEmoji(emoji)
      ) : (
        <Text allowFontScaling={false} className={className}>
          {emoji}
        </Text>
      )}
    </View>
  )
}

// ── Search ──────────────────────────────────────────────────────────────────

function EmojiPickerSearch({
  className,
  placeholder: ownPlaceholder,
  ...props
}: Omit<
  React.ComponentProps<typeof Input>,
  "value" | "defaultValue" | "onChangeText"
>) {
  const { query, setQuery, labels } = useEmojiPicker("EmojiPickerSearch")
  const placeholder = ownPlaceholder ?? labels.search
  return (
    <View className="cn-emoji-picker-search">
      <Input
        data-slot="emoji-picker-search"
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        startAddon={<SearchIcon />}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        value={query}
        onChangeText={setQuery}
        className={className}
        {...props}
      />
    </View>
  )
}

// ── Groups ──────────────────────────────────────────────────────────────────

const RECENT_AND_GROUPS = ["recent", ...EMOJI_GROUPS] as const

/** A button for each group. Pressing one ends a search and goes there. */
function EmojiPickerGroups({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const { recent, query, shownGroup, goTo, labels } =
    useEmojiPicker("EmojiPickerGroups")
  return (
    <View
      role="group"
      accessibilityLabel={labels.groups}
      data-slot="emoji-picker-groups"
      className={cn("cn-emoji-picker-groups flex-row", className)}
      {...props}
    >
      {(recent.length > 0 ? RECENT_AND_GROUPS : EMOJI_GROUPS).map((id) => {
        const isShown = !query && shownGroup === id
        const Icon = GROUP_ICONS[id]
        return (
          <Button
            key={id}
            variant="ghost"
            size="icon-sm"
            accessibilityLabel={labels[id]}
            accessibilityState={{ selected: isShown }}
            hitSlop={{ top: 6, bottom: 6 }}
            className={cn(
              "cn-emoji-picker-group min-w-0 flex-1",
              isShown && "bg-active"
            )}
            onPress={() => goTo(id)}
          >
            <Icon />
          </Button>
        )
      })}
    </View>
  )
}

// ── List ────────────────────────────────────────────────────────────────────

const renderScroll = (
  props: React.ComponentProps<typeof SheetSurfaceScrollView>
) => <SheetSurfaceScrollView {...props} />

const getRowKey = (row: EmojiRow, index: number) =>
  `${row.id}-${row.type}-${index}`
const getRowType = (row: EmojiRow) => row.type

function EmojiPickerContent({
  className,
  empty: ownEmpty,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  /** What a search without matches says. */
  empty?: React.ReactNode
}) {
  const picker = useEmojiPicker("EmojiPickerContent")
  const { query, recent, target, setShownGroup, labels: words } = picker
  const empty = ownEmpty ?? words.empty
  const listRef = React.useRef<LegendListRef>(null)
  const [width, setWidth] = React.useState(0)
  const [labelToken, targetToken, gapToken] = useCSSVariable([
    "--density-32",
    "--density-40",
    "--density-4",
  ])
  const labelHeight = parseNumber(labelToken, 32)
  // A finger's target: 44 at the default density.
  const cell = parseNumber(targetToken, 40) + parseNumber(gapToken, 4)
  const columns =
    picker.columns ?? (width > 0 ? Math.max(1, Math.floor(width / cell)) : 0)

  const rows = React.useMemo(
    () =>
      columns > 0
        ? getEmojiRows(
            getEmojiSections(getGroups(), { query, recent }),
            columns
          )
        : [],
    [query, recent, columns]
  )
  const labels = React.useMemo(
    () => rows.flatMap((row, index) => (row.type === "label" ? [index] : [])),
    [rows]
  )

  React.useEffect(() => {
    if (!target) return
    const index = rows.findIndex((row) => row.id === target.id)
    if (index >= 0) {
      void listRef.current?.scrollToIndex({ index, animated: false })
    }
    // Only a new target scrolls, not a search that narrows the rows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  return (
    <View
      data-slot="emoji-picker-content"
      className={cn("cn-emoji-picker-content min-h-0", className)}
      onLayout={(event: LayoutChangeEvent) =>
        setWidth(event.nativeEvent.layout.width)
      }
      {...props}
    >
      {columns > 0 && rows.length === 0 ? (
        <View
          accessibilityLiveRegion="polite"
          className="cn-emoji-picker-empty flex-1 items-center justify-center"
        >
          {typeof empty === "string" ? (
            <Text tone="muted">{empty}</Text>
          ) : (
            empty
          )}
        </View>
      ) : null}
      {rows.length > 0 ? (
        <LegendList
          // A search starts at its first match, and a new width lays out again.
          key={`${columns}:${query}`}
          ref={listRef}
          data={rows}
          keyExtractor={getRowKey}
          getItemType={getRowType}
          getFixedItemSize={(row) =>
            row.type === "label" ? labelHeight : cell
          }
          estimatedItemSize={cell}
          stickyHeaderIndices={labels}
          recycleItems
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          renderScrollComponent={renderScroll}
          onViewableItemsChanged={({ viewableItems }) => {
            const first = viewableItems[0]?.item
            if (first) setShownGroup(first.id)
          }}
          renderItem={({ item }) =>
            item.type === "label" ? (
              <View
                className="cn-emoji-picker-label justify-center"
                style={{ height: labelHeight }}
              >
                <Text role="heading" variant="sm" weight="medium" tone="muted">
                  {words[item.id]}
                </Text>
              </View>
            ) : (
              <EmojiPickerRow
                emojis={item.emojis}
                columns={columns}
                height={cell}
              />
            )
          }
        />
      ) : null}
    </View>
  )
}

function EmojiPickerRow({
  emojis,
  columns,
  height,
}: {
  emojis: readonly EmojiEntry[]
  columns: number
  height: number
}) {
  const { skinTone, select } = useEmojiPicker("EmojiPickerRow")
  const feedback = useFeedback()
  return (
    <View className="flex-row" style={{ height }}>
      {emojis.map((entry) => (
        <Pressable
          key={entry.emoji}
          role="button"
          accessibilityLabel={entry.name}
          data-slot="emoji-picker-emoji"
          className="cn-emoji-picker-emoji items-center justify-center"
          style={{ width: `${100 / columns}%` }}
          onPress={() => {
            feedback("pick")
            select(entry)
          }}
        >
          <EmojiGlyph
            emoji={applySkinTone(entry, skinTone)}
            className="cn-emoji-picker-glyph"
          />
        </Pressable>
      ))}
    </View>
  )
}

// ── Footer ──────────────────────────────────────────────────────────────────

/** The skin tone every hand comes in. */
function EmojiPickerFooter({
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children">) {
  const { skinTone, setSkinTone, labels } = useEmojiPicker("EmojiPickerFooter")
  return (
    <View
      role="radiogroup"
      accessibilityLabel={labels.skinTone}
      data-slot="emoji-picker-footer"
      className={cn(
        "cn-emoji-picker-footer shrink-0 flex-row items-center justify-between",
        className
      )}
      {...props}
    >
      {EMOJI_SKIN_TONES.map(({ value }) => (
        <Button
          key={value}
          variant="ghost"
          size="icon"
          role="radio"
          accessibilityLabel={labels.tone(value)}
          accessibilityState={{ checked: value === skinTone }}
          className={cn(
            "cn-emoji-picker-tone",
            value === skinTone && "bg-active"
          )}
          onPress={() => setSkinTone(value)}
        >
          <EmojiGlyph
            emoji={applySkinTone(HAND, value)}
            className="cn-emoji-picker-glyph"
          />
        </Button>
      ))}
    </View>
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
