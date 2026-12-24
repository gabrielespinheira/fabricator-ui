"use client"

import {
  ControlAngle,
  ControlCorners,
  ControlNumber,
  ControlPoint,
  ControlRange,
  Controls,
  ControlSides,
  ControlSize,
  ControlSlider,
  ControlVector,
} from "@/styles/base-fabricator/ui/controls"

const defaults = {
  opacity: 72,
  columns: 3,
  gap: 16,
  blur: 12,
  visible: [20, 80] as const,
  rotation: 45,
  position: { x: 120, y: 64 },
  scale: { x: 1, y: 1 },
  origin: { x: 50, y: 25 },
  width: "fill" as const,
  padding: { top: 12, right: 20, bottom: 12, left: 20 },
  radius: { topLeft: 16, topRight: 16, bottomRight: 0, bottomLeft: 0 },
}

export default function ControlsNumbers() {
  return (
    <Controls
      defaultValues={defaults}
      className="w-full max-w-80 rounded-lg border bg-card"
    >
      <ControlNumber name="opacity" label="Number" min={0} max={100} unit="%" />
      <ControlNumber
        name="columns"
        label="Steppers"
        min={1}
        max={12}
        steppers="split"
      />
      <ControlNumber
        name="gap"
        label="With slider"
        min={0}
        max={64}
        unit="px"
        slider
      />
      <ControlSlider name="blur" label="Slider" min={0} max={40} />
      <ControlRange name="visible" label="Range" min={0} max={100} />
      <ControlAngle name="rotation" label="Angle" />
      <ControlVector name="position" label="Vector" />
      <ControlVector
        name="scale"
        label="Linked"
        step={0.1}
        min={0}
        linkable
        defaultLinked
      />
      <ControlPoint name="origin" label="Point" />
      <ControlSize name="width" label="Size" measured={320} />
      <ControlSides name="padding" label="Sides" />
      <ControlCorners name="radius" label="Corners" />
    </Controls>
  )
}
