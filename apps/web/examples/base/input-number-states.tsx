import {
  Field,
  FieldError,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

export function InputNumberStates() {
  return (
    <div className="flex w-full max-w-48 flex-col gap-(--density-gap-24)">
      <Field data-disabled>
        <FieldLabel htmlFor="input-number-disabled">Disabled</FieldLabel>
        <Input
          id="input-number-disabled"
          type="number"
          defaultValue={3}
          disabled
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="input-number-read-only">Read-only</FieldLabel>
        <Input
          id="input-number-read-only"
          type="number"
          defaultValue={3}
          readOnly
        />
      </Field>
      <Field data-invalid>
        <FieldLabel htmlFor="input-number-invalid">Age</FieldLabel>
        <Input
          id="input-number-invalid"
          type="number"
          defaultValue={16}
          min={0}
          aria-invalid
        />
        <FieldError>You must be 18 or older.</FieldError>
      </Field>
    </div>
  )
}
