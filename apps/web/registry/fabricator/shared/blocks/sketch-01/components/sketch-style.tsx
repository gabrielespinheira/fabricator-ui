"use client"

import * as React from "react"
import { cn } from "cn"

import { SketchBar } from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-bar"
import { sketchIcons } from "@/registry/bases/__base__/blocks/sketch-01/components/sketch-icons"
import {
  type SketchStyleController,
  useSketchStyle,
} from "@/registry/bases/__base__/blocks/sketch-01/hooks/use-sketch-style"
import {
  getFillMark,
  getLineMark,
  MARK_SIZE,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-marks"
import {
  type SketchPart,
  type SketchStyle,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-model"
import { SKETCH_FILLS } from "@/registry/bases/__base__/lib/canvas-sketch-look"
import {
  ARROW_DASHES,
  PEN_COLORS,
  PEN_WIDTHS,
  WHITEBOARD_LABELS,
} from "@/registry/bases/__base__/lib/canvas-whiteboard-model"
import { getPaletteVariables } from "@/registry/bases/__base__/lib/palette-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { CanvasPanel, useCanvas } from "@/registry/bases/__base__/ui/canvas"
import { CanvasSwatch } from "@/registry/bases/__base__/ui/canvas-icons"
import {
  ColorPicker,
  ColorTile,
} from "@/registry/bases/__base__/ui/color-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

const FIRST_CUSTOM = "#8b5cf6"

function Mark({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${MARK_SIZE} ${MARK_SIZE}`}
      className={cn(
        "size-(--density-icon-20) overflow-visible fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round]",
        className
      )}
      {...props}
    />
  )
}

function FillMark({
  fill,
  color = "none",
}: {
  fill: SketchStyle["fill"]
  color?: string
}) {
  const { box, line, hatch, isTinted } = getFillMark(fill)
  return (
    <Mark
      {...(color !== "none" && {
        style: getPaletteVariables(color),
        className: "text-(--palette-light) dark:text-(--palette-dark)",
      })}
    >
      {isTinted && (
        <path d={box} className="fill-current stroke-none opacity-25" />
      )}
      {hatch && <path d={hatch} strokeWidth={2} className="opacity-60" />}
      <path d={line} strokeWidth={2.5} />
    </Mark>
  )
}

function LineMark({
  width,
  dash,
}: Pick<SketchStyle, "width"> & Partial<Pick<SketchStyle, "dash">>) {
  const { path, size, dashes } = getLineMark(width, dash)
  return (
    <Mark>
      <path d={path} strokeWidth={size} strokeDasharray={dashes} />
    </Mark>
  )
}

/** One part of the style: its name over the choices, drawn as they'd draw. */
function StyleRow<TValue extends string>({
  label,
  options,
  value,
  onChange,
  children,
}: {
  label: string
  options: readonly { value: TValue; label: string; mark: React.ReactNode }[]
  /** Unset while the selection has more than one. */
  value: TValue | undefined
  onChange: (value: TValue) => void
  children?: React.ReactNode
}) {
  return (
    <div className="grid gap-(--density-gap-4)">
      <span className="type-sm text-muted-foreground">{label}</span>
      <div className="flex items-center gap-(--density-4)">
        <ToggleGroup
          size="sm"
          spacing={1}
          aria-label={label}
          value={value === undefined ? [] : [value]}
          onValueChange={([next]: string[]) => {
            const option = options.find((item) => item.value === next)
            if (option) onChange(option.value)
          }}
        >
          {options.map((option) => (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              aria-label={option.label}
              className="size-(--density-28) min-w-0 px-0 pointer-coarse:size-(--density-36)"
            >
              {option.mark}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {children}
      </div>
    </div>
  )
}

/** Any colour at all, for when the seven beside it won't do. */
function CustomColor({
  color,
  onChange,
}: {
  color: string | undefined
  onChange: (color: string) => void
}) {
  const isCustom =
    color !== undefined && !PEN_COLORS.some((item) => item === color)
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Custom color"
            aria-pressed={isCustom}
          />
        }
      >
        {isCustom ? <ColorTile color={color} /> : sketchIcons.color}
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        aria-label="Custom color"
        className="w-auto"
      >
        <ColorPicker
          value={isCustom ? color : FIRST_CUSTOM}
          onValueChange={onChange}
        />
      </PopoverContent>
    </Popover>
  )
}

/** The style of what's selected, or of what's drawn next. */
function StyleFields({ parts, style, setStyle }: SketchStyleController) {
  const { labels } = useCanvas()
  const has = (part: SketchPart) => parts.includes(part)
  const { fills, thicknesses, lines } = WHITEBOARD_LABELS
  return (
    <>
      {has("color") && (
        <StyleRow
          label="Color"
          options={PEN_COLORS.map((value) => ({
            value,
            label: labels.colors[value],
            mark: <CanvasSwatch color={value} />,
          }))}
          value={PEN_COLORS.find((value) => value === style.color)}
          onChange={(color) => setStyle({ color })}
        >
          <CustomColor
            color={style.color}
            onChange={(color) => setStyle({ color })}
          />
        </StyleRow>
      )}
      {has("fill") && (
        <StyleRow
          label="Fill"
          options={SKETCH_FILLS.map((value) => ({
            value,
            label: fills[value],
            mark: <FillMark fill={value} />,
          }))}
          value={style.fill}
          onChange={(fill) => setStyle({ fill })}
        />
      )}
      {has("width") && (
        <StyleRow
          label="Stroke"
          options={PEN_WIDTHS.map((value) => ({
            value,
            label: thicknesses[value],
            mark: <LineMark width={value} />,
          }))}
          value={style.width}
          onChange={(width) => setStyle({ width })}
        />
      )}
      {has("dash") && (
        <StyleRow
          label="Line"
          options={ARROW_DASHES.map((value) => ({
            value,
            label: lines[value],
            mark: <LineMark width="medium" dash={value} />,
          }))}
          value={style.dash}
          onChange={(dash) => setStyle({ dash })}
        />
      )}
    </>
  )
}

function ActionButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** The panel at the side of a wide canvas. */
export function SketchStylePanel({ className }: { className?: string }) {
  const canvas = useCanvas()
  const { api } = canvas
  const style = useSketchStyle(canvas)
  const { nodeIds, edgeIds } = canvas.selection
  return (
    <CanvasPanel position="top-start" className={className}>
      <div
        role="group"
        aria-label="Style"
        className="grid gap-(--density-gap-12) rounded-(--radius-surface) bg-surface-3 p-(--density-12) shadow-surface-3"
      >
        <StyleFields {...style} />
        {nodeIds.length + edgeIds.length > 0 && (
          <div className="grid gap-(--density-gap-4)">
            <span className="type-sm text-muted-foreground">Selection</span>
            <div className="flex items-center gap-(--density-4)">
              {nodeIds.length > 0 && (
                <>
                  <ActionButton
                    label="Bring to front"
                    onClick={() => api.reorder(nodeIds, "front")}
                  >
                    {sketchIcons.toFront}
                  </ActionButton>
                  <ActionButton
                    label="Send to back"
                    onClick={() => api.reorder(nodeIds, "back")}
                  >
                    {sketchIcons.toBack}
                  </ActionButton>
                  <ActionButton
                    label="Duplicate"
                    onClick={() => api.duplicate()}
                  >
                    {sketchIcons.copy}
                  </ActionButton>
                </>
              )}
              <ActionButton
                label="Delete"
                onClick={() => api.deleteSelection()}
              >
                {sketchIcons.trash}
              </ActionButton>
            </div>
          </div>
        )}
      </div>
    </CanvasPanel>
  )
}

/** The same choices behind a button, where a panel would cover the drawing. */
export function SketchStyleButton() {
  const canvas = useCanvas()
  const style = useSketchStyle(canvas)
  const { fill = "none", color } = style.style
  return (
    <CanvasPanel position="bottom-end">
      <Popover>
        <SketchBar>
          <PopoverTrigger
            render={<Button variant="ghost" size="icon" aria-label="Style" />}
          >
            <FillMark fill={fill} color={color} />
          </PopoverTrigger>
        </SketchBar>
        <PopoverContent
          side="top"
          align="end"
          aria-label="Style"
          className="grid w-auto gap-(--density-gap-12)"
        >
          <StyleFields {...style} />
        </PopoverContent>
      </Popover>
    </CanvasPanel>
  )
}
