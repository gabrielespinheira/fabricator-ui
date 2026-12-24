"use client"

// Color, gradient and fill. The color picker is the panel's heaviest part, so
// it loads when someone reaches for a color: pointing at a swatch or focusing
// it starts the download, opening it finds it there.
import * as React from "react"

import {
  type ControlValueProps,
  useControl,
  useControlDraft,
} from "@/registry/bases/__base__/hooks/use-controls"
import {
  formatHex,
  parseColor,
} from "@/registry/bases/__base__/lib/color-model"
import {
  addGradientStop,
  changeFillType,
  DEFAULT_GRADIENT,
  FILL_LABELS,
  type FillValue,
  getFillCss,
  getGradientCss,
  getStopsCss,
  GRADIENT_LABELS,
  type GradientType,
  type GradientValue,
  type ImageFit,
  moveGradientStop,
  removeGradientStop,
  reverseGradient,
  setStopColor,
} from "@/registry/bases/__base__/lib/control-gradient-model"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { getNetwork } from "@/registry/bases/__base__/lib/network"
import {
  ControlField,
  ControlPopup,
  ControlPopupContent,
  type ControlRowOptions,
  renderInRow,
  withTitle,
} from "@/registry/bases/__base__/ui/control"
import { ControlSegmented } from "@/registry/bases/__base__/ui/control-choice"
import { ControlImage } from "@/registry/bases/__base__/ui/control-file"
import { ControlIconToggle } from "@/registry/bases/__base__/ui/control-layout"
import {
  ControlAngle,
  ControlNumber,
} from "@/registry/bases/__base__/ui/control-number"
import { Popover, PopoverTrigger } from "@/registry/bases/__base__/ui/popover"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const loadColorPicker = () =>
  import("@/registry/bases/__base__/ui/color-picker")

const LazyColorPicker = React.lazy(async () => ({
  default: (await loadColorPicker()).ColorPicker,
}))

/** Starts the download ahead of the press, unless the connection is a slow one. */
function preloadColorPicker() {
  if (!getNetwork().lite) void loadColorPicker()
}

/** The picker in a popup. Letting go of a drag or a key ends the edit. */
function PanelColorPicker({
  onCommit,
  ...props
}: React.ComponentProps<typeof LazyColorPicker> & { onCommit: () => void }) {
  return (
    <div className="min-w-0" onPointerUp={onCommit} onKeyUp={onCommit}>
      <React.Suspense
        fallback={<Skeleton className="cn-control-picker-loading" />}
      >
        <LazyColorPicker size="sm" className="cn-control-picker" {...props} />
      </React.Suspense>
    </div>
  )
}

type SwatchStyle = React.CSSProperties & { "--control-swatch"?: string }

function Swatch({ fill, isMixed }: { fill?: string; isMixed?: boolean }) {
  const style: SwatchStyle = { "--control-swatch": fill }
  return (
    <span
      aria-hidden
      data-slot="control-swatch"
      data-empty={fill || isMixed ? undefined : ""}
      data-mixed={isMixed || undefined}
      className="cn-control-swatch relative block shrink-0 overflow-hidden"
      style={style}
    />
  )
}

/** A color as the field writes it: six digits, without the #. */
function getColorText(color: string | undefined) {
  if (!color) return ""
  const rgba = parseColor(color)
  return rgba
    ? formatHex({ ...rgba, a: 1 })
        .replace("#", "")
        .toUpperCase()
    : color
}

/** What typed text means as a color. Bare hex digits need no #. */
function readColorText(text: string, alpha: number) {
  const trimmed = text.trim()
  const rgba = parseColor(
    /^[\da-f]{3,8}$/i.test(trimmed) ? `#${trimmed}` : trimmed
  )
  if (!rgba) return null
  return formatHex(rgba.a === 1 ? { ...rgba, a: alpha } : rgba)
}

type ControlColorProps = ControlValueProps<string | null> &
  ControlRowOptions & {
    /** Adds × to take the color away. The value is then null. */
    clearable?: boolean
    /** Hides the opacity beside the hex. */
    hideAlpha?: boolean
    swatches?: React.ComponentProps<typeof LazyColorPicker>["swatches"]
    placeholder?: string
    /** Names the picker, and the control when there is no label. */
    title?: string
    "aria-label"?: string
  }

function ControlColor(props: ControlColorProps) {
  return renderInRow(ColorField, withTitle(props))
}

