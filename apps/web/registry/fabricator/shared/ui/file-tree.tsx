"use client"

import * as React from "react"
import { FileTypeIcon } from "@fabricator-ui/icons/files"
import {
  defaultRangeExtractor,
  type Range,
  useVirtualizer,
} from "@tanstack/react-virtual"
import { cn } from "cn"

import { usePointerFocus } from "@/registry/bases/__base__/hooks/use-pointer-focus"
import {
  FILE_TREE_STATUSES,
  type FileTreeNesting,
  type FileTreeNode,
  type FileTreeRow,
  type FileTreeSelectionMode,
  type FileTreeStatus,
  type FileTreeStatusEntry,
  getFileTreeDeleteNodes,
  getFileTreeIconKind,
  getFileTreeIndex,
  getFileTreeItemLabel,
  getFileTreeNavigationTarget,
  getFileTreeSelection,
  getFileTreeStatuses,
  getFileTreeTypeaheadTarget,
  getVisibleFileTreeNodes,
  isFileTreeExpandable,
  isFileTreeFolder,
  nestFileTreeNodes,
} from "@/registry/bases/__base__/lib/file-tree-model"
import {
  FluidHoverHighlight,
  FluidHoverSelection,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/__base__/lib/fluid-hover"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type FileTreeProps = Omit<
  React.ComponentProps<"div">,
  "children" | "onSelect"
> & {
  /** Height of a self-scrolling tree. */
  viewportHeight?: number
  nodes: readonly FileTreeNode[]
  /** Nests related sibling files under one file, as VS Code's file nesting. */
  nesting?: FileTreeNesting
  selectionMode?: FileTreeSelectionMode
  selectedIds?: readonly string[]
  defaultSelectedIds?: readonly string[]
  onSelectionChange?: (ids: string[]) => void
  expandedIds?: readonly string[]
  defaultExpandedIds?: readonly string[]
  onExpandedChange?: (ids: string[]) => void
  /** Enter or double-click on a file. Selecting does not open it. */
  onOpen?: (node: FileTreeNode) => void
  /** Delete requests, never filesystem mutations. Confirm or offer Undo in the app. */
  onDelete?: (nodes: FileTreeNode[]) => void
  onNodeContextMenu?: (
    node: FileTreeNode,
    event: React.MouseEvent<HTMLDivElement>
  ) => void
  renderIcon?: (node: FileTreeNode, expanded: boolean) => React.ReactNode
  emptyContent?: React.ReactNode
  disabled?: boolean
}

const WINDOW_THRESHOLD = 200
const INITIAL_VIEWPORT = { width: 0, height: 480 }

function useFileTreeWindow(
  rows: readonly FileTreeRow[],
  scroller: React.RefObject<HTMLDivElement | null>,
  tabId: string | undefined,
  selectedIndex: number
) {
  const isWindowed = rows.length >= WINDOW_THRESHOLD
  const spacer = React.useRef<HTMLDivElement>(null)
  const probe = React.useRef<HTMLDivElement>(null)
  const [dimensions, setDimensions] = React.useState({
    rowHeight: 30,
    offset: 0,
  })
  const { indexById } = getFileTreeIndex(rows)
  const tabIndex = tabId === undefined ? -1 : (indexById.get(tabId) ?? -1)
  const rangeExtractor = React.useCallback(
    (range: Range) => {
      const indices = new Set(defaultRangeExtractor(range))
      if (tabIndex >= 0) indices.add(tabIndex)
      if (selectedIndex >= 0) indices.add(selectedIndex)
      return [...indices].sort((left, right) => left - right)
    },
    [selectedIndex, tabIndex]
  )
  const window = useVirtualizer({
    count: rows.length,
    enabled: isWindowed,
    getScrollElement: () => scroller.current,
    estimateSize: () => dimensions.rowHeight,
    scrollMargin: dimensions.offset,
    initialRect: INITIAL_VIEWPORT,
    overscan: 8,
    rangeExtractor,
  })

  React.useLayoutEffect(() => {
    const rowProbe = probe.current
    const viewport = scroller.current
    const list = spacer.current
    if (!isWindowed || !rowProbe || !viewport || !list) return
    const updateDimensions = () => {
      // Virtual offsets are in layout pixels, even as a popup scales its tree.
      const rowHeight = Number.parseFloat(getComputedStyle(rowProbe).height)
      const offset = list.offsetTop
      if (rowHeight > 0) {
        setDimensions((current) =>
          current.rowHeight === rowHeight && current.offset === offset
            ? current
            : { rowHeight, offset }
        )
      }
    }
    updateDimensions()
    const observer = new ResizeObserver(updateDimensions)
    observer.observe(rowProbe)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [isWindowed, scroller])

  React.useLayoutEffect(() => {
    if (isWindowed) window.measure()
  }, [dimensions.rowHeight, isWindowed, window])

  return {
    isWindowed,
    spacer,
    probe,
    window,
    offset: dimensions.offset,
    indexById,
  }
}

// Hover owns only the two overlays. Moving the pointer must not render every
// file, rebuild its icon, or detach and reattach all the row refs.
function FileTreeSurface({
  selectionMode,
  ref,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  children,
  ...props
}: React.ComponentProps<"div"> & { selectionMode: FileTreeSelectionMode }) {
  const fluid = useFluidHover<HTMLDivElement>({
    items: "[data-slot=file-tree-item]",
    selected:
      selectionMode === "single"
        ? "[data-slot=file-tree-item][data-selected]"
        : undefined,
    gapClick: false,
  })
  const mergedRef = useMergedRef(fluid.attach, ref)
  return (
    <div
      {...props}
      ref={mergedRef}
      data-fluid-hover={fluid.props["data-fluid-hover"]}
      onPointerEnter={(event) => {
        fluid.props.onPointerEnter(event)
        onPointerEnter?.(event)
      }}
      onPointerMove={(event) => {
        fluid.props.onPointerMove(event)
        onPointerMove?.(event)
      }}
      onPointerLeave={(event) => {
        fluid.props.onPointerLeave()
        onPointerLeave?.(event)
      }}
    >
      {selectionMode === "single" && (
        <FluidHoverSelection
          selection={fluid.selection}
          className="cn-file-tree-selection"
        />
      )}
      <FluidHoverHighlight
        hover={fluid.hover}
        className="cn-file-tree-highlight"
      />
      {children}
    </div>
  )
}

function FileTree({
  nodes: sourceNodes,
  nesting,
  viewportHeight,
  style,
  selectionMode = "single",
  selectedIds: controlledSelectedIds,
  defaultSelectedIds = [],
  onSelectionChange,
  expandedIds: controlledExpandedIds,
  defaultExpandedIds = [],
  onExpandedChange,
  onOpen,
  onDelete,
  onNodeContextMenu,
  renderIcon,
  emptyContent,
  disabled = false,
  className,
  ref,
  onFocusCapture,
  onBlurCapture,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  ...props
}: FileTreeProps) {
  usePointerFocus()
  const [localSelectedIds, setLocalSelectedIds] =
    React.useState(defaultSelectedIds)
  const [localExpandedIds, setLocalExpandedIds] =
    React.useState(defaultExpandedIds)
  const [focusedId, setFocusedId] = React.useState<string | null>(null)
  const anchorId = React.useRef<string | null>(null)
  const elements = React.useRef(new Map<string, HTMLDivElement>())
  const lastFocusedElement = React.useRef<HTMLDivElement | null>(null)
  const treeElement = React.useRef<HTMLDivElement | null>(null)
  const treeRef = useMergedRef(ref, treeElement)
  const pendingFocus = React.useRef<string | null>(null)
  const hasFocus = React.useRef(false)
  const search = React.useRef({ text: "", time: 0 })
  const selectedIds = controlledSelectedIds ?? localSelectedIds
  const expandedIds = controlledExpandedIds ?? localExpandedIds
  // Patterns are usually written inline, so compare them by content.
  const nestingKey = nesting ? JSON.stringify(nesting) : ""
  const nodes = React.useMemo(
    () =>
      nestingKey
        ? nestFileTreeNodes(sourceNodes, JSON.parse(nestingKey))
        : sourceNodes,
    [sourceNodes, nestingKey]
  )
  const statuses = getFileTreeStatuses(nodes)
  const selected = React.useMemo(() => new Set(selectedIds), [selectedIds])
  const expanded = React.useMemo(() => new Set(expandedIds), [expandedIds])
  const rows = React.useMemo(
    () => getVisibleFileTreeNodes(nodes, expandedIds),
    [nodes, expandedIds]
  )
  const {
    enabled: enabledRows,
    enabledIndex,
    indexById,
  } = getFileTreeIndex(rows)
  const selectedTab = React.useMemo(() => {
    let first = Infinity
    for (const id of selected)
      first = Math.min(first, enabledIndex.get(id) ?? Infinity)
    return enabledRows[first]
  }, [enabledRows, enabledIndex, selected])
  const tabId =
    focusedId !== null && enabledIndex.has(focusedId)
      ? focusedId
      : (selectedTab?.node.id ?? enabledRows[0]?.node.id)
  const selectedIndex = React.useMemo(() => {
    if (selectionMode !== "single") return -1
    let first = Infinity
    for (const id of selected)
      first = Math.min(first, indexById.get(id) ?? Infinity)
    return Number.isFinite(first) ? first : -1
  }, [selectionMode, selected, indexById])
  const rowWindow = useFileTreeWindow(rows, treeElement, tabId, selectedIndex)

  function changeSelection(ids: string[]) {
    if (controlledSelectedIds === undefined) setLocalSelectedIds(ids)
    onSelectionChange?.(ids)
  }

  function changeExpanded(ids: string[]) {
    if (controlledExpandedIds === undefined) setLocalExpandedIds(ids)
    onExpandedChange?.(ids)
  }

  function toggleFolder(node: FileTreeNode) {
    if (!isFileTreeExpandable(node)) return
    changeExpanded(
      expanded.has(node.id)
        ? expandedIds.filter((id) => id !== node.id)
        : [...expandedIds, node.id]
    )
  }

  function selectNode(id: string, range = false, toggle = false) {
    if (selectionMode === "none") return
    changeSelection(
      getFileTreeSelection(rows, selectedIds, id, {
        mode: selectionMode,
        anchorId: anchorId.current ?? focusedId ?? tabId,
        range,
        toggle,
      })
    )
    if (!range) anchorId.current = id
  }

  function moveFocus(row: FileTreeRow | undefined, event: React.KeyboardEvent) {
    if (!row) return
    if (event.shiftKey && selectionMode === "multiple") {
      anchorId.current ??= focusedId ?? tabId ?? row.node.id
      selectNode(row.node.id, true, event.metaKey || event.ctrlKey)
    } else if (selectionMode === "single" && !event.ctrlKey && !event.metaKey) {
      selectNode(row.node.id)
    }
    const id = row.node.id
    const element = elements.current.get(id)
    if (element) {
      element.focus()
    } else if (rowWindow.isWindowed) {
      const index = rowWindow.indexById.get(id)
      if (index === undefined) return
      pendingFocus.current = id
      setFocusedId(id)
      rowWindow.window.scrollToIndex(index)
    }
  }

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLDivElement>,
    row: FileTreeRow
  ) {
    if (
      event.defaultPrevented ||
      isImeComposing(event.nativeEvent) ||
      disabled ||
      row.isDisabled
    )
      return
    const { node } = row
    const modifier = event.ctrlKey || event.metaKey
    if (
      modifier &&
      event.key.toLowerCase() === "a" &&
      selectionMode === "multiple"
    ) {
      event.preventDefault()
      changeSelection(enabledRows.map(({ node }) => node.id))
      anchorId.current = node.id
      return
    }
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
      case "Home":
      case "End": {
        event.preventDefault()
        moveFocus(getFileTreeNavigationTarget(rows, node.id, event.key), event)
        return
      }
      case "ArrowRight":
        event.preventDefault()
        if (!isFileTreeExpandable(node)) return
        if (!expanded.has(node.id)) toggleFolder(node)
        else
          moveFocus(
            getFileTreeNavigationTarget(rows, node.id, event.key),
            event
          )
        return
      case "ArrowLeft":
        event.preventDefault()
        if (isFileTreeExpandable(node) && expanded.has(node.id))
          toggleFolder(node)
        else
          moveFocus(
            getFileTreeNavigationTarget(rows, node.id, event.key),
            event
          )
        return
      case "Enter":
        event.preventDefault()
        if (isFileTreeFolder(node)) toggleFolder(node)
        else onOpen?.(node)
        return
      case " ":
        event.preventDefault()
        selectNode(node.id, event.shiftKey, selectionMode === "multiple")
        return
      case "Escape":
        if (selectionMode === "none") return
        event.preventDefault()
        changeSelection([])
        anchorId.current = null
        return
      case "Delete":
      case "Backspace": {
        if (!onDelete || selectionMode === "none" || modifier || event.altKey)
          return
        const targets = getFileTreeDeleteNodes(nodes, selectedIds)
        if (targets.length === 0) return
        event.preventDefault()
        onDelete(targets)
        return
      }
      case "*": {
        event.preventDefault()
        const siblings = enabledRows
          .filter(
            (item) =>
              item.parentId === row.parentId && isFileTreeExpandable(item.node)
          )
          .map(({ node }) => node.id)
        changeExpanded([...new Set([...expandedIds, ...siblings])])
        return
      }
    }
    if (modifier || event.altKey || event.key.length !== 1) return
    event.preventDefault()
    const time = Date.now()
    const text =
      (time - search.current.time < 500 ? search.current.text : "") +
      event.key.toLowerCase()
    search.current = { text, time }
    moveFocus(getFileTreeTypeaheadTarget(rows, node.id, text), event)
  }

  const nextActions: FileTreeActions = {
    focus(id, element) {
      setFocusedId(id)
      lastFocusedElement.current = element
    },
    handleKeyDown,
    toggleFolder,
    selectNode,
    onOpen,
    onNodeContextMenu,
  }
  const actions = React.useRef(nextActions)
  // Row events use the latest committed selection and callbacks without
  // making every row render again when one file is selected.
  React.useLayoutEffect(() => {
    actions.current = nextActions
  })

  // Removing a focused file must not strand keyboard focus on the document.
  React.useLayoutEffect(() => {
    if (pendingFocus.current !== null) {
      const id = pendingFocus.current
      const target = elements.current.get(id)
      if (target) {
        pendingFocus.current = null
        target.focus({ preventScroll: true })
        return
      }
      if (rowWindow.indexById.has(id)) return
      pendingFocus.current = null
    }
    if (
      hasFocus.current &&
      lastFocusedElement.current &&
      !lastFocusedElement.current.isConnected
    ) {
      if (tabId) elements.current.get(tabId)?.focus()
      else treeElement.current?.focus()
    }
  })

  const renderRow = (row: FileTreeRow, offset?: number) => (
    <FileTreeEntry
      key={row.node.id}
      row={row}
      offset={offset}
      isExpanded={expanded.has(row.node.id)}
      isDisabled={disabled || row.isDisabled}
      isSelected={
        selectionMode === "none" ? undefined : selected.has(row.node.id)
      }
      isTabStop={!disabled && tabId === row.node.id}
      status={statuses.get(row.node.id)}
      actions={actions}
      elements={elements}
      renderIcon={renderIcon}
    />
  )

  return (
    <FileTreeSurface
      selectionMode={selectionMode}
      aria-label="Files"
      style={
        viewportHeight === undefined
          ? style
          : { ...style, height: viewportHeight }
      }
      {...props}
      role="tree"
      aria-multiselectable={selectionMode === "multiple" ? true : undefined}
      aria-disabled={disabled || undefined}
      tabIndex={!disabled && !tabId ? 0 : undefined}
      ref={treeRef}
      data-slot="file-tree"
      data-selection-mode={selectionMode}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "cn-file-tree group/file-tree relative isolate flex flex-col overflow-auto outline-none select-none",
        className
      )}
      onPointerEnter={onPointerEnter}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onFocusCapture={(event) => {
        hasFocus.current = true
        onFocusCapture?.(event)
      }}
      onBlurCapture={(event) => {
        hasFocus.current = Boolean(
          event.relatedTarget &&
          event.currentTarget.contains(event.relatedTarget)
        )
        onBlurCapture?.(event)
      }}
    >
      {rows.length === 0 && emptyContent}
      {rowWindow.isWindowed ? (
        <div
          ref={rowWindow.spacer}
          role="presentation"
          className="relative shrink-0"
          style={{ height: rowWindow.window.getTotalSize() }}
        >
          <div
            ref={rowWindow.probe}
            aria-hidden
            className="pointer-events-none absolute h-(--density-30) w-0"
          />
          {rowWindow.window.getVirtualItems().map(({ index, start }) => {
            const row = rows[index]
            return row ? renderRow(row, start - rowWindow.offset) : null
          })}
        </div>
      ) : (
        rows.map((row) => renderRow(row))
      )}
    </FileTreeSurface>
  )
}

