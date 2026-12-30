"use client"

import * as React from "react"
import { cn } from "cn"

import {
  SaasPicture,
  SaasPlayBadge,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-art"
import { SaasNameDialog } from "@/registry/bases/__base__/blocks/saas-01/components/saas-dialogs"
import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { SaasWaiting } from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasHeader,
  SaasIconButton,
  SaasList,
  SaasRow,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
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
import { notifySaas } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-notify"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import { AvatarGroup } from "@/registry/bases/__base__/ui/avatar"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  Folder,
  FolderCover,
  FolderDescription,
  FolderFile,
  FolderFiles,
  FolderPreview,
  FolderTitle,
} from "@/registry/bases/__base__/ui/folder"
import { InputSearch } from "@/registry/bases/__base__/ui/input-group"
import { SegmentedMeter } from "@/registry/bases/__base__/ui/segmented-meter"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/bases/__base__/ui/sheet"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/bases/__base__/ui/tabs"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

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

/** The team's drive: folders, files, and what is in the trash. */
export default function SaasAssets() {
  const { state, dispatch } = useSaas()
  const { isLoading } = useSaasQuery("assets")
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
          aria-label="Search the drive"
          placeholder="Search"
          value={query}
          onValueChange={setQuery}
          className="w-36 @3xl/app-shell:w-64"
        />
        <Button
          size="sm"
          className="max-sm:hidden"
          onClick={() => setNaming(true)}
        >
          {saasIcons.folderAdd}
          New folder
        </Button>
      </SaasHeader>
      <AppShellContent className="flex flex-col overflow-hidden">
        <Tabs
          value={place}
          onValueChange={(next: DrivePlace) => show(next)}
          className="@container flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto px-(--density-16) pb-(--density-gap-32)"
        >
          <div className="flex shrink-0 flex-wrap items-center gap-(--density-gap-8)">
            <TabsList
              aria-label="Drive"
              className="max-w-full scrollbar-none overflow-x-auto"
            >
              {DRIVE_PLACES.map(({ id, label }) => (
                <TabsTrigger
                  key={id}
                  value={id}
                  // The tab of the open place leads back out of its folders.
                  onClick={() => id === place && folderId && show(id)}
                >
                  {PLACE_ICONS[id]}
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="flex w-full items-center justify-between gap-(--density-gap-8) @2xl:ms-auto @2xl:w-auto">
              <Select
                items={DRIVE_KINDS.map(({ id, label }) => ({
                  value: id,
                  label,
                }))}
                value={kind}
                onValueChange={(next) => setKind(next ?? "all")}
              >
                <SelectTrigger size="sm" aria-label="Kind" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DRIVE_KINDS.map(({ id, label }) => (
                    <SelectItem key={id} value={id}>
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
                <ToggleGroupItem value="list" aria-label="List">
                  {saasIcons.list}
                </ToggleGroupItem>
                <ToggleGroupItem value="grid" aria-label="Grid">
                  {saasIcons.grid}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
          </div>
          <TabsContent value={place} className="flex flex-col">
            {folder && (
              <div className="mt-(--density-gap-16) flex items-center gap-(--density-gap-8)">
                <SaasIconButton
                  label="Up a folder"
                  className="-ms-(--density-8)"
                  onClick={() => show("drive", folder.parentId)}
                >
                  {saasIcons.back}
                </SaasIconButton>
                <h2 className="min-w-0 truncate font-heading text-(length:--type-h3-size) leading-(--type-h3-leading) font-semibold tracking-(--type-h3-tracking)">
                  {folder.name}
                </h2>
              </div>
            )}
            {isLoading && (
              <SaasWaiting className="mt-(--density-gap-16) grid grid-cols-2 gap-(--density-gap-16) @lg:grid-cols-3 @3xl:grid-cols-4">
                {Array.from({ length: 8 }, (_, index) => (
                  <Skeleton
                    key={index}
                    className="h-52 rounded-(--radius-surface) @3xl:h-60"
                  />
                ))}
              </SaasWaiting>
            )}
            {!isLoading && folders.length > 0 && (
              <section
                aria-label="Folders"
                className="mt-(--density-gap-16) grid grid-cols-2 gap-(--density-gap-16) @lg:grid-cols-3 @3xl:grid-cols-4"
              >
                {folders.map((entry) => (
                  <DriveFolder
                    key={entry.id}
                    folder={entry}
                    onOpen={() => show("drive", entry.id)}
                  />
                ))}
              </section>
            )}
            {isLoading ? null : assets.length > 0 ? (
              <section aria-label="Files" className="mt-(--density-gap-24)">
                <h2 className="pb-(--density-gap-8) text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
                  Files
                </h2>
                {layout === "grid" ? (
                  <div className="grid grid-cols-2 gap-(--density-gap-12) @lg:grid-cols-3 @3xl:grid-cols-4">
                    {assets.map((asset) => (
                      <AssetTile
                        key={asset.id}
                        asset={asset}
                        isSelected={asset.id === selectedId}
                        onSelect={() => setSelectedId(asset.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <SaasList className="-mx-(--density-8)">
                    {assets.map((asset) => (
                      <SaasRow
                        key={asset.id}
                        media={<KindIcon kind={asset.kind} />}
                        title={asset.name}
                        meta={asset.size}
                        description={describeChange(asset)}
                        isCurrent={asset.id === selectedId}
                        onClick={() => setSelectedId(asset.id)}
                      />
                    ))}
                  </SaasList>
                )}
              </section>
            ) : (
              folders.length === 0 && (
                <Empty className="py-(--density-gap-48)">
                  <EmptyHeader>
                    <EmptyTitle>{empty.title}</EmptyTitle>
                    <EmptyDescription>{empty.detail}</EmptyDescription>
                  </EmptyHeader>
                  {isFiltered && (
                    <EmptyContent>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setQuery("")
                          setKind("all")
                        }}
                      >
                        Clear filters
                      </Button>
                    </EmptyContent>
                  )}
                </Empty>
              )
            )}
            {!isLoading && isBrowsing && !folder && !query.trim() && (
              <div className="mt-auto pt-(--density-gap-48)">
                <SegmentedMeter
                  label="Storage"
                  max={100}
                  segments={DRIVE_STORAGE}
                  formatValue={(value) => `${value}\u00a0GB`}
                  className="max-w-md"
                />
              </div>
            )}
          </TabsContent>
        </Tabs>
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

function KindIcon({ kind }: { kind: SaasAssetKind }) {
  return (
    <span
      className={cn(
        "shrink-0 [&_svg]:size-(--density-icon-18)",
        KIND_COLORS[kind]
      )}
    >
      {saasIcons[kind]}
    </span>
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

  return (
    <Folder color={folder.color} className="w-full">
      <FolderPreview>
        <FolderFiles>
          {files.slice(0, 3).map((asset) => (
            <FolderFile key={asset.id}>
              <AssetPaper asset={asset} />
            </FolderFile>
          ))}
        </FolderFiles>
        <FolderCover className="justify-end">
          {folder.memberIds.length > 0 && (
            <AvatarGroup>
              {folder.memberIds.map((id) => (
                <PersonAvatar key={id} id={id} size="sm" />
              ))}
            </AvatarGroup>
          )}
        </FolderCover>
      </FolderPreview>
      <FolderTitle>
        <button type="button" onClick={onOpen}>
          {folder.name}
        </button>
      </FolderTitle>
      <FolderDescription>{describeFolder(files.length)}</FolderDescription>
    </Folder>
  )
}

/** What a file looks like: its picture, or a page drawn from its kind. */
function AssetPaper({ asset }: { asset: SaasAsset }) {
  if (asset.image)
    return (
      <SaasPicture src={asset.image} className="size-full">
        {asset.kind === "video" && <SaasPlayBadge />}
      </SaasPicture>
    )
  if (asset.kind === "zip")
    return (
      <span className="grid size-full place-items-center bg-muted text-muted-foreground [&_svg]:size-(--density-24)">
        {saasIcons.zip}
      </span>
    )
  const isSheet = asset.kind === "sheet"
  return (
    <span
      className={cn(
        "grid size-full content-start gap-[6%] bg-white p-[10%]",
        isSheet && "grid-cols-4"
      )}
    >
      {Array.from({ length: isSheet ? 20 : 6 }, (_, index) => (
        <span
          key={index}
          data-lead={index === 0 || (isSheet && index < 4) ? "" : undefined}
          className="block h-1 rounded-full bg-neutral-300 data-lead:bg-neutral-500 nth-[4n]:w-3/4"
        />
      ))}
    </span>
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
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
      className="flex min-w-0 flex-col gap-(--density-8) rounded-(--radius-surface) bg-muted p-(--density-8) text-start outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-active"
    >
      <span className="flex w-full min-w-0 items-center gap-(--density-6)">
        <KindIcon kind={asset.kind} />
        <span className="min-w-0 truncate font-medium">{asset.name}</span>
      </span>
      <span className="block aspect-4/3 w-full overflow-hidden rounded-(--radius-inner) outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10">
        <AssetPaper asset={asset} />
      </span>
      <span className="truncate text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
        {describeChange(asset)}
      </span>
    </button>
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
  // Keeps the file on the sheet while it slides away.
  const [last, setLast] = React.useState(asset)
  if (asset && asset !== last) setLast(asset)
  const shown = asset ?? last
  if (!shown) return null

  const update = (patch: Partial<SaasAsset>) =>
    dispatch({ type: "asset", id: shown.id, patch })
  return (
    <Sheet
      open={asset !== undefined}
      onOpenChange={(next) => !next && onClose()}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="wrap-anywhere">{shown.name}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-(--density-gap-24) px-(--density-16)">
          <div className="aspect-4/3 overflow-hidden rounded-(--radius-surface) outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10">
            <AssetPaper asset={shown} />
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-(--density-gap-24) gap-y-(--density-gap-8)">
            {getAssetFacts(shown, state.folders).map(([label, value]) => (
              <React.Fragment key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </React.Fragment>
            ))}
          </dl>
          <div className="flex flex-wrap gap-(--density-gap-8)">
            {shown.isTrashed ? (
              <Button
                onClick={() => {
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
                {shown.link && (
                  <Button
                    onClick={() =>
                      shown.link && open(shown.link.app, shown.link.recordId)
                    }
                  >
                    Open in {shown.link.app === "docs" ? "Docs" : "Videos"}
                  </Button>
                )}
                <Button
                  variant="outline"
                  aria-pressed={Boolean(shown.isStarred)}
                  onClick={() => update({ isStarred: !shown.isStarred })}
                >
                  {saasIcons.star}
                  {shown.isStarred ? "Remove star" : "Star"}
                </Button>
                <Button variant="outline" onClick={() => onTrash(shown)}>
                  {saasIcons.trash}
                  Delete
                </Button>
              </>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
