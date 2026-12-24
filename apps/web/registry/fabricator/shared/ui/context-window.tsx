"use client"

// Context Window: what fills the model's window and how much is left. The
// used total leads, coloured by the composer meter's levels, over one bar
// with a part per category in the chart series colours and the free space
// as the track. The list under it is the legend: a category that holds
// files opens to them, each removable. Clear and Compact end the panel;
// Compact fills once the window is nearly full. The first load and a
// compaction hold every line of it, so nothing moves when they end. It sits
// in a Popover from the composer's meter or inline in a settings sheet.
import * as React from "react"
import { cn } from "cn"

import {
  type ContextCategory,
  type ContextItem,
  formatContextTokens,
  getContextUsage,
} from "@/registry/bases/__base__/lib/context-window-model"
import { Button, buttonVariants } from "@/registry/bases/__base__/ui/button"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The rows the first load holds when no category is known yet.
const LOADING_LABELS = ["System prompt", "Tools", "Files", "Conversation"]

/** A figure that isn't in yet: the line it will take, with a bar in its place. */
function ContextWindowSkeleton({ children }: { children: string }) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-block text-transparent select-none"
    >
      {children}
      <Skeleton className="cn-context-window-skeleton absolute" />
    </span>
  )
}

/** A category's series colour, in order, as Segmented Meter's parts take. */
function getSeriesColor(index: number) {
  return { "--context-color": `var(--chart-series-${(index % 8) + 1})` }
}

/** A category's row before its count is in, or before its name is. */
function ContextWindowLoadingCategory({
  label,
  index,
  isNamed,
}: {
  label: string
  index: number
  isNamed: boolean
}) {
  return (
    <li
      className="cn-context-window-category"
      style={getSeriesColor(index) as React.CSSProperties}
    >
      <div className="cn-context-window-category-row">
        <span aria-hidden="true" className="cn-context-window-dot" />
        <span className="cn-context-window-category-label">
          {isNamed ? (
            label
          ) : (
            <ContextWindowSkeleton>{label}</ContextWindowSkeleton>
          )}
        </span>
        <span className="cn-context-window-category-value">
          <ContextWindowSkeleton>000K</ContextWindowSkeleton>
        </span>
      </div>
    </li>
  )
}

