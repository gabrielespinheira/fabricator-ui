// A property as a column of a Data Table: what it sorts, filters, searches,
// groups and totals by. The web and React Native draw its cells their own way.
import { type DataTableColumnMeta } from "./data-table-features"
import { type DataTableOption } from "./data-table-model"
import {
  getPropertyTableType,
  isMoneyProperty,
  isMultiProperty,
  toComparable,
} from "./property-model"
import {
  getPropertyType,
  type PropertyDefinition,
  type PropertyTypeMap,
  readNumberSetting,
  readTextSetting,
  resolveProperty,
} from "./property-types"

/** How the columns made from properties read and save their values. */
export type PropertyColumnsOptions<TData> = {
  /**
   * A record's value for a property. By default, `record.properties[id]`,
   * where Kanban's cards keep theirs.
   */
  getValue?: (record: TData, propertyId: string) => unknown
  /**
   * Whether cells edit in place: all, or the properties this says yes to.
   * Read-only properties never do. The table needs `onCellChange`.
   */
  editable?: boolean | ((property: PropertyDefinition) => boolean)
  /** The app's own types, from `createPropertyTypes`. */
  types?: PropertyTypeMap
}

function readProperties(record: unknown, propertyId: string): unknown {
  if (typeof record !== "object" || record === null) return undefined
  const properties: unknown =
    "properties" in record ? record.properties : undefined
  return typeof properties === "object" && properties !== null
    ? Reflect.get(properties, propertyId)
    : undefined
}

function toTableOption({
  value,
  label,
  color,
  image,
}: NonNullable<PropertyDefinition["options"]>[number]): DataTableOption {
  return { value, label, color, image }
}

/** Everything about a property's column but how its cells are drawn. */
export function getPropertyColumn<TData>(
  source: PropertyDefinition,
  { getValue = readProperties, editable, types }: PropertyColumnsOptions<TData>
) {
  const property = resolveProperty(source)
  const type = getPropertyTableType(property.type, types)
  const isMoney = isMoneyProperty(property)
  const isReadOnly =
    property.isReadOnly || getPropertyType(property.type, types).isReadOnly
  const isEditable =
    typeof editable === "function" ? editable(source) : (editable ?? false)
  const meta: DataTableColumnMeta = {
    // An amount totals as one.
    type: isMoney && type === "number" ? "currency" : type,
    label: property.name,
    options: property.options?.map(toTableOption),
    format: {
      currency: isMoney
        ? readTextSetting(property, "currency") || undefined
        : undefined,
      fractionDigits: readNumberSetting(property, "decimals"),
    },
    primary: property.type === "title" || undefined,
    align: property.type === "rating" ? "start" : undefined,
    editable: isEditable && !isReadOnly,
    // A record can't be in two groups at once.
    groupable: isMultiProperty(property) ? false : undefined,
  }
  return {
    property,
    /** The value as it's saved; the column itself holds what it compares by. */
    readValue: (record: TData) => getValue(record, property.id),
    column: {
      id: property.id,
      header: property.name,
      accessorFn: (record: TData) =>
        toComparable(property, getValue(record, property.id), types),
      meta,
    },
  }
}

/** Whether a value is what the record already holds. Values are plain data. */
export function isSamePropertyValue(left: unknown, right: unknown) {
  return (
    Object.is(left ?? null, right ?? null) ||
    JSON.stringify(left ?? null) === JSON.stringify(right ?? null)
  )
}
