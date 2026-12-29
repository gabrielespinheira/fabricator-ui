// A tool's result as the parts it's made of: MCP's content blocks, and the
// shape its structured data draws in (a table, labelled rows, or a tree).
// Pure, shared by React web and React Native.

type ToolContentBlock =
  | { type: "text"; text: string }
  | { type: "image" | "audio"; url: string; mediaType?: string; alt?: string }
  /** A file the server points at, or hands over with its text. */
  | { type: "resource"; uri: string; title?: string; text?: string }

const asRecord = (value: unknown) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
const asString = (value: unknown) =>
  typeof value === "string" ? value : undefined

function toBlock(value: unknown): ToolContentBlock | undefined {
  const block = asRecord(value)
  if (!block) return undefined
  switch (block.type) {
    case "text": {
      const text = asString(block.text)
      return text === undefined ? undefined : { type: "text", text }
    }
    case "image":
    case "audio": {
      // MCP and ACP send the bytes; Claude's own blocks wrap them in `source`.
      const source = asRecord(block.source)
      const mediaType =
        asString(block.mimeType) ??
        asString(source?.media_type) ??
        (block.type === "image" ? "image/png" : "audio/wav")
      const data = asString(block.data) ?? asString(source?.data)
      const url =
        (data ? `data:${mediaType};base64,${data}` : undefined) ??
        asString(source?.url) ??
        asString(block.uri)
      return url ? { type: block.type, url, mediaType } : undefined
    }
    case "resource_link": {
      const uri = asString(block.uri)
      const title = asString(block.title) ?? asString(block.name)
      return uri
        ? { type: "resource", uri, ...(title ? { title } : {}) }
        : undefined
    }
    case "resource": {
      const resource = asRecord(block.resource)
      const uri = asString(resource?.uri)
      if (!uri) return undefined
      const mediaType = asString(resource?.mimeType)
      const blob = asString(resource?.blob)
      if (blob && mediaType && /^(image|audio)\//.test(mediaType)) {
        return {
          type: mediaType.startsWith("image/") ? "image" : "audio",
          url: `data:${mediaType};base64,${blob}`,
          mediaType,
          alt: uri,
        }
      }
      const text = asString(resource?.text)
      return { type: "resource", uri, ...(text !== undefined ? { text } : {}) }
    }
    default:
      return undefined
  }
}

/**
 * Content blocks from MCP, ACP or Claude, in one shape. Nothing when they are
 * only text: the call's `output` already says it.
 */
function toToolContent(content: unknown): ToolContentBlock[] | undefined {
  if (!Array.isArray(content)) return undefined
  const blocks = content.flatMap((entry) => toBlock(entry) ?? [])
  return blocks.some((block) => block.type !== "text") ? blocks : undefined
}

