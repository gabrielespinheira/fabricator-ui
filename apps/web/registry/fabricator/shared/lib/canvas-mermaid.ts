// Mermaid flowcharts and entity diagrams, read and written without Mermaid
// itself. A line this doesn't know is listed with its number and the rest is
// read. https://mermaid.js.org/syntax/flowchart.html and
// https://mermaid.js.org/syntax/entityRelationshipDiagram.html

import {
  type CanvasFormat,
  type CanvasFormatNote,
  type CanvasFormatReader,
  type CanvasFormatReading,
  type CanvasFormatSource,
} from "./canvas-format"
import { type CanvasLayoutDirection, getLayoutChanges } from "./canvas-layout"
import { layoutWithDagre } from "./canvas-layout-dagre"
import {
  applyCanvasNodeChanges,
  type CanvasData,
  type CanvasEdge,
  type CanvasEdgeMarker,
  type CanvasNode,
  getNodesBounds,
  getReadingOrder,
} from "./canvas-model"
import { getExpectedSize } from "./canvas-svg"

type Line = { text: string; number: number }

const HEADER = /^(?:flowchart|graph|erDiagram)\b/
const DIRECTIONS: Record<string, CanvasLayoutDirection> = {
  TB: "down",
  TD: "down",
  BT: "up",
  LR: "right",
  RL: "left",
}

// MARK: Reading a file into lines

/** The file's lines without comments, and the title its front matter gives. */
function getLines(text: string): Line[] | null {
  const all = text.replace(/\r\n?/g, "\n").split("\n")
  const lines: Line[] = []
  let index = 0
  while (all[index]?.trim() === "" || all[index]?.trim() === "```mermaid")
    index += 1
  if (all[index]?.trim() === "---") {
    const end = all.findIndex((line, at) => at > index && line.trim() === "---")
    if (end < 0) return null
    index = end + 1
  }
  for (; index < all.length; index += 1) {
    const line = all[index]?.trim() ?? ""
    if (line === "```") break
    if (line === "" || line.startsWith("%%")) continue
    // Two statements can share a line, but a semicolon in quotes is text.
    for (const part of splitOutside(line, ";"))
      if (part.trim()) lines.push({ text: part.trim(), number: index + 1 })
  }
  return lines
}

function splitOutside(text: string, mark: string) {
  const parts: string[] = []
  let isQuoted = false
  let start = 0
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '"') isQuoted = !isQuoted
    // `#quot;` and the like are letters.
    const isEntity = mark === ";" && /#\w+$/.test(text.slice(0, index))
    if (text[index] !== mark || isQuoted || isEntity) continue
    parts.push(text.slice(start, index))
    start = index + 1
  }
  return [...parts, text.slice(start)]
}

const ENTITIES: Record<string, string> = {
  quot: '"',
  amp: "&",
  lt: "<",
  gt: ">",
  nbsp: " ",
}

/** What a label says: without its quotes, marks and line-break tags. */
function readLabel(text: string) {
  let label = text.trim()
  if (/^"[^]*"$/.test(label)) label = label.slice(1, -1)
  if (/^`[^]*`$/.test(label)) label = label.slice(1, -1)
  return label
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\\n/g, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/#(\w+);/g, (whole, name: string) => {
      const code = /^\d+$/.test(name) ? Number(name) : NaN
      if (code > 31 && code < 0x110000) return String.fromCodePoint(code)
      return ENTITIES[name] ?? whole
    })
    .trim()
}

// MARK: Flowcharts

/** Each pair of brackets, longest first, with the shape it draws. */
const BRACKETS: [string, string, string][] = [
  ["(((", ")))", "ellipse"],
  ["((", "))", "ellipse"],
  ["([", "])", "pill"],
  ["[(", ")]", "cylinder"],
  ["[[", "]]", "square"],
  ["{{", "}}", "hexagon"],
  ["[/", "/]", "parallelogram"],
  ["[\\", "\\]", "parallelogram"],
  ["[/", "\\]", "trapezoid"],
  ["[\\", "/]", "trapezoid"],
  ["(", ")", "rectangle"],
  ["[", "]", "square"],
  ["{", "}", "diamond"],
  [">", "]", "square"],
]

