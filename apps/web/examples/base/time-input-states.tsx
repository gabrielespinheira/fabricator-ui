import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"
import { TimeInput } from "@/styles/base-fabricator/ui/time-input"

export function TimeInputStates() {
  return (
    <FieldGroup className="grid max-w-md gap-(--density-gap-16) sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor="time-input-states-venue">Venue</FieldLabel>
        <Input id="time-input-states-venue" placeholder="Hall B" />
      </Field>
      <Field>
        <FieldLabel htmlFor="time-input-states-doors">Doors open</FieldLabel>
        <TimeInput
          id="time-input-states-doors"
          hourCycle={12}
          defaultValue="18:30"
        />
      </Field>
      <Field data-disabled>
        <FieldLabel htmlFor="time-input-states-check-in">Check-in</FieldLabel>
        <TimeInput
          id="time-input-states-check-in"
          hourCycle={12}
          defaultValue="17:00"
          disabled
        />
      </Field>
      <Field data-invalid>
        <FieldLabel htmlFor="time-input-states-last-entry">
          Last entry
        </FieldLabel>
        <TimeInput
          id="time-input-states-last-entry"
          hourCycle={12}
          defaultValue="23:30"
          aria-invalid
          aria-describedby="time-input-states-last-entry-error"
        />
        <FieldError id="time-input-states-last-entry-error">
          Last entry is 11 PM at the latest.
        </FieldError>
      </Field>
    </FieldGroup>
  )
}
