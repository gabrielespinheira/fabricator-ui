"use client"

// What a property is and how it behaves, changed where it is read. One small
// panel: its name and what it is for, then a row per setting that opens in its
// place. The rows come from the type's own list of settings, so an app's type
// is configured like a built-in one. Each row is a part: an app draws the ones
// it wants, in its order, with rows and panels of its own between them.
import * as React from "react"

import {
  PROPERTY_SETTINGS_SURFACE,
  type PropertyCommandDetails,
} from "@/registry/bases/__base__/hooks/use-property-commands"
import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import {
  type PropertyListController,
  PropertyListProvider,
  useOptionalPropertyList,
} from "@/registry/bases/__base__/hooks/use-property-list"
import {
  formatDefaultValue,
  PROPERTY_VISIBILITIES,
  PropertySettingsContext,
  type PropertySettingsController,
  PropertySettingsHost,
  type PropertySettingsPanel,
  type PropertySettingsProps,
  type PropertySettingsShape,
  readSettingText,
  useLonePropertyList,
  usePropertySettings,
  usePropertySettingsState,
  withVisibility,
} from "@/registry/bases/__base__/hooks/use-property-settings"
import { moveEntry } from "@/registry/bases/__base__/lib/property-list-model"
import {
  formatSetting,
  getPropertySettings,
  getPropertyTypeName,
  type PropertyDefinition,
  type PropertySettingField,
  readSetting,
  writeSetting,
} from "@/registry/bases/__base__/lib/property-types"
import { Button } from "@/registry/bases/__base__/ui/button"
import { ControlSwitch } from "@/registry/bases/__base__/ui/property-controls"
import { PropertyIcon } from "@/registry/bases/__base__/ui/property-icons"
import {
  PropertyChoiceList,
  PropertyDefaultList,
  PropertyDescriptionInput,
  PropertyIconGrid,
  PropertyOptionList,
  PropertySettingInput,
  PropertyTypePanel,
} from "@/registry/bases/__base__/ui/property-settings-panels"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// --- The settings ----------------------------------------------------------

function PropertySettings({
  property,
  onChange,
  initialPanel,
  children,
  panels,
  ...alone
}: PropertySettingsProps) {
  const list = useOptionalPropertyList()
  const host = React.use(PropertySettingsHost)
  const shown = property ?? host?.property
  if (!shown)
    throw new Error("`PropertySettings` needs a `property` outside a list.")
  const frame = {
    property: shown,
    panels,
    initialPanel: initialPanel ?? host?.initialPanel,
    close: host?.close,
    children,
  }
  if (onChange || !list)
    return <LonePropertySettings {...alone} {...frame} onChange={onChange} />
  return <PropertySettingsFrame {...frame} list={list} />
}

/** One property's settings with no list around: a list of one. */
function LonePropertySettings({
  property,
  initialPanel,
  close,
  panels,
  children,
  ...options
}: Omit<PropertySettingsProps, "property"> & {
  property: PropertyDefinition
  close?: () => void
}) {
  const list = useLonePropertyList(property, options)
  return (
    <PropertyListProvider list={list}>
      <PropertySettingsFrame
        property={property}
        list={list}
        initialPanel={initialPanel}
        close={close}
        panels={panels}
      >
        {children}
      </PropertySettingsFrame>
    </PropertyListProvider>
  )
}

function PropertySettingsFrame({
  panels,
  children,
  ...options
}: PropertySettingsShape & {
  property: PropertyDefinition
  list: PropertyListController
  initialPanel?: string
  close?: () => void
}) {
  const settings = usePropertySettingsState(options)
  const { panel } = settings
  const container = React.useRef<HTMLDivElement>(null)
  const isFirst = React.useRef(true)
  // A panel takes the place of the last one, and focus with it.
  React.useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false
      return
    }
    container.current
      ?.querySelector<HTMLElement>("[data-panel-focus], button, input")
      ?.focus()
  }, [panel])
  const own = panels?.[panel]
  return (
    <PropertySettingsContext value={settings}>
      <div
        ref={container}
        data-slot="properties-settings"
        data-panel={panel.split(":")[0]}
        className="cn-properties-settings flex flex-col"
      >
        {panel === "root" ? (
          (children ?? <PropertySettingsDefault />)
        ) : own ? (
          <PropertySettingPanel title={own.title}>
            {own.content}
          </PropertySettingPanel>
        ) : (
          <PropertySettingsBuiltinPanel />
        )}
      </div>
    </PropertySettingsContext>
  )
}

