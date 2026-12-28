// What a canvas's kinds look like to an agent: JSON Schemas made from the same
// fields the inspector shows, so a kind is described once.

import {
  type CanvasDescribeData,
  type CanvasField,
  type CanvasJsonSchema,
  type CanvasKitRegistry,
  type CanvasNodeDefinition,
  createKindNode,
  getKindFields,
  getNamedFields,
  getNameField,
} from "./canvas-kit-model"
import { CANVAS_COLORS } from "./canvas-labels"
import { type CanvasData, type CanvasNode } from "./canvas-model"

type Schema = CanvasJsonSchema

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** Without the keys that hold nothing, so the text a model reads stays short. */
function compact(schema: Schema): Schema {
  return Object.fromEntries(
    Object.entries(schema).filter(([, value]) => value !== undefined)
  )
}

function getFieldSchema(field: CanvasField): Schema | null {
  if (field.type === "group" || field.type === "separator") return null
  const description =
    [field.label, field.description].filter(Boolean).join(". ") || undefined
  switch (field.type) {
    case "text":
    case "textarea":
      return { type: "string", description, maxLength: field.maxLength }
    case "number":
    case "slider":
    case "angle":
      return {
        type: "number",
        description: [description, field.unit && `In ${field.unit}`]
          .filter(Boolean)
          .join(". "),
        minimum: field.min,
        maximum: field.max,
      }
    case "select":
    case "segmented":
    case "combobox":
      return {
        type: "string",
        description,
        enum: field.options.map((option) =>
          typeof option === "string" ? option : option.value
        ),
      }
    case "switch":
    case "checkbox":
    case "boolean":
      return { type: "boolean", description }
    case "color":
      return { type: "string", description }
    case "image":
    case "file":
      return {
        type: "string",
        description: [description, "An https address"]
          .filter(Boolean)
          .join(". "),
      }
    case "list":
      return {
        type: "array",
        description,
        items: getFieldsSchema(field.fields),
      }
    case "object":
      return { ...getFieldsSchema(field.fields), description }
    default:
      return null
  }
}

/** Puts a field named `line.width` inside the schema of `line`. */
function setAt(
  properties: Record<string, Schema>,
  [first = "", ...rest]: readonly string[],
  schema: Schema
) {
  if (rest.length === 0) {
    properties[first] = compact(schema)
    return
  }
  const inside = { ...properties[first]?.properties }
  setAt(inside, rest, schema)
  properties[first] = {
    ...properties[first],
    type: "object",
    properties: inside,
  }
}

function getFieldsSchema(fields: readonly CanvasField[]): Schema {
  const properties: Record<string, Schema> = {}
  for (const field of getNamedFields(fields)) {
    const schema = getFieldSchema(field)
    if (schema) setAt(properties, field.name.split("."), schema)
  }
  return { type: "object", properties }
}

/** What a value that has no field looks like, going by what a new one holds. */
function getValueSchema(value: unknown): Schema | null {
  if (typeof value === "string") return { type: "string" }
  if (typeof value === "number") return { type: "number" }
  if (typeof value === "boolean") return { type: "boolean" }
  if (Array.isArray(value)) {
    const items = getValueSchema(value[0])
    return { type: "array", ...(items ? { items } : {}) }
  }
  if (!isRecord(value)) return null
  const properties: Record<string, Schema> = {}
  for (const [key, inside] of Object.entries(value)) {
    const schema = getValueSchema(inside)
    if (schema) properties[key] = schema
  }
  return { type: "object", properties }
}

const describeData: CanvasDescribeData = ({ data = {}, fields = [] }) => ({
  type: "object",
  properties: {
    ...getValueSchema(data)?.properties,
    ...getFieldsSchema(fields).properties,
  },
})

/** What a kind says of its data itself, for what its fields don't show. */
function getOwnSchema({ schema }: CanvasNodeDefinition) {
  return typeof schema === "function" ? schema(describeData) : schema
}

/** What a kind's `data` can hold. */
function getKindSchema(definition: CanvasNodeDefinition): Schema {
  const { data } = createKindNode(definition, "new", { x: 0, y: 0 })
  const named = getNameField({ data } as CanvasNode, definition)
  const { properties } = describeData({
    data,
    fields: getKindFields(definition, data),
  })
  return {
    type: "object",
    properties: {
      ...(named
        ? { [named]: { type: "string", description: "Its name" } }
        : {}),
      ...properties,
      ...getOwnSchema(definition),
    },
  }
}

