"use client"

// The panels a property's settings open: its icon, its type, its options and
// the lists a setting is picked from. Each takes a property and says what was
// chosen, so it works in a settings form of the app's own too.
import * as React from "react"

import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import { usePropertyTypes } from "@/registry/bases/__base__/hooks/use-property-types"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import {
  getPaletteName,
  PALETTE_NAMES,
} from "@/registry/bases/__base__/lib/palette-model"
import { moveEntry } from "@/registry/bases/__base__/lib/property-list-model"
import {
  convertiblePropertyTypes,
  isMultiProperty,
  previewPropertyConversion,
  type PropertyConversion,
  type PropertyConversionControls,
  readPropertyKeys,
} from "@/registry/bases/__base__/lib/property-model"
import {
  getPropertyTypeName,
  type PropertyDefinition,
  type PropertyOption,
  type PropertyOptionGroup,
} from "@/registry/bases/__base__/lib/property-types"
import { createTemporaryId } from "@/registry/bases/__base__/lib/saved-ids"
import {
  SortableProvider,
  useSortableItem,
} from "@/registry/bases/__base__/lib/sortable"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Input } from "@/registry/bases/__base__/ui/input"
import {
  ControlMenu,
  type ControlMenuGroup,
} from "@/registry/bases/__base__/ui/property-controls"
import {
  PropertyIcon,
  PropertyMark,
  usePropertyIconNames,
} from "@/registry/bases/__base__/ui/property-icons"
import { Textarea } from "@/registry/bases/__base__/ui/textarea"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/**
 * Text saved on Enter or on leaving it. Enter keeps the focus, so the next key
 * still belongs to the panel. What can't be kept goes back to what it was.
 */
function PropertySettingInput({
  value,
  onCommit,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "defaultValue"> & {
  value: string
  /** Whether the text was kept. */
  onCommit: (text: string) => boolean
}) {
  const field = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    if (field.current) field.current.value = value
  }, [value])
  function commit(input: HTMLInputElement) {
    const text = input.value.trim()
    if (text === value || !onCommit(text)) input.value = value
  }
  return (
    <Input
      {...props}
      ref={field}
      defaultValue={value}
      onBlur={(event) => commit(event.target)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !isImeComposing(event.nativeEvent))
          commit(event.currentTarget)
      }}
    />
  )
}

/**
 * What a property is for, in up to three lines. At rest a copy of the text is
 * drawn over the field, clamped with an ellipsis; while it is edited the field
 * shows and scrolls. Both are as tall as three lines at most, so focusing it
 * moves nothing. Enter saves, Shift+Enter starts a new line.
 */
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
  const [draft, setDraft] = React.useState(value)
  const [seen, setSeen] = React.useState(value)
  if (seen !== value) {
    setSeen(value)
    setDraft(value)
  }
  function commit() {
    const text = draft.trim()
    setDraft(text)
    if (text !== value) onCommit(text)
  }
  return (
    <div
      data-slot="properties-description"
      className="cn-properties-description grid"
    >
      <Textarea
        aria-label={labels.description}
        placeholder={labels.addDescription}
        rows={1}
        value={draft}
        disabled={disabled}
        className="cn-properties-description-input peer field-sizing-content resize-none [grid-area:1/1]"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (isImeComposing(event.nativeEvent)) return
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault()
            commit()
          }
        }}
      />
      <p
        aria-hidden="true"
        className="cn-properties-description-text pointer-events-none line-clamp-3 [grid-area:1/1]"
      >
        {draft}
      </p>
    </div>
  )
}