/** Every part, as it comes. */
function PropertySettingsDefault() {
  return (
    <>
      <PropertySettingsIdentity />
      <PropertySettingList>
        <PropertySettingsType />
        <PropertySettingsOptions />
        <PropertySettingsFields />
      </PropertySettingList>
      <PropertySettingList>
        <PropertySettingsVisibility />
        <PropertySettingsCard />
        <PropertySettingsDefaultValue />
        <PropertySettingsRequired />
      </PropertySettingList>
      <PropertySettingsActions />
    </>
  )
}

// --- The rows --------------------------------------------------------------

/** The icon, the name and what it is for. */
function PropertySettingsIdentity() {
  const { labels } = usePropertyFormat()
  const { property, getCommand, runCommand } = usePropertySettings()
  const icon = getCommand("change-icon")
  const name = getCommand("rename")
  const description = getCommand("describe")
  if (!icon && !name && !description) return null
  return (
    <div className="cn-properties-identity flex flex-col">
      {(icon || name) && (
        <div className="cn-properties-form-row flex items-center">
          {icon && (
            <fieldset disabled={!icon.canRun} className="contents">
              <Button
                variant="outline"
                size="icon"
                aria-label={labels.iconOf(property.name)}
                className="cn-properties-icon-button shrink-0"
                onClick={() => runCommand("change-icon")}
              >
                <PropertyIcon property={property} />
              </Button>
            </fieldset>
          )}
          {name && (
            <PropertySettingInput
              data-panel-focus=""
              aria-label={name.label}
              value={property.name}
              disabled={!name.canRun}
              onCommit={(text) =>
                text !== "" &&
                runCommand("rename", { next: { ...property, name: text } })
              }
            />
          )}
        </div>
      )}
      {description && (
        <PropertyDescriptionInput
          value={property.description ?? ""}
          disabled={!description.canRun}
          onCommit={(text) =>
            runCommand("describe", {
              next: { ...property, description: text || undefined },
            })
          }
        />
      )}
    </div>
  )
}

/** Its type, and the way to change it where the app converts values. */
function PropertySettingsType() {
  const { labels } = usePropertyFormat()
  const { list, property } = usePropertySettings()
  return (
    <PropertyCommandRow
      command="change-type"
      value={getPropertyTypeName(property.type, list.types, labels)}
    />
  )
}

/** How many options it has, and the way to edit them. */
function PropertySettingsOptions() {
  const { property } = usePropertySettings()
  return (
    <PropertyCommandRow
      command="edit-options"
      value={String(property.options?.length ?? 0)}
    />
  )
}

/** The settings of its type: a choice opens a list, the rest change in place. */
function PropertySettingsFields() {
  const { list, property } = usePropertySettings()
  return getPropertySettings(property, list.types).map((field) => (
    <PropertySettingsField key={field.id} field={field} />
  ))
}

function PropertySettingsField({ field }: { field: PropertySettingField }) {
  const { labels } = usePropertyFormat()
  const { list, property, getCommand, runCommand } = usePropertySettings()
  const command = getCommand("change-settings", { field })
  if (!command) return null
  const value = readSetting(property, field.id, list.types)
  const change = (next: Parameters<typeof writeSetting>[2]) =>
    runCommand("change-settings", {
      field,
      next: writeSetting(property, field, next),
    })
  if (field.kind === "choice" || !command.canRun)
    return (
      <PropertyCommandRow
        command="change-settings"
        field={field}
        value={formatSetting(field, value, labels)}
      />
    )
  if (field.kind === "switch")
    return (
      <PropertySettingSwitch
        label={command.label}
        checked={value === true}
        onCheckedChange={change}
      />
    )
  // A press on the row's name puts the caret in its field.
  return (
    <label
      data-slot="properties-setting"
      data-control="input"
      className="cn-properties-setting flex items-center"
    >
      <span className="min-w-0 flex-1 truncate">{command.label}</span>
      <PropertySettingInput
        aria-label={command.label}
        placeholder={
          field.placeholder && labels.settingHint(field.id, field.placeholder)
        }
        inputMode={field.kind === "number" ? "decimal" : undefined}
        value={value === undefined ? "" : String(value)}
        className="cn-properties-setting-input"
        onCommit={(text) => {
          const next = readSettingText(field, text)
          return next !== null && change(next.value)
        }}
      />
    </label>
  )
}

