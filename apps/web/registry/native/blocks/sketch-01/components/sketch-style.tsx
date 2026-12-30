import * as React from "react"
import {
  BringToFrontIcon,
  CopyIcon,
  PaletteIcon,
  SendToBackIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import Svg, { Path } from "react-native-svg"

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
import { SKETCH_FILLS } from "@/registry/fabricator/shared/lib/canvas-sketch-look"
import {
  ARROW_DASHES,
  PEN_COLORS,
  PEN_WIDTHS,
  WHITEBOARD_LABELS,
} from "@/registry/fabricator/shared/lib/canvas-whiteboard-model"
import { SketchBar } from "@/registry/native/blocks/sketch-01/components/sketch-bar"
import { useClassColor } from "@/registry/native/lib/canvas-color"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import { Button } from "@/registry/native/ui/button"
import {
  type CanvasLabels,
  CanvasPanel,
  useCanvas,
} from "@/registry/native/ui/canvas"
import { CanvasSwatch } from "@/registry/native/ui/canvas-icons"
import { ColorPicker, ColorTile } from "@/registry/native/ui/color-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

const FIRST_CUSTOM = "#8b5cf6"
const MARK = 20

function Mark({ children }: { children: React.ReactNode }) {
  return (
    <Svg
      width={MARK}
      height={MARK}
      viewBox={`0 0 ${MARK_SIZE} ${MARK_SIZE}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  )
}

function FillMark({ fill, ink }: { fill: SketchStyle["fill"]; ink: string }) {
  const { box, line, hatch, isTinted } = getFillMark(fill)
  return (
    <Mark>
      {isTinted ? <Path d={box} fill={ink} fillOpacity={0.25} /> : null}
      {hatch ? (
        <Path
          d={hatch}
          fill="none"
          stroke={ink}
          strokeWidth={2}
          strokeOpacity={0.6}
        />
      ) : null}
      <Path d={line} fill="none" stroke={ink} strokeWidth={2.5} />
    </Mark>
  )
}

function LineMark({
  width,
  dash,
  ink,
}: Pick<SketchStyle, "width"> &
  Partial<Pick<SketchStyle, "dash">> & { ink: string }) {
  const { path, size, dashes } = getLineMark(width, dash)
  return (
    <Mark>
      <Path
        d={path}
        fill="none"
        stroke={ink}
        strokeWidth={size}
        strokeDasharray={dashes}
      />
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
    <View className="gap-(--density-gap-4)">
      <Text variant="sm" tone="muted">
        {label}
      </Text>
      <View className="flex-row items-center gap-(--density-4)">
        <ToggleGroup
          size="sm"
          spacing={1}
          accessibilityLabel={label}
          value={value === undefined ? [] : [value]}
          onValueChange={([next]) => {
            const option = options.find((item) => item.value === next)
            if (option) onChange(option.value)
          }}
        >
          {options.map((option) => (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              accessibilityLabel={option.label}
              className="size-(--density-36) min-w-0 px-0"
            >
              {option.mark}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {children}
      </View>
    </View>
  )
}

/** The style of what's selected, or of what's drawn next. */
function StyleFields({
  parts,
  style,
  setStyle,
  colors,
}: SketchStyleController & {
  /** The canvas's words: a popover is outside its context. */
  colors: CanvasLabels["colors"]
}) {
  const ink = useClassColor("text-foreground", "#171717")
  const [isPicking, setPicking] = React.useState(false)
  const has = (part: SketchPart) => parts.includes(part)
  const { color, fill, width, dash } = style
  const { fills, thicknesses, lines } = WHITEBOARD_LABELS
  const isCustom =
    color !== undefined && !PEN_COLORS.some((item) => item === color)
  return (
    <>
      {has("color") ? (
        <StyleRow
          label="Color"
          options={PEN_COLORS.map((value) => ({
            value,
            label: colors[value],
            mark: <CanvasSwatch color={value} />,
          }))}
          value={PEN_COLORS.find((value) => value === color)}
          onChange={(next) => setStyle({ color: next })}
        >
          <Button
            variant="ghost"
            size="icon-sm"
            accessibilityLabel="Custom color"
            accessibilityState={{ expanded: isPicking, selected: isCustom }}
            onPress={() => setPicking(!isPicking)}
          >
            {isCustom ? <ColorTile color={color} /> : <PaletteIcon />}
          </Button>
        </StyleRow>
      ) : null}
      {has("color") && isPicking ? (
        <ColorPicker
          size="sm"
          value={isCustom ? color : FIRST_CUSTOM}
          onValueChange={(next) => setStyle({ color: next })}
        />
      ) : null}
      {has("fill") ? (
        <StyleRow
          label="Fill"
          options={SKETCH_FILLS.map((value) => ({
            value,
            label: fills[value],
            mark: <FillMark fill={value} ink={ink} />,
          }))}
          value={fill}
          onChange={(next) => setStyle({ fill: next })}
        />
      ) : null}
      {has("width") ? (
        <StyleRow
          label="Stroke"
          options={PEN_WIDTHS.map((value) => ({
            value,
            label: thicknesses[value],
            mark: <LineMark width={value} ink={ink} />,
          }))}
          value={width}
          onChange={(next) => setStyle({ width: next })}
        />
      ) : null}
      {has("dash") ? (
        <StyleRow
          label="Line"
          options={ARROW_DASHES.map((value) => ({
            value,
            label: lines[value],
            mark: <LineMark width="medium" dash={value} ink={ink} />,
          }))}
          value={dash}
          onChange={(next) => setStyle({ dash: next })}
        />
      ) : null}
    </>
  )
}

/** The panel at the side of a wide canvas. */
export function SketchStylePanel({ top }: { top: number }) {
  const canvas = useCanvas()
  const { api, labels, selection } = canvas
  const style = useSketchStyle(canvas)
  const { nodeIds, edgeIds } = selection
  const nodeActions = [
    {
      label: "Bring to front",
      icon: BringToFrontIcon,
      run: () => api.reorder([...nodeIds], "front"),
    },
    {
      label: "Send to back",
      icon: SendToBackIcon,
      run: () => api.reorder([...nodeIds], "back"),
    },
    { label: "Duplicate", icon: CopyIcon, run: () => api.duplicate() },
  ]
  const actions = [
    ...(nodeIds.length > 0 ? nodeActions : []),
    { label: "Delete", icon: Trash2Icon, run: () => api.deleteSelection() },
  ]
  return (
    <CanvasPanel position="top-start" style={{ top }}>
      <View
        accessibilityLabel="Style"
        className="gap-(--density-gap-12) rounded-(--radius-surface) bg-surface-3 p-(--density-12) shadow-surface-3"
      >
        <StyleFields {...style} colors={labels.colors} />
        {nodeIds.length + edgeIds.length > 0 ? (
          <View className="gap-(--density-gap-4)">
            <Text variant="sm" tone="muted">
              Selection
            </Text>
            <View className="flex-row items-center gap-(--density-4)">
              {actions.map(({ label, icon: Icon, run }) => (
                <Button
                  key={label}
                  variant="ghost"
                  size="icon-sm"
                  accessibilityLabel={label}
                  onPress={run}
                >
                  <Icon />
                </Button>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </CanvasPanel>
  )
}

/** The same choices behind a button, where a panel would cover the drawing. */
export function SketchStyleButton() {
  const canvas = useCanvas()
  const style = useSketchStyle(canvas)
  const ink = useClassColor("text-foreground", "#171717")
  const getMark = usePaletteMark()
  const { fill = "none", color = "none" } = style.style
  return (
    <CanvasPanel position="bottom-end">
      <Popover>
        <SketchBar>
          <PopoverTrigger
            render={
              <Button variant="ghost" size="icon" accessibilityLabel="Style" />
            }
          >
            <FillMark
              fill={fill}
              ink={color === "none" ? ink : getMark(color)}
            />
          </PopoverTrigger>
        </SketchBar>
        <PopoverContent
          side="top"
          align="end"
          className="w-auto gap-(--density-gap-12)"
        >
          <StyleFields {...style} colors={canvas.labels.colors} />
        </PopoverContent>
      </Popover>
    </CanvasPanel>
  )
}
