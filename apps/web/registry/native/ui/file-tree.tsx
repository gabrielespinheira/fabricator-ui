import * as React from "react"
import { ChevronRightIcon } from "@fabricator-ui/icons-react-native"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { LegendList } from "@legendapp/list/react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  type GestureResponderEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native"

import {
  FILE_TREE_STATUSES,
  type FileTreeNesting,
  type FileTreeNode,
  type FileTreeRow,
  type FileTreeSelectionMode,
  type FileTreeStatus,
  getFileTreeDeleteNodes,
  getFileTreeIconKind,
  getFileTreeItemLabel,
  getFileTreeSelection,
  getFileTreeStatuses,
  getVisibleFileTreeNodes,
  isFileTreeExpandable,
  isFileTreeFolder,
  nestFileTreeNodes,
} from "@/registry/fabricator/shared/lib/file-tree-model"
import { FluidHoverList, useFluidRow } from "@/registry/native/lib/fluid-hover"
import { useChevronIcon } from "@/registry/native/lib/icon-stroke"
import { Text } from "@/registry/native/ui/text"

const highlightVariants = cva("cn-file-tree-highlight")
const selectionVariants = cva("cn-file-tree-selection")

type FileTreeProps = Omit<
  React.ComponentProps<typeof View>,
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
  onOpen?: (node: FileTreeNode) => void
  onDelete?: (nodes: FileTreeNode[]) => void
  onNodeContextMenu?: (node: FileTreeNode, event: GestureResponderEvent) => void
  renderIcon?: (node: FileTreeNode, expanded: boolean) => React.ReactNode
  emptyContent?: React.ReactNode
  disabled?: boolean
}
function FileTreeEntry({
  itemKey,
  disabled,
  ...props
}: React.ComponentProps<typeof Pressable> & { itemKey: string }) {
  const { rowProps } = useFluidRow({ itemKey, disabled })
  return (
    <Pressable
      {...props}
      disabled={disabled}
      {...rowProps}
      unstable_pressDelay={0}
    />
  )
}
function FileTree({
  nodes: sourceNodes,
  nesting,
  viewportHeight,
  style,
  selectionMode = "single",
  selectedIds,
  defaultSelectedIds = [],
  onSelectionChange,
  expandedIds,
  defaultExpandedIds = [],
  onExpandedChange,
  onOpen,
  onDelete,
  onNodeContextMenu,
  renderIcon,
  emptyContent,
  disabled = false,
  className,
  ...props
}: FileTreeProps) {
  const chevron = useChevronIcon()
  const [localSelection, setLocalSelection] = React.useState(defaultSelectedIds)
  const [localExpanded, setLocalExpanded] = React.useState(defaultExpandedIds)
  const selected = selectedIds ?? localSelection
  const expanded = expandedIds ?? localExpanded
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
  const selectedSet = React.useMemo(() => new Set(selected), [selected])
  const expandedSet = React.useMemo(() => new Set(expanded), [expanded])
  const rows = React.useMemo(
    () => getVisibleFileTreeNodes(nodes, expanded),
    [nodes, expanded]
  )
  const lastPress = React.useRef({ id: "", at: 0 })
  function toggle(id: string) {
    const next = expandedSet.has(id)
      ? expanded.filter((entry) => entry !== id)
      : [...expanded, id]
    if (expandedIds === undefined) setLocalExpanded(next)
    onExpandedChange?.(next)
  }
  function renderRow({ node, level, isDisabled }: FileTreeRow) {
    const isExpanded = expandedSet.has(node.id)
    const isSelected = selectedSet.has(node.id)
    const isFolder = isFileTreeFolder(node)
    const isExpandable = isFileTreeExpandable(node)
    const status = statuses.get(node.id)
    // The first level is at the edge, with no guide.
    const depth = level - 1
    return (
      <FileTreeEntry
        itemKey={node.id}
        key={node.id}
        data-slot="file-tree-item"
        data-disabled={disabled || isDisabled}
        data-muted={node.muted}
        accessibilityRole="button"
        accessibilityLabel={getFileTreeItemLabel(node, status)}
        accessibilityState={{
          selected: isSelected,
          disabled: disabled || isDisabled,
          ...(isExpandable && { expanded: isExpanded }),
        }}
        disabled={disabled || isDisabled}
        className={cn(
          "cn-file-tree-item min-h-11 flex-row items-center rounded-md px-2 active:bg-hover",
          isSelected && selectionMode === "multiple" && "bg-active"
        )}
        style={{ paddingLeft: depth * 20 + 4 }}
        onPress={() => {
          const next = getFileTreeSelection(rows, selected, node.id, {
            mode: selectionMode,
            toggle: selectionMode === "multiple",
          })
          if (selectedIds === undefined) setLocalSelection(next)
          onSelectionChange?.(next)
          // As on the website, a press opens and closes a folder. In a tree
          // that picks several it only picks, and a second press opens.
          const isSingle = selectionMode === "single"
          if (isFolder && isSingle) toggle(node.id)
          const now = Date.now()
          if (
            lastPress.current.id === node.id &&
            now - lastPress.current.at < 350
          ) {
            if (!isFolder) onOpen?.(node)
            else if (!isSingle) toggle(node.id)
          }
          lastPress.current = { id: node.id, at: now }
        }}
        onLongPress={(event) => onNodeContextMenu?.(node, event)}
        accessibilityActions={[
          ...(onOpen ? [{ name: "activate", label: "Open" }] : []),
          ...(onDelete ? [{ name: "delete", label: "Delete" }] : []),
        ]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === "delete")
            onDelete?.(
              getFileTreeDeleteNodes(nodes, isSelected ? selected : [node.id])
            )
          else if (isFolder) toggle(node.id)
          else onOpen?.(node)
        }}
      >
        {Array.from({ length: depth }, (_, index) => (
          <View
            key={index}
            pointerEvents="none"
            data-slot="file-tree-guide"
            className="cn-file-tree-guide absolute inset-y-0 border-l border-border"
            style={{ left: index * 20 + 16 }}
          />
        ))}
        {isExpandable ? (
          <Pressable
            data-slot="file-tree-chevron"
            accessibilityRole="button"
            accessibilityLabel={`${isExpanded ? "Collapse" : "Expand"} ${node.name}`}
            className="cn-file-tree-chevron min-h-11 w-6 items-center justify-center"
            onPress={(event) => {
              event.stopPropagation()
              toggle(node.id)
            }}
          >
            <ChevronRightIcon
              {...chevron}
              style={{
                transform: [{ rotate: isExpanded ? "90deg" : "0deg" }],
              }}
            />
          </Pressable>
        ) : (
          <View className="w-6" />
        )}
        {renderIcon ? (
          renderIcon(node, isExpanded)
        ) : (
          <FileTreeIcon node={node} expanded={isExpanded} />
        )}
        <Text
          data-slot="file-tree-name"
          data-status={status?.status}
          data-rollup={status?.rollup}
          numberOfLines={1}
          className={cn(
            "cn-file-tree-name shrink",
            !node.description && "flex-1",
            node.muted && "text-muted-foreground"
          )}
        >
          {node.name}
        </Text>
        {node.description ? (
          <Text
            data-slot="file-tree-description"
            numberOfLines={1}
            className="cn-file-tree-description flex-1"
          >
            {node.description}
          </Text>
        ) : null}
        {status && (
          <FileTreeStatusMark status={status.status} rollup={status.rollup} />
        )}
      </FileTreeEntry>
    )
  }
  const height = viewportHeight ?? StyleSheet.flatten(style)?.height
  const selectedId = selectionMode === "single" ? selected[0] : undefined
  const renderScroll = React.useCallback(
    ({ children, ...scrollProps }: React.ComponentProps<typeof ScrollView>) => (
      <ScrollView {...scrollProps}>
        <FluidHoverList
          track="hold"
          selected={selectedId}
          highlightClassName={highlightVariants()}
          selectionClassName={selectionVariants()}
        >
          {children}
        </FluidHoverList>
      </ScrollView>
    ),
    [selectedId]
  )
  const frameStyle =
    viewportHeight === undefined ? style : [style, { height: viewportHeight }]
  if (typeof height === "number" && height > 0 && rows.length > 0) {
    return (
      <View
        {...props}
        data-slot="file-tree"
        data-disabled={disabled}
        className={cn("cn-file-tree w-full", className)}
        style={frameStyle}
      >
        <LegendList
          data={rows}
          keyExtractor={(row) => row.node.id}
          renderItem={({ item }) => renderRow(item)}
          renderScrollComponent={renderScroll}
          estimatedItemSize={44}
          recycleItems={false}
          nestedScrollEnabled
        />
      </View>
    )
  }
  return (
    <FluidHoverList
      selected={selectedId}
      highlightClassName={highlightVariants()}
      selectionClassName={selectionVariants()}
      data-slot="file-tree"
      data-disabled={disabled}
      className={cn("cn-file-tree w-full", className)}
      {...props}
      style={frameStyle}
    >
      {rows.length
        ? rows.map(renderRow)
        : (emptyContent ?? (
            <Text className="text-muted-foreground">No files.</Text>
          ))}
    </FluidHoverList>
  )
}
function FileTreeStatusMark({
  status,
  rollup,
}: {
  status: FileTreeStatus
  rollup: boolean
}) {
  return (
    <View
      accessible={false}
      data-slot="file-tree-status"
      data-status={status}
      data-rollup={rollup}
      className="cn-file-tree-status shrink-0 items-center justify-center"
    >
      {rollup ? (
        <View
          data-status={status}
          className="cn-file-tree-status-dot rounded-full"
        />
      ) : (
        <Text data-status={status} className="cn-file-tree-status-letter">
          {FILE_TREE_STATUSES[status].letter}
        </Text>
      )}
    </View>
  )
}
function FileTreeIcon({
  node,
  expanded = false,
  className,
  ...props
}: React.ComponentProps<typeof View> & {
  node: FileTreeNode
  expanded?: boolean
}) {
  const isFolder = isFileTreeFolder(node)
  return (
    <View
      data-slot="file-tree-icon"
      data-kind={getFileTreeIconKind(node)}
      data-folder={isFolder}
      data-expanded={expanded}
      className={cn("cn-file-tree-icon items-center justify-center", className)}
      {...props}
    >
      <FileTypeIcon
        name={node.name}
        kind={isFolder ? "folder" : "file"}
        open={isFolder && expanded}
        size={18}
      />
    </View>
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
