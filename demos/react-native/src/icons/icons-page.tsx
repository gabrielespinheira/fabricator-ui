import * as React from "react"
import { NATIVE_NEW_ICONS } from "@/examples/native/__index__"
import { Icon } from "@fabricator-ui/icons-react-native"
import { BrandIcon } from "@fabricator-ui/icons-react-native/brands"
import { Emoji } from "@fabricator-ui/icons-react-native/emoji"
import { FileIcon } from "@fabricator-ui/icons-react-native/files"
import {
  brandNodes,
  fileNodes,
  outlineNodes,
  outlineScales,
} from "@fabricator-ui/icons-static/nodes"
import { duotoneNodes, fillNodes } from "@fabricator-ui/icons-static/variants"
import {
  catalog,
  emojiCatalog,
  outlineCategories,
  searchEmojis,
  searchIcons,
} from "@fabricator-ui/icons/catalog"
import { FlatList, Pressable, View } from "react-native"

import {
  filterByCategory,
  type GalleryEntry,
  getCategoryOptions,
  getIconImport,
  getIconReleaseKey,
  ICON_TAB_LABELS,
  searchGallery,
} from "@/lib/icon-explorer"
import { RELEASE_BADGE_LABELS } from "@/lib/release-badges"
import {
  AppShellContent,
  AppShellPageTitle,
} from "@/registry/native/ui/app-shell"
import { Badge } from "@/registry/native/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Text } from "@/registry/native/ui/text"

import { CommandBox } from "../shell/command-box"
import { getGridColumns, getIconKey, GRID_GAP } from "./icons-model"
import { type IconFilters, IconsToolbar } from "./icons-toolbar"

const DEFAULT_FILTERS: IconFilters = {
  query: "",
  tab: "all",
  category: null,
  size: 24,
  stroke: 1.75,
  isBrandColor: false,
}
const ENTRIES: GalleryEntry[] = [...catalog, ...emojiCatalog]
const NEW_ICONS = new Set(NATIVE_NEW_ICONS)
const NATIVE_INSTALL =
  "bun add @fabricator-ui/icons-react-native react-native-svg"
const ANIMATED_INSTALL = "bun add @fabricator-ui/icons motion"

type GlyphOptions = { size: number; stroke: number; isBrandColor: boolean }

function getEntryLabel(entry: GalleryEntry) {
  return "title" in entry ? entry.title : entry.name
}

function IconGlyph({
  entry,
  size,
  stroke,
  isBrandColor,
}: GlyphOptions & { entry: GalleryEntry }) {
  switch (entry.set) {
    case "brands":
      return (
        <BrandIcon
          data={{ name: entry.name, ...brandNodes[entry.name] }}
          size={size}
          color={isBrandColor ? "brand" : undefined}
        />
      )
    case "emoji":
      return <Emoji emoji={entry.emoji} size={size} />
    case "files":
      return <FileIcon data={fileNodes[entry.name]} size={size} />
    case "fill":
    case "duotone":
      return (
        <Icon
          data={(entry.set === "fill" ? fillNodes : duotoneNodes)[entry.name]}
          size={size}
          strokeWidth={stroke}
        />
      )
    // React Native has no animated icons: the drawing they move stands still.
    case "outline":
    case "animated":
      return (
        <Icon
          data={{
            name: entry.name,
            node: outlineNodes[entry.name],
            opticalScale: outlineScales[entry.name],
          }}
          size={size}
          strokeWidth={stroke}
        />
      )
  }
}

const IconTile = React.memo(function IconTile({
  entry,
  width,
  options,
  isNew,
  showSet,
  onSelect,
}: {
  entry: GalleryEntry
  width: number
  options: GlyphOptions
  isNew: boolean
  showSet: boolean
  onSelect: (entry: GalleryEntry) => void
}) {
  const name = getEntryLabel(entry)
  const label = showSet ? `${name}, ${ICON_TAB_LABELS[entry.set]}` : name
  return (
    <Pressable
      role="button"
      accessibilityLabel={
        isNew ? `${label}, ${RELEASE_BADGE_LABELS.new}` : label
      }
      onPress={() => onSelect(entry)}
      style={{ width, height: options.size >= 32 ? 96 : 76 }}
      className="items-center justify-center rounded-(--radius-surface) bg-surface-2 shadow-surface-2 active:bg-active"
    >
      <IconGlyph entry={entry} {...options} />
      {isNew ? (
        <Badge
          variant="info"
          className="pointer-events-none absolute end-1 top-1 h-4 px-1"
        >
          <Text className="text-[10px]">{RELEASE_BADGE_LABELS.new}</Text>
        </Badge>
      ) : null}
    </Pressable>
  )
})

