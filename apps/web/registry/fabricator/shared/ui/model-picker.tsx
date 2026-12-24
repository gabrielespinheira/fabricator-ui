"use client"

import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import {
  getEffortEnergy,
  getEffortHueShift,
  getEffortIndexAtPoint,
  getEffortKeyIndex,
  getEffortState,
  getModelPickerRowIndex,
  getModelPickerTypeaheadIndex,
} from "@/registry/bases/__base__/lib/model-picker-model"
import { pauseUnseen } from "@/registry/bases/__base__/lib/motion-policy"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The model switcher's panel: an effort slider for the model in use, Auto
// and other routing tiles, and the models grouped by provider. It is the
// content of a popover of your own (from a Chat Input's model button, for
// one), so it fits every base. modelPickerContentVariants gives that popover
// the picker's shape: a corner a step rounder than a popover's, an inset the
// rows' corners are concentric with, and no gap.
//
// Each view of the popover (the effort, the models, a setting) is its own
// panel. Inside one, the rows work as a menu's do: Up and Down move between
// them, Home and End jump, typing a name moves to it, Right opens a
// ModelPickerViewTrigger, and Left, Backspace or Escape press the view's
// ModelPickerBack. Focus follows the views: a new view focuses its selected
// row, and going back lands on the row that opened it.

// The effort's energy: a sheen across the fill, a glow under it, and at the
// top level a halo round the thumb and sparks streaming along the fill into
// it; and the trigger meter's bars. Only transforms and opacity animate; the style map sets which run at
// each energy and their pace, and drops them for reduced motion.
const MODEL_PICKER_STYLES = `
@keyframes fabricator-model-picker-sheen {
  from { transform: translateX(-100%); }
  to { transform: translateX(100%); }
}
@keyframes fabricator-model-picker-glow {
  0%, 100% { opacity: var(--model-picker-effort-glow-from, 0.4); }
  50% { opacity: var(--model-picker-effort-glow-to, 0.8); }
}
@keyframes fabricator-model-picker-halo {
  from { transform: scale(1); opacity: 0.6; }
  to { transform: scale(var(--model-picker-effort-halo-scale, 1.5)); opacity: 0; }
}
@keyframes fabricator-model-picker-spark {
  0% { transform: translateX(0); opacity: 0; }
  20%, 70% { opacity: 1; }
  100% { transform: translateX(100%); opacity: 0; }
}
@keyframes fabricator-model-picker-bar {
  0%, 100% { transform: scaleY(1); }
  50% { transform: scaleY(var(--model-picker-effort-bar-low, 0.6)); }
}
`

function ModelPickerStyles() {
  return (
    <style href="fabricator-model-picker" precedence="components">
      {MODEL_PICKER_STYLES}
    </style>
  )
}

// What a panel's arrows move between: its buttons, the effort slider and
// anything else in the tab order.
const ROW_SELECTOR =
  'button:not(:disabled), [role="slider"], [tabindex]:not([tabindex="-1"])'

// How a view changed, kept on the element that holds the panels (the
// popover's content), so the next panel knows where focus goes.
type ViewMemory = {
  /** Where each open view's trigger sat among its panel's rows. */
  stack: number[]
  intent: "forward" | "back" | "select" | null
}
const viewMemory = new WeakMap<Element, ViewMemory>()

function getRows(panel: HTMLElement) {
  return Array.from(panel.querySelectorAll<HTMLElement>(ROW_SELECTOR)).filter(
    (row) => row.closest("[data-slot=model-picker]") === panel
  )
}

function getRowLabel(row: HTMLElement) {
  return (
    row.querySelector("[data-slot=model-picker-item-name]")?.textContent ??
    row.getAttribute("aria-label") ??
    row.textContent ??
    ""
  )
}