function ContextWindowCategory({
  category,
  index,
  onRemoveItem,
}: {
  category: ContextCategory
  index: number
  onRemoveItem?: (categoryId: string, item: ContextItem) => void
}) {
  const [isOpen, setOpen] = React.useState(false)
  const itemsId = React.useId()
  const items = category.items ?? []
  const label = (
    <>
      <span aria-hidden="true" className="cn-context-window-dot" />
      <span className="cn-context-window-category-label">{category.label}</span>
      <span className="cn-context-window-category-value">
        {formatContextTokens(category.tokens, category.estimated)}
      </span>
    </>
  )

  return (
    <li
      data-slot="context-window-category"
      className="cn-context-window-category"
      style={getSeriesColor(index) as React.CSSProperties}
    >
      {items.length > 0 ? (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={itemsId}
          className="cn-context-window-category-row cn-context-window-category-toggle"
          onClick={() => setOpen(!isOpen)}
        >
          {label}
          <IconPlaceholder
            lucide="ChevronDownIcon"
            tabler="IconChevronDown"
            hugeicons="ArrowDown01Icon"
            phosphor="CaretDownIcon"
            remixicon="RiArrowDownSLine"
            aria-hidden="true"
            data-open={isOpen || undefined}
            className="cn-context-window-chevron"
          />
        </button>
      ) : (
        <div className="cn-context-window-category-row">{label}</div>
      )}
      {items.length > 0 && isOpen && (
        <ul id={itemsId} className="cn-context-window-items">
          {items.map((item) => (
            <li
              key={item.id}
              data-slot="context-window-item"
              className="cn-context-window-item"
            >
              <span className="cn-context-window-item-label">{item.label}</span>
              <span className="cn-context-window-item-value">
                {formatContextTokens(item.tokens)}
              </span>
              {onRemoveItem && (
                <button
                  type="button"
                  aria-label={`Remove ${item.label}`}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon-xs" }),
                    "cn-context-window-item-remove"
                  )}
                  onClick={() => onRemoveItem(category.id, item)}
                >
                  <IconPlaceholder
                    lucide="XIcon"
                    tabler="IconX"
                    hugeicons="Cancel01Icon"
                    phosphor="XIcon"
                    remixicon="RiCloseLine"
                  />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

type ContextWindowProps = React.ComponentProps<"div"> & {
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
  const titleId = React.useId()
  const usage = getContextUsage(categories, limit)
  const isNearlyFull = usage.level !== "calm"
  // Tokens left, once the limit is known. Compacting, the work takes its place.
  const left = usage.free
  const hasFooter =
    compacting ||
    onClear !== undefined ||
    onCompact !== undefined ||
    left !== undefined

  return (
    // A named group, not a section: several panels on a page would be
    // regions with the same name.
    <div
      role="group"
      aria-labelledby={titleId}
      aria-busy={loading || compacting || undefined}
      data-slot="context-window"
      data-level={usage.level}
      className={cn("cn-context-window", className)}
      {...props}
    >
      <div className="cn-context-window-header">
        <h2 id={titleId} className="cn-context-window-title">
          Context window
        </h2>
        {model && <span className="cn-context-window-model">{model}</span>}
      </div>

      {loading ? (
        <>
          <div className="cn-context-window-summary">
            <div className="cn-context-window-total">
              <span className="cn-context-window-used">
                <ContextWindowSkeleton>000K / 000K</ContextWindowSkeleton>
              </span>
            </div>
            <span className="cn-context-window-percent">
              <ContextWindowSkeleton>00%</ContextWindowSkeleton>
            </span>
            <span className="sr-only">Loading context usage</span>
          </div>
          <Skeleton className="cn-context-window-skeleton-bar" />
          <ul
            aria-label="Categories"
            aria-hidden={categories.length === 0 || undefined}
            className="cn-context-window-categories"
          >
            {categories.length > 0
              ? categories.map((category, index) => (
                  <ContextWindowLoadingCategory
                    key={category.id}
                    label={category.label}
                    index={index}
                    isNamed
                  />
                ))
              : LOADING_LABELS.map((label, index) => (
                  <ContextWindowLoadingCategory
                    key={label}
                    label={label}
                    index={index}
                    isNamed={false}
                  />
                ))}
          </ul>
        </>
      ) : limit === undefined ? (
        <div className="cn-context-window-summary">
          <p className="cn-context-window-total">
            {formatContextTokens(usage.used, usage.isEstimated)} tokens in
            context
          </p>
          <p className="cn-context-window-note">
            This model doesn&apos;t report its window size.
          </p>
        </div>
      ) : (
        <>
          <div className="cn-context-window-summary">
            <p className="cn-context-window-total">
              <span className="cn-context-window-used">
                {formatContextTokens(usage.used, usage.isEstimated)}
              </span>
              <span className="cn-context-window-limit">
                {" "}
                / {formatContextTokens(limit)}
              </span>
            </p>
            <span className="cn-context-window-percent">{usage.percent}%</span>
          </div>
          <div
            role="meter"
            aria-labelledby={titleId}
            aria-valuemin={0}
            aria-valuemax={limit}
            aria-valuenow={Math.min(usage.used, limit)}
            aria-valuetext={`${formatContextTokens(usage.used, usage.isEstimated)} of ${formatContextTokens(limit)} tokens, ${usage.percent}%`}
            data-slot="context-window-bar"
            className="cn-context-window-bar"
          >
            {categories.map((category, index) => (
              <span
                key={category.id}
                className="cn-context-window-segment"
                style={
                  {
                    ...getSeriesColor(index),
                    "--context-share": `${usage.shares[index]}%`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
          {usage.level === "full" && (
            <p className="cn-context-window-note">
              Older turns will be summarised automatically at 100%.
            </p>
          )}
        </>
      )}

      {!loading && categories.length > 0 && (
        <ul aria-label="Categories" className="cn-context-window-categories">
          {categories.map((category, index) => (
            <ContextWindowCategory
              key={category.id}
              category={category}
              index={index}
              onRemoveItem={onRemoveItem}
            />
          ))}
        </ul>
      )}

      {hasFooter && (
        <div
          data-actions={
            onClear || onCompact || onCancelCompact ? true : undefined
          }
          className="cn-context-window-footer"
        >
          <div className="cn-context-window-footer-start">
            {compacting ? (
              <>
                {/* Without a Compact button to turn, it leads the line. */}
                {!onCompact && (
                  <Spinner aria-hidden className="cn-context-window-spinner" />
                )}
                <span className="cn-context-window-footer-label">
                  Summarising
                </span>
                {onCancelCompact && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="cn-context-window-action"
                    onClick={onCancelCompact}
                  >
                    Cancel
                  </Button>
                )}
              </>
            ) : left !== undefined ? (
              <span className="cn-context-window-footer-label">
                {loading ? (
                  <ContextWindowSkeleton>000K left</ContextWindowSkeleton>
                ) : (
                  `${formatContextTokens(left)} left`
                )}
              </span>
            ) : null}
          </div>
          {/* Clear and Compact keep their places, and Cancel comes in beside
              the line it ends: under the pointer, the second click of a double
              click would land on whatever had moved there. */}
          {onClear && !(compacting && onCancelCompact) ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={loading || compacting}
              className="cn-context-window-action"
              onClick={onClear}
            >
              Clear
            </Button>
          ) : null}
          {onCompact ? (
            <Button
              variant={isNearlyFull ? "default" : "outline"}
              size="sm"
              disabled={loading}
              loading={compacting}
              className="cn-context-window-action"
              onClick={onCompact}
            >
              Compact
            </Button>
          ) : null}
        </div>
      )}
      <span role="status" className="sr-only">
        {compacting ? "Summarising older turns" : ""}
      </span>
    </div>
  )
}

export { ContextWindow, type ContextCategory, type ContextItem }
