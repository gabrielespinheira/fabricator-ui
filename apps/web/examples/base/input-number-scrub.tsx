import { Input } from "@/styles/base-fabricator/ui/input"

export function InputNumberScrub() {
  return (
    <div className="grid w-full max-w-sm grid-cols-2 gap-(--density-gap-16)">
      <Input
        type="number"
        aria-label="Duration"
        startAddon="Time"
        scrub
        steppers="stacked"
        defaultValue={0.3}
        min={0}
        max={10}
        step={0.1}
        allowWheelScrub
        format={{
          style: "unit",
          unit: "second",
          unitDisplay: "narrow",
          minimumFractionDigits: 1,
        }}
      />
      <Input
        type="number"
        aria-label="Rotation"
        startAddon="Angle"
        scrub
        steppers="stacked"
        defaultValue={0}
        min={-180}
        max={180}
        allowWheelScrub
        format={{ style: "unit", unit: "degree", unitDisplay: "narrow" }}
      />
    </div>
  )
}