/** Notes how the view is about to change, from a press inside a panel. */
function rememberIntent(
  element: HTMLElement,
  intent: NonNullable<ViewMemory["intent"]>
) {
  const panel = element.closest<HTMLElement>("[data-slot=model-picker]")
  const holder = panel?.parentElement
  if (!panel || !holder) return
  const memory = viewMemory.get(holder) ?? { stack: [], intent: null }
  if (intent === "forward") memory.stack.push(getRows(panel).indexOf(element))
  memory.intent = intent
  viewMemory.set(holder, memory)
  // A press that changes no view leaves nothing behind for the next one.
  requestAnimationFrame(() => {
    if (memory.intent === intent) memory.intent = null
  })
}

/**
 * Classes for the popover the picker sits in: its corner, its inset (which
 * the rows' corners are concentric with) and no gap. Pass a width with
 * `className`.
 */
const modelPickerContentVariants = cva("cn-model-picker-content")

/** The panel, inside a popover's content: scrolls past its max height. */
function ModelPicker({
  className,
  children,
  onKeyDown,
  onClickCapture,
  ref,
  ...props
}: React.ComponentProps<"div">) {
  const panelRef = React.useRef<HTMLDivElement | null>(null)
  const typed = React.useRef({ query: "", timer: 0 })

  // After a press changes the view, the panel takes focus: the row that
  // opened the view when going back, else the selected row or the first.
  // Views often reuse one panel, so this checks after every render.
  React.useLayoutEffect(() => {
    const panel = panelRef.current
    const holder = panel?.parentElement
    const memory = holder ? viewMemory.get(holder) : undefined
    if (!panel || !memory?.intent) return
    const rows = getRows(panel)
    const back = memory.intent === "back" ? memory.stack.pop() : undefined
    if (memory.intent === "select") memory.stack.length = 0
    memory.intent = null
    const target =
      (back !== undefined ? rows[back] : undefined) ??
      panel.querySelector<HTMLElement>("[data-selected=true]:not(:disabled)") ??
      rows[0]
    target?.focus()
  })

  React.useEffect(() => () => window.clearTimeout(typed.current.timer), [])

  const setRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      panelRef.current = node
      if (typeof ref === "function") return ref(node)
      if (ref) ref.current = node
    },
    [ref]
  )

  return (
    <div
      ref={setRef}
      data-slot="model-picker"
      className={cn(
        "cn-model-picker relative flex flex-col overflow-y-auto",
        className
      )}
      onClickCapture={(event) => {
        onClickCapture?.(event)
        const row = (event.target as HTMLElement).closest<HTMLElement>("button")
        if (row && event.currentTarget.contains(row))
          rememberIntent(row, "select")
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.defaultPrevented || isImeComposing(event.nativeEvent)) return
        if (event.metaKey || event.ctrlKey || event.altKey) return
        const panel = event.currentTarget
        const target = event.target as HTMLElement
        if (target.closest("input, textarea, select, [contenteditable]")) return
        const rows = getRows(panel)
        const index = rows.findIndex((row) => row.contains(target))
        const { key } = event

        if (key === "ArrowLeft" || key === "Backspace" || key === "Escape") {
          const back = panel.querySelector<HTMLButtonElement>(
            "[data-slot=model-picker-back]:not(:disabled)"
          )
          if (!back) return
          // Escape goes back a view instead of closing the popover.
          event.preventDefault()
          event.stopPropagation()
          back.click()
          return
        }
        if (key === "ArrowRight") {
          const row = rows[index]
          if (row?.dataset.slot !== "model-picker-view-trigger") return
          event.preventDefault()
          row.click()
          return
        }
        const next = getModelPickerRowIndex(key, index, rows.length)
        if (next !== null) {
          event.preventDefault()
          rows[next]?.focus()
          return
        }
        // Type-ahead: letters build a name for half a second. A space only
        // joins one already started, so it still presses the row.
        const state = typed.current
        if (key.length !== 1 || (key === " " && state.query === "")) return
        event.preventDefault()
        state.query += key
        window.clearTimeout(state.timer)
        state.timer = window.setTimeout(() => {
          state.query = ""
        }, 500)
        const found = getModelPickerTypeaheadIndex(
          rows.map(getRowLabel),
          state.query,
          index
        )
        if (found >= 0) rows[found]?.focus()
      }}
      {...props}
    >
      {children}
    </div>
  )
}

