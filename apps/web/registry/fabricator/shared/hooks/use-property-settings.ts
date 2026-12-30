"use client"

// The settings of one property, without their looks: which panel is open, and
// the commands they run. A list saves what they change; a property on its own
// is a list of one.
import * as React from "react"

import {
  PROPERTY_SETTINGS_SURFACE,
  type PropertyCommandDetails,
} from "@/registry/bases/__base__/hooks/use-property-commands"
import {
  type PropertyListController,
  usePropertyList,
} from "@/registry/bases/__base__/hooks/use-property-list"
import { type CommandView } from "@/registry/bases/__base__/lib/command-set"
import { type PropertyLabels } from "@/registry/bases/__base__/lib/property-labels"
import {
  type PropertyConversionControls,
  readPropertyKeys,
} from "@/registry/bases/__base__/lib/property-model"
import {
  type PropertyDefinition,
  type PropertySettingField,
  type PropertySettingValue,
  type PropertyVisibility,
} from "@/registry/bases/__base__/lib/property-types"

type PropertySettingsController = {
  property: PropertyDefinition
  /** The list it belongs to. */
  list: PropertyListController
  /** The open panel's id; `root` for the rows. */
  panel: string
  openPanel: (id: string) => void
  /** Back to the rows. */
  closePanel: () => void
  /** Closes the settings themselves, where they are in a popup. */
  close: () => void
  /** One command for this property; none when it's off. */
  getCommand: (
    id: string,
    details?: PropertyCommandDetails
  ) => CommandView | undefined
  /** Runs a command for this property. */
  runCommand: (id: string, details?: PropertyCommandDetails) => boolean
}

const PropertySettingsContext =
  React.createContext<PropertySettingsController | null>(null)

/** The property whose settings these are, and everything they can do. */
function usePropertySettings(): PropertySettingsController {
  const settings = React.use(PropertySettingsContext)
  if (!settings) throw new Error("This part belongs inside `PropertySettings`.")
  return settings
}

type SettingsHost = {
  property: PropertyDefinition
  initialPanel?: string
  close: () => void
}

/** Which property the settings around are about, set by its row. */
const PropertySettingsHost = React.createContext<SettingsHost | null>(null)

/** A panel of the app's own, opened by a row's `panel` or `openPanel`. */
type PropertySettingsPanel = { title: string; content: React.ReactNode }

type PropertySettingsShape = {
  /** The parts, in your order. Left out, every one of ours. */
  children?: React.ReactNode
  /**
   * More panels by id, or one of ours done differently: `icon`, `type`,
   * `options`, `default`, `visibility`, `remove`.
   */
  panels?: Readonly<Record<string, PropertySettingsPanel>>
}

/** What a property on its own, with no list around it, is told. */
type LonePropertyOptions = {
  /** Saves it on its own. Inside a list, the list saves. */
  onChange?: (property: PropertyDefinition) => void
  /** Lets the type change, with a preview of what each value becomes. */
  conversion?: PropertyConversionControls
  /** Whether cards show its value. Left out, there is no such setting. */
  isOnCard?: boolean
  onCardChange?: (isOnCard: boolean) => void
  onMoveUp?: () => void
  onMoveDown?: () => void
  onDuplicate?: () => void
  onRemove?: () => void
}

type PropertySettingsProps = PropertySettingsShape &
  LonePropertyOptions & {
    /** Left out inside a list, whose row says which one. */
    property?: PropertyDefinition
    /** Opens on a panel, such as `options` for "Edit options" in a picker. */
    initialPanel?: "options" | (string & {})
  }

/** One property as a list of one, for its settings with no list around. */
function useLonePropertyList(
  property: PropertyDefinition,
  {
    onChange,
    conversion,
    isOnCard,
    onCardChange,
    onMoveUp,
    onMoveDown,
    onDuplicate,
    onRemove,
  }: LonePropertyOptions
): PropertyListController {
  return usePropertyList({
    properties: [property],
    onPropertiesChange: ([next]) => {
      if (next) onChange?.(next)
    },
    conversion,
    isOnCard: () => isOnCard,
    onCardChange: onCardChange && ((_, isShown) => onCardChange(isShown)),
    commands: {
      "move-up": !!onMoveUp && { isShown: () => true, run: onMoveUp },
      "move-down": !!onMoveDown && { isShown: () => true, run: onMoveDown },
      duplicate: !!onDuplicate && { run: onDuplicate },
      delete: !!onRemove && {
        run: ({ isConfirmed, runDefault }) =>
          isConfirmed ? onRemove() : runDefault(),
      },
    },
  })
}

const stayOpen = () => {}

/** Which panel is open, and the property's commands. */
function usePropertySettingsState({
  property,
  list,
  initialPanel = "root",
  close = stayOpen,
}: {
  property: PropertyDefinition
  list: PropertyListController
  initialPanel?: string
  close?: () => void
}): PropertySettingsController {
  const [panel, setPanel] = React.useState(initialPanel)
  return {
    property,
    list,
    panel,
    openPanel: setPanel,
    closePanel: () => setPanel("root"),
    close,
    getCommand: (id, details) => list.getCommand(id, { property, ...details }),
    runCommand: (id, details) =>
      list.runCommand(id, {
        property,
        source: "button",
        surface: PROPERTY_SETTINGS_SURFACE,
        openPanel: setPanel,
        close,
        ...details,
      }),
  }
}

const PROPERTY_VISIBILITIES: readonly {
  value: PropertyVisibility
  label: "alwaysShow" | "hideWhenEmpty" | "alwaysHide"
}[] = [
  { value: "show", label: "alwaysShow" },
  { value: "hide-empty", label: "hideWhenEmpty" },
  { value: "hide", label: "alwaysHide" },
]

/** The property shown always, only with a value, or never. */
function withVisibility(
  property: PropertyDefinition,
  value: string
): PropertyDefinition {
  return {
    ...property,
    // Always is what a property does with nothing said.
    visibility: PROPERTY_VISIBILITIES.find(
      (entry) => entry.value === value && value !== "show"
    )?.value,
  }
}

/** What a new record starts with, in words. */
function formatDefaultValue(
  { defaultValue, options }: PropertyDefinition,
  labels: PropertyLabels
) {
  const names = readPropertyKeys(defaultValue).map(
    (key) => options?.find(({ value }) => value === key)?.label ?? key
  )
  return names.join(", ") || labels.none
}

/**
 * A setting as typed: its value, or `null` when the field can't take it. Empty
 * is `undefined`, which goes back to what the type does by itself.
 */
function readSettingText(
  field: PropertySettingField,
  text: string
): { value: PropertySettingValue | undefined } | null {
  if (text === "") return { value: undefined }
  if (field.kind !== "number") return { value: text }
  const number = Number(text)
  const isValid =
    Number.isFinite(number) &&
    number >= (field.min ?? -Infinity) &&
    number <= (field.max ?? Infinity)
  return isValid ? { value: number } : null
}

export {
  formatDefaultValue,
  PROPERTY_VISIBILITIES,
  PropertySettingsContext,
  PropertySettingsHost,
  readSettingText,
  useLonePropertyList,
  usePropertySettings,
  usePropertySettingsState,
  withVisibility,
  type LonePropertyOptions,
  type PropertySettingsController,
  type PropertySettingsPanel,
  type PropertySettingsProps,
  type PropertySettingsShape,
}