/** The names of `id@{ shape: … }`, for the shapes this has. */
const SHAPE_NAMES: Record<string, string> = {
  rect: "square",
  proc: "square",
  process: "square",
  rectangle: "square",
  rounded: "rectangle",
  event: "rectangle",
  stadium: "pill",
  pill: "pill",
  terminal: "pill",
  diam: "diamond",
  decision: "diamond",
  diamond: "diamond",
  question: "diamond",
  hex: "hexagon",
  hexagon: "hexagon",
  prepare: "hexagon",
  cyl: "cylinder",
  cylinder: "cylinder",
  database: "cylinder",
  db: "cylinder",
  circle: "ellipse",
  circ: "ellipse",
  "dbl-circ": "ellipse",
  "lean-r": "parallelogram",
  "lean-right": "parallelogram",
  "in-out": "parallelogram",
  "lean-l": "parallelogram",
  "lean-left": "parallelogram",
  "out-in": "parallelogram",
  "trap-b": "trapezoid",
  "trap-t": "trapezoid",
  trapezoid: "trapezoid",
  "inv-trapezoid": "trapezoid",
  tri: "triangle",
  triangle: "triangle",
  extract: "triangle",
  doc: "document",
  document: "document",
  brace: "bracket",
  comment: "bracket",
  cloud: "cloud",
  text: "text",
}

const ID = /^[\p{L}\p{N}_](?:[\p{L}\p{N}_.]|-(?![-.>]))*/u

type Link = {
  marks: { start: CanvasEdgeMarker; end: CanvasEdgeMarker }
  line: NonNullable<CanvasEdge["line"]>
  label: string
  isHidden: boolean
}

const HEADS: Record<string, CanvasEdgeMarker> = {
  ">": "arrow",
  "<": "arrow",
  o: "circle",
  x: "bar",
}

/** `-->`, `-.->`, `==>`, `<-->`, `--o` and the rest, with any `|label|`. */
const LINK =
  /^([<ox](?=[-=]))?(-{2,}|-\.+-|={2,}|~{3,})([>ox])?\s*(?:\|([^|]*)\|)?/
/** `-- label -->`: a link that opens, its words, and the link that closes it. */
const WORDED =
  /^([<ox](?=[-=]))?(--|-\.|==)\s+(.+?)\s*(-{2,}|\.+-|={2,})([>ox])?/

function toLink(
  start: string | undefined,
  body: string,
  end: string | undefined,
  label = ""
): Link {
  const dash = body.includes(".") ? "dashed" : "solid"
  return {
    marks: {
      start: HEADS[start ?? ""] ?? "none",
      end: HEADS[end ?? ""] ?? "none",
    },
    line: {
      ...(dash === "dashed" ? { dash } : {}),
      ...(body.includes("=") ? { width: "thick" as const } : {}),
    },
    label: readLabel(label),
    isHidden: body.startsWith("~"),
  }
}

type FlowNode = { shape?: string; text?: string; parentId?: string }