/** A caption row at the top, such as "Select model" with a back button. */
function ModelPickerHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="model-picker-header"
      className={cn(
        "cn-model-picker-header flex shrink-0 items-center",
        className
      )}
      {...props}
    />
  )
}

/**
 * The header of a view you can leave: the whole row is the back button, its
 * chevron in the icon column and the view's name beside it. Left, Backspace
 * and Escape press it from anywhere in the panel.
 */
function ModelPickerBack({
  className,
  children,
  type = "button",
  onClick,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      type={type}
      data-slot="model-picker-back"
      className={cn(
        "cn-model-picker-back relative flex min-w-0 flex-1 items-center self-stretch text-start outline-none disabled:pointer-events-none",
        className
      )}
      onClick={(event) => {
        rememberIntent(event.currentTarget, "back")
        onClick?.(event)
      }}
      {...props}
    >
      <IconPlaceholder
        lucide="ChevronLeftIcon"
        tabler="IconChevronLeft"
        hugeicons="ArrowLeft01Icon"
        phosphor="CaretLeftIcon"
        remixicon="RiArrowLeftSLine"
        role="img"
        aria-label="Back"
        data-slot="model-picker-back-icon"
        className="cn-model-picker-back-icon shrink-0"
      />
      <span className="min-w-0 truncate">{children}</span>
    </button>
  )
}

/**
 * A button that opens another view of the picker (the models, permissions),
 * a chevron at its end. Right presses it from the keyboard, and going back
 * returns focus to it.
 */
function ModelPickerViewTrigger({
  className,
  children,
  type = "button",
  onClick,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      type={type}
      data-slot="model-picker-view-trigger"
      className={cn(
        "cn-model-picker-view-trigger relative inline-flex min-w-0 shrink-0 items-center outline-none disabled:pointer-events-none",
        className
      )}
      onClick={(event) => {
        rememberIntent(event.currentTarget, "forward")
        onClick?.(event)
      }}
      {...props}
    >
      {children}
      <IconPlaceholder
        lucide="ChevronRightIcon"
        tabler="IconChevronRight"
        hugeicons="ArrowRight01Icon"
        phosphor="CaretRightIcon"
        remixicon="RiArrowRightSLine"
        aria-hidden
        data-slot="model-picker-view-trigger-icon"
        className="cn-model-picker-view-trigger-icon shrink-0"
      />
    </button>
  )
}

/** Routing choices side by side above the models, such as Auto. */
function ModelPickerRoutes({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="model-picker-routes"
      className={cn(
        "cn-model-picker-routes grid shrink-0 auto-cols-fr grid-flow-col",
        className
      )}
      {...props}
    />
  )
}

type ModelPickerRouteProps = React.ComponentProps<"button"> & {
  /** Picked in place of a model. */
  selected?: boolean
  /** What the route does, under its label. */
  caption?: React.ReactNode
}

/**
 * A routing tile: its icon and label (the children), then a caption. Picked
 * in place of a model (`selected`), or checked on top of one with
 * `aria-pressed`.
 */
function ModelPickerRoute({
  className,
  selected = false,
  caption,
  type = "button",
  children,
  ...props
}: ModelPickerRouteProps) {
  return (
    <button
      type={type}
      data-slot="model-picker-route"
      data-selected={selected ? "true" : undefined}
      aria-current={selected || undefined}
      className={cn(
        "cn-model-picker-route relative grid content-start text-start outline-none disabled:pointer-events-none",
        className
      )}
      {...props}
    >
      <span className="cn-model-picker-route-label flex min-w-0 items-center">
        {children}
        {selected && (
          <IconPlaceholder
            lucide="CheckIcon"
            tabler="IconCheck"
            hugeicons="Tick02Icon"
            phosphor="CheckIcon"
            remixicon="RiCheckLine"
            aria-hidden
            data-slot="model-picker-check"
            className="cn-model-picker-check ms-auto shrink-0"
          />
        )}
      </span>
      {caption && (
        <span
          data-slot="model-picker-route-caption"
          className="cn-model-picker-route-caption"
        >
          {caption}
        </span>
      )}
    </button>
  )
}

