import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

const fields = [
  { id: "both", label: "Both ends", steppers: "both", value: 2 },
  { id: "end", label: "At the end", steppers: "end", value: 12 },
  { id: "stacked", label: "Stacked", steppers: "stacked", value: 24 },
  { id: "none", label: "None", steppers: "none", value: 48 },
] as const

export function InputNumberSteppers() {
  return (
    <div className="grid w-full max-w-sm grid-cols-2 gap-x-(--density-gap-16) gap-y-(--density-gap-24)">
      {fields.map((field) => (
        <Field key={field.id}>
          <FieldLabel htmlFor={`input-number-steppers-${field.id}`}>
            {field.label}
          </FieldLabel>
          <Input
            id={`input-number-steppers-${field.id}`}
            type="number"
            steppers={field.steppers}
            defaultValue={field.value}
            min={0}
          />
        </Field>
      ))}
    </div>
  )
}
