import * as React from "react"
import { useEffectEvent as useLatestCallback } from "@rn-primitives/hooks"
import { cn } from "cn"
import * as Clipboard from "expo-clipboard"
import { type AccessibilityActionEvent, Pressable, View } from "react-native"
import { GestureDetector } from "react-native-gesture-handler"
import Animated from "react-native-reanimated"

import {
  type BrowserController,
  useBrowserContext,
} from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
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
  BrowserIcon,
  BrowserIconButton,
  MenuEntries,
  type MenuEntry,
  NameField,
} from "@/registry/native/blocks/browser-01/components/browser-controls"
import {
  browserIcons,
  getPageIcon,
} from "@/registry/native/blocks/browser-01/components/browser-icons"
import { SpaceMenu } from "@/registry/native/blocks/browser-01/components/browser-space-menu"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/native/lib/sortable"
import { Button } from "@/registry/native/ui/button"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/registry/native/ui/context-menu"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import {
  SidebarContent,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuActions,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** Goes to a tab. On a phone the list closes behind it. */
function useGoToTab() {
  const { select } = useBrowserContext()
  const { isMobile, setOpenMobile } = useSidebar()
  return (tabId: string) => {
    select(tabId)
    if (isMobile) setOpenMobile(false)
  }
}

/** Everything that can be done to a tab. */
function getTabEntries({
  browser,
  isPhone,
  onRename,
  space,
  tab,
}: {
  browser: BrowserController
  isPhone: boolean
  /** Left out for a tile, which has no name to type over. */
  onRename?: () => void
  space: BrowserSpace
  tab: BrowserTab
}): MenuEntry[] {
  const place = getPlace(space, tab.id)
  const folders = space.kept.filter(
    (entry): entry is BrowserFolder => entry.kind === "folder"
  )
  const folderId = typeof place === "object" ? place.folderId : null
  const otherFolders = folders.filter(({ id }) => id !== folderId)
  const others = browser.spaces.filter(({ id }) => id !== space.id)
  const entries: MenuEntry[] = []
  if (!isPhone)
    entries.push({
      id: "beside",
      label: "Open beside this page",
      icon: browserIcons.beside,
      isDisabled: browser.shownIds.includes(tab.id) || !space.activeId,
      onSelect: () => browser.showBeside(tab.id),
    })
  if (onRename)
    entries.push({
      id: "rename",
      label: "Rename",
      icon: browserIcons.rename,
      onSelect: onRename,
    })
  entries.push(
    {
      id: "copy",
      label: "Copy address",
      icon: browserIcons.copy,
      onSelect: () =>
        void Clipboard.setStringAsync(getFullAddress(getPage(tab).address)),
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
        }
  )
  if (otherFolders.length)
    entries.push({
      id: "folder",
      label: "Move to folder",
      icon: browserIcons.folder,
      entries: otherFolders.map(({ id, name }) => ({
        id,
        label: name,
        onSelect: () => browser.place(tab.id, { folderId: id }),
      })),
    })
  if (others.length)
    entries.push({
      id: "space",
      label: "Move to space",
      icon: browserIcons.space,
      entries: others.map(({ id, name }) => ({
        id,
        label: name,
        onSelect: () => browser.place(tab.id, "open", id),
      })),
    })
  entries.push({
    id: "close",
    // What's kept isn't removed by closing it.
    label: place === "open" ? "Close tab" : "Back to its first page",
    icon: place === "open" ? browserIcons.close : browserIcons.reload,
    isFirst: true,
    onSelect: () => browser.close(tab.id),
  })
  return entries
}

const TILES_IN_A_ROW = 4