/** One provider's models, under a label that stays pinned while they scroll. */
function ModelPickerGroup({
  className,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="model-picker-group"
      className={cn("cn-model-picker-group flex flex-col", className)}
      {...props}
    />
  )
}

function ModelPickerGroupLabel({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="model-picker-group-label"
      className={cn(
        "cn-model-picker-group-label sticky top-0 z-10 flex shrink-0 items-center",
        className
      )}
      {...props}
    />
  )
}

/**
 * A footer under the list, ruled off from it and pinned while the list
 * scrolls: the place for the effort when the models share its view.
 */
function ModelPickerFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="model-picker-footer"
      className={cn(
        "cn-model-picker-footer sticky bottom-0 z-20 flex shrink-0 flex-col",
        className
      )}
      {...props}
    />
  )
}

type ModelPickerItemProps = React.ComponentProps<"button"> & {
  /** The model in use: tinted, with a check at the end. */
  selected?: boolean
}

/** One model: its name, then `ModelPickerItemMeta`, then the check. */
function ModelPickerItem({
  className,
  selected = false,
  type = "button",
  children,
  ...props
}: ModelPickerItemProps) {
  return (
    <button
      type={type}
      data-slot="model-picker-item"
      data-selected={selected ? "true" : undefined}
      aria-current={selected || undefined}
      className={cn(
        "cn-model-picker-item relative flex w-full items-center text-start outline-none disabled:pointer-events-none",
        className
      )}
      {...props}
    >
      {children}
      <IconPlaceholder
        lucide="CheckIcon"
        tabler="IconCheck"
        hugeicons="Tick02Icon"
        phosphor="CheckIcon"
        remixicon="RiCheckLine"
        aria-hidden
        data-slot="model-picker-check"
        className="cn-model-picker-check shrink-0"
      />
    </button>
  )
}

/** The model's name, truncated to the room it has. */
function ModelPickerItemName({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="model-picker-item-name"
      className={cn("min-w-0 flex-1 truncate", className)}
      {...props}
    />
  )
}

/** Quiet facts at the end of a row: Default, the context window, a fast speed. */
function ModelPickerItemMeta({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="model-picker-item-meta"
      className={cn(
        "cn-model-picker-item-meta flex shrink-0 items-center",
        className
      )}
      {...props}
    />
  )
}

type ModelPickerEffortLevel = { value: string; label: string }

type ModelPickerEffortProps = Omit<
  React.ComponentProps<"div">,
  "defaultValue"
> & {
  /** The model's levels, lowest first. */
  levels: readonly ModelPickerEffortLevel[]
  /** The level in use. Without one, the slider rests in the middle and reads "Default". */
  value?: string | null
  onValueChange?: (value: string) => void
  /** The model button over the slider, which opens the model list. */
  children?: React.ReactNode
}

/**
 * Reasoning effort for the model in use: a slider whose fill warms from blue
 * toward violet as the effort rises. The upper levels gain energy: a sheen
 * runs across the fill, then a glow pulses under it, and at the top level
 * sparks stream along the fill into a haloed thumb. The model's button sits above it, with the
 * level's name across from it.
 */
