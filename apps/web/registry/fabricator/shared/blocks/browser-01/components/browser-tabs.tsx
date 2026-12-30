"use client"

import * as React from "react"
import { cn } from "cn"

import {
  BrowserIconButton,
  MenuEntries,
  type MenuEntry,
  NameField,
} from "@/registry/bases/__base__/blocks/browser-01/components/browser-controls"
import {
  browserIcons,
  PageIcon,
} from "@/registry/bases/__base__/blocks/browser-01/components/browser-icons"
import { SpaceMenu } from "@/registry/bases/__base__/blocks/browser-01/components/browser-space-menu"
import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { getFullAddress } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import {
  type BrowserFolder,
  type BrowserSpace,
  type BrowserTab,
  getPage,
  getPlace,
  getRows,
  getTabName,
  MAX_PINNED,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/bases/__base__/lib/sortable"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/registry/bases/__base__/ui/context-menu"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  SidebarContent,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuActions,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/registry/bases/__base__/ui/sidebar"

/** Goes to a tab. On a phone the list closes behind it. */
function useGoToTab() {
  const { select } = useBrowserContext()
  const { isMobile, setOpenMobile } = useSidebar()
  return (tabId: string) => {
    select(tabId)
    if (isMobile) setOpenMobile(false)
  }
}

/** Everything that can be done to a tab, for its ⋯ and its right click. */
function useTabEntries(
  tab: BrowserTab,
  space: BrowserSpace,
  onRename: () => void
): MenuEntry[] {
  const browser = useBrowserContext()
  const { isMobile } = useSidebar()
  const place = getPlace(space, tab.id)
  const folders = space.kept.filter(
    (entry): entry is BrowserFolder => entry.kind === "folder"
  )
  const folderId = typeof place === "object" ? place.folderId : null
  const others = browser.spaces.filter(({ id }) => id !== space.id)
  const isShown = browser.shownIds.includes(tab.id)
  return [
    ...(isMobile
      ? []
      : [
          {
            id: "beside",
            label: "Open beside this page",
            icon: browserIcons.beside,
            isDisabled: isShown || !space.activeId,
            onSelect: () => browser.showBeside(tab.id),
          },
        ]),
    {
      id: "rename",
      label: "Rename",
      icon: browserIcons.rename,
      onSelect: onRename,
    },
    {
      id: "copy",
      label: "Copy address",
      icon: browserIcons.copy,
      onSelect: () =>
        void navigator.clipboard.writeText(
          getFullAddress(getPage(tab).address)
        ),
    },
    place === "pinned"
      ? {
          id: "unpin",
          label: "Unpin",
          icon: browserIcons.pin,
          isFirst: true,
          onSelect: () => browser.place(tab.id, "kept"),
        }
      : {
          id: "pin",
          label: "Pin to the top",
          icon: browserIcons.pin,
          isFirst: true,
          isDisabled: space.pinned.length >= MAX_PINNED,
          onSelect: () => browser.place(tab.id, "pinned"),
        },
    place === "open"
      ? {
          id: "keep",
          label: "Keep",
          icon: browserIcons.keep,
          onSelect: () => browser.place(tab.id, "kept"),
        }
      : {
          id: "let-go",
          label: "Stop keeping",
          icon: browserIcons.keep,
          onSelect: () => browser.place(tab.id, "open"),
        },
    ...(folders.some(({ id }) => id !== folderId)
      ? [
          {
            id: "folder",
            label: "Move to folder",
            icon: browserIcons.folder,
            entries: folders
              .filter(({ id }) => id !== folderId)
              .map(({ id, name }) => ({
                id,
                label: name,
                onSelect: () => browser.place(tab.id, { folderId: id }),
              })),
          },
        ]
      : []),
    ...(others.length
      ? [
          {
            id: "space",
            label: "Move to space",
            icon: browserIcons.space,
            entries: others.map(({ id, name }) => ({
              id,
              label: name,
              onSelect: () => browser.place(tab.id, "open", id),
            })),
          },
        ]
      : []),
    {
      id: "close",
      // What's kept isn't removed by closing it.
      label: place === "open" ? "Close tab" : "Back to its first page",
      icon: place === "open" ? browserIcons.close : browserIcons.reload,
      isFirst: true,
      onSelect: () => browser.close(tab.id),
    },
  ]
}

function TabEntries({
  kind,
  ...props
}: {
  kind: "dropdown" | "context"
  tab: BrowserTab
  space: BrowserSpace
  onRename: () => void
}) {
  // Read where the menu opens, so closed menus cost their rows nothing.
  const entries = useTabEntries(props.tab, props.space, props.onRename)
  return <MenuEntries entries={entries} kind={kind} />
}

/** The pinned tabs, as tiles. */
function PinnedTabs({ space }: { space: BrowserSpace }) {
  const { place, tabs } = useBrowserContext()
  const goToTab = useGoToTab()
  if (!space.pinned.length) return null
  return (
    <ul
      aria-label="Pinned"
      className="grid shrink-0 grid-cols-[repeat(auto-fit,minmax(var(--density-48),1fr))] gap-(--density-6) px-(--density-8) pb-(--density-8)"
    >
      {space.pinned.map((id) => {
        const tab = tabs[id]
        if (!tab) return null
        return (
          <li key={id} className="min-w-0">
            <ContextMenu>
              <ContextMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label={getTabName(tab)}
                    title={getTabName(tab)}
                    aria-current={space.activeId === id ? "page" : undefined}
                    className="flex h-(--density-40) w-full items-center justify-center rounded-(--radius-control) bg-foreground/7 text-(--app-shell-frame-muted) ring-ring transition-colors duration-feedback outline-none hover:bg-foreground/12 focus-visible:ring-1 aria-[current=page]:bg-surface-3 aria-[current=page]:text-foreground aria-[current=page]:shadow-surface-2 dark:aria-[current=page]:bg-foreground/20 [&_svg]:size-(--density-icon-18)"
                    onClick={() => goToTab(id)}
                    onKeyDown={(event) => {
                      if (event.key !== "Delete" && event.key !== "Backspace")
                        return
                      place(id, "kept")
                    }}
                  />
                }
              >
                <PageIcon page={getPage(tab)} />
              </ContextMenuTrigger>
              <ContextMenuContent>
                <PinnedEntries tab={tab} space={space} />
              </ContextMenuContent>
            </ContextMenu>
          </li>
        )
      })}
    </ul>
  )
}

