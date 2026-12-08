import * as React from "react"
import { ChevronDownIcon, XIcon } from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  formatContextTokens,
  getContextUsage,
  type ContextCategory,
  type ContextItem,
} from "@/registry/fabricator/shared/lib/context-window-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Button } from "@/registry/native/ui/button"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Context Window, as the website's: the used total in the meter's level
// colour, one bar with a part per category in the chart series colours, the
// categories as its legend, then tokens left, Clear and Compact.

const SERIES_TOKENS = Array.from(
  { length: 8 },
  (_, index) => `--chart-series-${index + 1}`
)

function getSeriesColor(colors: readonly unknown[], index: number) {
  const color = colors[index % colors.length]
  return typeof color === "string" ? color : undefined
}

// The used total's colour per level. One cva() per class, where the build
// reaches the placeholder.
const USED_CLASS_NAMES = {
  calm: cva("cn-context-window-used"),
  high: cva("cn-context-window-used cn-context-window-used-high"),
  full: cva("cn-context-window-used cn-context-window-used-full"),
}

function ContextWindowCategory({
  category,
  color,
  onRemoveItem,
}: {
  category: ContextCategory
  color: string | undefined
  onRemoveItem?: (categoryId: string, item: ContextItem) => void
}) {
  const [isOpen, setOpen] = React.useState(false)
  const items = category.items ?? []
  const value = formatContextTokens(category.tokens, category.estimated)
  const label = (
    <>
      <View
        className="cn-context-window-dot"
        style={{ backgroundColor: color }}
      />
      <Text numberOfLines={1} className="cn-context-window-category-label">
        {category.label}
      </Text>
      <Text className="cn-context-window-category-value">{value}</Text>
    </>
  )

  // The chevron and a file's remove serve caption-size rows: the smallest
  // icon step.
  const auxiliaryIconSize = parseNumber(useCSSVariable("--density-icon-12"), 12)
  return (
    <View
      role="listitem"
      data-slot="context-window-category"
      className="cn-context-window-category"
    >
      {items.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${category.label}, ${value}`}
          accessibilityState={{ expanded: isOpen }}
          className="cn-context-window-category-row cn-context-window-category-toggle"
          onPress={() => setOpen(!isOpen)}
        >
          {label}
          <TextStyle className="cn-context-window-chevron">
            <View
              style={{ transform: [{ rotate: isOpen ? "180deg" : "0deg" }] }}
            >
              <ChevronDownIcon size={auxiliaryIconSize} />
            </View>
          </TextStyle>
        </Pressable>
      ) : (
        <View
          accessible
          accessibilityLabel={`${category.label}, ${value}`}
          className="cn-context-window-category-row"
        >
          {label}
        </View>
      )}
      {items.length > 0 && isOpen && (
        <View role="list" className="cn-context-window-items">
          {items.map((item) => (
            <View
              key={item.id}
              role="listitem"
              data-slot="context-window-item"
              className="cn-context-window-item"
            >
              <Text numberOfLines={1} className="cn-context-window-item-label">
                {item.label}
              </Text>
              <Text className="cn-context-window-item-value">
                {formatContextTokens(item.tokens)}
              </Text>
              {onRemoveItem && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  accessibilityLabel={`Remove ${item.label}`}
                  className="cn-context-window-item-remove"
                  onPress={() => onRemoveItem(category.id, item)}
                >
                  <XIcon size={auxiliaryIconSize} />
                </Button>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

type ContextWindowProps = React.ComponentProps<typeof View> & {
  /** The model whose window this is, shown beside the title. */
  model?: string
  /** The window's size in tokens. Leave out when the model doesn't say. */
  limit?: number
  categories: readonly ContextCategory[]
  /** The first usage hasn't come back yet. */
  loading?: boolean
  /** A compaction is running: the footer shows it until categories update. */
  compacting?: boolean
  onRemoveItem?: (categoryId: string, item: ContextItem) => void
  onClear?: () => void
  onCompact?: () => void
  onCancelCompact?: () => void
}

function ContextWindow({
  model,
  limit,
  categories,
  loading = false,
  compacting = false,
  onRemoveItem,
  onClear,
  onCompact,
  onCancelCompact,
  className,
  ...props
}: ContextWindowProps) {
  const usage = getContextUsage(categories, limit)
  const colors = useCSSVariable(SERIES_TOKENS)
  const isNearlyFull = usage.level !== "calm"
  // Tokens left, once the first usage is in and the limit is known.
  const left = loading ? undefined : usage.free
  const hasFooter =
    onClear !== undefined || onCompact !== undefined || left !== undefined

  return (
    <View
      aria-busy={loading || compacting}
      data-slot="context-window"
      data-level={usage.level}
      className={cn("cn-context-window", className)}
      {...props}
    >
      <View className="cn-context-window-header">
        <Text role="heading" className="cn-context-window-title">
          Context window
        </Text>
        {model && (
          <Text numberOfLines={1} className="cn-context-window-model">
            {model}
          </Text>
        )}
      </View>

      {loading ? (
        <View
          accessible
          accessibilityLabel="Loading context usage"
          className="cn-context-window-loading"
        >
          <Skeleton className="cn-context-window-skeleton-total" />
          <Skeleton className="cn-context-window-skeleton-bar" />
        </View>
      ) : limit === undefined ? (
        <View className="cn-context-window-summary">
          <Text className="cn-context-window-total">
            {formatContextTokens(usage.used, usage.isEstimated)} tokens in
            context
          </Text>
          <Text className="cn-context-window-note">
            This model doesn&apos;t report its window size.
          </Text>
        </View>
      ) : (
        <>
          <View className="cn-context-window-summary">
            <Text className="cn-context-window-total">
              <Text className={USED_CLASS_NAMES[usage.level]()}>
                {formatContextTokens(usage.used, usage.isEstimated)}
              </Text>
              <Text className="cn-context-window-limit">
                {" "}
                / {formatContextTokens(limit)}
              </Text>
            </Text>
            <Text className="cn-context-window-percent">{usage.percent}%</Text>
          </View>
          <View
            role="progressbar"
            accessibilityLabel="Context window"
            accessibilityValue={{
              min: 0,
              max: limit,
              now: Math.min(usage.used, limit),
              text: `${formatContextTokens(usage.used, usage.isEstimated)} of ${formatContextTokens(limit)} tokens, ${usage.percent}%`,
            }}
            data-slot="context-window-bar"
            className="cn-context-window-bar"
          >
            {categories.map((category, index) => (
              <View
                key={category.id}
                className="cn-context-window-segment"
                style={{
                  width: `${usage.shares[index]}%`,
                  backgroundColor: getSeriesColor(colors, index),
                }}
              />
            ))}
          </View>
          {usage.level === "full" && (
            <Text className="cn-context-window-note">
              Older turns will be summarised automatically at 100%.
            </Text>
          )}
        </>
      )}

      {!loading && categories.length > 0 && (
        <View
          role="list"
          aria-label="Categories"
          className="cn-context-window-categories"
        >
          {categories.map((category, index) => (
            <ContextWindowCategory
              key={category.id}
              category={category}
              color={getSeriesColor(colors, index)}
              onRemoveItem={onRemoveItem}
            />
          ))}
        </View>
      )}

      {compacting ? (
        <View
          accessibilityLiveRegion="polite"
          className="cn-context-window-footer"
        >
          <Spinner className="cn-context-window-spinner" aria-hidden />
          <Text className="cn-context-window-footer-label">
            Summarising older turns
          </Text>
          {onCancelCompact && (
            <Button
              variant="ghost"
              size="sm"
              className="cn-context-window-action"
              onPress={onCancelCompact}
            >
              Cancel
            </Button>
          )}
        </View>
      ) : (
        hasFooter && (
          <View className="cn-context-window-footer">
            {left !== undefined && (
              <Text className="cn-context-window-footer-label">
                {formatContextTokens(left)} left
              </Text>
            )}
            {onClear && (
              <Button
                variant="ghost"
                size="sm"
                disabled={loading}
                className="cn-context-window-action"
                onPress={onClear}
              >
                Clear
              </Button>
            )}
            {onCompact && (
              <Button
                variant={isNearlyFull ? "default" : "outline"}
                size="sm"
                disabled={loading}
                className="cn-context-window-action"
                onPress={onCompact}
              >
                Compact
              </Button>
            )}
          </View>
        )
      )}
    </View>
  )
}

export { ContextWindow, type ContextCategory, type ContextItem }