function ModelPickerEffort({
  className,
  levels,
  value,
  onValueChange,
  children,
  ...props
}: ModelPickerEffortProps) {
  const trackRef = React.useRef<HTMLDivElement>(null)
  const thumbRef = React.useRef<HTMLSpanElement>(null)
  const [preview, setPreview] = React.useState<number | null>(null)
  const count = levels.length
  const { index, isChosen, isPeak } = getEffortState({
    count,
    chosenIndex: levels.findIndex((level) => level.value === value),
    preview,
  })
  const level = levels[index]
  const steps = Math.max(1, count - 1)
  const energy = isChosen ? getEffortEnergy(index, count) : 0

  // The rail's box, read once when a press starts, so a drag never reads
  // layout per move; and the level last previewed, so a move inside one
  // level doesn't render.
  const drag = React.useRef({ left: 0, width: 0, thumb: 0, at: -1 })

  const measure = () => {
    const track = trackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    drag.current = {
      left: rect.left,
      width: rect.width,
      thumb: thumbRef.current?.offsetWidth ?? 0,
      at: -1,
    }
  }

  const indexAt = (x: number) => {
    const { left, width, thumb } = drag.current
    if (width === 0) return index
    return getEffortIndexAtPoint({ x, left, width, thumb, count })
  }

  const previewAt = (x: number) => {
    const next = indexAt(x)
    if (next === drag.current.at) return
    drag.current.at = next
    setPreview(next)
  }

  const commit = (next: number) => {
    setPreview(null)
    const picked = levels[next]
    if (picked && picked.value !== value) onValueChange?.(picked.value)
  }

  if (count === 0) return null

  return (
    <div
      data-slot="model-picker-effort"
      data-chosen={isChosen ? "" : undefined}
      data-peak={isPeak ? "" : undefined}
      data-energy={energy}
      style={
        {
          "--model-picker-effort-shift": getEffortHueShift(index, count),
          "--model-picker-effort-at": index / steps,
        } as React.CSSProperties
      }
      className={cn("cn-model-picker-effort grid", className)}
      {...props}
    >
      <ModelPickerStyles />
      <div className="flex min-w-0 items-center justify-between gap-2">
        {children}
        <span
          data-slot="model-picker-effort-label"
          className="cn-model-picker-effort-label shrink-0"
        >
          {isChosen ? level?.label : "Default"}
        </span>
      </div>
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Reasoning effort"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={count - 1}
        aria-valuenow={index}
        aria-valuetext={isChosen ? level?.label : "Default"}
        data-slot="model-picker-effort-track"
        className="cn-model-picker-effort-track group/model-picker-effort relative flex cursor-pointer touch-none items-center outline-none select-none"
        onKeyDown={(event) => {
          // In a panel, Up and Down move between its rows.
          if (
            (event.key === "ArrowUp" || event.key === "ArrowDown") &&
            event.currentTarget.closest("[data-slot=model-picker]")
          )
            return
          const next = getEffortKeyIndex(event.key, index, count)
          if (next === null) return
          event.preventDefault()
          commit(next)
        }}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          measure()
          previewAt(event.clientX)
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
          previewAt(event.clientX)
        }}
        onPointerUp={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
          commit(indexAt(event.clientX))
        }}
        onPointerCancel={() => setPreview(null)}
      >
        <span
          aria-hidden
          data-slot="model-picker-effort-glow"
          className="cn-model-picker-effort-glow pointer-events-none absolute start-0"
        />
        <span
          aria-hidden
          data-slot="model-picker-effort-rail"
          className="cn-model-picker-effort-rail absolute inset-x-0 overflow-hidden"
        >
          <span
            data-slot="model-picker-effort-fill"
            className="cn-model-picker-effort-fill absolute inset-y-0 start-0 overflow-hidden"
          >
            <span
              data-slot="model-picker-effort-sheen"
              className="cn-model-picker-effort-sheen absolute inset-0"
            />
            {energy === 3 &&
              SPARKS.map((height, at) => (
                <span
                  key={at}
                  data-slot="model-picker-effort-spark"
                  style={
                    {
                      "--model-picker-effort-spark": at,
                      "--model-picker-effort-spark-y": height,
                    } as React.CSSProperties
                  }
                  className="cn-model-picker-effort-spark absolute inset-0"
                />
              ))}
          </span>
          {levels.map((step, at) => (
            <span
              key={step.value}
              data-slot="model-picker-effort-step"
              data-reached={at <= index ? "" : undefined}
              style={
                {
                  "--model-picker-effort-step": at / steps,
                } as React.CSSProperties
              }
              className="cn-model-picker-effort-step absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
            />
          ))}
        </span>
        <span
          ref={thumbRef}
          aria-hidden
          data-slot="model-picker-effort-thumb"
          className="cn-model-picker-effort-thumb absolute z-10"
        />
      </div>
    </div>
  )
}