function ColorField({
  clearable = false,
  hideAlpha = false,
  swatches,
  placeholder = "None",
  title = "Color",
  "aria-label": ariaLabel,
  ...props
}: Omit<ControlColorProps, keyof ControlRowOptions>) {
  const control = useControl<string | null>(props)
  const row = React.useRef<HTMLDivElement>(null)
  const color = control.value ?? undefined
  const alpha = (color ? parseColor(color)?.a : undefined) ?? 1
  const canEdit = !control.isDisabled && !control.isReadOnly
  const draft = useControlDraft(getColorText(color), (text) => {
    const next = readColorText(text, alpha)
    if (next) control.choose(next)
  })
  return (
    <Popover>
      <ControlField
        ref={row}
        data-slot="control-color"
        variant={control.variant}
        isDisabled={control.isDisabled}
        isInvalid={control.isInvalid}
        className="cn-control-color"
      >
        <PopoverTrigger
          data-slot="control-swatch-trigger"
          disabled={!canEdit}
          aria-label={`Pick ${title.toLowerCase()}`}
          className="cn-control-swatch-trigger relative flex shrink-0 items-center justify-center outline-none"
          onPointerEnter={preloadColorPicker}
          onFocus={preloadColorPicker}
        >
          <Swatch fill={color} isMixed={control.isMixed} />
        </PopoverTrigger>
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          data-slot="control-input"
          className="cn-control-input min-w-0 flex-1 outline-none"
          value={draft.text}
          placeholder={control.isMixed ? "Mixed" : placeholder}
          disabled={control.isDisabled}
          readOnly={control.isReadOnly}
          aria-label={ariaLabel}
          {...(ariaLabel ? undefined : control.labelProps)}
          aria-invalid={control.isInvalid || undefined}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => draft.setDraft(event.target.value)}
          onBlur={draft.commitDraft}
          onKeyDown={(event) => {
            if (isImeComposing(event.nativeEvent)) return
            if (event.key === "Enter") {
              draft.commitDraft()
              event.currentTarget.select()
            }
            if (event.key === "Escape" && draft.isEditing) {
              event.preventDefault()
              event.stopPropagation()
              draft.revert()
            }
          }}
        />
        {color && !hideAlpha ? (
          <span
            data-slot="control-unit"
            className="cn-control-unit shrink-0 select-none"
          >
            {Math.round(alpha * 100)}%
          </span>
        ) : null}
        {clearable && color && canEdit ? (
          <ControlClear
            label={`Remove ${title.toLowerCase()}`}
            onClick={() => control.choose(null)}
          />
        ) : null}
      </ControlField>
      <ControlPopupContent title={title} row={row}>
        <PanelColorPicker
          value={color ?? "#000000"}
          swatches={swatches}
          onValueChange={(_text, parsed) => control.setValue(parsed.hex)}
          onCommit={control.commit}
        />
      </ControlPopupContent>
    </Popover>
  )
}

function ControlClear({
  label,
  ...props
}: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      data-slot="control-clear"
      aria-label={label}
      className="cn-control-clear relative inline-flex shrink-0 items-center justify-center outline-none"
      {...props}
    >
      <IconPlaceholder
        lucide="XIcon"
        tabler="IconX"
        hugeicons="Cancel01Icon"
        phosphor="XIcon"
        remixicon="RiCloseLine"
      />
    </button>
  )
}

// MARK: Gradient

type GradientEditorProps = {
  value: GradientValue
  onValueChange: (value: GradientValue) => void
  onValueCommitted: () => void
}

const GRADIENT_OPTIONS = (["linear", "radial", "conic"] as const).map(
  (value) => ({ value, label: GRADIENT_LABELS[value] })
)

