"use client"

import {
  Control,
  ControlColor,
  ControlList,
  ControlNumber,
  ControlObject,
  Controls,
  ControlSelect,
  ControlSwitch,
  ControlVariable,
} from "@/styles/base-fabricator/ui/controls"

type Effect = { type: string; radius: number; isVisible: boolean }

type Border = { color: string; width: number }

const defaults = {
  border: null as Border | null,
  loop: { count: 3, isReversed: true },
  effects: [
    { type: "Drop shadow", radius: 24, isVisible: true },
    { type: "Background blur", radius: 12, isVisible: true },
    { type: "Noise", radius: 4, isVisible: false },
  ] as Effect[],
  gap: { variable: "space-4" } as number | { variable: string },
  radius: 12 as number | { variable: string },
}

const spaces = [
  { name: "space-2", label: "Space 2", value: 8 },
  { name: "space-4", label: "Space 4", value: 16 },
  { name: "space-6", label: "Space 6", value: 24 },
]

const radii = [
  { name: "radius-sm", label: "Small", value: 6 },
  { name: "radius-md", label: "Medium", value: 10 },
  { name: "radius-lg", label: "Large", value: 16 },
]

export default function ControlsObjects() {
  return (
    <Controls
      defaultValues={defaults}
      className="w-full max-w-80 rounded-lg border bg-card"
    >
      <ControlObject<Border>
        name="border"
        label="Border"
        summary={({ width, color }) => `${width}px ${color}`}
        createValue={() => ({ color: "#d4d4d8", width: 1 })}
      >
        <ControlColor name="color" label="Color" />
        <ControlNumber name="width" label="Width" min={0} max={16} slider />
      </ControlObject>
      <ControlObject<{ count: number }>
        name="loop"
        label="Loop"
        summary={({ count }) => `${count} times`}
      >
        <ControlNumber name="count" label="Count" min={1} steppers="split" />
        <ControlSwitch name="isReversed" label="Reverse" />
      </ControlObject>
      <ControlList<Effect>
        name="effects"
        label="Effects"
        itemName="Effect"
        max={6}
        getItemLabel={({ type }) => type}
        createItem={() => ({ type: "Layer blur", radius: 8, isVisible: true })}
      >
        <ControlSelect
          name="type"
          label="Type"
          options={["Drop shadow", "Layer blur", "Background blur", "Noise"]}
        />
        <ControlNumber name="radius" label="Radius" min={0} max={80} slider />
        <ControlSwitch name="isVisible" label="Visible" />
      </ControlList>
      <ControlVariable name="gap" label="Gap" variables={spaces}>
        <ControlNumber name="gap" min={0} unit="px" />
      </ControlVariable>
      <ControlVariable name="radius" label="Radius" variables={radii}>
        <ControlNumber name="radius" min={0} unit="px" />
      </ControlVariable>
      <Control label="Your own">
        <span className="text-muted-foreground">Any element</span>
      </Control>
    </Controls>
  )
}