function PinnedEntries({
  tab,
  space,
}: {
  tab: BrowserTab
  space: BrowserSpace
}) {
  // A tile has no name to type over.
  const entries = useTabEntries(tab, space, () => {}).filter(
    ({ id }) => id !== "rename"
  )
  return <MenuEntries entries={entries} kind="context" />
}

type RowProps = {
  index: number
  space: BrowserSpace
  /** The row whose name is being typed. */
  isNaming: boolean
  onNaming: (id: string | null) => void
}

const useRowKeys = (id: string) => {
  const { close, nudge } = useBrowserContext()
  return (event: React.KeyboardEvent, canClose: boolean) => {
    if (event.altKey && event.shiftKey) {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return
      event.preventDefault()
      nudge(id, event.key === "ArrowUp" ? -1 : 1)
    } else if (
      canClose &&
      (event.key === "Delete" || event.key === "Backspace")
    ) {
      event.preventDefault()
      close(id)
    }
  }
}

function TabRow({
  tab,
  folderId,
  index,
  space,
  isNaming,
  onNaming,
}: RowProps & { tab: BrowserTab; folderId?: string }) {
  const { close, rename, shownIds } = useBrowserContext()
  const goToTab = useGoToTab()
  const handleKeys = useRowKeys(tab.id)
  const sortable = useSortableItem({
    id: tab.id,
    index,
    hasVariableHeight: true,
  })
  const name = getTabName(tab)
  const isOpen = getPlace(space, tab.id) === "open"
  const isActive = space.activeId === tab.id
  const startNaming = () => onNaming(tab.id)
  return (
    <SidebarMenuItem
      ref={sortable.attach}
      className={cn(
        folderId && "ps-(--density-20)",
        "data-dragging:opacity-70"
      )}
      data-dragging={sortable.isDragging ? "" : undefined}
    >
      {isNaming ? (
        <NameField
          label="Tab name"
          value={name}
          onDone={(next) => {
            onNaming(null)
            if (next !== null) rename(tab.id, next)
          }}
        />
      ) : (
        <>
          <ContextMenu>
            <ContextMenuTrigger
              render={
                <SidebarMenuButton
                  isActive={isActive}
                  title={name}
                  onClick={() => goToTab(tab.id)}
                  onDoubleClick={startNaming}
                  onKeyDown={(event) => handleKeys(event, true)}
                />
              }
            >
              <PageIcon page={getPage(tab)} />
              <span>{name}</span>
              {/* On screen beside the active one. */}
              {!isActive && shownIds.includes(tab.id) && (
                <span className="ms-auto [&_svg]:size-(--density-icon-14)">
                  {browserIcons.beside}
                </span>
              )}
            </ContextMenuTrigger>
            <ContextMenuContent>
              <TabEntries
                kind="context"
                tab={tab}
                space={space}
                onRename={startNaming}
              />
            </ContextMenuContent>
          </ContextMenu>
          <SidebarMenuActions showOnHover data-sortable-ignore>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<SidebarMenuAction aria-label={`More for ${name}`} />}
              >
                {browserIcons.more}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <TabEntries
                  kind="dropdown"
                  tab={tab}
                  space={space}
                  onRename={startNaming}
                />
              </DropdownMenuContent>
            </DropdownMenu>
            {isOpen && (
              <SidebarMenuAction
                aria-label={`Close ${name}`}
                onClick={() => close(tab.id)}
              >
                {browserIcons.close}
              </SidebarMenuAction>
            )}
          </SidebarMenuActions>
        </>
      )}
    </SidebarMenuItem>
  )
}