/** Reads one statement from the left, or stops where it stops making sense. */
function createReader(text: string) {
  let rest = text.trim()
  const take = (length: number) => {
    const taken = rest.slice(0, length)
    rest = rest.slice(length).trimStart()
    return taken
  }
  return {
    isDone: () => rest === "",
    takeMark: (mark: string) => {
      if (!rest.startsWith(mark)) return false
      take(mark.length)
      return true
    },
    takeLink: (): Link | null => {
      const plain = LINK.exec(rest)
      // `-- words -->` begins like a plain line, and only what follows tells.
      const worded = WORDED.exec(rest)
      if (
        worded?.[2] &&
        worded[3] &&
        worded[4] &&
        !/^[-=.]/.test(worded[3]) &&
        !(
          plain &&
          (plain[3] || plain[4] !== undefined || plain[2]?.length !== 2)
        )
      ) {
        take(worded[0].length)
        const body = worded[2] === "-." ? "-.-" : worded[2]
        return toLink(worded[1], body, worded[5], worded[3])
      }
      if (!plain?.[2]) return null
      take(plain[0].length)
      return toLink(plain[1], plain[2], plain[3], plain[4])
    },
    takeNode: (): ({ id: string } & FlowNode) | null => {
      const id = ID.exec(rest)?.[0]
      if (!id) return null
      rest = rest.slice(id.length)
      let node: { id: string } & FlowNode = { id }
      const settings = /^@\{([^}]*)\}/.exec(rest)
      if (settings) {
        rest = rest.slice(settings[0].length)
        const read = (name: string) =>
          new RegExp(`\\b${name}\\s*:\\s*("[^"]*"|[^,]+)`)
            .exec(settings[1] ?? "")?.[1]
            ?.trim()
        const shape = read("shape")
        const label = read("label")
        node = {
          id,
          shape: SHAPE_NAMES[shape ?? "rect"] ?? "square",
          ...(label ? { text: readLabel(label) } : {}),
        }
      }
      for (const [open, close, shape] of BRACKETS) {
        if (!rest.startsWith(open)) continue
        const quoted = new RegExp(
          `^${escapeRegExp(open)}\\s*("(?:[^"])*")\\s*${escapeRegExp(close)}`
        ).exec(rest)
        const end = rest.indexOf(close, open.length)
        if (!quoted && end < 0) continue
        const inside = quoted?.[1] ?? rest.slice(open.length, end)
        // `[/words\]` and `[/words/]` begin alike, and a bracket in the words
        // means this found the end of another node's.
        if (!quoted && /[[\](){}]/.test(inside)) continue
        node = { id, shape, text: readLabel(inside) }
        rest = rest.slice(quoted?.[0].length ?? end + close.length)
        break
      }
      rest = rest.replace(/^:::[\w-]+/, "").trimStart()
      return node
    },
  }
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/** Statements that only colour a drawing, which the canvas does its own way. */
const LOOKS = /^(?:classDef|class|style|linkStyle|accTitle|accDescr)\b/

