"use client"

import * as React from "react"

// What a person can do to a list of properties, as one list of commands. The
// settings, a drag, the keyboard and an app's own buttons all run them, so
// turning one off or replacing it changes every route.
import {
  type CommandApi,
  useCommandList,
} from "@/registry/bases/__base__/hooks/use-command-list"
import { type PropertyListController } from "@/registry/bases/__base__/hooks/use-property-list"
import {
  type Command,
  type CommandChanges,
  type CommandPatch,
} from "@/registry/bases/__base__/lib/command-set"
import { type PropertyLabels } from "@/registry/bases/__base__/lib/property-labels"
import {
  isChoiceProperty,
  type PropertyConversion,
} from "@/registry/bases/__base__/lib/property-model"
import {
  type PropertyDefinition,
  type PropertySettingField,
  type PropertyTypeMap,
} from "@/registry/bases/__base__/lib/property-types"

/** What asked for it: a drag or a press, a key, a menu, a button or code. */
type PropertyCommandSource = "pointer" | "key" | "menu" | "button" | "code"

type PropertyCommandContext = {
  /** The list, with its properties and everything it can do. */
  list: PropertyListController
  /** The property it's about; none for `add` before there is one. */
  property?: PropertyDefinition
  /**
   * The property as it would be saved. Missing while someone only asks for the
   * panel where they choose it: pressing Options runs `edit-options` without
   * `next`, and each option changed runs it again with one.
   */
  next?: PropertyDefinition
  /** Its new place, for `reorder`; where it goes, for `add`. */
  toIndex?: number
  /** The setting that changes, for `change-settings`. */
  field?: PropertySettingField
  /** What the new type does to each value, for `change-type`. */
  conversion?: PropertyConversion
  /** Whether cards would show it, for `show-on-card`. */
  isOnCard?: boolean
  /** Whether someone already answered our question, for `delete`. */
  isConfirmed?: boolean
  source: PropertyCommandSource
  surface?: string
  /** Opens a panel of the settings it was asked from: "options", or your own. */
  openPanel?: (id: string) => void
  /** Closes those settings. */
  close?: () => void
}

/** What `runCommand` takes beside an id. */
type PropertyCommandDetails = Partial<Omit<PropertyCommandContext, "list">>

/** On a property. */
type PropertyContext = PropertyCommandContext & { property: PropertyDefinition }

type PropertyCommand = Command<PropertyCommandContext>

type PropertyPatch = false | CommandPatch<PropertyContext>

type PropertyCommandPatches = {
  readonly add?: false | CommandPatch<PropertyCommandContext>
  readonly rename?: PropertyPatch
  readonly "change-icon"?: PropertyPatch
  readonly describe?: PropertyPatch
  readonly "change-type"?: PropertyPatch
  readonly "edit-options"?: PropertyPatch
  readonly "change-settings"?: PropertyPatch
  readonly "set-visibility"?: PropertyPatch
  readonly "show-on-card"?: PropertyPatch
  readonly "set-default"?: PropertyPatch
  readonly "set-required"?: PropertyPatch
  readonly reorder?: PropertyPatch
  readonly "move-up"?: PropertyPatch
  readonly "move-down"?: PropertyPatch
  readonly duplicate?: PropertyPatch
  readonly delete?: PropertyPatch
  /** A command of the app's own. */
  readonly [id: string]: PropertyPatch | undefined
}

/**
 * Changes what people can do. By id: `false` turns a command off, an object
 * changes part of it, and an id we don't have adds one. A function gets the
 * whole list, to reorder it.
 */
type PropertyCommands =
  | ((defaults: PropertyCommand[]) => readonly PropertyCommand[])
  | PropertyCommandPatches

/** Where the settings list the commands of the app and the four at their end. */
const PROPERTY_SETTINGS_SURFACE = "property-settings"

/** Saves the property as it would be, or opens the panel that says how. */
function changeOrOpen(panel?: string) {
  return ({ list, property, next, openPanel }: PropertyCommandContext) => {
    if (next)
      list.change({ reason: "edit", property: next, previous: property })
    else if (panel) openPanel?.(panel)
  }
}

