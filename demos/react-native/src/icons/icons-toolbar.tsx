// The website's icon filters, on a phone: the sets, then search, category,
// size, brand colour and stroke.
import * as React from "react"
import { View } from "react-native"

import {
  type CategoryOption,
  hasStrokeWidth,
  ICON_TAB_LABELS,
  ICON_TABS,
  type IconTab,
  PREVIEW_SIZES,
  PREVIEW_STROKE,
} from "@/lib/icon-explorer"
import { Button } from "@/registry/native/ui/button"
import { Input } from "@/registry/native/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import { Slider } from "@/registry/native/ui/slider"
import { Text } from "@/registry/native/ui/text"

const ALL = "all"
const SIZE_ITEMS = PREVIEW_SIZES.map((value) => ({
  value,
  label: `${value} px`,
}))
const COLOR_ITEMS = [
  { value: "mono", label: "One colour" },
  { value: "brand", label: "Brand colour" },
] as const

export type IconFilters = {
  query: string
  tab: IconTab
  category: string | null
  size: number
  stroke: number
  isBrandColor: boolean
}

function FilterSelect<Value extends string | number>({
  label,
  caption,
  items,
  value,
  onChange,
  className,
}: {
  label: string
  caption?: string
  items: readonly { value: Value; label: string }[]
  value: Value
  onChange: (value: Value) => void
  className?: string
}) {
  return (
    <Select<Value>
      items={items}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next)
      }}
    >
      <SelectTrigger accessibilityLabel={label} className={className}>
        {caption ? (
          <Text className="text-muted-foreground">{caption}</Text>
        ) : null}
        <SelectValue className="shrink" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

export function IconsToolbar({
  filters,
  categories,
  onChange,
}: {
  filters: IconFilters
  categories: CategoryOption[]
  onChange: (next: Partial<IconFilters>) => void
}) {
  const { query, tab, category, size, stroke, isBrandColor } = filters
  const hasStroke = tab === ALL || hasStrokeWidth(tab)
  const hasBrandColor = tab === ALL || tab === "brands"
  const searchLabel = tab === "emoji" ? "Search emoji" : "Search icons"
  const hasGroups = tab === "brands" || tab === "emoji"
  const categoryItems = [
    { value: ALL, label: hasGroups ? "All groups" : "All categories" },
    ...categories,
  ]
  return (
    <View className="gap-3">
      {/* Every set at once: a segmented control owns sideways drags, so a
          scrolling row of tabs can't scroll on a phone. */}
      <View
        role="radiogroup"
        accessibilityLabel="Icon set"
        className="flex-row flex-wrap gap-2"
      >
        {ICON_TABS.map((name) => (
          <Button
            key={name}
            size="sm"
            role="radio"
            accessibilityState={{ checked: name === tab }}
            variant={name === tab ? "default" : "outline"}
            onPress={() => {
              if (name !== tab) onChange({ tab: name, category: null })
            }}
          >
            {ICON_TAB_LABELS[name]}
          </Button>
        ))}
      </View>
      <Input
        accessibilityLabel={searchLabel}
        placeholder={searchLabel}
        value={query}
        onChangeText={(next) => onChange({ query: next })}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      <View className="flex-row flex-wrap gap-2">
        <FilterSelect
          label={hasGroups ? "Filter by group" : "Filter by category"}
          items={categoryItems}
          value={category ?? ALL}
          onChange={(value) =>
            onChange({ category: value === ALL ? null : value })
          }
          className="min-w-40 flex-1"
        />
        <FilterSelect
          label="Preview size"
          caption="Size"
          items={SIZE_ITEMS}
          value={size}
          onChange={(value) => onChange({ size: value })}
        />
        {hasBrandColor ? (
          <FilterSelect
            label="Brand colour"
            items={COLOR_ITEMS}
            value={isBrandColor ? "brand" : "mono"}
            onChange={(value) => onChange({ isBrandColor: value === "brand" })}
          />
        ) : null}
      </View>
      {hasStroke ? (
        <View className="h-(--density-36) flex-row items-center gap-3 rounded-(--radius-control) border border-border px-3">
          <Text className="text-(length:--density-text-13) text-muted-foreground">
            Stroke
          </Text>
          <Slider
            accessibilityLabel="Stroke width"
            size="sm"
            min={PREVIEW_STROKE.min}
            max={PREVIEW_STROKE.max}
            step={PREVIEW_STROKE.step}
            value={[stroke]}
            onValueChange={(value) => {
              const width = typeof value === "number" ? value : value[0]
              if (width !== undefined) onChange({ stroke: width })
            }}
            className="flex-1"
          />
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no"
            className="w-10 text-end text-(length:--density-text-13) tabular-nums"
          >
            {stroke.toFixed(2)}
          </Text>
        </View>
      ) : null}
    </View>
  )
}
