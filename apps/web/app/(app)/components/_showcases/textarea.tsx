"use client"

import * as React from "react"

import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Textarea } from "@/styles/base-fabricator/ui/textarea"

const LIMIT = 280

// A labelled message with a live count against its limit.
export function TextareaShowcase() {
  const [value, setValue] = React.useState(
    "The new checkout feels much faster. Could we keep the old receipt layout for one more release?"
  )

  return (
    <Field className="w-full max-w-xs">
      <FieldLabel htmlFor="textarea-showcase">Feedback</FieldLabel>
      <Textarea
        id="textarea-showcase"
        value={value}
        maxLength={LIMIT}
        rows={4}
        onChange={(event) => setValue(event.target.value)}
      />
      <FieldDescription className="flex justify-between gap-3">
        <span>Shared with the design team.</span>
        <span className="tabular-nums">
          {value.length}/{LIMIT}
        </span>
      </FieldDescription>
    </Field>
  )
}
