import * as React from "react"
import {
  ArrowUpRightIcon,
  CalendarIcon,
  CheckIcon,
  CircleDotIcon,
  CircleUserRoundIcon,
  DollarSignIcon,
  GaugeIcon,
  HashIcon,
  IconProvider,
  LinkIcon,
  MailIcon,
  MinusIcon,
  PercentIcon,
  SquareCheckIcon,
  TagIcon,
  TypeIcon,
} from "@fabricator-ui/icons-react-native"
import type {
  CellContext,
  Column,
  HeaderContext,
  RowData,
} from "@tanstack/react-table"
import { Linking, View } from "react-native"

import type {
  DataTableColumnMeta,
  DataTableFeatures,
  DataTableOption,
  DataTableTone,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import {
  DATA_TABLE_LABELS,
  type DataTableLabels,
} from "@/registry/fabricator/shared/lib/data-table-labels"
import {
  DATA_TABLE_LOCALE,
  type DataTableColumnType,
  formatDataTableValue,
  toTimestamp,
} from "@/registry/fabricator/shared/lib/data-table-model"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/native/ui/avatar"
import { Badge } from "@/registry/native/ui/badge"
import { Checkbox } from "@/registry/native/ui/checkbox"
import { Progress } from "@/registry/native/ui/progress"
import { Text, TextStyle } from "@/registry/native/ui/text"

// What a Data Table cell shows for each column type, as on the website:
// statuses and tags are tinted badges, people an avatar and a name, progress
// a bar with its figure, links the host with an arrow.

const TONE_VARIANTS = {
  neutral: "secondary",
  info: "info",
  success: "success",
  warning: "warning",
  destructive: "error",
} as const satisfies Record<DataTableTone, string>

type OptionLook = Pick<DataTableOption, "tone" | "color">

function getOption(
  meta: DataTableColumnMeta | undefined,
  value: unknown
): DataTableOption {
  const key = String(value)
  return (
    meta?.options?.find((option) => option.value === key) ?? {
      value: key,
      label: key,
    }
  )
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

function getHost(url: string) {
  return url
    .replace(/^[a-z]+:\/\//i, "")
    .replace(/^www\./, "")
    .split("/")[0]
}

function DataTableCheckbox(
  props: React.ComponentProps<typeof Checkbox> & {
    checked: boolean
    indeterminate?: boolean
    onCheckedChange: (checked: boolean) => void
  }
) {
  return (
    <Checkbox
      data-slot="data-table-checkbox"
      className="cn-data-table-checkbox"
      {...props}
    />
  )
}

function DataTableEmptyValue() {
  return (
    <Text
      data-slot="data-table-empty-value"
      className="cn-data-table-empty-value"
    >
      –
    </Text>
  )
}

/** A color of the app's own stays in the dot, where it can't hurt the text. */
function getOptionVariant({ tone, color }: OptionLook) {
  return TONE_VARIANTS[color ? "neutral" : (tone ?? "neutral")]
}

// A View's fill can't read the badge's text colour, so the dot takes its
// tone's colour directly.
function DataTableDot({ tone = "neutral" }: Pick<DataTableOption, "tone">) {
  return (
    <View
      aria-hidden
      data-slot="data-table-status-dot"
      data-tone={tone}
      className="cn-data-table-status-dot"
    />
  )
}

function DataTableColorDot({ color }: { color: string }) {
  const getMark = usePaletteMark()
  return (
    <View
      aria-hidden
      data-slot="data-table-status-dot"
      className="cn-data-table-status-dot"
      style={{ backgroundColor: getMark(color) }}
    />
  )
}

function DataTableStatus({
  option,
}: {
  option: OptionLook & Pick<DataTableOption, "label">
}) {
  return (
    // A row of its own, so the badge starts its cell whether the cell is a
    // button to edit from, which lays out a row, or plain, which stacks.
    <View className="max-w-full shrink flex-row items-center">
      <Badge
        data-slot="data-table-status"
        variant={getOptionVariant(option)}
        className="cn-data-table-status"
      >
        {option.color ? (
          <DataTableColorDot color={option.color} />
        ) : (
          <DataTableDot tone={option.tone} />
        )}
        <Text numberOfLines={1}>{option.label}</Text>
      </Badge>
    </View>
  )
}

// Tags that don't fit are clipped at the cell's edge, never scrolled: a
// scroller inside a cell would catch the swipe meant for the table.
function DataTableTags({
  meta,
  values,
}: {
  meta?: DataTableColumnMeta
  values: unknown[]
}) {
  if (values.length === 0) return <DataTableEmptyValue />
  const options = values.map((value) => getOption(meta, value))
  return (
    <View
      data-slot="data-table-tags"
      accessibilityLabel={options.map((option) => option.label).join(", ")}
      className="cn-data-table-tags flex-row items-center"
    >
      {options.map((option) => (
        <Badge
          key={option.value}
          variant={getOptionVariant(option)}
          className="cn-data-table-tag"
        >
          {option.color ? <DataTableColorDot color={option.color} /> : null}
          <Text numberOfLines={1}>{option.label}</Text>
        </Badge>
      ))}
    </View>
  )
}

function DataTablePerson({
  option,
}: {
  option: Pick<DataTableOption, "label" | "image">
}) {
  return (
    <View
      data-slot="data-table-person"
      className="cn-data-table-person flex-row items-center"
    >
      <Avatar size="sm" className="cn-data-table-person-avatar">
        {option.image ? <AvatarImage source={{ uri: option.image }} /> : null}
        <AvatarFallback className="cn-data-table-person-fallback">
          {getInitials(option.label)}
        </AvatarFallback>
      </Avatar>
      <Text numberOfLines={1} className="cn-data-table-person-name">
        {option.label}
      </Text>
    </View>
  )
}

/** What a group's header shows: a person, a status, or plain text. */
function DataTableGroupValue({
  type,
  group,
}: {
  type?: DataTableColumnType
  group: Pick<DataTableOption, "label" | "tone" | "color" | "image">
}) {
  if (type === "person" || group.image)
    return <DataTablePerson option={group} />
  if (type === "status" || type === "tags" || group.tone || group.color)
    return <DataTableStatus option={group} />
  return (
    <Text numberOfLines={1} className="shrink">
      {group.label}
    </Text>
  )
}

type DataTableValueProps = {
  type?: DataTableColumnType
  value: unknown
  meta?: DataTableColumnMeta
  labels?: DataTableLabels
  locale?: string
  now?: number
}

/** One value drawn the way its column type draws it. */
function DataTableValue({
  type = "text",
  value,
  meta,
  labels = DATA_TABLE_LABELS,
  locale = DATA_TABLE_LOCALE,
  now,
}: DataTableValueProps) {
  const format = { ...meta?.format, locale, now }
  const blank =
    value === null ||
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  if (blank && type !== "boolean") return <DataTableEmptyValue />

  switch (type) {
    case "number":
    case "currency":
    case "percent":
      return (
        <Text
          data-slot="data-table-number"
          numberOfLines={1}
          className="cn-data-table-number"
        >
          {formatDataTableValue(type, value, format)}
        </Text>
      )
    case "progress": {
      const percent = Math.min(100, Math.max(0, Number(value)))
      return (
        <View
          data-slot="data-table-progress"
          className="cn-data-table-progress flex-row items-center"
        >
          <Progress
            value={percent}
            accessibilityLabel={meta?.label ?? labels.progress}
            className="cn-data-table-progress-bar"
          />
          <Text className="cn-data-table-progress-value">
            {formatDataTableValue("progress", percent, format)}
          </Text>
        </View>
      )
    }
    case "date": {
      if (toTimestamp(value) === null) return <DataTableEmptyValue />
      return (
        <Text
          data-slot="data-table-date"
          numberOfLines={1}
          accessibilityLabel={formatDataTableValue("date", value, { locale })}
          className="cn-data-table-date"
        >
          {formatDataTableValue("date", value, format)}
        </Text>
      )
    }
    case "status":
      return <DataTableStatus option={getOption(meta, value)} />
    case "tags":
      return (
        <DataTableTags
          meta={meta}
          values={Array.isArray(value) ? value : [value]}
        />
      )
    case "person":
      return <DataTablePerson option={getOption(meta, value)} />
    case "link":
    case "email": {
      const text = String(value)
      const url = type === "email" ? `mailto:${text}` : text
      const isOpenable = /^(https?:\/\/|mailto:)/i.test(url)
      return (
        <TextStyle className="cn-data-table-link-text">
          <View
            data-slot="data-table-link"
            role={isOpenable ? "link" : undefined}
            className="cn-data-table-link flex-row items-center"
          >
            <Text
              numberOfLines={1}
              className="shrink"
              onPress={isOpenable ? () => void Linking.openURL(url) : undefined}
            >
              {type === "link" ? getHost(text) : text}
            </Text>
            {type === "link" ? (
              <View className="cn-data-table-link-icon">
                <ArrowUpRightIcon size={12} />
              </View>
            ) : null}
          </View>
        </TextStyle>
      )
    }
    case "boolean":
      return (
        <TextStyle
          data-checked={Boolean(value)}
          className="cn-data-table-boolean-icon"
        >
          <View
            data-slot="data-table-boolean"
            accessibilityLabel={value ? labels.yes : labels.no}
            className="cn-data-table-boolean"
          >
            {value ? <CheckIcon size={16} /> : <MinusIcon size={16} />}
          </View>
        </TextStyle>
      )
    default:
      return (
        <Text
          data-slot="data-table-text"
          data-primary={Boolean(meta?.primary)}
          numberOfLines={1}
          className="cn-data-table-text"
        >
          {formatDataTableValue("text", value, format)}
        </Text>
      )
  }
}

/** The default cell of every Data Table column: the value, drawn by type. */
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
      labels={table.options.meta?.labels}
      locale={table.options.meta?.locale}
      now={table.options.meta?.now}
    />
  )
}

/** A column's name in its header, menus and announcements. */
function getColumnLabel<TData extends RowData>(
  column: Column<DataTableFeatures, TData, unknown>
) {
  const { meta, header } = column.columnDef
  return meta?.label ?? (typeof header === "string" ? header : column.id)
}

/** Whether a column draws its header itself, with a component or a node. */
function hasOwnHeader<TData extends RowData>(
  column: Column<DataTableFeatures, TData, unknown>
) {
  const { header } = column.columnDef
  return (
    header != null &&
    typeof header !== "string" &&
    header !== DataTableHeaderLabel
  )
}

/** The default header of every column: its label. A column's own `header` replaces it. */
function DataTableHeaderLabel<TData extends RowData>({
  column,
}: HeaderContext<DataTableFeatures, TData, unknown>) {
  return (
    <Text numberOfLines={1} className="cn-data-table-sort-label">
      {getColumnLabel(column)}
    </Text>
  )
}

const TYPE_ICONS = {
  text: TypeIcon,
  number: HashIcon,
  currency: DollarSignIcon,
  percent: PercentIcon,
  progress: GaugeIcon,
  date: CalendarIcon,
  status: CircleDotIcon,
  tags: TagIcon,
  person: CircleUserRoundIcon,
  link: LinkIcon,
  email: MailIcon,
  boolean: SquareCheckIcon,
} satisfies Record<DataTableColumnType, unknown>

/** A column's own icon, or its type's. */
function DataTableColumnIcon({
  meta,
  size = 16,
}: {
  meta?: DataTableColumnMeta
  size?: number
}) {
  const Own = meta?.icon
  if (!Own) return <DataTableTypeIcon type={meta?.type} size={size} />
  return (
    <IconProvider size={size}>
      <Own />
    </IconProvider>
  )
}

/** The header's icon for a column type. */
function DataTableTypeIcon({
  type,
  size = 16,
}: {
  type?: DataTableColumnType
  size?: number
}) {
  const Icon = TYPE_ICONS[type ?? "text"] ?? TypeIcon
  return <Icon size={size} />
}

export {
  DataTableCell,
  DataTableCheckbox,
  DataTableColorDot,
  DataTableColumnIcon,
  DataTableEmptyValue,
  DataTableGroupValue,
  DataTableHeaderLabel,
  DataTableTypeIcon,
  DataTableValue,
  getColumnLabel,
  hasOwnHeader,
}
