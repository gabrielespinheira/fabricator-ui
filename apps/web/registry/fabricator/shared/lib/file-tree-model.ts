/** A change as source control reports it, shown as a letter after the name. */
type FileTreeStatus =
  | "modified"
  | "added"
  | "untracked"
  | "deleted"
  | "renamed"
  | "conflict"

type FileTreeNode = {
  /** Unique across the whole tree; a full relative path works well. */
  id: string
  name: string
  /**
   * Folder when `children` is present, including an empty array. Set "file"
   * to nest related files under a file that still opens like one.
   */
  kind?: "file" | "folder"
  /** A folder's contents, or the files nested under a file. */
  children?: readonly FileTreeNode[]
  disabled?: boolean
  /** Ignored or generated files remain interactive, but look quieter. */
  muted?: boolean
  /** A change to show; folders show a dot for their contents' changes. */
  status?: FileTreeStatus
  /** Quieter text after the name, such as a folder path in a changes list. */
  description?: string
}

/**
 * VS Code-style nesting: a file name pattern to the sibling files it holds.
 * `*` matches any text; in a key it is captured as `${capture}`:
 * `{ "*.ts": ["${capture}.test.ts"], "package.json": ["bun.lock"] }`.
 */
type FileTreeNesting = Readonly<Record<string, readonly string[]>>

type FileTreeRow = {
  node: FileTreeNode
  level: number
  parentId: string | null
  position: number
  count: number
  isDisabled: boolean
}

type FileTreeSelectionMode = "single" | "multiple" | "none"

/** Letters and names follow VS Code's source control. */
const FILE_TREE_STATUSES: Record<
  FileTreeStatus,
  { letter: string; label: string }
> = {
  modified: { letter: "M", label: "Modified" },
  added: { letter: "A", label: "Added" },
  untracked: { letter: "U", label: "Untracked" },
  deleted: { letter: "D", label: "Deleted" },
  renamed: { letter: "R", label: "Renamed" },
  conflict: { letter: "!", label: "Conflict" },
}

/** The change a folder's dot shows when its contents differ: most urgent first. */
const STATUS_PRIORITY: readonly FileTreeStatus[] = [
  "conflict",
  "modified",
  "deleted",
  "renamed",
  "added",
  "untracked",
]

/** A whole added or deleted folder adds or deletes everything in it. */
const CASCADING_STATUSES = new Set<FileTreeStatus>([
  "added",
  "untracked",
  "deleted",
])

function isFileTreeFolder(node: FileTreeNode) {
  return node.kind ? node.kind === "folder" : node.children !== undefined
}

/** Folders always expand; a file expands when files are nested under it. */
function isFileTreeExpandable(node: FileTreeNode) {
  return isFileTreeFolder(node) || (node.children?.length ?? 0) > 0
}

type FileTreeStatusEntry = {
  status: FileTreeStatus
  /** True for a dot summarising descendants, not the node's own change. */
  rollup: boolean
}
const treeStatuses = new WeakMap<
  readonly FileTreeNode[],
  Map<string, FileTreeStatusEntry>
>()

/** Every node's status: its own, its added or deleted folder's, or its contents'. */
function getFileTreeStatuses(nodes: readonly FileTreeNode[]) {
  const cached = treeStatuses.get(nodes)
  if (cached) return cached
  const statuses = new Map<string, FileTreeStatusEntry>()
  function visit(
    node: FileTreeNode,
    cascaded: FileTreeStatus | undefined
  ): FileTreeStatus | undefined {
    const own = node.status ?? cascaded
    const next =
      own && CASCADING_STATUSES.has(own) && isFileTreeFolder(node)
        ? own
        : undefined
    let rank = STATUS_PRIORITY.length
    for (const child of node.children ?? []) {
      const status = visit(child, next)
      if (status) rank = Math.min(rank, STATUS_PRIORITY.indexOf(status))
    }
    const rollup = STATUS_PRIORITY[rank]
    if (own) statuses.set(node.id, { status: own, rollup: false })
    else if (rollup) statuses.set(node.id, { status: rollup, rollup: true })
    return own ?? rollup
  }
  for (const node of nodes) visit(node, undefined)
  treeStatuses.set(nodes, statuses)
  return statuses
}