const TYPES: Record<string, (value: unknown) => boolean> = {
  string: (value) => typeof value === "string",
  number: (value) => typeof value === "number",
  boolean: (value) => typeof value === "boolean",
  array: Array.isArray,
  object: isRecord,
}

/** One of several shapes, told apart by a constant such as their `type`. */
function getBranch(schemas: readonly Schema[], value: unknown) {
  return schemas.find(({ properties = {} }) =>
    Object.entries(properties).every(
      ([name, { const: only }]) =>
        only === undefined || (isRecord(value) && value[name] === only)
    )
  )
}

/** Where a value stops fitting its schema, such as `content.2.type`, or null. */
function getMisfit(
  schema: Schema,
  value: unknown,
  path: string
): string | null {
  const { type, anyOf, properties = {}, required = [], items } = schema
  if (anyOf) {
    const branch = getBranch(anyOf, value)
    if (branch) return getMisfit(branch, value, path)
    return isRecord(value) && "type" in value ? `${path}.type` : path
  }
  if (type && !TYPES[type]?.(value)) return path
  if (schema.enum && !schema.enum.includes(value)) return path
  if (Array.isArray(value) && items)
    return first(value, (item, index) =>
      getMisfit(items, item, `${path}.${index}`)
    )
  if (!isRecord(value)) return null
  const missing = required.find((name) => value[name] === undefined)
  if (missing) return `${path}.${missing}`
  return first(Object.entries(properties), ([name, inside]) =>
    value[name] === undefined
      ? null
      : getMisfit(inside, value[name], `${path}.${name}`)
  )
}

function first<TItem>(
  items: readonly TItem[],
  read: (item: TItem, index: number) => string | null
) {
  for (const [index, item] of items.entries()) {
    const found = read(item, index)
    if (found !== null) return found
  }
  return null
}

/** The same for what a kind describes itself, which no field would check. */
function getDataMisfit(
  definition: CanvasNodeDefinition,
  data: CanvasData
): string | null {
  return first(
    Object.entries(getOwnSchema(definition) ?? {}),
    ([name, schema]) =>
      data[name] === undefined ? null : getMisfit(schema, data[name], name)
  )
}

/** Every kind an agent can add, each with what its data holds. */
function getNodeSchema(kit: CanvasKitRegistry): Schema {
  // One its kit lists another way, such as a wireframe's notes, still counts.
  const listed = new Set(kit.library.map(({ id }) => id))
  const kinds = [...kit.nodes.values()].filter(
    ({ type, label, isListed }) =>
      label && (isListed !== false || listed.has(type))
  )
  return {
    anyOf: kinds.map((definition) => ({
      type: "object",
      description: [definition.label, definition.description]
        .filter(Boolean)
        .join(". "),
      properties: {
        type: { const: definition.type },
        data: getKindSchema(definition),
        ...(definition.isColorable
          ? { color: { type: "string", enum: CANVAS_COLORS } }
          : {}),
      },
      required: ["type"],
    })),
  }
}

/** Plain objects into each other; a list takes the place of the one before. */
function mergeData(before: CanvasData, patch: CanvasData): CanvasData {
  const next = { ...before }
  for (const [key, value] of Object.entries(patch)) {
    const old = next[key]
    next[key] = isRecord(old) && isRecord(value) ? mergeData(old, value) : value
  }
  return next
}

/** The names in `data` its kind knows nothing of, which nothing would show. */
function getUnknownNames(
  definition: CanvasNodeDefinition,
  data: CanvasData
): string[] {
  const { properties = {} } = getKindSchema(definition)
  // Which fields it has can depend on what it holds.
  const { properties: own = {} } = getFieldsSchema(
    getKindFields(definition, data)
  )
  return Object.keys(data).filter(
    (name) => !(name in properties) && !(name in own)
  )
}

export {
  getDataMisfit,
  getKindSchema,
  getNodeSchema,
  getUnknownNames,
  isRecord,
  mergeData,
}
