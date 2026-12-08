"use client"

import * as React from "react"
import { cn } from "cn"

import { useFieldControl } from "@/registry/bases/radix/lib/field-control"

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
  ...props
}: React.ComponentProps<"input">) {
  const field = useFieldControl({
    id,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
  })
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "cn-input w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...field}
      {...props}
    />
  )
}

export { Input }
