"use client"

// Columns made from a list of properties, so a table says and edits a value
// the way a card, a record and a filter do. It is an item of its own: a table
// with columns of yours never loads the property editors.
import * as React from "react"

import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import { usePropertyTypes } from "@/registry/bases/__base__/hooks/use-property-types"
import { type DataTableColumns } from "@/registry/bases/__base__/lib/data-table-features"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import {
  getPropertyColumn,
  isSamePropertyValue,
  type PropertyColumnsOptions as PropertyColumnRules,
} from "@/registry/bases/__base__/lib/property-columns"
import {
  formatPropertyValue,
  getPropertyLink,
  getPropertyTableType,
  hasPropertyValue,
} from "@/registry/bases/__base__/lib/property-model"
import { type PropertyDefinition } from "@/registry/bases/__base__/lib/property-types"
import { DataTableValue } from "@/registry/bases/__base__/ui/data-table-cells"
import {
  DataTableEditorContext,
  DataTableEditorPopover,
  useEditorScope,
} from "@/registry/bases/__base__/ui/data-table-editors"
import {
  ControlCheckbox,
  ControlPanelContext,
  ControlSwitch,
} from "@/registry/bases/__base__/ui/property-controls"
import {
  getPropertyPanelLayout,
  PropertyEditor,
  type PropertyEditorProps,
  PropertyField,
  PropertyOpenLink,
  usePropertyEditor,
} from "@/registry/bases/__base__/ui/property-editor"
import { PropertyIcon } from "@/registry/bases/__base__/ui/property-icons"
import { PropertyValue } from "@/registry/bases/__base__/ui/property-value"

type PropertyEditorRules = Pick<
  PropertyEditorProps,
  "onOptionCreate" | "onFilesAdd" | "onOptionsEdit" | "validate"
>

type PropertyColumnsOptions<TData> = PropertyColumnRules<TData> &
  PropertyEditorRules

/**
 * One column per property, in their order, for `useDataTable`. They're plain
 * column definitions: put your own beside them, or change one by its `id`.
 * Keep the result in a `useMemo`, as with any columns.
 */
function createPropertyColumns<TData extends object>(
  properties: readonly PropertyDefinition[],
  { getValue, editable, types, ...rules }: PropertyColumnsOptions<TData> = {}
): DataTableColumns<TData> {
  return properties.map((source) => {
    const { column, property, readValue } = getPropertyColumn<TData>(source, {
      getValue,
      editable,
      types,
    })
    return {
      ...column,
      cell: ({ row }) => (
        <DataTableProperty
          property={property}
          value={readValue(row.original)}
        />
      ),
      meta: {
        ...column.meta,
        icon: () => <PropertyIcon property={property} />,
        renderEditor: ({ row }) => (
          <DataTablePropertyEditor
            property={property}
            // The editor is drawn in this table's own rows.
            value={readValue(row as TData)}
            {...rules}
          />
        ),
      },
    }
  })
}

/** A property's value in a cell: one line, and the table's dash for none. */
function DataTableProperty({
  property,
  value,
}: {
  property: PropertyDefinition
  value: unknown
}) {
  const types = usePropertyTypes()
  const format = usePropertyFormat()
  const isInEditor = React.use(DataTableEditorContext) !== null
  if (property.type === "checkbox")
    return <DataTableValue type="boolean" value={value === true} />
  if (
    !hasPropertyValue(property, value, types) &&
    getPropertyTableType(property.type, types) !== "boolean"
  )
    return <DataTableValue value={null} />
  // The cell is a button here, and its link stands beside it.
  if (isInEditor && getPropertyLink(property.type, value))
    return (
      <span className="cn-data-table-text">
        {formatPropertyValue(property, value, types, format)}
      </span>
    )
  return (
    <PropertyValue
      property={property}
      value={value}
      className="cn-data-table-property"
    />
  )
}

/** What people type in, of all an editor holds. */
const TYPED =
  "input:not([type=file], [type=hidden], [aria-hidden=true]), textarea"

