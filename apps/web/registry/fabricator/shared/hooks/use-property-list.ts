"use client"

// A list of properties and everything people can do to it. The app holds the
// list. A change it answers with a promise shows at once and goes back, with
// Retry, when the promise rejects; a new property follows the server's id.
import * as React from "react"

import { useNotices } from "@/registry/bases/__base__/hooks/use-notices"
import {
  type PropertyCommandApi,
  type PropertyCommands,
  usePropertyCommands,
} from "@/registry/bases/__base__/hooks/use-property-commands"
import { usePropertyTypes } from "@/registry/bases/__base__/hooks/use-property-types"
import { useLabels, useLocale } from "@/registry/bases/__base__/lib/locale"
import {
  type Notice,
  type NoticeHandler,
} from "@/registry/bases/__base__/lib/notice-model"
import {
  PROPERTY_LABELS,
  type PropertyLabels,
} from "@/registry/bases/__base__/lib/property-labels"
import {
  applyPropertyChange,
  copyProperty,
  describePropertyChange,
  NO_PROPERTY_IDS,
  type PropertyChange,
  type PropertyChangeEvent,
  renameProperties,
  renamePropertyChange,
  toChangeEvent,
} from "@/registry/bases/__base__/lib/property-list-model"
import {
  isPropertyShown,
  type PropertyConversionControls,
} from "@/registry/bases/__base__/lib/property-model"
import {
  type PropertyDefinition,
  type PropertyTypeMap,
} from "@/registry/bases/__base__/lib/property-types"
import {
  createDeferred,
  createTemporaryId,
  readSavedIds,
} from "@/registry/bases/__base__/lib/saved-ids"

/** Anything the list tells people: a change saved, or one that failed. */
type PropertyNotice = Notice<PropertyChange>

type UsePropertyListOptions = {
  properties: readonly PropertyDefinition[]
  /** Reads a property's value. Left out, the list is only of definitions. */
  getValue?: (propertyId: string) => unknown
  onValueChange?: (propertyId: string, value: unknown) => void | Promise<void>
  /**
   * The whole list after a change, and what changed. Return a promise to show
   * it while it saves: a rejection puts it back and offers Retry, and
   * `{ ids: { [temporary]: real } }` gives new properties the server's ids.
   */
  onPropertiesChange?: (
    properties: PropertyDefinition[],
    change: PropertyChangeEvent
  ) => unknown
  /** Lets a property's type change, with a preview of what its values become. */
  conversion?: PropertyConversionControls
  /**
   * Whether cards show a property, for "Show on card" in its settings. One it
   * answers undefined for has no such setting.
   */
  isOnCard?: (property: PropertyDefinition) => boolean | undefined
  onCardChange?: (propertyId: string, isOnCard: boolean) => void
  /** The types people can create, in this order. Every one by default. */
  creatableTypes?: readonly string[]
  /** The colors an option can take: palette names or any CSS color. */
  colors?: readonly string[]
  /**
   * Changes what people can do. By id: `false` turns a command off, an object
   * changes part of it, and an id we don't have adds one.
   */
  commands?: PropertyCommands
  /**
   * Every message: saved or failed, with its Retry. Return `false` to show it
   * yourself.
   */
  onNotice?: NoticeHandler<PropertyNotice>
  /** Lists every property, hidden ones included, as a manager does. */
  showsHidden?: boolean
  /** The id a new property has until the app gives it another. */
  createId?: () => string
  /** Other words, over the ones of `LocaleProvider` or the root. */
  labels?: Partial<PropertyLabels>
  /** A BCP 47 tag for dates, times and numbers. */
  locale?: string
}

type OpenSettings = { id: string; panel?: string }

