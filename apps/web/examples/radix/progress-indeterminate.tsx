import { Field, FieldLabel } from "@/styles/radix-nova/ui/field"
import { Progress } from "@/styles/radix-nova/ui/progress"

export function ProgressIndeterminate() {
  return (
    <Field className="w-full max-w-sm">
      <FieldLabel id="progress-export-label">Preparing the export</FieldLabel>
      <Progress value={null} aria-labelledby="progress-export-label" />
    </Field>
  )
}
