"use client"

import * as React from "react"
import { Input as InputPrimitive } from "@ui-sdk/react/input"
import { cn } from "cn"

import { useFieldControl } from "@/registry/bases/ui-sdk/lib/field-control"

// Fabricator override of the upstream input. Same exports, props and
// data-slots. Inside a Field it takes the id the label points at, reads the
// Field's description and error, and is aria-invalid while the Field is.
// Its own id and aria props win.
function Input({
  className,
  type,
  id,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  value,
  defaultValue,
  ...props
}: React.ComponentProps<"input">) {
  const field = useFieldControl({
    id,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
  })
  return (
    <InputPrimitive
      type={type}
      // UI SDK's value is text; a number reads as the native input would.
      value={value === undefined ? undefined : String(value)}
      defaultValue={
        defaultValue === undefined ? undefined : String(defaultValue)
      }
      className={cn(
        "cn-input w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-hover disabled:text-muted-foreground",
        className
      )}
      {...field}
      {...props}
    />
  )
}

export { Input }