type PropertyListState = {
  /** In order, with the changes still on their way. */
  properties: readonly PropertyDefinition[]
  /** The ones shown. */
  rows: readonly PropertyDefinition[]
  /** How many are hidden, for being empty or by their own setting. */
  hiddenCount: number
  /** Shows them, until the list goes. */
  showHidden: () => void
  getValue: (propertyId: string) => unknown
  /** Saves a value; none when the app takes no changes. */
  setValue?: (propertyId: string, value: unknown) => void | Promise<void>
  /** Whether the properties themselves can change. */
  isEditable: boolean
  types: PropertyTypeMap
  labels: PropertyLabels
  locale: string
  conversion?: PropertyConversionControls
  creatableTypes?: readonly string[]
  colors?: readonly string[]
  isOnCard: (property: PropertyDefinition) => boolean | undefined
  setOnCard?: (property: PropertyDefinition, isOnCard: boolean) => void
  /** Saves a change as it is, without asking a command. */
  change: (change: PropertyChange) => void
  createId: () => string
  /** A copy of a property, not in the list yet. */
  copy: (property: PropertyDefinition) => PropertyDefinition
  /** The first id a property had, so a saved one keeps its element. */
  getPropertyKey: (property: Pick<PropertyDefinition, "id">) => string
  /** Properties with a change on its way. */
  pendingIds: ReadonlySet<string>
  /** What was just moved where, for screen readers. */
  announcement: string
  /** Whose settings are open, and on which panel. */
  settings: OpenSettings | null
  openSettings: (propertyId: string, panel?: string) => void
  closeSettings: () => void
  /** Messages waiting for someone to show them. */
  notices: readonly PropertyNotice[]
  dismissNotice: (id: number) => void
}

type PropertyListController = PropertyListState & PropertyCommandApi

const neverOnCard = () => undefined
const noValue = () => undefined
const createPropertyId = () => createTemporaryId("property")

/** A property waiting for one that never made it to the server. */
class PropertyNotCreatedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "PropertyNotCreatedError"
  }
}

function isPromise(value: unknown): value is Promise<unknown> {
  return value instanceof Promise
}

