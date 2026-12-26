import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

export function InputNumberFormat() {
  return (
    <div className="flex w-full max-w-48 flex-col gap-(--density-gap-24)">
      <Field>
        <FieldLabel htmlFor="input-number-format-price">Price</FieldLabel>
        <Input
          id="input-number-format-price"
          type="number"
          steppers="end"
          defaultValue={49}
          min={0}
          step={0.5}
          format={{ style: "currency", currency: "USD" }}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="input-number-format-discount">Discount</FieldLabel>
        <Input
          id="input-number-format-discount"
          type="number"
          steppers="end"
          defaultValue={0.15}
          min={0}
          max={1}
          step={0.05}
          format={{ style: "percent" }}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="input-number-format-distance">Distance</FieldLabel>
        <Input
          id="input-number-format-distance"
          type="number"
          steppers="end"
          defaultValue={5}
          min={0}
          format={{ style: "unit", unit: "kilometer", unitDisplay: "short" }}
        />
      </Field>
    </div>
  )
}
