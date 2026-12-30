import * as React from "react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"
import { Pressable, ScrollView, View } from "react-native"

import {
  PROPERTY_SETTINGS_SURFACE,
  type PropertyCommandDetails,
} from "@/registry/fabricator/shared/hooks/use-property-commands"
import { usePropertyFormat } from "@/registry/fabricator/shared/hooks/use-property-format"
import {
  type PropertyListController,
  PropertyListProvider,
  useOptionalPropertyList,
} from "@/registry/fabricator/shared/hooks/use-property-list"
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
} from "@/registry/fabricator/shared/hooks/use-property-settings"
import {
  formatSetting,
  getPropertySettings,
  getPropertyTypeName,
  type PropertyDefinition,
  type PropertySettingField,
  readSetting,
  writeSetting,
} from "@/registry/fabricator/shared/lib/property-types"
import {
  PropertyIcon,
  useMutedColor,
} from "@/registry/native/lib/property-marks"
import {
  PropertyChoiceList,
  PropertyDefaultList,
  PropertyDescriptionInput,
  PropertyIconGrid,
  PropertyOptionList,
  PropertySettingInput,
  PropertyTypePanel,
} from "@/registry/native/lib/property-settings-panels"
import { Button } from "@/registry/native/ui/button"
import { DrawerTitle } from "@/registry/native/ui/drawer"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"

// What a property is and how it behaves, the website's panel in a sheet. The
// rows come from the type's own list of settings. Each row is a part: an app
// draws the ones it wants, in its order, with rows and panels of its own.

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
  const { panel, property } = settings
  const own = panels?.[panel]
  return (
    <PropertySettingsContext value={settings}>
      <View
        data-slot="properties-settings"
        className="cn-properties-sheet cn-properties-settings"
      >
        {panel === "root" ? (
          <>
            <DrawerTitle>{property.name}</DrawerTitle>
            {children ?? <PropertySettingsDefault />}
          </>
        ) : own ? (
          <PropertySettingPanel title={own.title}>
            {own.content}
          </PropertySettingPanel>
        ) : (
          <PropertySettingsBuiltinPanel />
        )}
      </View>
    </PropertySettingsContext>
  )
}

/** Every part, as it comes. */
function PropertySettingsDefault() {
  return (
    <>
      <PropertySettingsIdentity />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        className="cn-properties-setting-scroll max-h-96"
      >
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
      </ScrollView>
    </>
  )
}

// MARK: The rows

/** The icon, the name and what it is for. */
function PropertySettingsIdentity() {
  const { labels } = usePropertyFormat()
  const { property, getCommand, runCommand } = usePropertySettings()
  const icon = getCommand("change-icon")
  const name = getCommand("rename")
  const description = getCommand("describe")
  return (
    <>
      {(icon || name) && (
        <View className="cn-properties-form-row flex-row items-center">
          {icon && (
            <Button
              variant="outline"
              size="icon"
              disabled={!icon.canRun}
              accessibilityLabel={labels.iconOf(property.name)}
              onPress={() => runCommand("change-icon")}
            >
              <PropertyIcon property={property} />
            </Button>
          )}
          {name && (
            <PropertySettingInput
              accessibilityLabel={name.label}
              value={property.name}
              disabled={!name.canRun}
              className="flex-1"
              onCommit={(text) =>
                text !== "" &&
                runCommand("rename", { next: { ...property, name: text } })
              }
            />
          )}
        </View>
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
    </>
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
  return (
    <View
      data-slot="properties-setting"
      className="cn-properties-setting flex-row items-center"
    >
      <Text numberOfLines={1} className="cn-properties-sheet-text flex-1">
        {command.label}
      </Text>
      <PropertySettingInput
        accessibilityLabel={command.label}
        placeholder={
          field.placeholder && labels.settingHint(field.id, field.placeholder)
        }
        keyboardType={field.kind === "number" ? "decimal-pad" : "default"}
        value={value === undefined ? "" : String(value)}
        className="cn-properties-setting-input w-28"
        onCommit={(text) => {
          const next = readSettingText(field, text)
          return next !== null && change(next.value)
        }}
      />
    </View>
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
  "move-up": <ArrowUpIcon />,
  "move-down": <ArrowDownIcon />,
  duplicate: <CopyIcon />,
  delete: <Trash2Icon />,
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
      {actions.map(({ id, label, icon, canRun }) => (
        <Button
          key={id}
          variant="ghost"
          disabled={!canRun}
          className="cn-properties-setting justify-start"
          onPress={() => runCommand(id)}
        >
          {icon ?? actionIcons[id]}
          <Text className="cn-properties-sheet-text">{label}</Text>
        </Button>
      ))}
    </PropertySettingList>
  )
}

// MARK: Rows to build with

/** Rows that belong together. */
function PropertySettingList({ children }: { children: React.ReactNode }) {
  return <View className="flex-col">{children}</View>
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
  const muted = useMutedColor()
  const select = onSelect ?? (panel ? () => openPanel(panel) : undefined)
  return (
    <Button
      variant="ghost"
      disabled={!select}
      accessibilityLabel={`${label}: ${value}`}
      className="cn-properties-setting justify-start"
      onPress={select}
    >
      <Text className="cn-properties-sheet-text">{label}</Text>
      <Text
        numberOfLines={1}
        className="cn-properties-setting-value flex-1 text-right"
      >
        {value}
      </Text>
      {select && <ChevronRightIcon size={16} color={muted} />}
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
  // The whole row toggles; screen readers reach the switch itself.
  return (
    <Pressable
      accessible={false}
      data-slot="properties-setting"
      className="cn-properties-setting flex-row items-center"
      onPress={() => onCheckedChange(!checked)}
    >
      <Text numberOfLines={1} className="cn-properties-sheet-text flex-1">
        {label}
      </Text>
      <Switch
        accessibilityLabel={label}
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    </Pressable>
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

// MARK: The panels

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
    <>
      <View className="cn-properties-panel-header flex-row items-center">
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel={labels.back}
          onPress={closePanel}
        >
          <ChevronLeftIcon />
        </Button>
        <DrawerTitle>{title}</DrawerTitle>
      </View>
      {children}
    </>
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
            choices={PROPERTY_VISIBILITIES.map(({ value, label }) => ({
              value,
              label: labels[label],
            }))}
            selected={[property.visibility ?? "show"]}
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
  return (
    <PropertySettingPanel title={labels.settingName(field.id, field.label)}>
      <PropertyChoiceList
        choices={field.choices.map(({ value, label }) => ({
          value,
          label: labels.settingChoice(field.id, value, label),
        }))}
        selected={[String(readSetting(property, field.id, list.types))]}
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
      <View className="cn-properties-preview">
        <Text className="cn-properties-kind">
          {labels.deleteQuestion(property.name)}
        </Text>
        <View className="cn-properties-form-row flex-row">
          <Button
            size="sm"
            variant="destructive"
            onPress={() => runCommand("delete", { isConfirmed: true })}
          >
            {labels.delete}
          </Button>
          <Button size="sm" variant="ghost" onPress={closePanel}>
            {labels.cancel}
          </Button>
        </View>
      </View>
    </PropertySettingPanel>
  )
}

export {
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