function usePropertyList(
  options: UsePropertyListOptions
): PropertyListController {
  const {
    getValue = noValue,
    onValueChange,
    onPropertiesChange,
    conversion,
    isOnCard = neverOnCard,
    onCardChange,
    creatableTypes,
    colors,
    showsHidden = false,
    createId = createPropertyId,
  } = options
  const types = usePropertyTypes()
  const locale = useLocale(options.locale)
  const labels = useLabels(PROPERTY_LABELS, options.labels)
  const latest = React.useRef(options)
  React.useLayoutEffect(() => {
    latest.current = options
  })

  // --- Ids ------------------------------------------------------------------

  // A new property shows at once under an id made here. When the save returns
  // the server's, everything that named the first one follows it.
  const [ids, setIds] = React.useState(NO_PROPERTY_IDS)
  const idsRef = React.useRef(ids)
  const creating = React.useRef(new Map<string, Promise<boolean>>())
  const keys = React.useMemo(
    () => new Map([...ids].map(([first, saved]) => [saved, first])),
    [ids]
  )

  // --- Changes --------------------------------------------------------------

  const base = React.useMemo(
    () => renameProperties(options.properties, ids),
    [ids, options.properties]
  )
  const [properties, addPending] = React.useOptimistic(
    base,
    (current: readonly PropertyDefinition[], change: PropertyChange) =>
      applyPropertyChange(current, renamePropertyChange(change, ids))
  )
  // Two changes can come before a render, so the second starts from here.
  const propertiesRef = React.useRef(properties)
  React.useLayoutEffect(() => {
    propertiesRef.current = properties
  }, [properties])
  const [pendingIds, setPendingIds] = React.useState<ReadonlySet<string>>(
    () => new Set()
  )
  const [announcement, setAnnouncement] = React.useState("")
  const [, startTransition] = React.useTransition()
  const { notices, notify, dismissNotice } = useNotices<PropertyNotice>(
    options.onNotice
  )

  /** The app's answer, and the ids it gave. */
  async function settle(saving: unknown, change: PropertyChange) {
    const given = readSavedIds(await saving)
    if (given.length > 0) {
      idsRef.current = new Map([...idsRef.current, ...given])
      setIds(idsRef.current)
    }
    return renamePropertyChange(change, idsRef.current)
  }

  // A change that landed is on screen already, so only the app hears of it.
  function tellDone(change: PropertyChange, count: number) {
    const message = describePropertyChange(change, count, labels)
    if (change.reason === "reorder") setAnnouncement(message)
    latest.current.onNotice?.({ id: 0, status: "done", change, message })
  }

  function send(change: PropertyChange) {
    const { onPropertiesChange: save } = latest.current
    const event = toChangeEvent(change, idsRef.current)
    const next = event.apply(propertiesRef.current)
    propertiesRef.current = next
    return { saving: save?.(next, event), count: next.length }
  }

  function change(source: PropertyChange) {
    const own = renamePropertyChange(source, idsRef.current)
    const { id } = own.property
    const isNew = own.reason === "add" || own.reason === "duplicate"
    const waits = isNew ? undefined : creating.current.get(id)
    // Saved in the same tick, as a plain state setter does it.
    const sent = waits ? undefined : send(own)
    if (sent && !isPromise(sent.saving)) {
      tellDone(own, sent.count)
      return
    }
    const landing = createDeferred()
    if (isNew) creating.current.set(id, landing.promise)
    setPendingIds((current) => new Set(current).add(id))
    startTransition(async () => {
      addPending(own)
      try {
        if (waits && !(await waits))
          throw new PropertyNotCreatedError(labels.changeFailed)
        const { saving, count } =
          sent ?? send(renamePropertyChange(own, idsRef.current))
        const saved = await settle(saving, own)
        landing.resolve(true)
        tellDone(saved, count)
      } catch (failure) {
        propertiesRef.current = renameProperties(
          latest.current.properties,
          idsRef.current
        )
        landing.resolve(false)
        notify({
          status: "failed",
          change: own,
          message:
            failure instanceof Error && failure.message
              ? failure.message
              : labels.changeFailed,
          error: failure,
          action: { label: labels.retry, run: () => change(source) },
        })
      } finally {
        if (creating.current.get(id) === landing.promise)
          creating.current.delete(id)
        setPendingIds((current) => {
          const rest = new Set(current)
          rest.delete(id)
          return rest
        })
      }
    })
  }

  /** A value of a property still being created waits for its id. */
  function setValue(propertyId: string, value: unknown) {
    const save = latest.current.onValueChange
    const waits = creating.current.get(propertyId)
    if (!waits)
      return save?.(idsRef.current.get(propertyId) ?? propertyId, value)
    return waits.then((isCreated) => {
      if (!isCreated) throw new PropertyNotCreatedError(labels.saveFailed)
      return latest.current.onValueChange?.(
        idsRef.current.get(propertyId) ?? propertyId,
        value
      )
    })
  }

  // --- What shows -----------------------------------------------------------

  const [opened, setSettings] = React.useState<OpenSettings | null>(null)
  const settings = opened && { ...opened, id: ids.get(opened.id) ?? opened.id }
  const closeSettings = React.useCallback(() => setSettings(null), [])
  const [isAllShown, setIsAllShown] = React.useState(false)
  // Hiding a property from its own settings keeps the row until they close.
  const shown = showsHidden
    ? properties
    : properties.filter(
        (property) =>
          property.id === settings?.id ||
          isPropertyShown(property, getValue(property.id), types)
      )

  const state: PropertyListState = {
    properties,
    rows: isAllShown ? properties : shown,
    hiddenCount: isAllShown ? 0 : properties.length - shown.length,
    showHidden: () => setIsAllShown(true),
    getValue,
    setValue: onValueChange && setValue,
    isEditable: onPropertiesChange !== undefined,
    types,
    labels,
    locale,
    conversion,
    creatableTypes,
    colors,
    isOnCard,
    setOnCard:
      onCardChange && ((property, next) => onCardChange(property.id, next)),
    change,
    createId,
    copy: (property) => copyProperty(property, createId(), labels),
    getPropertyKey: ({ id }) => keys.get(id) ?? id,
    pendingIds,
    announcement,
    settings,
    openSettings: (id, panel) => setSettings({ id, panel }),
    closeSettings,
    notices,
    dismissNotice,
  }
  const api = usePropertyCommands({
    labels,
    types,
    commands: options.commands,
    toContext: ({ source = "code", ...details } = {}) => ({
      ...details,
      source,
      list,
    }),
  })
  // What a command sees is the list with its commands.
  const list: PropertyListController = { ...state, ...api }
  return list
}

const PropertyListContext = React.createContext<PropertyListController | null>(
  null
)

function PropertyListProvider({
  list,
  children,
}: {
  list: PropertyListController
  children?: React.ReactNode
}) {
  return React.createElement(
    PropertyListContext.Provider,
    { value: list },
    children
  )
}

/** The list around a part, or nothing. */
function useOptionalPropertyList(): PropertyListController | null {
  return React.use(PropertyListContext)
}

/** The list around a part of it: its properties, and everything it can do. */
function usePropertyListContext(): PropertyListController {
  const list = useOptionalPropertyList()
  if (!list) throw new Error("This part belongs inside a `PropertyListRoot`.")
  return list
}

export {
  PropertyListProvider,
  useOptionalPropertyList,
  usePropertyList,
  usePropertyListContext,
  type PropertyListController,
  type PropertyNotice,
  type UsePropertyListOptions,
}
