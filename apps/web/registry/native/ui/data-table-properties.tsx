// Columns made from a list of properties, so a table says and edits a value
// the way a card, a record and a filter do. It is an item of its own: a table
// with columns of yours never loads the property editors.
import * as React from "react"
import { type RowData } from "@tanstack/react-table"
import { Keyboard, View } from "react-native"

import { usePropertyFormat } from "@/registry/fabricator/shared/hooks/use-property-format"
import {
  PropertyTypesProvider,
  usePropertyTypes,
} from "@/registry/fabricator/shared/hooks/use-property-types"
import { type DataTableColumns } from "@/registry/fabricator/shared/lib/data-table-features"
import {
  getPropertyColumn,
  isSamePropertyValue,
  type PropertyColumnsOptions as PropertyColumnRules,
} from "@/registry/fabricator/shared/lib/property-columns"
import {
  formatPropertyValue,
  getPropertyLink,
  getPropertyTableType,
  hasPropertyValue,
  isChoiceProperty,
} from "@/registry/fabricator/shared/lib/property-model"
import {
  getPropertyType,
  type PropertyDefinition,
  type PropertyTypeMap,
} from "@/registry/fabricator/shared/lib/property-types"
import { PropertyIcon } from "@/registry/native/lib/property-marks"
import { DataTableValue } from "@/registry/native/ui/data-table-cells"
import { getLabels } from "@/registry/native/ui/data-table-context"
import {
  DataTableEditorContext,
  DataTableEditorPopover,
  DataTableEditTrigger,
  DataTableOpenLink,
  useEditorScope,
} from "@/registry/native/ui/data-table-editors"
import {
  PropertyEditor,
  type PropertyEditorProps,
} from "@/registry/native/ui/property-editor"
import { PropertyValue } from "@/registry/native/ui/property-value"
import { Text } from "@/registry/native/ui/text"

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
function createPropertyColumns<TData extends RowData & object>(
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
  // The cell is a button here: its text is no link.
  if (isInEditor && getPropertyLink(property.type, value))
    return (
      <Text numberOfLines={1} className="cn-data-table-text">
        {formatPropertyValue(property, value, types, format)}
      </Text>
    )
  return (
    <PropertyValue
      property={property}
      value={value}
      className="cn-data-table-property"
    />
  )
}

/**
 * How a property edits from its cell: right there, in a field that takes the
 * cell, in a sheet of its own editor's, or in a sheet around its editor.
 */
function getEditorPlace(property: PropertyDefinition, types: PropertyTypeMap) {
  if (getPropertyType(property.type, types).renderEditor) return "panel"
  if (isChoiceProperty(property, types)) return "sheet"
  switch (property.type) {
    case "checkbox":
    case "switch":
      return "cell"
    case "date":
    case "color":
      return "sheet"
    case "date-time":
    case "time":
    case "phone":
    case "rating":
    case "files":
      return "panel"
    default:
      return "field"
  }
}

type DataTablePropertyEditorProps = PropertyEditorRules & {
  property: PropertyDefinition
  value: unknown
}

/** The property's own editor, from a press on the cell. */
function DataTablePropertyEditor(props: DataTablePropertyEditorProps) {
  const { property, value } = props
  const { cell } = useEditorScope("A property's editor")
  const link = getPropertyLink(property.type, value)
  if (!link) return <DataTablePropertyCell {...props} />
  return (
    <View className="min-w-0 flex-row items-center self-stretch">
      <View className="min-w-0 flex-1">
        <DataTablePropertyCell {...props} />
      </View>
      <DataTableOpenLink
        label={getLabels(cell.getContext().table).openLink(String(value))}
        href={link}
      />
    </View>
  )
}

function DataTablePropertyCell({
  property,
  value,
  ...rules
}: DataTablePropertyEditorProps) {
  const { cell, editor, start, onFieldChange } = useEditorScope(
    "A property's editor"
  )
  const types = usePropertyTypes()
  // A sheet is outside the app's own types, so it gets them again.
  const typeList = React.useMemo(() => [...types.values()], [types])
  const [isField, setField] = React.useState(false)
  // A new editor each time, open from the start; the last one stays while
  // its sheet leaves.
  const [openings, setOpenings] = React.useState(0)
  const { close, columnId, rowId } = editor
  function save(next: unknown) {
    if (isSamePropertyValue(next, value)) return
    cell.getContext().table.options.meta?.editCell?.(rowId, columnId, next)
  }
  const shared = { property, value, onValueChange: save, ...rules }
  switch (getEditorPlace(property, types)) {
    case "cell":
      return (
        <PropertyEditor
          {...shared}
          onValueChange={(next) => start(() => save(next))}
        />
      )
    case "field": {
      const change = (isOpen: boolean) => {
        setField(isOpen)
        onFieldChange(isOpen)
      }
      return isField ? (
        <View className="cn-data-table-property-panel self-stretch">
          <PropertyEditor
            {...shared}
            startsOpen
            onClose={() => change(false)}
          />
        </View>
      ) : (
        <DataTableEditTrigger onPress={() => start(() => change(true))} />
      )
    }
    case "sheet":
      return (
        <>
          <DataTableEditTrigger
            onPress={() => start(() => setOpenings((count) => count + 1))}
          />
          {openings > 0 ? (
            // Only its sheet is wanted: the cell is its button.
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              pointerEvents="none"
              className="absolute size-0 overflow-hidden opacity-0"
            >
              <PropertyEditor key={openings} {...shared} startsOpen />
            </View>
          ) : null}
        </>
      )
    case "panel":
      return (
        <DataTableEditorPopover
          onLeave={() => {
            // What was typed is saved as the field lets go of the focus.
            Keyboard.dismiss()
            close()
          }}
        >
          <PropertyTypesProvider types={typeList}>
            <PropertyEditor {...shared} />
          </PropertyTypesProvider>
        </DataTableEditorPopover>
      )
  }
}

export {
  createPropertyColumns,
  DataTableProperty,
  DataTablePropertyEditor,
  type PropertyColumnsOptions,
}