/** The pinned tabs, as tiles. Holding one opens its menu. */
function PinnedTabs({ space }: { space: BrowserSpace }) {
  const browser = useBrowserContext()
  const { isMobile } = useSidebar()
  const goToTab = useGoToTab()
  const pinned = space.pinned.flatMap((id) => browser.tabs[id] ?? [])
  if (!pinned.length) return null
  const columns = Math.min(pinned.length, TILES_IN_A_ROW)
  const rows = Array.from(
    { length: Math.ceil(pinned.length / columns) },
    (_, row) => pinned.slice(row * columns, (row + 1) * columns)
  )
  return (
    <View
      accessibilityLabel="Pinned"
      className="shrink-0 gap-(--density-6) px-(--density-8) pb-(--density-8)"
    >
      {rows.map((row) => (
        <View key={row[0]?.id} className="flex-row gap-(--density-6)">
          {row.map((tab) => {
            const isActive = space.activeId === tab.id
            return (
              <View key={tab.id} className="min-w-0 flex-1">
                <ContextMenu>
                  <ContextMenuTrigger
                    render={
                      <Pressable
                        role="button"
                        accessibilityLabel={getTabName(tab)}
                        accessibilityState={{ selected: isActive }}
                        data-active={isActive}
                        className="corner-curve h-11 items-center justify-center rounded-(--radius-control) bg-foreground/7 active:bg-foreground/12 data-[active=true]:bg-surface-3 data-[active=true]:shadow-surface-2 dark:data-[active=true]:bg-foreground/20"
                        onPress={() => goToTab(tab.id)}
                      />
                    }
                  >
                    <TextStyle
                      className={
                        isActive ? "text-foreground" : "text-muted-foreground"
                      }
                    >
                      <BrowserIcon>{getPageIcon(getPage(tab))}</BrowserIcon>
                    </TextStyle>
                  </ContextMenuTrigger>
                  <ContextMenuContent>
                    <MenuEntries
                      kind="context"
                      entries={getTabEntries({
                        browser,
                        isPhone: isMobile,
                        space,
                        tab,
                      })}
                    />
                  </ContextMenuContent>
                </ContextMenu>
              </View>
            )
          })}
          {/* The last row's tiles are as wide as those above them. */}
          {Array.from({ length: columns - row.length }, (_, gap) => (
            <View key={gap} className="flex-1" />
          ))}
        </View>
      ))}
    </View>
  )
}

/** A row in the hand, over the ones it passes. */
const LIFTED =
  "corner-curve rounded-(--radius-control) data-[dragging=true]:bg-foreground/10"

type RowProps = {
  index: number
  space: BrowserSpace
  /** Its name is being typed. */
  isNaming: boolean
  isFromMenu: boolean
  onNaming: (id: string | null) => void
}

/** A screen reader can't drag, so its rows have the moves as actions. */
function useRowActions(id: string, name: string) {
  const { nudge } = useBrowserContext()
  return {
    accessibilityLabel: name,
    accessibilityActions: [
      { name: "moveUp", label: "Move up" },
      { name: "moveDown", label: "Move down" },
    ],
    onAccessibilityAction: ({ nativeEvent }: AccessibilityActionEvent) => {
      if (nativeEvent.actionName === "moveUp") nudge(id, -1)
      if (nativeEvent.actionName === "moveDown") nudge(id, 1)
    },
  }
}

function TabRow({
  tab,
  folderId,
  index,
  space,
  isNaming,
  isFromMenu,
  onNaming,
}: RowProps & { tab: BrowserTab; folderId?: string }) {
  const browser = useBrowserContext()
  const { isMobile } = useSidebar()
  const goToTab = useGoToTab()
  const name = getTabName(tab)
  const actions = useRowActions(tab.id, name)
  const sortable = useSortableItem({ id: tab.id, index, disabled: isNaming })
  const isActive = space.activeId === tab.id
  const isBeside = !isActive && browser.shownIds.includes(tab.id)
  return (
    <SidebarMenuItem
      className={cn(LIFTED, folderId && "ps-(--density-20)")}
      data-dragging={sortable.isDragging}
      style={sortable.style}
      onLayout={sortable.onLayout}
    >
      {isNaming ? (
        <NameField
          label="Tab name"
          isFromMenu={isFromMenu}
          value={name}
          onDone={(next) => {
            onNaming(null)
            browser.rename(tab.id, next)
          }}
        />
      ) : (
        <>
          <GestureDetector gesture={sortable.gesture}>
            <Animated.View collapsable={false}>
              <SidebarMenuButton
                isActive={isActive}
                icon={getPageIcon(getPage(tab))}
                onPress={() => goToTab(tab.id)}
                {...actions}
              >
                {name}
              </SidebarMenuButton>
            </Animated.View>
          </GestureDetector>
          {/* On screen beside the active one. */}
          {isBeside ? (
            <SidebarMenuBadge>
              <TextStyle className="text-muted-foreground">
                <BrowserIcon>{browserIcons.beside}</BrowserIcon>
              </TextStyle>
            </SidebarMenuBadge>
          ) : null}
          {sortable.isDragging ? null : (
            <SidebarMenuActions>
              {[
                <DropdownMenu key="more">
                  <DropdownMenuTrigger
                    render={
                      <SidebarMenuAction
                        accessibilityLabel={`More for ${name}`}
                      />
                    }
                  >
                    {browserIcons.more}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-56">
                    <MenuEntries
                      kind="dropdown"
                      entries={getTabEntries({
                        browser,
                        isPhone: isMobile,
                        onRename: () => onNaming(tab.id),
                        space,
                        tab,
                      })}
                    />
                  </DropdownMenuContent>
                </DropdownMenu>,
                ...(getPlace(space, tab.id) === "open"
                  ? [
                      <SidebarMenuAction
                        key="close"
                        accessibilityLabel={`Close ${name}`}
                        onPress={() => browser.close(tab.id)}
                      >
                        {browserIcons.close}
                      </SidebarMenuAction>,
                    ]
                  : []),
              ]}
            </SidebarMenuActions>
          )}
        </>
      )}
    </SidebarMenuItem>
  )
}