function PropertyChoiceList({
  label,
  choices,
  selected,
  onSelect,
}: {
  label: string
  choices: readonly { value: string; label: string; icon?: React.ReactNode }[]
  selected: string | readonly string[]
  onSelect: (value: string) => void
}) {
  const picked = typeof selected === "string" ? [selected] : selected
  return (
    <div
      role="group"
      aria-label={label}
      className="cn-properties-choices flex flex-col overflow-y-auto"
    >
      {choices.map((choice) => (
        <Button
          key={choice.value}
          variant="ghost"
          aria-pressed={picked.includes(choice.value)}
          className="cn-properties-setting w-full"
          onClick={() => onSelect(choice.value)}
        >
          {choice.icon}
          <span className="min-w-0 flex-1 truncate text-start">
            {choice.label}
          </span>
          {picked.includes(choice.value) && (
            <IconPlaceholder
              data-icon="inline-end"
              lucide="CheckIcon"
              tabler="IconCheck"
              hugeicons="Tick02Icon"
              phosphor="CheckIcon"
              remixicon="RiCheckLine"
            />
          )}
        </Button>
      ))}
    </div>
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
      label={labels.defaultValue}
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
    <div
      role="group"
      aria-label={labels.icon}
      className="cn-properties-icon-grid grid overflow-y-auto"
    >
      {names.map((name) => (
        <Button
          key={name}
          variant="ghost"
          size="icon-sm"
          aria-label={labels.iconName(name)}
          aria-pressed={name === current}
          className="cn-properties-icon-choice"
          onClick={() => onSelect(name === property.type ? undefined : name)}
        >
          <PropertyIcon property={{ type: "text", icon: name }} />
        </Button>
      ))}
    </div>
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
    <div
      data-slot="properties-type-conversion"
      className="cn-properties-panel-body flex min-h-0 flex-col"
    >
      <PropertyChoiceList
        label={labels.type}
        selected={preview?.property.type ?? property.type}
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
        <div className="cn-properties-preview flex flex-col">
          <p role="status">
            {failed
              ? labels.typesFail(
                  failed,
                  preview.values.length + failed,
                  getPropertyTypeName(preview.property.type, types, labels)
                )
              : labels.typesConvert(preview.values.length)}
          </p>
          <div className="cn-properties-form-row flex">
            <Button
              size="sm"
              loading={isSaving}
              disabled={failed > 0}
              onClick={() => void convert(preview)}
            >
              {labels.changeType}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={isSaving}
              onClick={() => setPreview(null)}
            >
              {labels.cancel}
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="cn-properties-error">
          {error}
        </p>
      )}
    </div>
  )
}

function PropertyOptionList({
  property,
  colors = PALETTE_NAMES,
  onChange,
}: {
  property: PropertyDefinition
  /** The colors an option can take. */
  colors?: readonly string[]
  onChange: (options: PropertyOption[]) => void
}) {
  const { labels } = usePropertyFormat()
  const options = property.options ?? []
  const [label, setLabel] = React.useState("")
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
    <div
      data-slot="properties-options"
      className="cn-properties-panel-body flex min-h-0 flex-col"
    >
      <SortableProvider
        axis="y"
        onMove={({ fromIndex, toIndex }) =>
          onChange(moveEntry(options, fromIndex, toIndex))
        }
      >
        <ul className="cn-properties-option-list flex list-none flex-col overflow-y-auto">
          {options.map((option, index) => (
            <PropertyOptionRow
              key={option.value}
              option={option}
              index={index}
              colors={colors}
              isStatus={property.type === "status"}
              onChange={(next) =>
                onChange(
                  options.map((entry) =>
                    entry.value === option.value ? next : entry
                  )
                )
              }
              onRemove={() =>
                onChange(
                  options.filter((entry) => entry.value !== option.value)
                )
              }
            />
          ))}
        </ul>
      </SortableProvider>
      <div className="cn-properties-form-row flex items-center">
        <Input
          aria-label={labels.newOption(property.name)}
          placeholder={labels.addOption}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return
            event.preventDefault()
            add()
          }}
        />
        <Button
          size="icon"
          variant="ghost"
          aria-label={labels.addOption}
          onClick={add}
        >
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
        </Button>
      </div>
    </div>
  )
}

const statusGroups: readonly PropertyOptionGroup[] = [
  "todo",
  "inProgress",
  "complete",
]

