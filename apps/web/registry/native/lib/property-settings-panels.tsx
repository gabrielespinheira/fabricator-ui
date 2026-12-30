import * as React from "react"
import {
  ArchiveIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  EllipsisIcon,
  PlusIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"
import { ScrollView, View } from "react-native"

import { usePropertyFormat } from "@/registry/fabricator/shared/hooks/use-property-format"
import { usePropertyTypes } from "@/registry/fabricator/shared/hooks/use-property-types"
import {
  getPaletteName,
  PALETTE_NAMES,
} from "@/registry/fabricator/shared/lib/palette-model"
import { moveEntry } from "@/registry/fabricator/shared/lib/property-list-model"
import {
  convertiblePropertyTypes,
  isMultiProperty,
  previewPropertyConversion,
  type PropertyConversion,
  type PropertyConversionControls,
  readPropertyKeys,
} from "@/registry/fabricator/shared/lib/property-model"
import {
  getPropertyTypeName,
  type PropertyDefinition,
  type PropertyOption,
  type PropertyOptionGroup,
} from "@/registry/fabricator/shared/lib/property-types"
import { createTemporaryId } from "@/registry/fabricator/shared/lib/saved-ids"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import {
  PropertyIcon,
  PropertyMark,
  usePropertyIconNames,
} from "@/registry/native/lib/property-marks"
import { Button } from "@/registry/native/ui/button"
import { Input } from "@/registry/native/ui/input"
import { Text } from "@/registry/native/ui/text"
import { Textarea } from "@/registry/native/ui/textarea"

// The panels a property's settings open: its icon, its type, its options and
// the lists a setting is picked from. Each takes a property and says what was
// chosen, so it works in a settings form of the app's own too.

/** Text saved when typing ends. What can't be kept goes back to what it was. */
function PropertySettingInput({
  value,
  onCommit,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "defaultValue"> & {
  value: string
  /** Whether the text was kept. */
  onCommit: (text: string) => boolean
}) {
  // Counts what was turned away, so the field starts over with what it was.
  const [refused, setRefused] = React.useState(0)
  return (
    <Input
      {...props}
      key={`${value}/${refused}`}
      defaultValue={value}
      onEndEditing={(event) => {
        const text = event.nativeEvent.text.trim()
        if (text !== value && !onCommit(text)) setRefused(refused + 1)
      }}
    />
  )
}

/** What a property is for, up to three lines before it scrolls. */
function PropertyDescriptionInput({
  value,
  disabled,
  onCommit,
}: {
  value: string
  disabled?: boolean
  onCommit: (text: string) => void
}) {
  const { labels } = usePropertyFormat()
  return (
    <Textarea
      key={value}
      accessibilityLabel={labels.description}
      placeholder={labels.addDescription}
      numberOfLines={3}
      disabled={disabled}
      submitBehavior="blurAndSubmit"
      className="cn-properties-description"
      defaultValue={value}
      onEndEditing={(event) => {
        const text = event.nativeEvent.text.trim()
        if (text !== value) onCommit(text)
      }}
    />
  )
}

function PropertyChoiceList({
  choices,
  selected,
  onSelect,
}: {
  choices: readonly { value: string; label: string; icon?: React.ReactNode }[]
  selected: readonly string[]
  onSelect: (value: string) => void
}) {
  return (
    <ScrollView className="cn-properties-types max-h-96">
      {choices.map((choice) => (
        <Button
          key={choice.value}
          variant="ghost"
          accessibilityState={{ selected: selected.includes(choice.value) }}
          className="cn-properties-sheet-row justify-start"
          onPress={() => onSelect(choice.value)}
        >
          {choice.icon}
          <Text className="cn-properties-sheet-text flex-1">
            {choice.label}
          </Text>
          {selected.includes(choice.value) && <CheckIcon />}
        </Button>
      ))}
    </ScrollView>
  )
}

function PropertyDefaultList({
  property,
  onChange,
}: {
  property: PropertyDefinition
  onChange: (value: unknown) => void
}) {
  const { labels } = usePropertyFormat()
  const picked = readPropertyKeys(property.defaultValue)
  const isMultiple = isMultiProperty(property)
  return (
    <PropertyChoiceList
      selected={picked.length ? picked : [""]}
      choices={[
        { value: "", label: labels.none },
        ...(property.options ?? [])
          .filter(({ isArchived }) => !isArchived)
          .map((option) => ({
            value: option.value,
            label: option.label,
            icon: <PropertyMark mark={option} />,
          })),
      ]}
      onSelect={(key) => {
        if (!key) return onChange(undefined)
        if (!isMultiple) return onChange(key)
        const next = picked.includes(key)
          ? picked.filter((entry) => entry !== key)
          : [...picked, key]
        onChange(next.length ? next : undefined)
      }}
    />
  )
}

function PropertyIconGrid({
  property,
  onSelect,
}: {
  property: PropertyDefinition
  onSelect: (icon: string | undefined) => void
}) {
  const { labels } = usePropertyFormat()
  const names = usePropertyIconNames()
  const current = property.icon ?? property.type
  return (
    <View className="cn-properties-icon-grid flex-row flex-wrap">
      {names.map((name) => (
        <Button
          key={name}
          variant={name === current ? "secondary" : "ghost"}
          size="icon"
          accessibilityLabel={labels.iconName(name)}
          accessibilityState={{ selected: name === current }}
          onPress={() => onSelect(name === property.type ? undefined : name)}
        >
          <PropertyIcon property={{ type: "text", icon: name }} />
        </Button>
      ))}
    </View>
  )
}

/** The types it can become, and what that would do to its values first. */
function PropertyTypePanel({
  property,
  getValues,
  onConvert,
  onDone,
}: {
  property: PropertyDefinition
  getValues: PropertyConversionControls["getValues"]
  /** What it answers is waited for; a rejection says so. */
  onConvert: (conversion: PropertyConversion) => unknown
  onDone: () => void
}) {
  const types = usePropertyTypes()
  const { labels } = usePropertyFormat()
  const [preview, setPreview] = React.useState<PropertyConversion | null>(null)
  const [isSaving, setIsSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const failed = preview?.invalidRecordIds.length ?? 0

  async function convert(next: PropertyConversion) {
    setIsSaving(true)
    setError(null)
    try {
      await onConvert(next)
      onDone()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : labels.typeFailed)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <View
      data-slot="properties-type-conversion"
      className="cn-properties-form-field"
    >
      <PropertyChoiceList
        selected={[preview?.property.type ?? property.type]}
        choices={convertiblePropertyTypes.map((type) => ({
          value: type,
          label: getPropertyTypeName(type, types, labels),
          icon: <PropertyIcon property={{ type }} />,
        }))}
        onSelect={(value) => {
          const type = convertiblePropertyTypes.find((name) => name === value)
          setError(null)
          setPreview(
            !type || type === property.type
              ? null
              : previewPropertyConversion(
                  property,
                  type,
                  getValues(property.id)
                )
          )
        }}
      />
      {preview && (
        <View className="cn-properties-preview">
          <Text className="cn-properties-kind" accessibilityLiveRegion="polite">
            {failed
              ? labels.typesFail(
                  failed,
                  preview.values.length + failed,
                  getPropertyTypeName(preview.property.type, types, labels)
                )
              : labels.typesConvert(preview.values.length)}
          </Text>
          <View className="cn-properties-form-row flex-row">
            <Button
              size="sm"
              loading={isSaving}
              disabled={failed > 0}
              onPress={() => void convert(preview)}
            >
              {labels.changeType}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={isSaving}
              onPress={() => setPreview(null)}
            >
              {labels.cancel}
            </Button>
          </View>
        </View>
      )}
      {error && (
        <Text accessibilityRole="alert" className="cn-properties-error">
          {error}
        </Text>
      )}
    </View>
  )
}

const statusGroups: readonly PropertyOptionGroup[] = [
  "todo",
  "inProgress",
  "complete",
]

function PropertyOptionList({
  property,
  colors = PALETTE_NAMES,
  onChange,
}: {
  property: PropertyDefinition
  /** The colors an option can take: palette names or any CSS color. */
  colors?: readonly string[]
  onChange: (options: PropertyOption[]) => void
}) {
  const { labels } = usePropertyFormat()
  const options = property.options ?? []
  const [label, setLabel] = React.useState("")
  const [menuFor, setMenuFor] = React.useState<string | null>(null)
  const index = options.findIndex(({ value }) => value === menuFor)
  const option = index < 0 ? null : options[index]
  const replace = (next: PropertyOption) =>
    onChange(
      options.map((entry) => (entry.value === next.value ? next : entry))
    )
  function add() {
    const name = label.trim()
    if (!name) return
    onChange([
      ...options,
      {
        value: createTemporaryId("option"),
        label: name,
        color: colors[options.length % colors.length],
        ...(property.type === "status" ? { group: "todo" } : undefined),
      },
    ])
    setLabel("")
  }
  return (
    <View data-slot="properties-options" className="cn-properties-form-field">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        className="cn-properties-option-list max-h-56"
      >
        {options.map((entry) => (
          <View
            key={entry.value}
            data-slot="properties-option-row"
            data-archived={entry.isArchived ?? false}
            className="cn-properties-option-row flex-row items-center"
          >
            <PropertyMark
              mark={{ color: entry.color ?? "gray", icon: entry.icon }}
            />
            <Input
              key={entry.label}
              accessibilityLabel={labels.labelOf(entry.label)}
              defaultValue={entry.label}
              className="cn-properties-option-input flex-1"
              onEndEditing={(event) => {
                const next = event.nativeEvent.text.trim()
                if (next && next !== entry.label)
                  replace({ ...entry, label: next })
              }}
            />
            <Button
              size="icon"
              variant="ghost"
              accessibilityLabel={labels.moreFor(entry.label)}
              onPress={() => setMenuFor(entry.value)}
            >
              <EllipsisIcon />
            </Button>
          </View>
        ))}
      </ScrollView>
      <View className="cn-properties-form-row flex-row items-center">
        <Input
          accessibilityLabel={labels.newOption(property.name)}
          placeholder={labels.addOption}
          value={label}
          className="flex-1"
          onChangeText={setLabel}
          onSubmitEditing={add}
        />
        <Button
          size="icon"
          variant="ghost"
          accessibilityLabel={labels.addOption}
          onPress={add}
        >
          <PlusIcon />
        </Button>
      </View>
      <ControlSheet
        open={option !== null}
        onOpenChange={(open) => {
          if (!open) setMenuFor(null)
        }}
        label={option?.label ?? ""}
        groups={
          option
            ? [
                {
                  id: "color",
                  items: [
                    {
                      type: "submenu",
                      id: "color",
                      label: labels.colorOf(option.label),
                      icon: (
                        <PropertyMark
                          mark={{ color: option.color ?? "gray" }}
                        />
                      ),
                      groups: [
                        {
                          id: "palette",
                          items: colors.map((name) => ({
                            type: "check" as const,
                            id: name,
                            label: labels.colorName(name, getPaletteName(name)),
                            icon: <PropertyMark mark={{ color: name }} />,
                            isChecked: name === option.color,
                            onSelect: () => replace({ ...option, color: name }),
                          })),
                        },
                      ],
                    },
                    {
                      id: "up",
                      label: labels.moveUp,
                      icon: <ArrowUpIcon />,
                      isDisabled: index === 0,
                      onSelect: () =>
                        onChange(moveEntry(options, index, index - 1)),
                    },
                    {
                      id: "down",
                      label: labels.moveDown,
                      icon: <ArrowDownIcon />,
                      isDisabled: index === options.length - 1,
                      onSelect: () =>
                        onChange(moveEntry(options, index, index + 1)),
                    },
                    {
                      id: "archive",
                      label: option.isArchived
                        ? labels.restore
                        : labels.archive,
                      icon: <ArchiveIcon />,
                      onSelect: () =>
                        replace({ ...option, isArchived: !option.isArchived }),
                    },
                  ],
                },
                {
                  id: "group",
                  label: labels.group,
                  items:
                    property.type === "status"
                      ? statusGroups.map((value) => ({
                          type: "check" as const,
                          id: value,
                          label: labels[value],
                          isChecked: option.group === value,
                          onSelect: () => replace({ ...option, group: value }),
                        }))
                      : [],
                },
                {
                  id: "danger",
                  items: [
                    {
                      id: "delete",
                      label: labels.deleteOption,
                      icon: <Trash2Icon />,
                      variant: "destructive",
                      onSelect: () =>
                        onChange(
                          options.filter(({ value }) => value !== option.value)
                        ),
                    },
                  ],
                },
              ]
            : []
        }
      />
    </View>
  )
}

export {
  PropertyChoiceList,
  PropertyDefaultList,
  PropertyDescriptionInput,
  PropertyIconGrid,
  PropertyOptionList,
  PropertySettingInput,
  PropertyTypePanel,
}
