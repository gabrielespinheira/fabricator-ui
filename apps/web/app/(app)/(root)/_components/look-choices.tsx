"use client"

import * as React from "react"
import { Toggle } from "@base-ui/react/toggle"
import { ToggleGroup } from "@base-ui/react/toggle-group"
import { cn } from "cn"

import {
  FluidHoverHighlight,
  FluidHoverSelection,
  useFluidHover,
  useMergedRef,
} from "@/styles/base-fabricator/lib/fluid-hover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

/** A setting's name, its current value when the control doesn't spell it out, then the control. */
export function LookField({
  label,
  value,
  children,
}: {
  label: string
  value?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-5 items-center justify-between gap-2 text-[13px]">
        <span className="text-muted-foreground">{label}</span>
        {value ? <span className="truncate">{value}</span> : null}
      </div>
      {children}
    </div>
  )
}

export type LookChoice<T extends string> = {
  value: T
  label: string
  /** Drawn above the label in a tile, beside it inline, alone as an icon. */
  preview?: React.ReactNode
}

const ITEM_SELECTOR = '[data-slot="look-choice"]'

const ITEM_CLASS_NAME =
  "group/choice relative flex min-w-0 cursor-pointer items-center justify-center rounded-(--radius-control) text-[12px] text-muted-foreground outline-none transition-colors duration-feedback ease-feedback select-none focus-visible:ring-1 focus-visible:ring-focus-ring aria-pressed:text-foreground data-fluid-hover-active:text-foreground"

const GROUP_LAYOUT = {
  // Previews that show the result, each on its own canvas; the chosen canvas
  // rises like the active tab.
  tile: "gap-1",
  // A shared track, like a segmented control.
  inline:
    "gap-0.5 rounded-[calc(var(--radius-control)+2px)] bg-foreground/[0.06] p-0.5",
  // A grid of previews named only in their tooltips.
  icon: "gap-0.5",
}

const ITEM_LAYOUT = {
  tile: "flex-col gap-1.5 p-1 pb-1.5",
  // Grey text on the track fails contrast in light; icons pass.
  inline: "h-8 gap-1.5 px-1 text-foreground/70 [&_svg]:size-4",
  icon: "aspect-square",
}

/**
 * One choice from a grid of visible options. One highlight glides under the
 * pointer, as in a toggle group, in two dimensions; inline and icon choices
 * also slide their selection. `className` sets the columns (`grid-cols-3`).
 */
export function LookChoices<T extends string>({
  label,
  value,
  onValueChange,
  options,
  layout = "tile",
  className,
  itemClassName,
}: {
  label: string
  value: T
  onValueChange: (value: T) => void
  options: ReadonlyArray<LookChoice<T>>
  layout?: keyof typeof ITEM_LAYOUT
  className?: string
  itemClassName?: string
}) {
  const fluid = useFluidHover<HTMLDivElement>({
    items: ITEM_SELECTOR,
    selected: `${ITEM_SELECTOR}[aria-pressed="true"]`,
    axis: "xy",
  })
  const ref = useMergedRef(fluid.attach)

  return (
    <ToggleGroup
      ref={ref}
      aria-label={label}
      value={[value]}
      onValueChange={(next) => {
        // One value is always chosen: ignore deselection.
        const chosen = options.find((option) => option.value === next[0])
        if (chosen) onValueChange(chosen.value)
      }}
      {...fluid.props}
      className={cn(
        "relative isolate grid [--fluid-hover-radius:var(--radius-control)]",
        GROUP_LAYOUT[layout],
        className
      )}
    >
      {layout === "tile" ? null : (
        <FluidHoverSelection selection={fluid.selection} />
      )}
      <FluidHoverHighlight hover={fluid.hover} />
      {options.map((option) => {
        const itemProps = {
          value: option.value,
          "data-slot": "look-choice",
          className: cn(ITEM_CLASS_NAME, ITEM_LAYOUT[layout], itemClassName),
        }

        if (layout === "icon") {
          return (
            <Tooltip key={option.value}>
              <TooltipTrigger
                render={<Toggle {...itemProps} aria-label={option.label} />}
              >
                {option.preview}
              </TooltipTrigger>
              <TooltipContent>{option.label}</TooltipContent>
            </Tooltip>
          )
        }

        return (
          <Toggle key={option.value} {...itemProps}>
            {layout === "tile" ? (
              <TilePreview preview={option.preview} />
            ) : (
              option.preview
            )}
            <span className="truncate">{option.label}</span>
          </Toggle>
        )
      })}
    </ToggleGroup>
  )
}

function TilePreview({ preview }: { preview: React.ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-11 w-full items-center justify-center rounded-[calc(var(--radius-control)-4px)] bg-foreground/[0.05] text-muted-foreground transition-[background-color,box-shadow,color] duration-feedback ease-feedback group-hover/choice:text-foreground group-aria-pressed/choice:bg-surface-4 group-aria-pressed/choice:text-foreground group-aria-pressed/choice:shadow-surface-4 dark:group-aria-pressed/choice:bg-foreground/14"
    >
      {preview}
    </span>
  )
}