function FolderRow({
  folder,
  index,
  isNaming,
  onNaming,
}: RowProps & { folder: BrowserFolder }) {
  const { changeFolder, removeFolder } = useBrowserContext()
  const handleKeys = useRowKeys(folder.id)
  const sortable = useSortableItem({
    id: folder.id,
    index,
    hasVariableHeight: true,
  })
  const entries: MenuEntry[] = [
    {
      id: "rename",
      label: "Rename",
      icon: browserIcons.rename,
      onSelect: () => onNaming(folder.id),
    },
    {
      id: "remove",
      label: "Remove folder, keep its tabs",
      icon: browserIcons.remove,
      onSelect: () => removeFolder(folder.id),
    },
  ]
  return (
    <SidebarMenuItem
      ref={sortable.attach}
      className="data-dragging:opacity-70"
      data-dragging={sortable.isDragging ? "" : undefined}
    >
      {isNaming ? (
        <NameField
          label="Folder name"
          value={folder.name}
          onDone={(name) => {
            onNaming(null)
            if (name?.trim()) changeFolder(folder.id, { name: name.trim() })
          }}
        />
      ) : (
        <>
          <ContextMenu>
            <ContextMenuTrigger
              render={
                <SidebarMenuButton
                  aria-expanded={folder.isOpen}
                  onClick={() =>
                    changeFolder(folder.id, { isOpen: !folder.isOpen })
                  }
                  onDoubleClick={() => onNaming(folder.id)}
                  onKeyDown={(event) => {
                    handleKeys(event, false)
                    if (event.key === "ArrowRight" && !folder.isOpen)
                      changeFolder(folder.id, { isOpen: true })
                    if (event.key === "ArrowLeft" && folder.isOpen)
                      changeFolder(folder.id, { isOpen: false })
                  }}
                />
              }
            >
              {browserIcons.folder}
              <span>{folder.name}</span>
              {!folder.isOpen && (
                <span className="ms-auto text-(--app-shell-frame-muted) tabular-nums">
                  {folder.tabIds.length}
                </span>
              )}
            </ContextMenuTrigger>
            <ContextMenuContent>
              <MenuEntries entries={entries} kind="context" />
            </ContextMenuContent>
          </ContextMenu>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuAction
                  showOnHover
                  aria-label={`More for ${folder.name}`}
                  data-sortable-ignore
                />
              }
            >
              {browserIcons.more}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <MenuEntries entries={entries} kind="dropdown" />
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
    </SidebarMenuItem>
  )
}

/** Above it is what's kept. Below it is what's open for now. */
function LineRow({ index, space }: { index: number; space: BrowserSpace }) {
  const { ask, clear } = useBrowserContext()
  // It holds a place in the list, for rows to be dropped on either side.
  const { attach } = useSortableItem({
    id: "line",
    index,
    disabled: true,
    hasVariableHeight: true,
  })
  return (
    <SidebarMenuItem ref={attach} className="pt-(--density-4)">
      <div className="flex h-(--density-24) items-center gap-(--density-gap-8) ps-(--density-8)">
        <span className="h-px flex-1 bg-foreground/15" />
        {space.open.length > 0 && (
          <Button
            variant="ghost"
            size="xs"
            className="text-(--app-shell-frame-muted)"
            onClick={clear}
          >
            Clear
          </Button>
        )}
      </div>
      <SidebarMenuButton onClick={() => ask("new tab")} aria-keyshortcuts="t">
        {browserIcons.add}
        <span>New tab</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

/** One space's tabs, from the pinned ones to those open for now. */
export function SpaceTabs({ space }: { space: BrowserSpace }) {
  const { addFolder, move, setDragging, tabs } = useBrowserContext()
  const [namingId, setNamingId] = React.useState<string | null>(null)
  const rows = getRows(space)
  return (
    <>
      <PinnedTabs space={space} />
      <div className="flex shrink-0 items-center gap-(--density-2) ps-(--density-16) pe-(--density-8)">
        <h2 className="min-w-0 flex-1 truncate type-sm font-medium text-(--app-shell-frame-muted)">
          {space.name}
        </h2>
        <BrowserIconButton
          label="New folder"
          size="icon-xs"
          className="text-(--app-shell-frame-muted)"
          onClick={() => setNamingId(addFolder())}
        >
          {browserIcons.folder}
        </BrowserIconButton>
        <SpaceMenu space={space} />
      </div>
      <SidebarContent>
        <SidebarGroup className="pt-(--density-4)">
          <SortableProvider
            axis="y"
            onMove={({ id, toIndex }) => move(id, toIndex)}
            onDraggingChange={setDragging}
          >
            <SidebarMenu aria-label={`${space.name} tabs`}>
              {rows.map((row, index) => {
                if (row.kind === "line")
                  return <LineRow key="line" index={index} space={space} />
                const props = {
                  index,
                  space,
                  isNaming: namingId === row.id,
                  onNaming: setNamingId,
                }
                if (row.kind === "folder")
                  return (
                    <FolderRow key={row.id} folder={row.folder} {...props} />
                  )
                const tab = tabs[row.id]
                return tab ? (
                  <TabRow
                    key={row.id}
                    tab={tab}
                    folderId={row.folderId}
                    {...props}
                  />
                ) : null
              })}
            </SidebarMenu>
          </SortableProvider>
        </SidebarGroup>
      </SidebarContent>
    </>
  )
}