type FileTreeActions = {
  focus: (id: string, element: HTMLDivElement) => void
  handleKeyDown: (
    event: React.KeyboardEvent<HTMLDivElement>,
    row: FileTreeRow
  ) => void
  toggleFolder: (node: FileTreeNode) => void
  selectNode: (id: string, range?: boolean, toggle?: boolean) => void
  onOpen: FileTreeProps["onOpen"]
  onNodeContextMenu: FileTreeProps["onNodeContextMenu"]
}

const FileTreeEntry = React.memo(function FileTreeEntry({
  row,
  offset,
  isExpanded,
  isDisabled,
  isSelected,
  isTabStop,
  status,
  actions,
  elements,
  renderIcon,
}: {
  row: FileTreeRow
  offset?: number
  isExpanded: boolean
  isDisabled: boolean
  isSelected: boolean | undefined
  isTabStop: boolean
  status: FileTreeStatusEntry | undefined
  actions: React.RefObject<FileTreeActions>
  elements: React.RefObject<Map<string, HTMLDivElement>>
  renderIcon: FileTreeProps["renderIcon"]
}) {
  const { node } = row
  const isFolder = isFileTreeFolder(node)
  const isExpandable = isFileTreeExpandable(node)
  const attach = React.useCallback(
    (element: HTMLDivElement | null) => {
      if (element) elements.current.set(node.id, element)
      else elements.current.delete(node.id)
    },
    [elements, node.id]
  )
  const icon = React.useMemo(
    () =>
      renderIcon ? (
        <span
          aria-hidden
          data-slot="file-tree-icon"
          className="cn-file-tree-icon flex shrink-0 items-center justify-center"
        >
          {renderIcon(node, isExpanded)}
        </span>
      ) : (
        <FileTreeIcon node={node} expanded={isExpanded} />
      ),
    [isExpanded, node, renderIcon]
  )
  return (
    <div
      ref={attach}
      role="treeitem"
      aria-label={getFileTreeItemLabel(node, status)}
      aria-level={row.level}
      aria-posinset={row.position}
      aria-setsize={row.count}
      aria-selected={isSelected}
      aria-expanded={isExpandable ? isExpanded : undefined}
      aria-disabled={isDisabled || undefined}
      tabIndex={isTabStop ? 0 : -1}
      data-slot="file-tree-item"
      data-selected={isSelected ? "" : undefined}
      data-disabled={isDisabled ? "" : undefined}
      data-muted={node.muted ? "" : undefined}
      data-status={status?.status}
      data-rollup={status?.rollup ? "" : undefined}
      style={
        offset === undefined
          ? undefined
          : { position: "absolute", insetInline: 0, top: offset }
      }
      className="cn-file-tree-item relative flex shrink-0 items-center outline-none"
      onFocus={(event) => actions.current.focus(node.id, event.currentTarget)}
      onKeyDown={(event) => actions.current.handleKeyDown(event, row)}
      onClick={(event) => {
        if (isDisabled) return
        event.currentTarget.focus()
        const isDisclosure =
          event.target instanceof Element &&
          Boolean(event.target.closest('[data-slot="file-tree-chevron"]'))
        if (isDisclosure) {
          actions.current.toggleFolder(node)
          return
        }
        actions.current.selectNode(
          node.id,
          event.shiftKey,
          event.metaKey || event.ctrlKey
        )
        // A file with nested files opens on click; only its chevron expands.
        if (
          isFolder &&
          !event.shiftKey &&
          !event.metaKey &&
          !event.ctrlKey &&
          event.detail < 2
        )
          actions.current.toggleFolder(node)
      }}
      onDoubleClick={() => {
        if (!isDisabled && !isFolder) actions.current.onOpen?.(node)
      }}
      onContextMenu={(event) => {
        if (isDisabled) return
        event.currentTarget.focus()
        if (!isSelected) actions.current.selectNode(node.id)
        actions.current.onNodeContextMenu?.(node, event)
      }}
    >
      {Array.from({ length: row.level - 1 }, (_, index) => (
        <span
          key={index}
          aria-hidden
          data-slot="file-tree-guide"
          className="cn-file-tree-guide relative shrink-0 self-stretch"
        />
      ))}
      <span
        aria-hidden
        data-slot="file-tree-chevron"
        data-expanded={isExpanded ? "" : undefined}
        data-folder={isFolder ? "" : undefined}
        className="cn-file-tree-chevron flex shrink-0 items-center justify-center"
      >
        {isExpandable && (
          <IconPlaceholder
            lucide="ChevronRightIcon"
            tabler="IconChevronRight"
            hugeicons="ArrowRight01Icon"
            phosphor="CaretRightIcon"
            remixicon="RiArrowRightSLine"
          />
        )}
      </span>
      {icon}
      <span
        data-slot="file-tree-name"
        className="cn-file-tree-name min-w-0 truncate"
      >
        {node.name}
      </span>
      {/* The description gives way before the name. */}
      {node.description && (
        <span
          data-slot="file-tree-description"
          className="cn-file-tree-description min-w-0 flex-1 truncate"
        >
          {node.description}
        </span>
      )}
      {status && <FileTreeStatusMark {...status} />}
    </div>
  )
})