function PropertyOptionRow({
  option,
  index,
  colors,
  isStatus,
  onChange,
  onRemove,
}: {
  option: PropertyOption
  index: number
  colors: readonly string[]
  isStatus: boolean
  onChange: (option: PropertyOption) => void
  onRemove: () => void
}) {
  const { labels } = usePropertyFormat()
  const { attach, attachHandle, isDragging } = useSortableItem({
    id: option.value,
    index,
  })
  const groups: ControlMenuGroup[] = [
    {
      id: "group",
      label: labels.group,
      items: isStatus
        ? statusGroups.map((value) => ({
            type: "check" as const,
            id: value,
            label: labels[value],
            isChecked: option.group === value,
            onSelect: () => onChange({ ...option, group: value }),
          }))
        : [],
    },
    {
      id: "option",
      items: [
        {
          id: "archive",
          label: option.isArchived ? labels.restore : labels.archive,
          icon: (
            <IconPlaceholder
              lucide="ArchiveIcon"
              tabler="IconArchive"
              hugeicons="Archive02Icon"
              phosphor="ArchiveIcon"
              remixicon="RiArchiveLine"
            />
          ),
          onSelect: () =>
            onChange({ ...option, isArchived: !option.isArchived }),
        },
        {
          id: "delete",
          label: labels.deleteOption,
          icon: (
            <IconPlaceholder
              lucide="Trash2Icon"
              tabler="IconTrash"
              hugeicons="Delete02Icon"
              phosphor="TrashIcon"
              remixicon="RiDeleteBinLine"
            />
          ),
          variant: "destructive",
          onSelect: onRemove,
        },
      ],
    },
  ]
  return (
    <li
      ref={attach}
      data-slot="properties-option-row"
      data-archived={option.isArchived || undefined}
      data-dragging={isDragging || undefined}
      className="cn-properties-option-row flex items-center"
    >
      <span
        ref={attachHandle}
        aria-hidden="true"
        className="cn-properties-handle inline-flex shrink-0 touch-none"
      >
        <IconPlaceholder
          lucide="GripVerticalIcon"
          tabler="IconGripVertical"
          hugeicons="DragDropVerticalIcon"
          phosphor="DotsSixVerticalIcon"
          remixicon="RiDraggable"
        />
      </span>
      <PropertyColorMenu
        label={labels.colorOf(option.label)}
        mark={option}
        colors={colors}
        onColorChange={(color) => onChange({ ...option, color })}
      />
      <PropertySettingInput
        aria-label={labels.labelOf(option.label)}
        value={option.label}
        className="cn-properties-input"
        onCommit={(label) => {
          if (!label) return false
          onChange({ ...option, label })
          return true
        }}
      />
      <ControlMenu
        label={labels.moreFor(option.label)}
        align="end"
        isRaised
        groups={groups}
      >
        <IconPlaceholder
          lucide="EllipsisIcon"
          tabler="IconDots"
          hugeicons="MoreHorizontalCircle01Icon"
          phosphor="DotsThreeIcon"
          remixicon="RiMoreLine"
        />
      </ControlMenu>
    </li>
  )
}

/** The palette, as a menu behind the mark it colours. */
function PropertyColorMenu({
  label,
  mark,
  colors = PALETTE_NAMES,
  onColorChange,
}: {
  label: string
  mark: Pick<PropertyOption, "color" | "icon" | "group">
  /** Palette names or any CSS color. */
  colors?: readonly string[]
  onColorChange: (color: string) => void
}) {
  const { labels } = usePropertyFormat()
  return (
    <ControlMenu
      label={label}
      isRaised
      groups={[
        {
          id: "color",
          items: colors.map((name) => ({
            type: "check" as const,
            id: name,
            label: labels.colorName(name, getPaletteName(name)),
            icon: <PropertyMark mark={{ color: name }} />,
            isChecked: name === mark.color,
            onSelect: () => onColorChange(name),
          })),
        },
      ]}
    >
      <PropertyMark mark={{ ...mark, color: mark.color ?? "gray" }} />
    </ControlMenu>
  )
}

export {
  PropertyChoiceList,
  PropertyColorMenu,
  PropertyDefaultList,
  PropertyDescriptionInput,
  PropertyIconGrid,
  PropertyOptionList,
  PropertySettingInput,
  PropertyTypePanel,
}
