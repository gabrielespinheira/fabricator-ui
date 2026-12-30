import * as React from "react"
import { StarIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, ScrollView, View } from "react-native"
import { useResolveClassNames } from "uniwind"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  describeChange,
  describeFolder,
  DRIVE_KINDS,
  DRIVE_PLACES,
  DRIVE_STORAGE,
  type DriveKind,
  type DrivePlace,
  getAssetFacts,
  getDriveEmpty,
  getDriveView,
  getFolderFiles,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-drive"
import {
  createId,
  type SaasAsset,
  type SaasAssetKind,
  type SaasFolder,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  SaasPicture,
  SaasPlayBadge,
} from "@/registry/native/blocks/saas-01/components/saas-art"
import { SaasNameDialog } from "@/registry/native/blocks/saas-01/components/saas-dialogs"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import { SaasWaiting } from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasHeader,
  SaasIcon,
  SaasIconButton,
  SaasList,
  SaasRow,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { AppShellContent, useAppShell } from "@/registry/native/ui/app-shell"
import { AvatarGroup } from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  Folder,
  FolderCover,
  FolderDescription,
  FolderFile,
  FolderFiles,
  FolderPreview,
  FolderTitle,
} from "@/registry/native/ui/folder"
import { InputSearch } from "@/registry/native/ui/input-group"
import { SegmentedMeter } from "@/registry/native/ui/segmented-meter"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/registry/native/ui/tabs"
import { Text, TextStyle } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

const PLACE_ICONS: Record<DrivePlace, React.ReactNode> = {
  drive: saasIcons.drive,
  recent: saasIcons.idle,
  starred: saasIcons.star,
  trash: saasIcons.trash,
}

const KIND_COLORS: Record<SaasAssetKind, string> = {
  doc: "text-info-text",
  sheet: "text-success-text",
  pdf: "text-destructive-text",
  image: "text-warning-text",
  video: "text-destructive-text",
  zip: "text-muted-foreground",
}

const KIND_ITEMS = DRIVE_KINDS.map(({ id, label }) => ({ value: id, label }))

