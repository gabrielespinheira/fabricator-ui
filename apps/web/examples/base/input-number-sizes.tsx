import { Input } from "@/styles/base-fabricator/ui/input"

const densities = [
  { name: "Compact", className: "density-compact", value: 1 },
  { name: "Default", className: undefined, value: 2 },
  { name: "Spacious", className: "density-spacious", value: 3 },
]

export function InputNumberSizes() {
  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      {densities.map((density) => (
        <div
          key={density.name}
          className={`grid grid-cols-3 gap-2 ${density.className ?? ""}`}
        >
          <Input
            type="number"
            aria-label={`${density.name} quantity`}
            defaultValue={density.value}
          />
          <Input
            type="number"
            steppers="stacked"
            aria-label={`${density.name} amount`}
            defaultValue={density.value * 10}
          />
          <Input aria-label={`${density.name} note`} placeholder="Input" />
        </div>
      ))}
    </div>
  )
}