/** Whether its row always shows, only with a value, or never. */
function PropertySettingsVisibility() {
  const { labels } = usePropertyFormat()
  const { property } = usePropertySettings()
  const { visibility = "show" } = property
  const current = PROPERTY_VISIBILITIES.find(
    ({ value }) => value === visibility
  )
  return (
    <PropertyCommandRow
      command="set-visibility"
      value={current ? labels[current.label] : ""}
    />
  )
}

/** Whether cards show it, where the app has cards. */
function PropertySettingsCard() {
  return (
    <PropertyCommandSwitch
      command="show-on-card"
      getDetails={(isOnCard) => ({ isOnCard })}
    />
  )
}

/** The option a new record starts with. */
function PropertySettingsDefaultValue() {
  const { labels } = usePropertyFormat()
  const { property } = usePropertySettings()
  return (
    <PropertyCommandRow
      command="set-default"
      value={formatDefaultValue(property, labels)}
    />
  )
}

/** Whether a record can go without it. */
function PropertySettingsRequired() {
  const { property } = usePropertySettings()
  return (
    <PropertyCommandSwitch
      command="set-required"
      getDetails={(required) => ({
        next: { ...property, required: required || undefined },
      })}
    />
  )
}

const actionIcons: Record<string, React.ReactNode> = {
  "move-up": (
    <IconPlaceholder
      lucide="ArrowUpIcon"
      tabler="IconArrowUp"
      hugeicons="ArrowUpIcon"
      phosphor="ArrowUpIcon"
      remixicon="RiArrowUpLine"
    />
  ),
  "move-down": (
    <IconPlaceholder
      lucide="ArrowDownIcon"
      tabler="IconArrowDown"
      hugeicons="ArrowDownIcon"
      phosphor="ArrowDownIcon"
      remixicon="RiArrowDownLine"
    />
  ),
  duplicate: (
    <IconPlaceholder
      lucide="CopyIcon"
      tabler="IconCopy"
      hugeicons="Copy01Icon"
      phosphor="CopyIcon"
      remixicon="RiFileCopyLine"
    />
  ),
  delete: (
    <IconPlaceholder
      lucide="Trash2Icon"
      tabler="IconTrash"
      hugeicons="Delete02Icon"
      phosphor="TrashIcon"
      remixicon="RiDeleteBinLine"
    />
  ),
}

/** Moving, copying and deleting it, and the app's own commands. */
function PropertySettingsActions() {
  const { list, property, runCommand } = usePropertySettings()
  const actions = list
    .getCommands(PROPERTY_SETTINGS_SURFACE, { property })
    .flatMap((action) => action.items ?? [action])
  if (!actions.length) return null
  return (
    <PropertySettingList>
      {actions.map(({ id, label, icon, variant, canRun }) => (
        <Button
          key={id}
          variant="ghost"
          disabled={!canRun}
          data-destructive={variant === "destructive" ? "" : undefined}
          className="cn-properties-action w-full"
          onClick={() => runCommand(id)}
        >
          {icon ?? actionIcons[id]}
          {label}
        </Button>
      ))}
    </PropertySettingList>
  )
}

// --- Rows to build with ----------------------------------------------------

/** Rows that belong together. */
function PropertySettingList({ children }: { children: React.ReactNode }) {
  return (
    <div className="cn-properties-setting-list flex flex-col empty:hidden">
      {children}
    </div>
  )
}

type PropertySettingRowProps = {
  label: string
  value: string
  /** The panel it opens, by its id in `panels`. */
  panel?: string
  onSelect?: () => void
}