function FolderRow({
  folder,
  index,
  isNaming,
  isFromMenu,
  onNaming,
}: RowProps & { folder: BrowserFolder }) {
  const { changeFolder, removeFolder } = useBrowserContext()
  const actions = useRowActions(folder.id, folder.name)
  const sortable = useSortableItem({ id: folder.id, index, disabled: isNaming })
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
      className={LIFTED}
      data-dragging={sortable.isDragging}
      style={sortable.style}
      onLayout={sortable.onLayout}
    >
      {isNaming ? (
        <NameField
          label="Folder name"
          isFromMenu={isFromMenu}
          value={folder.name}
          onDone={(name) => {
            onNaming(null)
            if (name.trim()) changeFolder(folder.id, { name: name.trim() })
          }}
        />
      ) : (
        <>
          <GestureDetector gesture={sortable.gesture}>
            <Animated.View collapsable={false}>
              <SidebarMenuButton
                icon={browserIcons.folder}
                aria-expanded={folder.isOpen}
                onPress={() =>
                  changeFolder(folder.id, { isOpen: !folder.isOpen })
                }
                {...actions}
              >
                {folder.name}
              </SidebarMenuButton>
            </Animated.View>
          </GestureDetector>
          {folder.isOpen ? null : (
            <SidebarMenuBadge>{folder.tabIds.length}</SidebarMenuBadge>
          )}
          {sortable.isDragging ? null : (
            <SidebarMenuActions>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <SidebarMenuAction
                      accessibilityLabel={`More for ${folder.name}`}
                    />
                  }
                >
                  {browserIcons.more}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-64">
                  <MenuEntries entries={entries} kind="dropdown" />
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuActions>
          )}
        </>
      )}
    </SidebarMenuItem>
  )
}

/** Above it is what's kept. Below it is what's open for now. */
function LineRow({ index, space }: { index: number; space: BrowserSpace }) {
  const { ask, clear } = useBrowserContext()
  // It holds a place in the list, for rows to be dropped on either side.
  const { onLayout, style } = useSortableItem({
    id: "line",
    index,
    disabled: true,
  })
  return (
    <SidebarMenuItem
      className="pt-(--density-4)"
      style={style}
      onLayout={onLayout}
    >
      <View className="h-(--density-28) flex-row items-center gap-(--density-8) ps-(--density-8)">
        <View className="h-px flex-1 bg-foreground/15" />
        {space.open.length > 0 ? (
          <Button variant="ghost" size="xs" hitSlop={8} onPress={clear}>
            <Text variant="sm" tone="muted">
              Clear
            </Text>
          </Button>
        ) : null}
      </View>
      <SidebarMenuButton icon={browserIcons.add} onPress={() => ask("new tab")}>
        New tab
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

/** One space's tabs, from the pinned ones to those open for now. */
export function SpaceTabs({ space }: { space: BrowserSpace }) {
  const { addFolder, move, setDragging, tabs } = useBrowserContext()
  /** The row whose name is being typed, and what asked for it. */
  const [naming, setNaming] = React.useState({
    id: null as string | null,
    isFromMenu: false,
  })
  // The same function for as long as a drag lasts, since the gesture has it.
  const handleMove = useLatestCallback(
    ({ id, toIndex }: { id: string; toIndex: number }) => move(id, toIndex)
  )
  return (
    <>
      <PinnedTabs space={space} />
      <View className="shrink-0 flex-row items-center gap-(--density-4) ps-(--density-16) pe-(--density-8)">
        <Text
          role="heading"
          aria-level={2}
          variant="sm"
          weight="medium"
          tone="muted"
          numberOfLines={1}
          className="min-w-0 flex-1"
        >
          {space.name}
        </Text>
        <BrowserIconButton
          isQuiet
          label="New folder"
          size="icon-xs"
          hitSlop={8}
          onPress={() => setNaming({ id: addFolder(), isFromMenu: false })}
        >
          {browserIcons.folder}
        </BrowserIconButton>
        <SpaceMenu space={space} />
      </View>
      <SidebarContent
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        <SidebarGroup className="pt-(--density-4)">
          <SortableProvider
            axis="y"
            onMove={handleMove}
            onDraggingChange={setDragging}
          >
            <SidebarMenu accessibilityLabel={`${space.name} tabs`}>
              {getRows(space).map((row, index) => {
                if (row.kind === "line")
                  return <LineRow key="line" index={index} space={space} />
                const props = {
                  index,
                  space,
                  isNaming: naming.id === row.id,
                  isFromMenu: naming.isFromMenu,
                  onNaming: (id: string | null) =>
                    setNaming({ id, isFromMenu: true }),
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
