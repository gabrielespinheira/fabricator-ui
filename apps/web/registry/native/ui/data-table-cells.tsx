import * as React from "react"
import {
  CalendarIcon,
  CheckSquareIcon,
  HashIcon,
  TypeIcon,
} from "@fabricator-ui/icons-react-native"
import type { CellContext, RowData } from "@tanstack/react-table"
import { Linking, View } from "react-native"

import type {
  DataTableFeatures,
  DataTableColumnMeta,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import {
  formatDataTableValue,
  type DataTableColumnType,
} from "@/registry/fabricator/shared/lib/data-table-model"
import { Checkbox } from "@/registry/native/ui/checkbox"
import { Text } from "@/registry/native/ui/text"

function DataTableCheckbox(
  props: React.ComponentProps<typeof Checkbox> & {
    checked: boolean
    indeterminate?: boolean
    onCheckedChange: (checked: boolean) => void
  }
) {
  return <Checkbox data-slot="data-table-checkbox" {...props} />
}

type ValueProps = {
  type?: DataTableColumnType
  value: unknown
  meta?: DataTableColumnMeta
  locale?: string
  now?: number
}
function DataTableValue({
  type = "text",
  value,
  meta,
  locale,
  now,
}: ValueProps) {
  const label = (item: unknown) =>
    meta?.options?.find((option) => option.value === item)?.label ??
    formatDataTableValue(type, item, { ...meta?.format, locale, now })
  const formatted = Array.isArray(value)
    ? value.map(label).join(", ")
    : label(value)
  if (!formatted)
    return (
      <Text
        data-slot="data-table-empty-value"
        className="cn-data-table-empty-value"
      >
        –
      </Text>
    )
  switch (type) {
    case "date":
      return (
        <Text data-slot="data-table-date" className="cn-data-table-date">
          {formatted}
        </Text>
      )
    case "currency":
    case "percent":
    case "number":
      return (
        <Text data-slot="data-table-number" className="cn-data-table-number">
          {formatted}
        </Text>
      )
    case "boolean":
      return (
        <Text data-slot="data-table-boolean" className="cn-data-table-boolean">
          {formatted}
        </Text>
      )
    case "progress":
      return (
        <Text
          data-slot="data-table-progress"
          className="cn-data-table-progress"
        >
          {formatted}
        </Text>
      )
    case "status":
      return (
        <Text data-slot="data-table-status" className="cn-data-table-status">
          {formatted}
        </Text>
      )
    case "person":
      return (
        <Text data-slot="data-table-person" className="cn-data-table-person">
          {formatted}
        </Text>
      )
    case "tags":
      return (
        <Text data-slot="data-table-tags" className="cn-data-table-tags">
          {formatted}
        </Text>
      )
    case "link":
    case "email": {
      const url = type === "email" ? `mailto:${formatted}` : formatted
      if (/^(https?:\/\/|mailto:)/i.test(url))
        return (
          <Text
            role="link"
            data-slot="data-table-link"
            className="cn-data-table-link"
            onPress={() => void Linking.openURL(url)}
          >
            {formatted}
          </Text>
        )
    }
  }
  return (
    <View data-slot="data-table-text">
      <Text
        numberOfLines={1}
        className="cn-data-table-text"
        style={{ fontWeight: meta?.primary ? "500" : "400" }}
      >
        {formatted}
      </Text>
    </View>
  )
}

function DataTableCell<TData extends RowData>({
  column,
  getValue,
  table,
}: CellContext<DataTableFeatures, TData, unknown>) {
  const meta = column.columnDef.meta
  return (
    <DataTableValue
      type={meta?.type}
      value={getValue()}
      meta={meta}
      locale={table.options.meta?.locale}
      now={table.options.meta?.now}
    />
  )
}

function DataTableTypeIcon({ type }: { type?: DataTableColumnType }) {
  const Icon =
    type === "date"
      ? CalendarIcon
      : type === "boolean"
        ? CheckSquareIcon
        : type === "number" || type === "currency" || type === "percent"
          ? HashIcon
          : TypeIcon
  return <Icon size={16} />
}
export { DataTableCell, DataTableCheckbox, DataTableTypeIcon, DataTableValue }