/** A row that says what a setting is and, with somewhere to go, opens it. */
function PropertySettingRow({
  label,
  value,
  panel,
  onSelect,
}: PropertySettingRowProps) {
  const { openPanel } = usePropertySettings()
  const select = onSelect ?? (panel ? () => openPanel(panel) : undefined)
  const content = (
    <>
      <span className="shrink-0">{label}</span>
      <span className="cn-properties-setting-value min-w-0 flex-1 truncate text-end">
        {value}
      </span>
    </>
  )
  if (!select)
    return (
      <div
        data-slot="properties-setting"
        className="cn-properties-setting flex items-center"
      >
        {content}
      </div>
    )
  return (
    <Button
      variant="ghost"
      className="cn-properties-setting w-full"
      onClick={select}
    >
      {content}
      <IconPlaceholder
        data-icon="inline-end"
        lucide="ChevronRightIcon"
        tabler="IconChevronRight"
        hugeicons="ArrowRight01Icon"
        phosphor="CaretRightIcon"
        remixicon="RiArrowRightSLine"
      />
    </Button>
  )
}

/** A command as a row: gone when it's off, plain when it can't run. */
function PropertyCommandRow({
  command: id,
  value,
  field,
}: {
  command: string
  value: string
  field?: PropertySettingField
}) {
  const { getCommand, runCommand } = usePropertySettings()
  const command = getCommand(id, { field })
  if (!command) return null
  return (
    <PropertySettingRow
      label={command.label}
      value={value}
      onSelect={command.canRun ? () => runCommand(id, { field }) : undefined}
    />
  )
}