function FileTreeStatusMark({
  status,
  rollup,
}: {
  status: FileTreeStatus
  rollup: boolean
}) {
  const { letter, label } = FILE_TREE_STATUSES[status]
  return (
    // CSS draws the letter, so the row's visible text stays its name: the
    // row's label says the status in full ("button.tsx, Modified").
    <span
      aria-hidden
      title={rollup ? undefined : label}
      data-slot="file-tree-status"
      data-status={status}
      data-rollup={rollup ? "" : undefined}
      data-letter={rollup ? undefined : letter}
      className="cn-file-tree-status flex shrink-0 items-center justify-center before:content-[attr(data-letter)]"
    />
  )
}

function FileTreeIcon({
  node,
  expanded = false,
  className,
  ...props
}: React.ComponentProps<"span"> & { node: FileTreeNode; expanded?: boolean }) {
  const kind = getFileTreeIconKind(node)
  const isFolder = isFileTreeFolder(node)
  return (
    <span
      {...props}
      aria-hidden
      data-slot="file-tree-icon"
      data-kind={kind}
      data-folder={isFolder ? "" : undefined}
      data-expanded={expanded ? "" : undefined}
      className={cn(
        "cn-file-tree-icon relative flex shrink-0 items-center justify-center",
        className
      )}
    >
      <FileTypeIcon
        name={node.name}
        kind={isFolder ? "folder" : "file"}
        open={isFolder && expanded}
        className="size-full"
      />
    </span>
  )
}

export {
  FileTree,
  FileTreeIcon,
  type FileTreeNesting,
  type FileTreeProps,
  type FileTreeNode,
  type FileTreeSelectionMode,
  type FileTreeStatus,
}