function readFlowchart(lines: readonly Line[], notes: CanvasFormatNote[]) {
  const nodes = new Map<string, FlowNode>()
  const groups = new Map<string, { title: string; parentId?: string }>()
  const edges: (Link & { source: string; target: string })[] = []
  const open: string[] = []
  const first = lines[0]?.text ?? ""
  let direction = DIRECTIONS[/^\w+\s+(\w+)/.exec(first)?.[1] ?? "TB"] ?? "down"

  const add = ({ id, ...found }: { id: string } & FlowNode) => {
    const known = nodes.get(id)
    const parentId = open[open.length - 1]
    if (groups.has(id)) return
    nodes.set(id, {
      ...known,
      ...found,
      ...(known?.parentId || !parentId ? {} : { parentId }),
    })
  }

  for (const { text, number } of lines.slice(1)) {
    const note = (message: string) => notes.push({ line: number, message })
    const group = /^subgraph(?:\s+(.*))?$/.exec(text)
    if (group) {
      const words = group[1]?.trim() ?? ""
      const named = /^([^\s["]+)\s*\[(.*)\]$/.exec(words)
      const id = named?.[1] ?? (readLabel(words) || `subgraph-${number}`)
      const title = readLabel(named?.[2] ?? words)
      const parentId = open[open.length - 1]
      groups.set(id, { title, ...(parentId ? { parentId } : {}) })
      nodes.delete(id)
      open.push(id)
      continue
    }
    if (text === "end") {
      if (open.length === 0) note('This "end" closes nothing.')
      open.pop()
      continue
    }
    const turn = /^direction\s+(\w+)$/.exec(text)
    if (turn) {
      const next = DIRECTIONS[turn[1] ?? ""]
      if (next && open.length === 0) direction = next
      else note("A direction inside a subgraph is left out.")
      continue
    }
    if (LOOKS.test(text)) {
      note("Styles are left out: colours come from the theme.")
      continue
    }
    if (/^(?:click|href)\b/.test(text)) {
      note("Links on a node are left out.")
      continue
    }

    const reader = createReader(text)
    const readGroup = () => {
      const found: string[] = []
      do {
        const node = reader.takeNode()
        if (!node) return null
        found.push(node.id)
        read.push(node)
      } while (reader.takeMark("&"))
      return found
    }
    const read: ({ id: string } & FlowNode)[] = []
    const made: typeof edges = []
    let from = readGroup()
    let isRead = from !== null
    while (isRead && from && !reader.isDone()) {
      const link = reader.takeLink()
      const to = link ? readGroup() : null
      if (!link || !to) {
        isRead = false
        break
      }
      for (const source of from)
        for (const target of to) made.push({ ...link, source, target })
      from = to
    }
    if (!isRead) {
      note(`This line couldn't be read: ${text}`)
      continue
    }
    for (const node of read) add(node)
    edges.push(...made)
  }
  return { nodes, groups, edges, direction }
}

// MARK: Entity diagrams

const LEFT_ENDS: Record<string, CanvasEdgeMarker> = {
  "||": "one",
  "|o": "zero-or-one",
  "}|": "many",
  "}o": "zero-or-many",
}
const RIGHT_ENDS: Record<string, CanvasEdgeMarker> = {
  "||": "one",
  "o|": "zero-or-one",
  "|{": "many",
  "o{": "zero-or-many",
}

const ENTITY = String.raw`("[^"]+"|[\p{L}\p{N}_-]+)(?:\s*\[([^\]]+)\])?`
const RELATION = new RegExp(
  String.raw`^${ENTITY}\s*(\|\||\|o|\}\||\}o)(--|\.\.)(\|\||o\||\|\{|o\{)\s*${ENTITY}\s*(?::\s*(.+))?$`,
  "u"
)
const ENTITY_ALONE = new RegExp(String.raw`^${ENTITY}\s*(\{\s*\}?)?$`, "u")
const FIELD =
  /^([^\s"]+)\s+(\*?[^\s",]+)(?:\s+((?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*))?(?:\s+"[^"]*")?$/

type Row = { id: string; name: string; type: string; key?: string }
type Entity = { title: string; rows: Row[] }

const KEYS: Record<string, string> = {
  PK: "primary",
  FK: "foreign",
  UK: "unique",
}

function readEntities(lines: readonly Line[], notes: CanvasFormatNote[]) {
  const entities = new Map<string, Entity>()
  const relations: {
    source: string
    target: string
    start: CanvasEdgeMarker
    end: CanvasEdgeMarker
    isDashed: boolean
    label: string
  }[] = []
  let current: Entity | null = null
  let isOpen = false

  const add = (name: string, title?: string) => {
    const id = readLabel(name)
    const known = entities.get(id)
    const entity = known ?? { title: id, rows: [] }
    if (title) entity.title = readLabel(title)
    entities.set(id, entity)
    return { id, entity }
  }

  for (const { text, number } of lines.slice(1)) {
    if (isOpen) {
      if (text === "}") {
        isOpen = false
        current = null
        continue
      }
      const field = FIELD.exec(text)
      if (!field || !current) {
        notes.push({
          line: number,
          message: `This line couldn't be read: ${text}`,
        })
        continue
      }
      const [, type = "", name = "", keys = ""] = field
      const key = KEYS[keys.split(",")[0]?.trim() ?? ""]
      current.rows.push({
        id: name,
        name,
        type,
        ...(key ? { key } : {}),
      })
      continue
    }
    const relation = RELATION.exec(text)
    if (relation) {
      const [
        ,
        from = "",
        fromTitle,
        left = "",
        body,
        right = "",
        to = "",
        toTitle,
        label = "",
      ] = relation
      relations.push({
        source: add(from, fromTitle).id,
        target: add(to, toTitle).id,
        start: LEFT_ENDS[left] ?? "one",
        end: RIGHT_ENDS[right] ?? "one",
        isDashed: body === "..",
        label: readLabel(label),
      })
      continue
    }
    const alone = ENTITY_ALONE.exec(text)
    if (alone?.[1]) {
      const { entity } = add(alone[1], alone[2])
      isOpen = alone[3] === "{"
      current = isOpen ? entity : null
      continue
    }
    notes.push({
      line: number,
      message: LOOKS.test(text)
        ? "Styles are left out: colours come from the theme."
        : `This line couldn't be read: ${text}`,
    })
  }
  return { entities, relations }
}

/** The row a relation belongs to: the key on its one side, what names it on the other. */
function findRow(entity: Entity, other: Entity, marker: CanvasEdgeMarker) {
  const isOne = marker === "one" || marker === "zero-or-one"
  const primary = entity.rows.find(({ key }) => key === "primary")
  const name = other.title.toLowerCase().replace(/s$/, "")
  const foreign = entity.rows.filter(({ key }) => key === "foreign")
  const own =
    foreign.find((row) => row.name.toLowerCase().includes(name)) ?? foreign[0]
  return (isOne ? (primary ?? own) : (own ?? primary)) ?? entity.rows[0]
}

// MARK: Onto a canvas

const GROUP_ROOM = { top: 40, side: 24 }

/** Lays out what each group holds, then the groups among the rest. */
function arrange(
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  { kit }: CanvasFormatReader,
  options: {
    direction: CanvasLayoutDirection
    nodeGap: number
    rankGap: number
  }
): CanvasNode[] {
  const sized = new Map(
    nodes.map((node) => [
      node.id,
      {
        ...node,
        measured: getExpectedSize(
          node,
          kit.nodes.get(node.type ?? "default"),
          undefined,
          kit.look?.font
        ),
      },
    ])
  )
  const getDepth = (node: CanvasNode): number => {
    const parent = node.parentId ? sized.get(node.parentId) : undefined
    return parent ? getDepth(parent) + 1 : 0
  }
  const inside = (parentId: string | undefined) =>
    [...sized.values()].filter((node) => node.parentId === parentId)
  const getTop = (id: string, parentId: string | undefined): string | null => {
    const node = sized.get(id)
    if (!node) return null
    if (node.parentId === parentId) return id
    return node.parentId ? getTop(node.parentId, parentId) : null
  }
  const layOut = (parentId: string | undefined) => {
    const own = inside(parentId)
    const free = own.map(({ parentId: _parent, ...node }): CanvasNode => node)
    const lines = edges.flatMap((edge) => {
      const source = getTop(edge.source, parentId)
      const target = getTop(edge.target, parentId)
      return source && target && source !== target
        ? [{ ...edge, source, target }]
        : []
    })
    const placed = applyCanvasNodeChanges(
      free,
      getLayoutChanges(free, lines, layoutWithDagre, options)
    )
    const bounds = getNodesBounds(placed)
    for (const { id, position } of placed) {
      const node = sized.get(id)
      if (!node || !bounds) continue
      const start = parentId
        ? { x: GROUP_ROOM.side, y: GROUP_ROOM.top }
        : { x: 0, y: 0 }
      sized.set(id, {
        ...node,
        position: {
          x: Math.round(position.x - bounds.x + start.x),
          y: Math.round(position.y - bounds.y + start.y),
        },
      })
    }
    const group = parentId ? sized.get(parentId) : undefined
    if (!group || !bounds) return
    const size = {
      width: Math.round(bounds.width + 2 * GROUP_ROOM.side),
      height: Math.round(bounds.height + GROUP_ROOM.top + GROUP_ROOM.side),
    }
    sized.set(group.id, { ...group, ...size, measured: size })
  }
  const groups = nodes
    .filter((node) => nodes.some(({ parentId }) => parentId === node.id))
    .sort((a, b) => getDepth(b) - getDepth(a))
  for (const { id } of groups) layOut(id)
  layOut(undefined)
  // The size was a guess to lay out with; the canvas measures its own.
  return nodes.flatMap(({ id }) => {
    const { measured: _measured, ...node } = sized.get(id) ?? {}
    return "id" in node ? [node as CanvasNode] : []
  })
}

function readMermaid(
  text: string,
  reader: CanvasFormatReader
): CanvasFormatReading | null {
  const lines = getLines(text)
  const first = lines?.[0]
  if (!lines || !first || !HEADER.test(first.text)) return null
  const { kit } = reader
  const notes: CanvasFormatNote[] = []
  const has = (type: string) => kit.nodes.has(type)

  if (first.text.startsWith("erDiagram")) {
    const { entities, relations } = readEntities(lines, notes)
    const hasTables = has("table")
    if (!hasTables && entities.size > 0)
      notes.push({
        message: "This canvas has no tables, so fields are left out.",
      })
    const nodes = [...entities].map(([id, { title, rows }]): CanvasNode => ({
      id,
      ...(hasTables ? { type: "table" } : {}),
      position: { x: 0, y: 0 },
      data: hasTables ? { title, rows } : { title },
    }))
    const edges = relations.map((relation, index): CanvasEdge => {
      const source = entities.get(relation.source)
      const target = entities.get(relation.target)
      const from = source && target && findRow(source, target, relation.start)
      const to = source && target && findRow(target, source, relation.end)
      return {
        id: `relation-${index + 1}`,
        source: relation.source,
        target: relation.target,
        type: kit.edges.has("relation") ? "relation" : "orthogonal",
        ...(hasTables && from && to
          ? { sourceHandle: from.id, targetHandle: to.id }
          : {}),
        markers: { start: relation.start, end: relation.end },
        ...(relation.isDashed ? { line: { dash: "dashed" } } : {}),
        ...(relation.label ? { label: relation.label } : {}),
      }
    })
    return {
      nodes: arrange(
        hasTables ? nodes.map((node) => sizeTable(node)) : nodes,
        edges,
        reader,
        { direction: "right", nodeGap: 48, rankGap: 96 }
      ).map(({ width: _width, height: _height, ...node }) => node),
      edges,
      notes,
    }
  }

  const flow = readFlowchart(lines, notes)
  const nodes: CanvasNode[] = [...flow.groups].map(([id, group]) => ({
    id,
    type: "group",
    position: { x: 0, y: 0 },
    data: { label: group.title },
    ...(group.parentId ? { parentId: group.parentId } : {}),
  }))
  const missing = new Set<string>()
  for (const [
    id,
    { shape = "square", text: words = id, parentId },
  ] of flow.nodes) {
    const type = [shape, "rectangle"].find(has)
    if (!type) missing.add(shape)
    nodes.push({
      id,
      ...(type ? { type } : {}),
      position: { x: 0, y: 0 },
      data: type ? { text: words } : { title: words },
      ...(parentId ? { parentId } : {}),
    })
  }
  if (missing.size > 0)
    notes.push({
      message: "This canvas has no shapes, so each step is a card.",
    })
  const takesLines = (id: string) =>
    !flow.groups.has(id) || kit.nodes.get("group")?.anchors === "outline"
  const edges = flow.edges.flatMap((link, index): CanvasEdge[] => {
    if (link.isHidden) return []
    if (!takesLines(link.source) || !takesLines(link.target)) {
      notes.push({ message: "This canvas can't join a line to a group." })
      return []
    }
    return [
      {
        id: `line-${index + 1}`,
        source: link.source,
        target: link.target,
        type: "orthogonal",
        markers: link.marks,
        ...(Object.keys(link.line).length > 0 ? { line: link.line } : {}),
        ...(link.label ? { label: link.label } : {}),
      },
    ]
  })
  return {
    nodes: arrange(nodes, edges, reader, {
      direction: flow.direction,
      nodeGap: 48,
      rankGap: 72,
    }),
    edges,
    notes,
  }
}

/** A table's size from its rows, to lay out with before it's drawn. */
function sizeTable(node: CanvasNode): CanvasNode {
  const rows = Array.isArray(node.data.rows) ? node.data.rows.length : 0
  return { ...node, width: 216, height: 49 + Math.max(1, rows) * 28 }
}

// MARK: Writing

const SHAPE_BRACKETS: Record<string, [string, string]> = {
  square: ["[", "]"],
  rectangle: ["(", ")"],
  pill: ["([", "])"],
  diamond: ["{", "}"],
  ellipse: ["((", "))"],
  hexagon: ["{{", "}}"],
  cylinder: ["[(", ")]"],
  parallelogram: ["[/", "/]"],
  trapezoid: ["[\\", "/]"],
}

const SHAPE_SETTINGS: Record<string, string> = {
  document: "doc",
  triangle: "tri",
  cloud: "cloud",
  bracket: "brace",
  text: "text",
}

function writeLabel(text: string) {
  return `"${text.replace(/"/g, "#quot;").replace(/\n/g, "<br/>")}"`
}

/** Ids Mermaid takes, short and in the order the file lists them. */
function createNames() {
  const names = new Map<string, string>()
  const taken = new Set<string>(["end"])
  return (id: string) => {
    const known = names.get(id)
    if (known) return known
    const base =
      id.replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || "n"
    let name = base
    for (let count = 2; taken.has(name.toLowerCase()); count += 1)
      name = `${base}_${count}`
    taken.add(name.toLowerCase())
    names.set(id, name)
    return name
  }
}

/** Which way most lines run, for the arrow at the top of the file. */
function getDirection({ edges, nodes, getRect }: CanvasFormatSource) {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  let across = 0
  let down = 0
  for (const { source, target } of edges) {
    const from = byId.get(source)
    const to = byId.get(target)
    if (!from || !to) continue
    const a = getRect(from)
    const b = getRect(to)
    across += b.x + b.width / 2 - a.x - a.width / 2
    down += b.y + b.height / 2 - a.y - a.height / 2
  }
  if (Math.abs(across) > Math.abs(down)) return across >= 0 ? "LR" : "RL"
  return down >= 0 ? "TB" : "BT"
}

const ARROWS: Partial<Record<CanvasEdgeMarker, [string, string]>> = {
  circle: ["o", "o"],
  bar: ["x", "x"],
  none: ["", ""],
}

function writeLink(edge: CanvasEdge) {
  const start = edge.markers?.start ?? "none"
  const end = edge.markers?.end ?? edge.marker ?? "none"
  const [left] = ARROWS[start] ?? ["<"]
  const [, right] = ARROWS[end] ?? ["", ">"]
  const isDashed = edge.line?.dash === "dashed" || edge.line?.dash === "dotted"
  const body = isDashed
    ? "-.-"
    : edge.line?.width === "thick"
      ? right
        ? "=="
        : "==="
      : right
        ? "--"
        : "---"
  const label = edge.labels?.middle ?? edge.label
  return `${left}${body}${right}${label ? `|${writeLabel(label)}|` : ""}`
}

function writeFlowchart(source: CanvasFormatSource): {
  content: string
  notes: CanvasFormatNote[]
} {
  const { kit, nodes, edges, getName } = source
  const notes: CanvasFormatNote[] = []
  const shown = getReadingOrder(nodes.filter(({ hidden }) => !hidden))
  const ids = new Set(shown.map(({ id }) => id))
  const nameOf = createNames()
  const isHolding = (node: CanvasNode) =>
    Boolean(kit.nodes.get(node.type ?? "default")?.container)
  const lines = [`flowchart ${getDirection(source)}`]

  const write = (node: CanvasNode, indent: string) => {
    const name = nameOf(node.id)
    const type = node.type ?? "default"
    const label = getName(node)
    if (isHolding(node)) {
      lines.push(`${indent}subgraph ${name}[${writeLabel(label)}]`)
      for (const child of shown)
        if (child.parentId === node.id) write(child, `${indent}  `)
      lines.push(`${indent}end`)
      return
    }
    const setting = SHAPE_SETTINGS[type]
    if (setting) {
      lines.push(
        `${indent}${name}@{ shape: ${setting}, label: ${writeLabel(label)} }`
      )
      return
    }
    const [open, close] = SHAPE_BRACKETS[type] ?? ["[", "]"]
    lines.push(`${indent}${name}${open}${writeLabel(label)}${close}`)
  }
  for (const node of shown)
    if (!node.parentId || !ids.has(node.parentId)) write(node, "  ")

  for (const edge of edges) {
    if (edge.hidden || !ids.has(edge.source) || !ids.has(edge.target)) continue
    lines.push(
      `  ${nameOf(edge.source)} ${writeLink(edge)} ${nameOf(edge.target)}`
    )
  }
  if (shown.some((node) => node.color) || edges.some(({ line }) => line?.color))
    notes.push({ message: "Colours and places are left out." })
  return { content: `${lines.join("\n")}\n`, notes }
}

const LEFT_FEET: Partial<Record<CanvasEdgeMarker, string>> = {
  "zero-or-one": "|o",
  many: "}|",
  "zero-or-many": "}o",
}
const RIGHT_FEET: Partial<Record<CanvasEdgeMarker, string>> = {
  "zero-or-one": "o|",
  many: "|{",
  "zero-or-many": "o{",
}
const KEY_NAMES: Record<string, string> = {
  primary: "PK",
  foreign: "FK",
  unique: "UK",
}

function getTableRows(data: CanvasData) {
  if (!Array.isArray(data.rows)) return []
  return data.rows.flatMap((row: unknown) => {
    if (typeof row !== "object" || row === null) return []
    const read = (key: string) => {
      const value: unknown = Reflect.get(row, key)
      return typeof value === "string" ? value : ""
    }
    return [{ name: read("name"), type: read("type"), key: read("key") }]
  })
}

/** A word a field's name or type can be: Mermaid allows no spaces in either. */
function toWord(text: string, fallback: string) {
  return text.trim().replace(/[^\p{L}\p{N}_()[\]-]+/gu, "_") || fallback
}

function writeEntities({ nodes, edges, getName }: CanvasFormatSource) {
  const notes: CanvasFormatNote[] = []
  const nameOf = createNames()
  const tables = getReadingOrder(
    nodes.filter(({ hidden, type }) => !hidden && type === "table")
  )
  const ids = new Set(tables.map(({ id }) => id))
  for (const node of nodes)
    if (!node.hidden && !ids.has(node.id))
      notes.push({
        id: node.id,
        message: `${getName(node)} is left out: an entity diagram holds only tables.`,
      })
  const lines = ["erDiagram"]
  for (const table of tables) {
    const label = getName(table)
    const name = nameOf(table.id)
    const rows = getTableRows(table.data)
    lines.push(`  ${name}${label === name ? "" : `[${writeLabel(label)}]`} {`)
    for (const row of rows) {
      const key = KEY_NAMES[row.key]
      lines.push(
        `    ${toWord(row.type, "text")} ${toWord(row.name, "field")}${key ? ` ${key}` : ""}`
      )
    }
    lines.push("  }")
  }
  for (const edge of edges) {
    if (edge.hidden || !ids.has(edge.source) || !ids.has(edge.target)) continue
    const start = LEFT_FEET[edge.markers?.start ?? "none"] ?? "||"
    const end = RIGHT_FEET[edge.markers?.end ?? "none"] ?? "||"
    const body = edge.line?.dash === "dashed" ? ".." : "--"
    const label = edge.labels?.middle ?? edge.label ?? ""
    lines.push(
      `  ${nameOf(edge.source)} ${start}${body}${end} ${nameOf(edge.target)} : ${writeLabel(label)}`
    )
  }
  return { content: `${lines.join("\n")}\n`, notes }
}

/** One kind of diagram to a file: whichever most of the canvas is. */
function writeMermaid(source: CanvasFormatSource) {
  const shown = source.nodes.filter(({ hidden }) => !hidden)
  const tables = shown.filter(({ type }) => type === "table").length
  return tables > 0 && tables * 2 >= shown.length
    ? writeEntities(source)
    : writeFlowchart(source)
}

const MERMAID: CanvasFormat = {
  id: "mermaid",
  label: "Mermaid",
  description: "Text for READMEs and docs",
  extension: "mmd",
  mimeType: "text/vnd.mermaid",
  read: readMermaid,
  write: writeMermaid,
}

export { MERMAID }
