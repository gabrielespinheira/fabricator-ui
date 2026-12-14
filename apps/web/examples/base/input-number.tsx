import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"

export function InputNumberDemo() {
  return (
    <Field className="max-w-48">
      <FieldLabel htmlFor="input-number-demo">Rating</FieldLabel>
      <Input
        id="input-number-demo"
        type="number"
        name="rating"
        defaultValue={4.5}
        min={0}
        max={5}
        step={0.5}
      />
      <FieldDescription>From 0 to 5, in steps of 0.5.</FieldDescription>
    </Field>
  )
}
