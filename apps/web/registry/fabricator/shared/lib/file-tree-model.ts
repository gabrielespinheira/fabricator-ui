type FileTreeNode = {
  /** Unique across the whole tree; a full relative path works well. */
  id: string
  name: string
  /** Present, including an empty array, for a folder. */
  children?: readonly FileTreeNode[]
  disabled?: boolean
  /** Ignored or generated files remain interactive, but look quieter. */
  muted?: boolean
}

type FileTreeRow = {
  node: FileTreeNode
  level: number
  parentId: string | null
  position: number
  count: number
  isDisabled: boolean
}

type FileTreeSelectionMode = "single" | "multiple" | "none"

type FileTreeIndex = {
  enabled: FileTreeRow[]
  indexById: Map<string, number>
  enabledIndex: Map<string, number>
  firstChild: Map<string, FileTreeRow>
}
const treeIndexes = new WeakMap<readonly FileTreeRow[], FileTreeIndex>()

function getFileTreeIndex(rows: readonly FileTreeRow[]) {
  const cached = treeIndexes.get(rows)
  if (cached) return cached
  const index: FileTreeIndex = {
    enabled: [],
    indexById: new Map(),
    enabledIndex: new Map(),
    firstChild: new Map(),
  }
  rows.forEach((row, position) => {
    index.indexById.set(row.node.id, position)
    if (row.isDisabled) return
    index.enabledIndex.set(row.node.id, index.enabled.length)
    index.enabled.push(row)
    if (row.parentId !== null && !index.firstChild.has(row.parentId))
      index.firstChild.set(row.parentId, row)
  })
  treeIndexes.set(rows, index)
  return index
}

function getFileTreeNavigationTarget(
  rows: readonly FileTreeRow[],
  id: string,
  key: string
) {
  const tree = getFileTreeIndex(rows)
  const enabled = tree.enabled
  const index = tree.enabledIndex.get(id) ?? -1
  if (key === "Home") return enabled[0]
  if (key === "End") return enabled[enabled.length - 1]
  const current = enabled[index]
  if (current === undefined) return undefined
  if (key === "ArrowUp") return enabled[Math.max(0, index - 1)]
  if (key === "ArrowDown")
    return enabled[Math.min(enabled.length - 1, index + 1)]
  if (key === "ArrowRight") return tree.firstChild.get(id)
  if (key === "ArrowLeft")
    return current.parentId === null
      ? undefined
      : rows[tree.indexById.get(current.parentId) ?? -1]
  return undefined
}

function getFileTreeTypeaheadTarget(
  rows: readonly FileTreeRow[],
  id: string,
  text: string
) {
  const tree = getFileTreeIndex(rows)
  const enabled = tree.enabled
  const index = tree.enabledIndex.get(id) ?? -1
  const first = text[0]
  const query =
    first !== undefined &&
    text.split("").every((character) => character === first)
      ? first
      : text
  for (let step = 1; step <= enabled.length; step++) {
    const row = enabled[(index + step) % enabled.length]
    if (row?.node.name.toLowerCase().startsWith(query)) return row
  }
  return undefined
}

function getVisibleFileTreeNodes(
  nodes: readonly FileTreeNode[],
  expandedIds: readonly string[]
): FileTreeRow[] {
  const expanded = new Set(expandedIds)
  const rows: FileTreeRow[] = []
  function visit(
    children: readonly FileTreeNode[],
    level: number,
    parentId: string | null,
    isDisabled: boolean
  ) {
    children.forEach((node, index) => {
      const disabled = isDisabled || Boolean(node.disabled)
      rows.push({
        node,
        level,
        parentId,
        position: index + 1,
        count: children.length,
        isDisabled: disabled,
      })
      if (node.children && expanded.has(node.id))
        visit(node.children, level + 1, node.id, disabled)
    })
  }
  visit(nodes, 1, null, false)
  return rows
}

function getFileTreeSelection(
  rows: readonly FileTreeRow[],
  selectedIds: readonly string[],
  targetId: string,
  {
    mode,
    anchorId,
    range = false,
    toggle = false,
  }: {
    mode: FileTreeSelectionMode
    anchorId?: string | null
    range?: boolean
    toggle?: boolean
  }
): string[] {
  const { indexById } = getFileTreeIndex(rows)
  const target = indexById.get(targetId) ?? -1
  const targetRow = rows[target]
  if (mode === "none" || !targetRow || targetRow.isDisabled)
    return [...selectedIds]
  if (mode === "single") return [targetId]
  const anchor = anchorId == null ? -1 : (indexById.get(anchorId) ?? -1)
  if (range && anchor >= 0) {
    const ids = rows
      .slice(Math.min(anchor, target), Math.max(anchor, target) + 1)
      .filter((row) => !row.isDisabled)
      .map(({ node }) => node.id)
    return toggle ? [...new Set([...selectedIds, ...ids])] : ids
  }
  if (!toggle) return [targetId]
  return selectedIds.includes(targetId)
    ? selectedIds.filter((id) => id !== targetId)
    : [...selectedIds, targetId]
}

/** Requests only the highest selected ancestors, including collapsed selections. */
function getFileTreeDeleteNodes(
  nodes: readonly FileTreeNode[],
  selectedIds: readonly string[]
): FileTreeNode[] {
  const selected = new Set(selectedIds)
  const result: FileTreeNode[] = []
  function visit(children: readonly FileTreeNode[]) {
    for (const node of children) {
      if (node.disabled) continue
      if (selected.has(node.id)) result.push(node)
      else if (node.children) visit(node.children)
    }
  }
  visit(nodes)
  return result
}

function getFileTreeIconKind(node: FileTreeNode) {
  const name = node.name.toLowerCase()
  if (node.children) {
    if (["app", "apps", "desktop", "mobile"].includes(name)) return "app"
    if (["src", "components", "lib", "hooks"].includes(name))
      return "code-folder"
    if (["public", "assets", "styles", "content"].includes(name))
      return "assets"
    if (["packages", "node_modules"].includes(name)) return "package"
    if (["docs", "scripts", ".github"].includes(name)) return "special-folder"
    return "folder"
  }
  if (name.startsWith(".env") || /(?:config|lock)(?:\.|$)/.test(name))
    return "config"
  if (/\.(tsx|jsx)$/.test(name)) return "react"
  if (/\.(ts|js|mjs|cjs)$/.test(name)) return "code"
  if (/\.(json|jsonc|yaml|yml|toml)$/.test(name)) return "json"
  if (/\.(md|mdx|txt)$/.test(name)) return "markdown"
  if (/\.(css|scss|sass)$/.test(name)) return "style"
  if (/\.(png|jpe?g|svg|webp|gif|ico)$/.test(name)) return "image"
  return "file"
}

/** Removes data from an in-memory tree; the caller still owns persistence and Undo. */
function removeFileTreeNodes(
  nodes: readonly FileTreeNode[],
  ids: readonly string[]
): FileTreeNode[] {
  const removed = new Set(ids)
  function visit(children: readonly FileTreeNode[]): FileTreeNode[] {
    return children
      .filter((node) => !removed.has(node.id))
      .map((node) =>
        node.children ? { ...node, children: visit(node.children) } : node
      )
  }
  return visit(nodes)
}

export {
  getFileTreeIndex,
  getVisibleFileTreeNodes,
  getFileTreeSelection,
  getFileTreeDeleteNodes,
  getFileTreeIconKind,
  getFileTreeNavigationTarget,
  getFileTreeTypeaheadTarget,
  removeFileTreeNodes,
  type FileTreeNode,
  type FileTreeRow,
  type FileTreeSelectionMode,
}