type PropertySettingSwitchProps = {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

/** A setting that is on or off. */
function PropertySettingSwitch({
  label,
  checked,
  onCheckedChange,
}: PropertySettingSwitchProps) {
  // The whole row is the switch's label, so a press anywhere on it toggles.
  return (
    <label
      data-slot="properties-setting"
      data-control="switch"
      className="cn-properties-setting flex items-center"
    >
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <ControlSwitch
        size="default"
        label={label}
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    </label>
  )
}

function PropertyCommandSwitch({
  command: id,
  getDetails,
}: {
  command: string
  getDetails: (checked: boolean) => PropertyCommandDetails
}) {
  const { labels } = usePropertyFormat()
  const { getCommand, runCommand } = usePropertySettings()
  const command = getCommand(id)
  if (!command) return null
  if (!command.canRun)
    return (
      <PropertySettingRow
        label={command.label}
        value={command.isActive ? labels.on : labels.off}
      />
    )
  return (
    <PropertySettingSwitch
      label={command.label}
      checked={command.isActive}
      onCheckedChange={(checked) => runCommand(id, getDetails(checked))}
    />
  )
}

// --- The panels ------------------------------------------------------------

function PropertySettingPanel({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  const { labels } = usePropertyFormat()
  const { closePanel } = usePropertySettings()
  return (
    <div
      role="group"
      aria-label={title}
      data-escape="back"
      className="cn-properties-panel flex min-h-0 flex-col"
      onKeyDown={(event) => {
        // A menu opened from here is this element's child only in React.
        const isOwn =
          event.target instanceof Node &&
          event.currentTarget.contains(event.target)
        if (event.key !== "Escape" || !isOwn) return
        event.preventDefault()
        event.stopPropagation()
        closePanel()
      }}
    >
      <div className="cn-properties-panel-header flex items-center">
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={labels.back}
          data-panel-focus=""
          onClick={closePanel}
        >
          <IconPlaceholder
            lucide="ChevronLeftIcon"
            tabler="IconChevronLeft"
            hugeicons="ArrowLeft01Icon"
            phosphor="CaretLeftIcon"
            remixicon="RiArrowLeftSLine"
          />
        </Button>
        <span className="cn-properties-panel-title">{title}</span>
      </div>
      {children}
    </div>
  )
}

function PropertySettingsBuiltinPanel() {
  const { labels } = usePropertyFormat()
  const { list, property, panel, closePanel, runCommand } =
    usePropertySettings()
  const save = (command: string, next: PropertyDefinition) =>
    runCommand(command, { next })
  if (panel.startsWith("setting:"))
    return <PropertySettingsChoicePanel id={panel.slice("setting:".length)} />
  switch (panel) {
    case "icon":
      return (
        <PropertySettingPanel title={labels.icon}>
          <PropertyIconGrid
            property={property}
            onSelect={(icon) => {
              save("change-icon", { ...property, icon })
              closePanel()
            }}
          />
        </PropertySettingPanel>
      )
    case "type":
      return (
        list.conversion && (
          <PropertySettingPanel title={labels.type}>
            <PropertyTypePanel
              key={property.type}
              property={property}
              getValues={list.conversion.getValues}
              onConvert={(conversion) =>
                list.startCommand("change-type", {
                  property,
                  conversion,
                  next: conversion.property,
                  source: "button",
                  surface: PROPERTY_SETTINGS_SURFACE,
                })
              }
              onDone={closePanel}
            />
          </PropertySettingPanel>
        )
      )
    case "options":
      return (
        <PropertySettingPanel title={labels.options}>
          <PropertyOptionList
            property={property}
            colors={list.colors}
            onChange={(options) =>
              save("edit-options", { ...property, options })
            }
          />
        </PropertySettingPanel>
      )
    case "default":
      return (
        <PropertySettingPanel title={labels.defaultValue}>
          <PropertyDefaultList
            property={property}
            onChange={(defaultValue) =>
              save("set-default", { ...property, defaultValue })
            }
          />
        </PropertySettingPanel>
      )
    case "visibility":
      return (
        <PropertySettingPanel title={labels.visibility}>
          <PropertyChoiceList
            label={labels.visibility}
            choices={PROPERTY_VISIBILITIES.map(({ value, label }) => ({
              value,
              label: labels[label],
            }))}
            selected={property.visibility ?? "show"}
            onSelect={(value) => {
              save("set-visibility", withVisibility(property, value))
              closePanel()
            }}
          />
        </PropertySettingPanel>
      )
    case "remove":
      return <PropertySettingsRemovePanel />
    default:
      return null
  }
}

/** The choices of one of the type's settings. */
function PropertySettingsChoicePanel({ id }: { id: string }) {
  const { labels } = usePropertyFormat()
  const { list, property, closePanel, runCommand } = usePropertySettings()
  const field = getPropertySettings(property, list.types).find(
    (entry) => entry.id === id
  )
  if (field?.kind !== "choice") return null
  const title = labels.settingName(field.id, field.label)
  return (
    <PropertySettingPanel title={title}>
      <PropertyChoiceList
        label={title}
        choices={field.choices.map(({ value, label }) => ({
          value,
          label: labels.settingChoice(field.id, value, label),
        }))}
        selected={String(readSetting(property, field.id, list.types))}
        onSelect={(value) => {
          runCommand("change-settings", {
            field,
            next: writeSetting(property, field, value),
          })
          closePanel()
        }}
      />
    </PropertySettingPanel>
  )
}

/** What deleting it takes with it, and the button that does. */
function PropertySettingsRemovePanel() {
  const { labels } = usePropertyFormat()
  const { property, closePanel, runCommand } = usePropertySettings()
  return (
    <PropertySettingPanel title={labels.deleteProperty}>
      <div className="cn-properties-preview flex flex-col">
        <p>{labels.deleteQuestion(property.name)}</p>
        <div className="cn-properties-form-row flex">
          <Button
            size="sm"
            variant="destructive"
            onClick={() => runCommand("delete", { isConfirmed: true })}
          >
            {labels.delete}
          </Button>
          <Button size="sm" variant="ghost" onClick={closePanel}>
            {labels.cancel}
          </Button>
        </div>
      </div>
    </PropertySettingPanel>
  )
}

export {
  moveEntry,
  PropertySettingInput,
  PropertySettingList,
  PropertySettingRow,
  PropertySettings,
  PropertySettingsActions,
  PropertySettingsCard,
  PropertySettingsDefaultValue,
  PropertySettingsFields,
  PropertySettingsHost,
  PropertySettingsIdentity,
  PropertySettingsOptions,
  PropertySettingsRequired,
  PropertySettingsType,
  PropertySettingsVisibility,
  PropertySettingSwitch,
  usePropertySettings,
  type PropertySettingsController,
  type PropertySettingsPanel,
  type PropertySettingsProps,
}