function IconDetail({
  entry,
  options,
}: {
  entry: GalleryEntry
  options: GlyphOptions
}) {
  const isAnimated = entry.set === "animated"
  return (
    <>
      <DialogHeader>
        <DialogTitle>{getEntryLabel(entry)}</DialogTitle>
        <DialogDescription>
          {isAnimated
            ? "Animated on web and desktop. React Native draws it still."
            : `${ICON_TAB_LABELS[entry.set]} · React Native`}
        </DialogDescription>
      </DialogHeader>
      <View className="items-center p-6">
        <IconGlyph entry={entry} {...options} size={64} />
      </View>
      <CommandBox command={isAnimated ? ANIMATED_INSTALL : NATIVE_INSTALL} />
      <CommandBox command={getIconImport(entry, "native")} />
    </>
  )
}

/** Fabricator UI Icons: every set, searchable, in a grid that renders as it scrolls. */
export function NativeIconsPage() {
  const [filters, setFilters] = React.useState(DEFAULT_FILTERS)
  const [width, setWidth] = React.useState(0)
  const [selected, setSelected] = React.useState<GalleryEntry | null>(null)
  const { query, tab, category, size, stroke, isBrandColor } = filters
  const set = tab === "all" ? undefined : tab

  const results = React.useMemo(
    () =>
      filterByCategory(
        searchGallery({ searchIcons, searchEmojis }, query, set),
        category
      ),
    [query, set, category]
  )
  const categories = React.useMemo(
    () => getCategoryOptions(ENTRIES, outlineCategories, set),
    [set]
  )
  const { columns, tile } = getGridColumns(width, size)
  const rows = React.useMemo(() => {
    if (columns === 0) return []
    return Array.from(
      { length: Math.ceil(results.length / columns) },
      (_, row) => results.slice(row * columns, (row + 1) * columns)
    )
  }, [results, columns])
  const options = React.useMemo(
    () => ({ size, stroke, isBrandColor }),
    [size, stroke, isBrandColor]
  )
  const updateFilters = React.useCallback(
    (next: Partial<IconFilters>) =>
      setFilters((current) => ({ ...current, ...next })),
    []
  )

  const nouns = set === "emoji" ? "emoji" : "icons"

  const header = (
    <View
      className="gap-6 pb-4"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <View className="gap-2">
        <AppShellPageTitle>Fabricator UI Icons</AppShellPageTitle>
        <Text className="text-muted-foreground">
          Outline, fill and duotone icons, emoji, brand marks, and file and
          folder icons. Animated icons move on web and desktop; here they stand
          still.
        </Text>
      </View>
      <IconsToolbar
        filters={filters}
        categories={categories}
        onChange={updateFilters}
      />
      <Text
        accessibilityLiveRegion="polite"
        className="text-(length:--density-text-13) text-muted-foreground tabular-nums"
      >
        {results.length.toLocaleString("en")}{" "}
        {results.length === 1 && nouns === "icons" ? "icon" : nouns}
      </Text>
    </View>
  )

  return (
    <>
      <FlatList
        data={rows}
        keyExtractor={(_, index) => String(index)}
        renderScrollComponent={(props) => (
          <AppShellContent {...props} size="lg" />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          columns > 0 ? <NoIcons query={query} nouns={nouns} /> : undefined
        }
        ItemSeparatorComponent={RowGap}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={7}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        renderItem={({ item: row }) => (
          <View className="flex-row" style={{ gap: GRID_GAP }}>
            {row.map((entry) => (
              <IconTile
                key={getIconKey(entry)}
                entry={entry}
                width={tile}
                options={options}
                isNew={NEW_ICONS.has(getIconReleaseKey(entry))}
                showSet={set === undefined}
                onSelect={setSelected}
              />
            ))}
          </View>
        )}
      />
      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      >
        <DialogContent>
          {selected ? <IconDetail entry={selected} options={options} /> : null}
        </DialogContent>
      </Dialog>
    </>
  )
}

function NoIcons({ query, nouns }: { query: string; nouns: string }) {
  const search = query.trim()
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>No {nouns} found</EmptyTitle>
        <EmptyDescription>
          {search
            ? `No results for “${search}”.`
            : `No ${nouns} match the selected filter.`}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

function RowGap() {
  return <View style={{ height: GRID_GAP }} />
}