/** The JSON a text is, when it's an object or a list. */
function parseJson(text: string): unknown {
  const start = text.trimStart()[0]
  if (start !== "{" && start !== "[") return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/**
 * What a call's result draws as: its data, then its blocks. A server sends
 * structured data again as JSON text, for clients that read only text, so
 * that copy is left out.
 */
function getToolResult({
  output,
  content,
  data,
}: {
  output?: unknown
  content?: readonly ToolContentBlock[]
  data?: unknown
}): { data?: unknown; blocks: readonly ToolContentBlock[] } | undefined {
  if (data === undefined && !content?.length) return undefined
  const said: readonly ToolContentBlock[] =
    content ??
    (typeof output === "string" && output
      ? [{ type: "text", text: output }]
      : [])
  if (data === undefined) return { blocks: said }
  return {
    data,
    blocks: said.filter(
      (block) => block.type !== "text" || parseJson(block.text) === undefined
    ),
  }
}

/** A terminal's output as text: agents send it whole, or as its streams. */
function getTerminalText(output: unknown) {
  if (typeof output === "string") return output
  const record = asRecord(output)
  if (!record) return undefined
  const streams = [record.stdout, record.stderr].filter(
    (stream): stream is string => typeof stream === "string"
  )
  if (streams.length > 0) return streams.filter(Boolean).join("\n")
  return asString(record.output)
}

/** The code a command exited with, from a result that names it. */
function getExitCode(output: unknown) {
  const record = asRecord(output)
  const code = record?.exitCode ?? record?.exit_code
  return typeof code === "number" ? code : undefined
}

type ToolDataRow = { key: string; label: string; value: string }

type ToolDataShape =
  /** A list of like objects. */
  | {
      type: "table"
      columns: { key: string; label: string; isNumeric: boolean }[]
      rows: string[][]
      /** Rows left out past the limit. */
      hidden: number
    }
  /** One flat object. */
  | { type: "rows"; rows: ToolDataRow[] }
  /** Anything deeper. */
  | { type: "tree" }

const MAX_COLUMNS = 6
const MAX_ROWS = 100

const isScalar = (value: unknown) => value === null || typeof value !== "object"

function formatScalar(value: unknown) {
  if (value === null || value === undefined) return "–"
  if (typeof value === "boolean") return value ? "Yes" : "No"
  return String(value as string | number | bigint)
}

/** `created_at` and `createdAt` read "Created at". */
function getDataLabel(key: string) {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key
}

function getTable(list: readonly unknown[]): ToolDataShape {
  const records = list.map(asRecord)
  const keys: string[] = []
  for (const record of records) {
    if (!record || !Object.values(record).every(isScalar)) {
      return { type: "tree" }
    }
    for (const key of Object.keys(record)) {
      if (!keys.includes(key)) keys.push(key)
    }
  }
  if (keys.length === 0 || keys.length > MAX_COLUMNS) return { type: "tree" }
  return {
    type: "table",
    columns: keys.map((key) => ({
      key,
      label: getDataLabel(key),
      isNumeric: records.every(
        (record) => record?.[key] == null || typeof record[key] === "number"
      ),
    })),
    rows: records
      .slice(0, MAX_ROWS)
      .map((record) => keys.map((key) => formatScalar(record?.[key]))),
    hidden: Math.max(0, records.length - MAX_ROWS),
  }
}

/**
 * How data draws. A wrapper around one list (`{ issues: [...] }`), which MCP
 * asks for since structured content must be an object, draws as the list.
 */
function getToolDataShape(data: unknown): ToolDataShape {
  if (Array.isArray(data)) {
    return data.length > 0 ? getTable(data) : { type: "tree" }
  }
  const record = asRecord(data)
  if (!record) return { type: "tree" }
  const entries = Object.entries(record)
  if (entries.length === 0) return { type: "tree" }
  if (entries.length === 1) {
    const [, only] = entries[0]!
    if (Array.isArray(only) && only.length > 0) return getTable(only)
  }
  if (!entries.every(([, value]) => isScalar(value))) return { type: "tree" }
  return {
    type: "rows",
    rows: entries.map(([key, value]) => ({
      key,
      label: getDataLabel(key),
      value: formatScalar(value),
    })),
  }
}

type ToolDataNode = {
  key?: string
  /** What a closed branch or a leaf says: `3 items`, `"open"`, `42`. */
  preview: string
  kind: "string" | "number" | "boolean" | "null" | "list" | "object"
  children?: () => ToolDataNode[]
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

/** A value as a tree's node; its children are read only once it opens. */
function getToolDataNode(value: unknown, key?: string): ToolDataNode {
  const name = key === undefined ? {} : { key }
  if (Array.isArray(value)) {
    return {
      ...name,
      kind: "list",
      preview: plural(value.length, "item", "items"),
      ...(value.length > 0
        ? {
            children: () =>
              value.map((entry, index) => getToolDataNode(entry, `${index}`)),
          }
        : {}),
    }
  }
  const record = asRecord(value)
  if (record) {
    const keys = Object.keys(record)
    return {
      ...name,
      kind: "object",
      preview: plural(keys.length, "field", "fields"),
      ...(keys.length > 0
        ? {
            children: () =>
              keys.map((child) => getToolDataNode(record[child], child)),
          }
        : {}),
    }
  }
  if (value === null || value === undefined) {
    return { ...name, kind: "null", preview: "null" }
  }
  if (typeof value === "string") {
    return { ...name, kind: "string", preview: JSON.stringify(value) }
  }
  return {
    ...name,
    kind: typeof value === "boolean" ? "boolean" : "number",
    preview: String(value as string | number | bigint | boolean),
  }
}

export {
  getDataLabel,
  getExitCode,
  getTerminalText,
  getToolDataNode,
  getToolDataShape,
  getToolResult,
  toToolContent,
  type ToolContentBlock,
  type ToolDataNode,
  type ToolDataRow,
  type ToolDataShape,
}