/** The bar, its stops, and the rows of the stop that is selected. */
function GradientEditor({
  value,
  onValueChange,
  onValueCommitted,
}: GradientEditorProps) {
  const [selected, setSelected] = React.useState(0)
  const index = Math.min(selected, value.stops.length - 1)
  const stop = value.stops[index]
  const bar = React.useRef<HTMLDivElement>(null)
  const [isDragging, setIsDragging] = React.useState(false)
  const readPosition = (clientX: number) => {
    const box = bar.current?.getBoundingClientRect()
    return box ? ((clientX - box.left) / box.width) * 100 : 0
  }
  const place = (at: number, position: number) => {
    const next = moveGradientStop(value, at, position)
    setSelected(next.index)
    onValueChange(next.value)
  }
  const remove = (at: number) => {
    const next = removeGradientStop(value, at)
    if (next === value) return
    setSelected(Math.max(0, at - 1))
    onValueChange(next)
    onValueCommitted()
  }
  const release = () => {
    if (!isDragging) return
    setIsDragging(false)
    onValueCommitted()
  }
  return (
    <>
      <div className="cn-control-gradient-toolbar flex">
        <ControlSegmented
          aria-label="Gradient type"
          options={GRADIENT_OPTIONS}
          value={value.type}
          onValueChange={(type) => {
            onValueChange({ ...value, type: type as GradientType })
            onValueCommitted()
          }}
        />
        <ControlIconToggle
          label="Reverse"
          pressed={false}
          aria-pressed={undefined}
          onClick={() => {
            onValueChange(reverseGradient(value))
            onValueCommitted()
          }}
        >
          <IconPlaceholder
            lucide="ArrowLeftRightIcon"
            tabler="IconArrowsLeftRight"
            hugeicons="ArrowDataTransferHorizontalIcon"
            phosphor="ArrowsLeftRightIcon"
            remixicon="RiArrowLeftRightLine"
          />
        </ControlIconToggle>
      </div>
      {/* The bar takes a press anywhere between its stops; the keyboard adds
          one with Enter on a stop. */}
      <div
        ref={bar}
        data-slot="control-gradient-bar"
        className="cn-control-gradient-bar relative touch-none select-none"
        style={{ "--control-swatch": getStopsCss(value.stops) } as SwatchStyle}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          setIsDragging(true)
          const handle =
            event.target instanceof Element
              ? event.target.closest<HTMLElement>("[data-stop]")
              : null
          if (handle) {
            setSelected(Number(handle.dataset.stop))
            return
          }
          const next = addGradientStop(value, readPosition(event.clientX))
          setSelected(next.index)
          onValueChange(next.value)
        }}
        onPointerMove={(event) => {
          if (isDragging) place(index, readPosition(event.clientX))
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        {value.stops.map((entry, at) => (
          <button
            key={at}
            type="button"
            role="slider"
            data-slot="control-gradient-stop"
            data-stop={at}
            data-selected={at === index || undefined}
            aria-label={`Stop ${at + 1}, ${entry.color}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={entry.position}
            className="cn-control-gradient-stop absolute outline-none"
            style={
              {
                left: `${entry.position}%`,
                "--control-swatch": entry.color,
              } as SwatchStyle
            }
            onFocus={() => setSelected(at)}
            onKeyDown={(event) => {
              const by = event.shiftKey ? 10 : 1
              if (event.key === "ArrowLeft" || event.key === "ArrowDown")
                place(at, entry.position - by)
              else if (event.key === "ArrowRight" || event.key === "ArrowUp")
                place(at, entry.position + by)
              else if (event.key === "Delete" || event.key === "Backspace")
                remove(at)
              else if (event.key === "Enter") {
                const next = value.stops[at + 1] ?? value.stops[at - 1]
                const added = addGradientStop(
                  value,
                  (entry.position + (next?.position ?? 100)) / 2
                )
                setSelected(added.index)
                onValueChange(added.value)
              } else return
              event.preventDefault()
            }}
            onKeyUp={onValueCommitted}
          />
        ))}
      </div>
      {stop ? (
        <>
          <ControlColor
            label="Color"
            value={stop.color}
            onValueChange={(color) => {
              if (color) onValueChange(setStopColor(value, index, color))
            }}
            onValueCommitted={onValueCommitted}
          />
          <ControlNumber
            label="Position"
            min={0}
            max={100}
            unit="%"
            value={stop.position}
            onValueChange={(position) => place(index, position)}
            onValueCommitted={onValueCommitted}
            actions={
              value.stops.length > 2 ? (
                <ControlIconToggle
                  label="Remove stop"
                  pressed={false}
                  aria-pressed={undefined}
                  onClick={() => remove(index)}
                >
                  <IconPlaceholder
                    lucide="MinusIcon"
                    tabler="IconMinus"
                    hugeicons="MinusSignIcon"
                    phosphor="MinusIcon"
                    remixicon="RiSubtractLine"
                  />
                </ControlIconToggle>
              ) : null
            }
          />
        </>
      ) : null}
      {value.type === "radial" ? null : (
        <ControlAngle
          label="Angle"
          value={value.angle}
          onValueChange={(angle) => onValueChange({ ...value, angle })}
          onValueCommitted={onValueCommitted}
        />
      )}
    </>
  )
}

type ControlGradientProps = ControlValueProps<GradientValue> &
  ControlRowOptions & { title?: string }

function ControlGradient(props: ControlGradientProps) {
  return renderInRow(GradientField, withTitle(props))
}

function GradientField({
  title = "Gradient",
  ...props
}: Omit<ControlGradientProps, keyof ControlRowOptions>) {
  const control = useControl<GradientValue>(props)
  const value = control.value ?? DEFAULT_GRADIENT
  return (
    <ControlPopup
      title={title}
      variant={control.variant}
      isDisabled={control.isDisabled || control.isReadOnly}
      isInvalid={control.isInvalid}
      labelProps={control.labelProps}
      onIntent={preloadColorPicker}
      trigger={
        <>
          <Swatch
            fill={control.value && getGradientCss(value)}
            isMixed={control.isMixed}
          />
          <span
            data-empty={control.value ? undefined : ""}
            className="cn-control-trigger-text min-w-0 flex-1 truncate"
          >
            {control.isMixed
              ? "Mixed"
              : control.value
                ? GRADIENT_LABELS[value.type]
                : "None"}
          </span>
        </>
      }
    >
      <GradientEditor
        value={value}
        onValueChange={control.setValue}
        onValueCommitted={control.commit}
      />
    </ControlPopup>
  )
}

// MARK: Fill

const ALL_FILL_TYPES: readonly FillValue["type"][] = [
  "solid",
  "gradient",
  "image",
]

const FIT_OPTIONS = [
  { value: "fill", label: "Fill" },
  { value: "fit", label: "Fit" },
  { value: "tile", label: "Tile" },
]

type ControlFillProps = ControlValueProps<FillValue | null> &
  ControlRowOptions & {
    /** The fills it offers. */
    types?: readonly FillValue["type"][]
    clearable?: boolean
    /** Stores a picked image and returns its address. */
    onUpload?: (file: File) => Promise<string>
    title?: string
  }

/** A color, a gradient or an image, in one control. */
function ControlFill(props: ControlFillProps) {
  return renderInRow(FillField, withTitle(props))
}

function FillField({
  types = ALL_FILL_TYPES,
  clearable = false,
  onUpload,
  title = "Fill",
  ...props
}: Omit<ControlFillProps, keyof ControlRowOptions>) {
  const control = useControl<FillValue | null>(props)
  const fill = control.value ?? undefined
  const type = fill?.type ?? types[0] ?? "solid"
  const canEdit = !control.isDisabled && !control.isReadOnly
  const text = control.isMixed
    ? "Mixed"
    : !fill
      ? "None"
      : fill.type === "solid"
        ? getColorText(fill.color)
        : fill.type === "gradient"
          ? GRADIENT_LABELS[fill.gradient.type]
          : FILL_LABELS.image
  return (
    <div className="cn-control-removable relative flex min-w-0 flex-1 items-center">
      <ControlPopup
        title={title}
        variant={control.variant}
        isDisabled={!canEdit}
        isInvalid={control.isInvalid}
        labelProps={control.labelProps}
        onIntent={preloadColorPicker}
        trigger={
          <>
            <Swatch fill={getFillCss(fill)} isMixed={control.isMixed} />
            <span
              data-empty={fill ? undefined : ""}
              className="cn-control-trigger-text min-w-0 flex-1 truncate"
            >
              {text}
            </span>
          </>
        }
      >
        {types.length > 1 ? (
          <ControlSegmented
            aria-label="Fill type"
            options={types.map((value) => ({
              value,
              label: FILL_LABELS[value],
            }))}
            value={fill ? type : null}
            onValueChange={(next) =>
              control.choose(changeFillType(fill, next as FillValue["type"]))
            }
          />
        ) : null}
        {type === "solid" ? (
          <PanelColorPicker
            value={fill?.type === "solid" ? fill.color : "#000000"}
            onValueChange={(_text, { hex }) =>
              control.setValue({ type: "solid", color: hex })
            }
            onCommit={control.commit}
          />
        ) : null}
        {fill?.type === "gradient" ? (
          <GradientEditor
            value={fill.gradient}
            onValueChange={(gradient) =>
              control.setValue({ type: "gradient", gradient })
            }
            onValueCommitted={control.commit}
          />
        ) : null}
        {fill?.type === "image" ? (
          <>
            <ControlImage
              label="Image"
              value={fill.src}
              onUpload={onUpload}
              onValueChange={(src) => control.choose({ ...fill, src })}
            />
            <ControlSegmented
              label="Size"
              options={FIT_OPTIONS}
              value={fill.fit}
              onValueChange={(fit) =>
                control.choose({ ...fill, fit: fit as ImageFit })
              }
            />
          </>
        ) : null}
      </ControlPopup>
      {clearable && fill && canEdit ? (
        <ControlClear
          label={`Remove ${title.toLowerCase()}`}
          onClick={() => control.choose(null)}
        />
      ) : null}
    </div>
  )
}

export {
  ControlClear,
  ControlColor,
  ControlFill,
  ControlGradient,
  Swatch as ControlSwatch,
  type ControlColorProps,
  type ControlFillProps,
  type ControlGradientProps,
}