/** The team's drive: folders, files, and what is in the trash. */
export function SaasAssets() {
  const { state, dispatch } = useSaas()
  const { isLoading } = useSaasQuery("assets")
  const { size } = useAppShell()
  const { width, onLayout } = useContentWidth()
  const picked = state.assets.find(({ id }) => id === state.open.assets)
  const [place, setPlace] = React.useState<DrivePlace>("drive")
  const [folderId, setFolderId] = React.useState<string | null>(
    picked?.folderId ?? null
  )
  const [query, setQuery] = React.useState("")
  const [kind, setKind] = React.useState<DriveKind>("all")
  const [layout, setLayout] = React.useState<"grid" | "list">("grid")
  const [selectedId, setSelectedId] = React.useState(picked?.id)
  const [isNaming, setNaming] = React.useState(false)

  const folder = state.folders.find(({ id }) => id === folderId)
  const isBrowsing = place === "drive"
  const { assets, folders, isFiltered } = getDriveView(state, {
    place,
    folderId,
    query,
    kind,
  })
  const empty = getDriveEmpty(place, isFiltered)
  const selected = state.assets.find(({ id }) => id === selectedId)
  const columns = reaches(width, "3xl") ? 4 : reaches(width, "lg") ? 3 : 2

  const show = (next: DrivePlace, nextFolder: string | null = null) => {
    setPlace(next)
    setFolderId(nextFolder)
    setQuery("")
    setSelectedId(undefined)
  }

  const trash = (asset: SaasAsset) => {
    const patch = (isTrashed: boolean) =>
      dispatch({ type: "asset", id: asset.id, patch: { isTrashed } })
    patch(true)
    setSelectedId(undefined)
    notifySaas(`${asset.name} moved to trash`, {
      label: "Undo",
      onClick: () => patch(false),
    })
  }

  return (
    <>
      <SaasHeader title="Assets">
        <InputSearch
          accessibilityLabel="Search the drive"
          placeholder="Search"
          value={query}
          onValueChange={setQuery}
          groupProps={{ className: size === "phone" ? "w-36" : "w-64" }}
        />
        {size === "phone" ? (
          <SaasIconButton label="New folder" onPress={() => setNaming(true)}>
            {saasIcons.folderAdd}
          </SaasIconButton>
        ) : (
          <Button size="sm" onPress={() => setNaming(true)}>
            {saasIcons.folderAdd}
            New folder
          </Button>
        )}
      </SaasHeader>
      <AppShellContent
        contentContainerClassName="grow"
        keyboardShouldPersistTaps="handled"
      >
        <View
          onLayout={onLayout}
          className="grow px-(--density-16) pb-(--density-gap-32)"
        >
          <View className="flex-row flex-wrap items-center justify-between gap-(--density-gap-8)">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="max-w-full grow-0"
            >
              <Tabs
                value={place}
                onValueChange={(next) => show(next as DrivePlace)}
              >
                <TabsList aria-label="Drive">
                  {DRIVE_PLACES.map(({ id, label }) => (
                    <TabsTrigger
                      key={id}
                      value={id}
                      // The tab of the open place leads back out of its folders.
                      onPress={() => {
                        if (id === place && folderId) show(id)
                      }}
                    >
                      {PLACE_ICONS[id]}
                      {label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </ScrollView>
            <View
              className={cn(
                "flex-row items-center justify-between gap-(--density-gap-8)",
                !reaches(width, "2xl") && "w-full"
              )}
            >
              <Select
                items={KIND_ITEMS}
                value={kind}
                onValueChange={(next) => setKind(next ?? "all")}
              >
                <SelectTrigger
                  size="sm"
                  accessibilityLabel="Kind"
                  className="w-36"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KIND_ITEMS.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <ToggleGroup
                aria-label="Layout"
                size="sm"
                value={[layout]}
                onValueChange={([next]) => {
                  if (next === "grid" || next === "list") setLayout(next)
                }}
              >
                <ToggleGroupItem value="list" accessibilityLabel="List">
                  {saasIcons.list}
                </ToggleGroupItem>
                <ToggleGroupItem value="grid" accessibilityLabel="Grid">
                  {saasIcons.grid}
                </ToggleGroupItem>
              </ToggleGroup>
            </View>
          </View>
          {folder ? (
            <View className="mt-(--density-gap-16) flex-row items-center gap-(--density-gap-8)">
              <View className="-ms-(--density-8)">
                <SaasIconButton
                  label="Up a folder"
                  onPress={() => show("drive", folder.parentId)}
                >
                  {saasIcons.back}
                </SaasIconButton>
              </View>
              <Text
                variant="h3"
                role="heading"
                aria-level={2}
                numberOfLines={1}
                className="min-w-0 flex-1"
              >
                {folder.name}
              </Text>
            </View>
          ) : null}
          {width === 0 ? null : isLoading ? (
            <SaasWaiting className="mt-(--density-gap-16)">
              <Grid columns={columns}>
                {Array.from({ length: 8 }, (_, index) => (
                  <Skeleton
                    key={index}
                    className="h-52 rounded-(--radius-surface)"
                  />
                ))}
              </Grid>
            </SaasWaiting>
          ) : (
            <>
              {folders.length > 0 ? (
                <View
                  accessibilityLabel="Folders"
                  className="mt-(--density-gap-16)"
                >
                  <Grid columns={columns}>
                    {folders.map((entry) => (
                      <DriveFolder
                        key={entry.id}
                        folder={entry}
                        onOpen={() => show("drive", entry.id)}
                      />
                    ))}
                  </Grid>
                </View>
              ) : null}
              {assets.length > 0 ? (
                <View className="mt-(--density-gap-24)">
                  <Text
                    role="heading"
                    aria-level={2}
                    variant="sm"
                    tone="muted"
                    className="pb-(--density-gap-8)"
                  >
                    Files
                  </Text>
                  {layout === "grid" ? (
                    <Grid columns={columns}>
                      {assets.map((asset) => (
                        <AssetTile
                          key={asset.id}
                          asset={asset}
                          isSelected={asset.id === selectedId}
                          onSelect={() => setSelectedId(asset.id)}
                        />
                      ))}
                    </Grid>
                  ) : (
                    <SaasList
                      selected={selectedId}
                      className="-mx-(--density-8)"
                    >
                      {assets.map((asset) => (
                        <SaasRow
                          key={asset.id}
                          id={asset.id}
                          media={<KindIcon kind={asset.kind} />}
                          title={asset.name}
                          meta={asset.size}
                          description={describeChange(asset)}
                          isCurrent={asset.id === selectedId}
                          onPress={() => setSelectedId(asset.id)}
                        />
                      ))}
                    </SaasList>
                  )}
                </View>
              ) : folders.length === 0 ? (
                <Empty className="py-(--density-gap-48)">
                  <EmptyHeader>
                    <EmptyTitle>{empty.title}</EmptyTitle>
                    <EmptyDescription>{empty.detail}</EmptyDescription>
                  </EmptyHeader>
                  {isFiltered ? (
                    <EmptyContent>
                      <Button
                        variant="outline"
                        size="sm"
                        onPress={() => {
                          setQuery("")
                          setKind("all")
                        }}
                      >
                        Clear filters
                      </Button>
                    </EmptyContent>
                  ) : null}
                </Empty>
              ) : null}
              {isBrowsing && !folder && !query.trim() ? (
                <View className="mt-auto pt-(--density-gap-48)">
                  <SegmentedMeter
                    label="Storage"
                    max={100}
                    segments={DRIVE_STORAGE}
                    formatValue={(value) => `${value}\u00a0GB`}
                    className="w-full max-w-md"
                  />
                </View>
              ) : null}
            </>
          )}
        </View>
      </AppShellContent>
      <AssetSheet
        asset={selected}
        onClose={() => setSelectedId(undefined)}
        onTrash={trash}
      />
      <SaasNameDialog
        isOpen={isNaming}
        onOpenChange={setNaming}
        title="New folder"
        label="Name"
        placeholder="Contracts 2027"
        submitLabel="Create folder"
        onSubmit={(name) => {
          const parentId = isBrowsing ? folderId : null
          if (
            state.folders.some(
              (entry) => entry.parentId === parentId && entry.name === name
            )
          )
            return "A folder here has that name"
          dispatch({
            type: "folder-add",
            folder: {
              id: createId("folder"),
              name,
              color: "yellow",
              parentId,
              memberIds: [],
            },
          })
          show("drive", parentId)
          return undefined
        }}
      />
    </>
  )
}

/** Tiles in equal columns: a row's last ones keep their width. */
function Grid({
  columns,
  children,
}: {
  columns: number
  children: React.ReactNode
}) {
  const tiles = React.Children.toArray(children)
  const rows = Array.from(
    { length: Math.ceil(tiles.length / columns) },
    (_, row) => tiles.slice(row * columns, (row + 1) * columns)
  )
  return (
    <View className="gap-(--density-gap-16)">
      {rows.map((row, index) => (
        <View key={index} className="flex-row gap-(--density-gap-16)">
          {Array.from({ length: columns }, (_, column) => (
            <View key={column} className="min-w-0 flex-1">
              {row[column]}
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}

function KindIcon({ kind }: { kind: SaasAssetKind }) {
  return (
    <TextStyle className={cn(KIND_COLORS[kind])}>
      <SaasIcon size={18}>{saasIcons[kind]}</SaasIcon>
    </TextStyle>
  )
}

function DriveFolder({
  folder,
  onOpen,
}: {
  folder: SaasFolder
  onOpen: () => void
}) {
  const { state } = useSaas()
  const files = getFolderFiles(state, folder.id)
  const count = describeFolder(files.length)

  return (
    <Folder
      color={folder.color}
      accessibilityLabel={`${folder.name}, ${count}`}
      className="w-full"
      onPress={onOpen}
    >
      <FolderPreview>
        <FolderFiles>
          {files.slice(0, 3).map((asset) => (
            <FolderFile key={asset.id}>
              <AssetPaper asset={asset} />
            </FolderFile>
          ))}
        </FolderFiles>
        <FolderCover className="justify-end">
          {folder.memberIds.length > 0 ? (
            <AvatarGroup>
              {folder.memberIds.map((id) => (
                <PersonAvatar key={id} id={id} size="sm" />
              ))}
            </AvatarGroup>
          ) : null}
        </FolderCover>
      </FolderPreview>
      <FolderTitle numberOfLines={1}>{folder.name}</FolderTitle>
      <FolderDescription>{count}</FolderDescription>
    </Folder>
  )
}

/** What a file looks like: its picture, or a page drawn from its kind. */
function AssetPaper({ asset }: { asset: SaasAsset }) {
  if (asset.image)
    return (
      <SaasPicture src={asset.image} className="size-full">
        {asset.kind === "video" ? <SaasPlayBadge /> : null}
      </SaasPicture>
    )
  if (asset.kind === "zip")
    return (
      <TextStyle className="text-muted-foreground">
        <View className="size-full items-center justify-center bg-muted">
          {saasIcons.zip}
        </View>
      </TextStyle>
    )
  return asset.kind === "sheet" ? (
    <View className="size-full gap-[6%] bg-white p-[10%]">
      {Array.from({ length: 5 }, (_, row) => (
        <View key={row} className="flex-row gap-[6%]">
          {Array.from({ length: 4 }, (_, column) => (
            <PaperLine
              key={column}
              isLead={row === 0}
              className={column === 3 ? "flex-[0.75]" : "flex-1"}
            />
          ))}
        </View>
      ))}
    </View>
  ) : (
    <View className="size-full gap-[6%] bg-white p-[10%]">
      {Array.from({ length: 6 }, (_, index) => (
        <PaperLine
          key={index}
          isLead={index === 0}
          className={index === 3 ? "w-3/4" : "w-full"}
        />
      ))}
    </View>
  )
}

// Paper is white in both themes, so its lines are fixed greys too.
function PaperLine({
  isLead,
  className,
}: {
  isLead: boolean
  className: string
}) {
  return (
    <View
      className={cn(
        "h-1 rounded-full",
        isLead ? "bg-neutral-500" : "bg-neutral-300",
        className
      )}
    />
  )
}

function AssetTile({
  asset,
  isSelected,
  onSelect,
}: {
  asset: SaasAsset
  isSelected: boolean
  onSelect: () => void
}) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${asset.name}, ${describeChange(asset)}`}
      accessibilityState={{ selected: isSelected }}
      onPress={onSelect}
      className={cn(
        "corner-curve gap-(--density-8) rounded-(--radius-surface) p-(--density-8) active:bg-active",
        isSelected ? "bg-active" : "bg-muted"
      )}
    >
      <View className="flex-row items-center gap-(--density-6)">
        <KindIcon kind={asset.kind} />
        <Text weight="medium" numberOfLines={1} className="min-w-0 flex-1">
          {asset.name}
        </Text>
      </View>
      <View className="corner-curve aspect-4/3 overflow-hidden rounded-(--radius-inner)">
        <AssetPaper asset={asset} />
        <View
          pointerEvents="none"
          className="corner-curve absolute inset-0 rounded-(--radius-inner) border border-black/10 dark:border-white/10"
        />
      </View>
      <Text variant="sm" tone="muted" numberOfLines={1}>
        {describeChange(asset)}
      </Text>
    </Pressable>
  )
}

function AssetSheet({
  asset,
  onClose,
  onTrash,
}: {
  asset: SaasAsset | undefined
  onClose: () => void
  onTrash: (asset: SaasAsset) => void
}) {
  const { state, dispatch, open } = useSaas()
  const { size } = useAppShell()
  const { color } = useResolveClassNames("text-foreground")
  // Keeps the file on the sheet while it slides away.
  const [last, setLast] = React.useState(asset)
  if (asset && asset !== last) setLast(asset)
  const shown = asset ?? last
  if (!shown) return null

  const { link } = shown
  const update = (patch: Partial<SaasAsset>) =>
    dispatch({ type: "asset", id: shown.id, patch })
  return (
    <Sheet
      open={asset !== undefined}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <SheetContent side={size === "phone" ? "bottom" : "right"}>
        <SheetHeader>
          <SheetTitle>{shown.name}</SheetTitle>
        </SheetHeader>
        <ScrollView
          alwaysBounceVertical={false}
          className="shrink grow-0"
          contentContainerClassName="gap-(--density-gap-24) px-(--density-16) pb-safe-or-4"
        >
          <View className="corner-curve aspect-4/3 overflow-hidden rounded-(--radius-surface)">
            <AssetPaper asset={shown} />
            <View
              pointerEvents="none"
              className="corner-curve absolute inset-0 rounded-(--radius-surface) border border-black/10 dark:border-white/10"
            />
          </View>
          <View className="gap-(--density-gap-8)">
            {getAssetFacts(shown, state.folders).map(([label, value]) => (
              <View
                key={label}
                accessible
                className="flex-row gap-(--density-gap-24)"
              >
                <Text tone="muted" className="w-20 shrink-0">
                  {label}
                </Text>
                <Text className="min-w-0 flex-1">{value}</Text>
              </View>
            ))}
          </View>
          <View className="flex-row flex-wrap gap-(--density-gap-8)">
            {shown.isTrashed ? (
              <Button
                onPress={() => {
                  update({ isTrashed: false })
                  onClose()
                  notifySaas(`${shown.name} restored`)
                }}
              >
                {saasIcons.restore}
                Restore
              </Button>
            ) : (
              <>
                {link ? (
                  <Button
                    onPress={() => {
                      onClose()
                      open(link.app, link.recordId)
                    }}
                  >
                    {link.app === "docs" ? "Open in Docs" : "Open in Videos"}
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  accessibilityState={{ selected: Boolean(shown.isStarred) }}
                  onPress={() => update({ isStarred: !shown.isStarred })}
                >
                  <StarIcon
                    fill={
                      shown.isStarred && typeof color === "string"
                        ? color
                        : undefined
                    }
                  />
                  {shown.isStarred ? "Remove star" : "Star"}
                </Button>
                <Button variant="outline" onPress={() => onTrash(shown)}>
                  {saasIcons.trash}
                  Delete
                </Button>
              </>
            )}
          </View>
        </ScrollView>
      </SheetContent>
    </Sheet>
  )
}
