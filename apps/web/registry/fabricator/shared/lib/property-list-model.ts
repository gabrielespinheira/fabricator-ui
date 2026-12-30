// What happens to a list of properties: one is added, changed, moved, copied
// or deleted. A change says which and where, so an app saves one thing instead
// of comparing two lists, and can apply it to a list of its own.

import { type PropertyLabels } from "./property-labels"
import { type PropertyDefinition } from "./property-types"

type PropertyChangeReason = "add" | "edit" | "reorder" | "duplicate" | "delete"

type PropertyChange = {
  reason: PropertyChangeReason
  /** As it is now; as it last was, once deleted. */
  property: PropertyDefinition
  /** As it was, for `edit`; the one it's a copy of, for `duplicate`. */
  previous?: PropertyDefinition
  /** Its place now; none once deleted. */
  index?: number
  /** Its place before; none for a new one. */
  previousIndex?: number
}

/** A change, with `apply` for a list of the app's own. */
type PropertyChangeEvent = PropertyChange & {
  apply: (properties: readonly PropertyDefinition[]) => PropertyDefinition[]
}

function moveEntry<Entry>(list: readonly Entry[], from: number, to: number) {
  const next = [...list]
  const moved = next.splice(from, 1)
  next.splice(to, 0, ...moved)
  return next
}

/** The list after a change. Applied twice, it changes nothing more. */
function applyPropertyChange(
  properties: readonly PropertyDefinition[],
  { reason, property, index }: PropertyChange
): PropertyDefinition[] {
  const from = properties.findIndex(({ id }) => id === property.id)
  switch (reason) {
    case "delete":
      return properties.filter(({ id }) => id !== property.id)
    case "add":
    case "duplicate": {
      if (from !== -1)
        return properties.map((entry, at) => (at === from ? property : entry))
      const at = index ?? properties.length
      return [...properties.slice(0, at), property, ...properties.slice(at)]
    }
    case "reorder":
      return from === -1 || index === undefined
        ? [...properties]
        : moveEntry(properties, from, index)
    case "edit":
      return properties.map((entry) =>
        entry.id === property.id ? property : entry
      )
  }
}

/** Ids by the one a property was made with, once a save has answered. */
type PropertyIds = ReadonlyMap<string, string>

const NO_PROPERTY_IDS: PropertyIds = new Map()

function renameProperty(
  property: PropertyDefinition,
  ids: PropertyIds
): PropertyDefinition {
  const id = ids.get(property.id)
  return id === undefined ? property : { ...property, id }
}

/** The same list when it names nothing by a first id. */
function renameProperties(
  properties: readonly PropertyDefinition[],
  ids: PropertyIds
): readonly PropertyDefinition[] {
  if (!properties.some(({ id }) => ids.has(id))) return properties
  return properties.map((property) => renameProperty(property, ids))
}

function renamePropertyChange(
  change: PropertyChange,
  ids: PropertyIds
): PropertyChange {
  if (ids.size === 0) return change
  return {
    ...change,
    property: renameProperty(change.property, ids),
    ...(change.previous
      ? { previous: renameProperty(change.previous, ids) }
      : {}),
  }
}

function toChangeEvent(
  change: PropertyChange,
  ids: PropertyIds
): PropertyChangeEvent {
  return {
    ...change,
    apply: (properties) =>
      applyPropertyChange(renameProperties(properties, ids), change),
  }
}

/** A property like another, with an ID of its own and in people's hands. */
function copyProperty(
  property: PropertyDefinition,
  id: string,
  labels: PropertyLabels
): PropertyDefinition {
  return {
    ...property,
    id,
    name: labels.copyOf(property.name),
    isSystem: undefined,
  }
}

/** What to say about a change that landed. */
function describePropertyChange(
  { reason, property, index = 0 }: PropertyChange,
  count: number,
  labels: PropertyLabels
) {
  const { name } = property
  switch (reason) {
    case "add":
      return labels.added(name)
    case "edit":
      return labels.updated(name)
    case "reorder":
      return labels.moved(name, index + 1, count)
    case "duplicate":
      return labels.duplicated(name)
    case "delete":
      return labels.deleted(name)
  }
}

export {
  applyPropertyChange,
  copyProperty,
  describePropertyChange,
  moveEntry,
  NO_PROPERTY_IDS,
  renameProperties,
  renamePropertyChange,
  toChangeEvent,
  type PropertyChange,
  type PropertyChangeEvent,
  type PropertyChangeReason,
  type PropertyIds,
}