/** What a list of properties does by itself, in the order its settings show it. */
function createPropertyCommands(
  labels: PropertyLabels,
  types: PropertyTypeMap
): PropertyCommand[] {
  type Context = PropertyCommandContext
  // The app's own properties keep their name, type, options and rules.
  const isOwn = ({ property }: Context) => !property?.isSystem
  const canEdit = ({ property }: Context) =>
    !property?.isSystem && !property?.isReadOnly
  const isTicked = (type: string | undefined) =>
    type === "checkbox" || type === "switch"
  const isComputed = (property: PropertyDefinition | undefined) =>
    !!property && !!types.get(property.type)?.isReadOnly
  const getNeighbour = ({ list, property }: Context, delta: -1 | 1) => {
    const at = list.rows.findIndex(({ id }) => id === property?.id)
    return at === -1 ? undefined : list.rows[at + delta]
  }
  const moveBy = (delta: -1 | 1) => ({
    surfaces: [PROPERTY_SETTINGS_SURFACE],
    group: "move",
    isShown: (context: Context) =>
      context.list.isEditable &&
      getNeighbour(context, delta) !== undefined &&
      context.list.canRunCommand("reorder", { property: context.property }),
    run: (context: Context) => {
      const target = getNeighbour(context, delta)
      if (target)
        context.list.runCommand("reorder", {
          property: context.property,
          // Rows can be hidden, so it goes to where another one is.
          toIndex: context.list.properties.indexOf(target),
          source: context.source,
        })
    },
  })
  return [
    {
      id: "add",
      label: labels.addProperty,
      isShown: ({ list }) => list.isEditable,
      run: ({ list, next, toIndex }) => {
        if (next)
          list.change({
            reason: "add",
            property: next,
            index: toIndex ?? list.properties.length,
          })
      },
    },
    {
      id: "rename",
      label: labels.propertyName,
      canRun: isOwn,
      run: changeOrOpen(),
    },
    {
      id: "change-icon",
      label: labels.icon,
      canRun: isOwn,
      run: changeOrOpen("icon"),
    },
    {
      id: "describe",
      label: labels.description,
      // The app's own says what it's for, when the app wrote that.
      isShown: (context) => isOwn(context) || !!context.property?.description,
      canRun: isOwn,
      run: changeOrOpen(),
    },
    {
      id: "change-type",
      label: labels.type,
      canRun: (context) => canEdit(context) && !!context.list.conversion,
      run: ({ list, conversion, openPanel }) =>
        conversion
          ? list.conversion?.onConvert(conversion)
          : openPanel?.("type"),
    },
    {
      id: "edit-options",
      label: labels.options,
      isShown: (context) =>
        canEdit(context) &&
        !!context.property &&
        !!types.get(context.property.type)?.hasOptions,
      run: changeOrOpen("options"),
    },
    {
      id: "change-settings",
      label: ({ field }) =>
        field ? labels.settingName(field.id, field.label) : labels.settings,
      run: ({ field, ...context }) =>
        changeOrOpen(field && `setting:${field.id}`)(context),
    },
    {
      id: "set-visibility",
      label: labels.visibility,
      run: changeOrOpen("visibility"),
    },
    {
      id: "show-on-card",
      label: labels.showOnCard,
      isShown: ({ list, property }) =>
        !!property && !!list.setOnCard && list.isOnCard(property) !== undefined,
      isActive: ({ list, property }) =>
        !!property && list.isOnCard(property) === true,
      run: ({ list, property, isOnCard }) => {
        if (property)
          list.setOnCard?.(property, isOnCard ?? !list.isOnCard(property))
      },
    },
    {
      id: "set-default",
      label: labels.defaultValue,
      isShown: (context) =>
        canEdit(context) &&
        !!context.property &&
        isChoiceProperty(context.property, types),
      run: changeOrOpen("default"),
    },
    {
      id: "set-required",
      label: labels.required,
      isShown: (context) =>
        canEdit(context) &&
        !isComputed(context.property) &&
        !isTicked(context.property?.type),
      isActive: ({ property }) => property?.required === true,
      run: ({ next, property, ...context }) =>
        changeOrOpen()({
          ...context,
          property,
          next:
            next ??
            (property && {
              ...property,
              required: property.required ? undefined : true,
            }),
        }),
    },
    {
      id: "reorder",
      label: labels.move,
      isShown: ({ list }) => list.isEditable,
      run: ({ list, property, toIndex }) => {
        if (!property || toIndex === undefined) return
        const previousIndex = list.properties.findIndex(
          ({ id }) => id === property.id
        )
        if (previousIndex !== -1 && previousIndex !== toIndex)
          list.change({
            reason: "reorder",
            property,
            index: toIndex,
            previousIndex,
          })
      },
    },
    {
      id: "move-up",
      label: labels.moveUp,
      shortcut: "alt+shift+up",
      ...moveBy(-1),
    },
    {
      id: "move-down",
      label: labels.moveDown,
      shortcut: "alt+shift+down",
      ...moveBy(1),
    },
    {
      id: "duplicate",
      label: labels.duplicate,
      surfaces: [PROPERTY_SETTINGS_SURFACE],
      group: "copy",
      isShown: (context) => context.list.isEditable && isOwn(context),
      run: ({ list, property, next, close }) => {
        if (!property) return
        const copy = next ?? list.copy(property)
        close?.()
        list.change({
          reason: "duplicate",
          property: copy,
          previous: property,
          index: list.properties.findIndex(({ id }) => id === property.id) + 1,
        })
        if (list.isOnCard(property)) list.setOnCard?.(copy, true)
      },
    },
    {
      id: "delete",
      label: labels.deleteProperty,
      surfaces: [PROPERTY_SETTINGS_SURFACE],
      group: "delete",
      variant: "destructive",
      isShown: (context) => context.list.isEditable && isOwn(context),
      run: ({ list, property, isConfirmed, openPanel, close }) => {
        if (!property) return
        if (openPanel && !isConfirmed) {
          openPanel("remove")
          return
        }
        close?.()
        list.change({
          reason: "delete",
          property,
          previousIndex: list.properties.findIndex(
            ({ id }) => id === property.id
          ),
        })
      },
    },
  ]
}

type PropertyCommandApi = CommandApi<
  PropertyCommandContext,
  PropertyCommandDetails
>

/** The commands of a list, with an app's changes in them. */
function usePropertyCommands({
  labels,
  types,
  commands,
  toContext,
}: {
  labels: PropertyLabels
  types: PropertyTypeMap
  commands?: PropertyCommands
  toContext: (details?: PropertyCommandDetails) => PropertyCommandContext
}): PropertyCommandApi {
  const defaults = React.useMemo(
    () => createPropertyCommands(labels, types),
    [labels, types]
  )
  return useCommandList<PropertyCommandContext, PropertyCommandDetails>(
    defaults,
    // Known ids have stricter contexts than the list, which asks for less.
    commands as CommandChanges<PropertyCommandContext> | undefined,
    toContext
  )
}

export {
  createPropertyCommands,
  PROPERTY_SETTINGS_SURFACE,
  usePropertyCommands,
  type PropertyCommand,
  type PropertyCommandApi,
  type PropertyCommandContext,
  type PropertyCommandDetails,
  type PropertyCommands,
  type PropertyCommandSource,
}