/** A row's accessible name: the letter and colour never say the change alone. */
function getFileTreeItemLabel(
  node: FileTreeNode,
  status: FileTreeStatusEntry | undefined
) {
  const parts = [node.name]
  if (node.description) parts.push(node.description)
  if (status)
    parts.push(
      status.rollup
        ? "Contains changes"
        : FILE_TREE_STATUSES[status.status].label
    )
  return parts.join(", ")
}

function toPatternExpression(pattern: string, capture: boolean) {
  const parts = pattern
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
  const [first = "", ...rest] = parts
  const body = capture
    ? first + rest.map((part, index) => (index ? ".*" : "(.*)") + part).join("")
    : parts.join(".*")
  return new RegExp(`^${body}$`)
}

/**
 * Nests siblings under the file whose pattern matches them, in every folder.
 * Only files hold others; files and folders can both be held. IDs stay the
 * same, and unchanged branches keep their objects.
 */
function nestFileTreeNodes(
  nodes: readonly FileTreeNode[],
  nesting: FileTreeNesting
): readonly FileTreeNode[] {
  const rules = Object.entries(nesting).map(([key, values]) => ({
    key: toPatternExpression(key, true),
    values,
  }))
  if (rules.length === 0) return nodes
  function visit(source: readonly FileTreeNode[]): readonly FileTreeNode[] {
    let changed = false
    const children = source.map((node) => {
      if (!node.children || !isFileTreeFolder(node)) return node
      const inner = visit(node.children)
      if (inner === node.children) return node
      changed = true
      return { ...node, children: inner }
    })
    const parentOf = new Map<string, string>()
    for (const { key, values } of rules) {
      for (const parent of children) {
        if (isFileTreeFolder(parent)) continue
        const match = key.exec(parent.name)
        if (!match) continue
        const capture = match[1] ?? ""
        const patterns = values.map((value) =>
          toPatternExpression(value.replaceAll("${capture}", capture), false)
        )
        for (const child of children) {
          if (child === parent || parentOf.has(child.id)) continue
          if (patterns.some((pattern) => pattern.test(child.name)))
            parentOf.set(child.id, parent.id)
        }
      }
    }
    // Nesting is one level deep: a file that holds others stays in place.
    for (const id of new Set(parentOf.values())) parentOf.delete(id)
    if (parentOf.size === 0) return changed ? children : source
    const nested = new Map<string, FileTreeNode[]>()
    for (const node of children) {
      const parentId = parentOf.get(node.id)
      if (parentId === undefined) continue
      nested.set(parentId, [...(nested.get(parentId) ?? []), node])
    }
    return children.flatMap((node) => {
      if (parentOf.has(node.id)) return []
      const held = nested.get(node.id)
      if (!held) return [node]
      return [
        {
          ...node,
          kind: "file" as const,
          children: [...(node.children ?? []), ...held],
        },
      ]
    })
  }
  return visit(nodes)
}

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

/**
 * Requests only the highest selected ancestors, including collapsed
 * selections. Files nested under a file are separate files, so each is
 * requested only when it is selected itself.
 */
function getFileTreeDeleteNodes(
  nodes: readonly FileTreeNode[],
  selectedIds: readonly string[]
): FileTreeNode[] {
  const selected = new Set(selectedIds)
  const result: FileTreeNode[] = []
  function visit(children: readonly FileTreeNode[]) {
    for (const node of children) {
      if (node.disabled) continue
      const isSelected = selected.has(node.id)
      if (isSelected) result.push(node)
      if (node.children && !(isSelected && isFileTreeFolder(node)))
        visit(node.children)
    }
  }
  visit(nodes)
  return result
}

function getFileTreeIconKind(node: FileTreeNode) {
  const name = node.name.toLowerCase()
  if (isFileTreeFolder(node)) {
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
  FILE_TREE_STATUSES,
  getFileTreeItemLabel,
  getFileTreeStatuses,
  isFileTreeExpandable,
  isFileTreeFolder,
  nestFileTreeNodes,
  getFileTreeIndex,
  getVisibleFileTreeNodes,
  getFileTreeSelection,
  getFileTreeDeleteNodes,
  getFileTreeIconKind,
  getFileTreeNavigationTarget,
  getFileTreeTypeaheadTarget,
  removeFileTreeNodes,
  type FileTreeNesting,
  type FileTreeNode,
  type FileTreeRow,
  type FileTreeSelectionMode,
  type FileTreeStatus,
  type FileTreeStatusEntry,
}