/** The property's own editor, in a panel over the cell. */
function DataTablePropertyEditor({
  property,
  value,
  ...rules
}: PropertyEditorRules & {
  property: PropertyDefinition
  value: unknown
}) {
  const { cell, editor, start } = useEditorScope("A property's editor")
  const types = usePropertyTypes()
  const [isLeaving, setLeaving] = React.useState(false)
  const panel = React.useRef<HTMLDivElement>(null)
  const { close, columnId, rowId } = editor
  function save(next: unknown) {
    if (isSamePropertyValue(next, value)) return
    cell.getContext().table.options.meta?.editCell?.(rowId, columnId, next)
  }
  function leave() {
    // What was typed is saved as the field lets go of the focus.
    const field = document.activeElement
    if (field instanceof HTMLElement) field.blur()
    setLeaving(true)
  }
  if (property.type === "checkbox" || property.type === "switch")
    return (
      <PropertyEditor
        property={property}
        value={value}
        onValueChange={(next) => start(() => save(next))}
        {...rules}
      >
        <DataTablePropertyToggle />
      </PropertyEditor>
    )
  const layout = getPropertyPanelLayout(property, types)
  const link = getPropertyLink(property.type, value)
  const isField = layout === "field"
  return (
    <>
      <DataTableEditorPopover
        ref={panel}
        data-layout={layout}
        className="cn-properties-popover cn-data-table-property-panel"
        // A field takes the place of its cell; a list opens under it.
        sideOffset={isField ? ({ anchor }) => -anchor.height : undefined}
        // A phone's field, not the list of countries before it.
        initialFocus={() =>
          (isField && panel.current?.querySelector<HTMLElement>(TYPED)) || true
        }
        onLeave={isField ? leave : undefined}
      >
        <PropertyEditor
          property={property}
          value={value}
          onValueChange={save}
          {...rules}
        >
          {isField ? (
            <DataTablePropertyField
              isLeaving={isLeaving}
              onLeavingChange={setLeaving}
              onClose={close}
            />
          ) : (
            <DataTablePropertyPicker onClose={close} />
          )}
        </PropertyEditor>
      </DataTableEditorPopover>
      {link && (
        <PropertyOpenLink
          property={property}
          link={link}
          className="cn-data-table-edit-link"
        />
      )}
    </>
  )
}

function DataTablePropertyToggle() {
  const { property, value, save } = usePropertyEditor()
  const Control = property.type === "switch" ? ControlSwitch : ControlCheckbox
  return (
    <span className="cn-data-table-property-toggle flex">
      <Control
        label={property.name}
        checked={value === true}
        onCheckedChange={save}
      />
    </span>
  )
}

/** A list, a calendar or a color picker, drawn straight into the panel. */
function DataTablePropertyPicker({ onClose }: { onClose: () => void }) {
  const close = React.useRef(onClose)
  React.useEffect(() => {
    close.current = onClose
  })
  const [panel] = React.useState(() => ({ onClose: () => close.current() }))
  return (
    <ControlPanelContext value={panel}>
      <PropertyField />
    </ControlPanelContext>
  )
}

/**
 * A field, which saves as it is left. The panel closes once the value is
 * kept. One that isn't stays with the reason, and leaving again drops it.
 */
function DataTablePropertyField({
  isLeaving,
  onLeavingChange,
  onClose,
}: {
  isLeaving: boolean
  onLeavingChange: (isLeaving: boolean) => void
  onClose: () => void
}) {
  const { error } = usePropertyEditor()
  const container = React.useRef<HTMLDivElement>(null)
  const isWarned = React.useRef(false)
  const hasFocused = React.useRef(false)
  React.useEffect(() => {
    if (!isLeaving) return
    onLeavingChange(false)
    const field = container.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]'
    )
    if (error && !isWarned.current) {
      isWarned.current = true
      field?.focus()
    } else onClose()
  }, [error, isLeaving, onClose, onLeavingChange])
  return (
    <div
      ref={container}
      className="contents"
      onFocus={({ target }) => {
        // Typing replaces what the cell held, as in a sheet.
        if (!hasFocused.current && target instanceof HTMLInputElement)
          target.select()
        hasFocused.current = true
      }}
      onInput={() => {
        isWarned.current = false
      }}
      onKeyDownCapture={(event) => {
        // A field answers both keys itself, by letting go of the focus: the
        // panel leaves once it has.
        if (isImeComposing(event.nativeEvent)) return
        if (event.key !== "Escape" && (event.key !== "Enter" || event.shiftKey))
          return
        const { currentTarget, target } = event
        const isTyping =
          (target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement) &&
          currentTarget.contains(target) &&
          target.getAttribute("aria-expanded") !== "true"
        if (!isTyping) return
        if (event.key === "Escape") isWarned.current = true
        setTimeout(() => onLeavingChange(true))
      }}
    >
      <PropertyField />
    </div>
  )
}

export {
  createPropertyColumns,
  DataTableProperty,
  DataTablePropertyEditor,
  type PropertyColumnsOptions,
}
