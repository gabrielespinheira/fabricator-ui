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
  LinkIcon,
  MailIcon,
  MinusIcon,
  PercentIcon,
  SquareCheckIcon,
  TagIcon,
  TypeIcon,
} from "@fabricator-ui/icons-react-native"
import type { CellContext, RowData } from "@tanstack/react-table"
import { Linking, View } from "react-native"

import type {
  DataTableColumnMeta,
  DataTableFeatures,
  DataTableOption,
  DataTableTone,
} from "@/registry/fabricator/shared/hooks/use-data-table"
import {
  DATA_TABLE_LOCALE,
  type DataTableColumnType,
  formatDataTableValue,
  toTimestamp,
} from "@/registry/fabricator/shared/lib/data-table-model"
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

function DataTableStatus({ option }: { option: DataTableOption }) {
  return (
    // A row of its own, so the badge starts its cell whether the cell is a
    // button to edit from, which lays out a row, or plain, which stacks.
    <View className="max-w-full shrink flex-row items-center">
      <Badge
        data-slot="data-table-status"
        variant={TONE_VARIANTS[option.tone ?? "neutral"]}
        className="cn-data-table-status"
      >
        {/* A View's fill can't read the badge's text colour, so the dot takes
            its tone's colour directly. */}
        <View
          aria-hidden
          data-slot="data-table-status-dot"
          data-tone={option.tone ?? "neutral"}
          className="cn-data-table-status-dot"
        />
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
          variant={TONE_VARIANTS[option.tone ?? "neutral"]}
          className="cn-data-table-tag"
        >
          <Text numberOfLines={1}>{option.label}</Text>
        </Badge>
      ))}
    </View>
  )
}

function DataTablePerson({ option }: { option: DataTableOption }) {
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

type DataTableValueProps = {
  type?: DataTableColumnType
  value: unknown
  meta?: DataTableColumnMeta
  locale?: string
  now?: number
}

/** One value drawn the way its column type draws it. */
function DataTableValue({
  type = "text",
  value,
  meta,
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
            accessibilityLabel={meta?.label ?? "Progress"}
            className="cn-data-table-progress-bar"
          />
          <Text className="cn-data-table-progress-value">
            {formatDataTableValue("progress", percent, format)}
          </Text>
        </View>
      )
    }
    case "date": {
      const time = toTimestamp(value)
      if (time === null) return <DataTableEmptyValue />
      return (
        <Text
          data-slot="data-table-date"
          numberOfLines={1}
          accessibilityLabel={formatDataTableValue("date", time, { locale })}
          className="cn-data-table-date"
        >
          {formatDataTableValue("date", time, format)}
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
            accessibilityLabel={value ? "Yes" : "No"}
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
      locale={table.options.meta?.locale}
      now={table.options.meta?.now}
    />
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

export { DataTableCell, DataTableCheckbox, DataTableTypeIcon, DataTableValue }
