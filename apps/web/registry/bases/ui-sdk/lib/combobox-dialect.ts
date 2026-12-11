// Base UI's item model on UI SDK's Combobox (contract 1), as pure functions.
//
// Base UI takes the items themselves, or groups of them (`{ value, items }`),
// and reports the picked item. UI SDK takes list data: `{ value, label }`
// entries and `{ type: "group" }` groups. Each entry here keeps the item as its
// value, so UI SDK reports the item Base UI would, and a render function gets
// the item back. Labels and keys follow Base UI's defaults.
import type { ListData, ListGroup, ListItem } from "@ui-sdk/react/combobox"

/** A group of items in Base UI's shape: any fields, and its items. */
type ItemGroup<Item> = { [key: string]: unknown; items: readonly Item[] }

type ListEntry = ListData<unknown>[number]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function serializeValue(value: unknown): string {
  if (value == null) return ""
  if (typeof value === "string") return value
  if (typeof value === "bigint") return value.toString()
  return JSON.stringify(value) ?? String(value)
}

function toText(value: unknown): string {
  if (typeof value === "number" || typeof value === "boolean") {
    return value.toString()
  }
  return serializeValue(value)
}

/** What an item reads as: its `label`, its `value`, or the item itself. */
function toItemLabel<Item>(
  item: Item,
  itemToStringLabel?: (item: Item) => string
): string {
  if (itemToStringLabel && item != null) return itemToStringLabel(item)
  if (isRecord(item)) {
    if (item.label != null) return toText(item.label)
    if ("value" in item) return toText(item.value)
  }
  return serializeValue(item)
}

/** The key an item submits and compares by: a labelled item's `value`. */
function toItemValue<Item>(
  item: Item,
  itemToStringValue?: (item: Item) => string
): string {
  if (itemToStringValue && item != null) return itemToStringValue(item)
  if (isRecord(item) && "value" in item && "label" in item) {
    return serializeValue(item.value)
  }
  return serializeValue(item)
}

function isItemGroup(entry: unknown): entry is ItemGroup<unknown> {
  return isRecord(entry) && Array.isArray(entry.items)
}

/** Whether Base UI reads `items` as groups: its first entry has an items array. */
function isGroupedItems<Item>(
  items: readonly Item[] | readonly ItemGroup<Item>[]
): items is readonly ItemGroup<Item>[] {
  return isItemGroup(items[0])
}

function toListItem<Item>(
  item: Item,
  toLabel: (item: Item) => string
): ListItem<Item> {
  return { value: item, label: toLabel(item) }
}

/** Base UI's `items` as UI SDK list data. A group keeps its source. */
function toListData<Item>(
  items: readonly Item[] | readonly ItemGroup<Item>[],
  toLabel: (item: Item) => string
): ListData<Item> {
  if (!isGroupedItems(items)) {
    return items.map((item) => toListItem(item, toLabel))
  }
  return items.map((group): ListGroup<Item> & { source: ItemGroup<Item> } => ({
    type: "group",
    label: toText(group.label ?? group.value),
    items: group.items.map((item) => toListItem(item, toLabel)),
    source: group,
  }))
}

/**
 * The item behind one entry of UI SDK's filtered list: the item, or its group
 * in Base UI's shape with the items that still match.
 */
function fromListEntry(entry: ListEntry): unknown {
  if (typeof entry === "string") return entry
  if (!("type" in entry)) return entry.value
  if (entry.type === "separator") return undefined
  const items = entry.items.map((child) =>
    typeof child === "string" ? child : child.value
  )
  const source = "source" in entry ? entry.source : undefined
  return isRecord(source) ? { ...source, items } : { value: entry.label, items }
}

export {
  fromListEntry,
  isGroupedItems,
  isItemGroup,
  toItemLabel,
  toItemValue,
  toListData,
  type ItemGroup,
}
