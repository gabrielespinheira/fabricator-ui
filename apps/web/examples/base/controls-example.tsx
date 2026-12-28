"use client"

import * as React from "react"

import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
} from "@/lib/site-icons"
import {
  Control,
  ControlBoolean,
  ControlColor,
  ControlCorners,
  ControlFill,
  ControlGroup,
  ControlNumber,
  ControlObject,
  Controls,
  ControlsActions,
  ControlSegmented,
  ControlSelect,
  ControlsHeader,
  ControlSides,
  ControlSize,
  ControlsReset,
  type ControlsStore,
  ControlsTitle,
  ControlText,
  ControlTransition,
  useControlsStore,
  useControlValues,
} from "@/styles/base-fabricator/ui/controls"

type Shadow = { color: string; x: number; y: number; blur: number }

type ButtonStyle = {
  label: string
  width: number | "hug" | "fill"
  padding: { top: number; right: number; bottom: number; left: number }
  radius: {
    topLeft: number
    topRight: number
    bottomRight: number
    bottomLeft: number
  }
  opacity: number
  fill: React.ComponentProps<typeof ControlFill>["value"]
  shadow: Shadow | null
  color: string
  size: number
  weight: string
  align: "left" | "center" | "right"
  isUppercase: boolean
  transition: NonNullable<
    React.ComponentProps<typeof ControlTransition>["defaultValue"]
  >
}

const defaults: ButtonStyle = {
  label: "Start free trial",
  width: 220,
  padding: { top: 14, right: 24, bottom: 14, left: 24 },
  radius: { topLeft: 14, topRight: 14, bottomRight: 14, bottomLeft: 14 },
  opacity: 100,
  fill: {
    type: "gradient",
    gradient: {
      type: "linear",
      angle: 135,
      stops: [
        { color: "#4f46e5", position: 0 },
        { color: "#db2777", position: 100 },
      ],
    },
  },
  shadow: { color: "#4f46e566", x: 0, y: 10, blur: 24 },
  color: "#ffffff",
  size: 16,
  weight: "600",
  align: "center",
  isUppercase: false,
  transition: {
    type: "ease",
    ease: [0.22, 1, 0.36, 1],
    duration: 0.4,
    delay: 0,
  },
}

const alignments = [
  { value: "left", label: "Left", icon: <AlignLeftIcon /> },
  { value: "center", label: "Center", icon: <AlignCenterIcon /> },
  { value: "right", label: "Right", icon: <AlignRightIcon /> },
]

const weights = [
  { value: "400", label: "Regular" },
  { value: "500", label: "Medium" },
  { value: "600", label: "Semibold" },
  { value: "700", label: "Bold" },
]

function getBackground(fill: ButtonStyle["fill"]) {
  if (!fill || typeof fill !== "object") return undefined
  if (fill.type === "solid") return fill.color
  if (fill.type === "image") return `center / cover url(${fill.src})`
  const { type, angle, stops } = fill.gradient
  const list = stops.map((stop) => `${stop.color} ${stop.position}%`).join(", ")
  return type === "linear"
    ? `linear-gradient(${angle}deg, ${list})`
    : `${type}-gradient(${list})`
}

function Preview({ store }: { store: ControlsStore<ButtonStyle> }) {
  const style = useControlValues(store)
  const { padding, radius, shadow } = style
  return (
    <div className="flex min-h-56 min-w-0 flex-1 items-center justify-center rounded-lg bg-muted/40 p-6">
      <div
        className="truncate"
        style={{
          width:
            style.width === "hug"
              ? "max-content"
              : style.width === "fill"
                ? "100%"
                : style.width,
          maxWidth: "100%",
          padding: `${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px`,
          borderRadius: `${radius.topLeft}px ${radius.topRight}px ${radius.bottomRight}px ${radius.bottomLeft}px`,
          opacity: style.opacity / 100,
          background: getBackground(style.fill),
          boxShadow: shadow
            ? `${shadow.x}px ${shadow.y}px ${shadow.blur}px ${shadow.color}`
            : undefined,
          color: style.color,
          fontSize: style.size,
          fontWeight: Number(style.weight),
          textAlign: style.align,
          textTransform: style.isUppercase ? "uppercase" : undefined,
        }}
      >
        {style.label}
      </div>
    </div>
  )
}

export default function ControlsExample() {
  const store = useControlsStore(defaults)
  return (
    <div className="flex w-full max-w-3xl flex-col gap-(--density-gap-16) md:flex-row">
      <Preview store={store} />
      <Controls
        store={store}
        className="w-full shrink-0 rounded-lg border bg-card md:w-76"
      >
        <ControlsHeader>
          <ControlsTitle>Button</ControlsTitle>
          <ControlsActions>
            <ControlsReset>Reset</ControlsReset>
          </ControlsActions>
        </ControlsHeader>
        <ControlGroup title="Layout">
          <ControlSize name="width" label="Width" min={80} max={320} />
          <ControlSides name="padding" label="Padding" max={64} />
          <ControlCorners name="radius" label="Radius" max={64} />
        </ControlGroup>
        <ControlGroup title="Style">
          <ControlFill name="fill" label="Fill" />
          <ControlNumber
            name="opacity"
            label="Opacity"
            min={0}
            max={100}
            unit="%"
            slider
          />
          <ControlObject<Shadow>
            name="shadow"
            label="Shadow"
            summary={({ x, y, blur }) => `${x}, ${y}, ${blur}`}
            createValue={() => ({ color: "#00000040", x: 0, y: 8, blur: 16 })}
          >
            <ControlColor name="color" label="Color" />
            <Control label="Offset" names={["x", "y"]}>
              <ControlNumber name="x" prefix="X" />
              <ControlNumber name="y" prefix="Y" />
            </Control>
            <ControlNumber name="blur" label="Blur" min={0} max={80} slider />
          </ControlObject>
        </ControlGroup>
        <ControlGroup title="Text" collapsible>
          <ControlText name="label" label="Label" />
          <ControlColor name="color" label="Color" />
          <Control label="Font" names={["weight", "size"]}>
            <ControlSelect
              name="weight"
              aria-label="Weight"
              options={weights}
            />
            <ControlNumber
              name="size"
              aria-label="Size"
              min={10}
              max={32}
              steppers="stacked"
            />
          </Control>
          <ControlSegmented name="align" label="Align" options={alignments} />
          <ControlBoolean name="isUppercase" label="Uppercase" />
        </ControlGroup>
        <ControlGroup title="Animation" collapsible defaultOpen={false}>
          <ControlTransition name="transition" label="Transition" />
        </ControlGroup>
      </Controls>
    </div>
  )
}