// Where each spark runs along the fill, from its top.
const SPARKS = ["35%", "62%", "45%", "70%", "28%"]

type ModelPickerEffortMeterProps = Omit<
  React.ComponentProps<"span">,
  "children"
> & {
  /** The model's levels, lowest first. */
  levels: readonly ModelPickerEffortLevel[]
  /** The level in use; without one the meter reads "Default". */
  value?: string | null
  /** Shows the level's name after the bars. */
  showLabel?: boolean
}

/**
 * The effort at a glance, for the picker's trigger: a bar per level rising
 * left to right, the reached ones in the effort's colour. The upper levels
 * come alive as the slider does, the bars rippling faster at each. Memoised:
 * with levels kept outside render, the trigger's other updates (a Chat
 * Input's draft) skip it.
 */
const ModelPickerEffortMeter = React.memo(function ModelPickerEffortMeter({
  className,
  levels,
  value,
  showLabel = false,
  style,
  ...props
}: ModelPickerEffortMeterProps) {
  const count = levels.length
  const { index, isChosen } = getEffortState({
    count,
    chosenIndex: levels.findIndex((level) => level.value === value),
    preview: null,
  })
  if (count === 0) return null
  const label = isChosen ? (levels[index]?.label ?? "Default") : "Default"
  const energy = isChosen ? getEffortEnergy(index, count) : 0

  return (
    <span
      role="img"
      aria-label={`${label} effort`}
      data-slot="model-picker-effort-meter"
      data-chosen={isChosen ? "" : undefined}
      data-energy={energy}
      style={
        {
          "--model-picker-effort-shift": getEffortHueShift(index, count),
          ...style,
        } as React.CSSProperties
      }
      className={cn(
        "cn-model-picker-effort-meter inline-flex shrink-0 items-center",
        className
      )}
      {...props}
    >
      <ModelPickerStyles />
      <span
        aria-hidden
        ref={pauseUnseen}
        data-slot="model-picker-effort-meter-bars"
        className="cn-model-picker-effort-meter-bars relative flex items-end"
      >
        {levels.map((step, at) => (
          <span
            key={step.value}
            data-slot="model-picker-effort-meter-bar"
            data-reached={at <= index ? "" : undefined}
            style={
              {
                "--model-picker-effort-bar": count > 1 ? at / (count - 1) : 1,
                "--model-picker-effort-bar-index": at,
              } as React.CSSProperties
            }
            className="cn-model-picker-effort-meter-bar block"
          />
        ))}
      </span>
      {showLabel && (
        <span
          aria-hidden
          data-slot="model-picker-effort-meter-label"
          className="cn-model-picker-effort-meter-label truncate"
        >
          {label}
        </span>
      )}
    </span>
  )
})

/** A labelled control under the panel, ruled off from what's above: speed, permissions. */
function ModelPickerSetting({
  className,
  label,
  children,
  ...props
}: React.ComponentProps<"div"> & { label: React.ReactNode }) {
  return (
    <div
      data-slot="model-picker-setting"
      className={cn(
        "cn-model-picker-setting flex items-center justify-between",
        className
      )}
      {...props}
    >
      <span className="cn-model-picker-setting-label shrink-0">{label}</span>
      {children}
    </div>
  )
}

export {
  ModelPicker,
  ModelPickerHeader,
  ModelPickerBack,
  ModelPickerViewTrigger,
  ModelPickerRoutes,
  ModelPickerRoute,
  ModelPickerGroup,
  ModelPickerGroupLabel,
  ModelPickerItem,
  ModelPickerItemName,
  ModelPickerItemMeta,
  ModelPickerEffort,
  ModelPickerEffortMeter,
  ModelPickerSetting,
  ModelPickerFooter,
  modelPickerContentVariants,
  getEffortEnergy,
  getEffortHueShift,
  getEffortKeyIndex,
  getEffortIndexAtPoint,
  type ModelPickerEffortLevel,
}
