import { Button } from "@/styles/base-fabricator/ui/button"
import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

const densities = [
  { name: "small", label: "Small", className: "control-sm" },
  { name: "default", label: "Default", className: undefined },
  { name: "large", label: "Large", className: "control-lg" },
] as const

export function InputSizes() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-24)">
      {densities.map((density) => (
        <Field key={density.name} className={density.className}>
          <FieldLabel htmlFor={`input-size-${density.name}`}>
            {density.label}
          </FieldLabel>
          <div className="flex gap-(--density-gap-8)">
            <Input
              id={`input-size-${density.name}`}
              placeholder="jordan@fabricator.dev"
            />
            <Button variant="outline">Invite</Button>
          </div>
        </Field>
      ))}
    </div>
  )
}
