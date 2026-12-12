"use client"

import * as React from "react"
import { cn } from "cn"

import { useFieldControl } from "@/registry/bases/__base__/lib/field-control"

// Fabricator override of the upstream textarea. Same exports, props and
// data-slots. Inside a Field it takes the id the label points at, reads the
// Field's description and error, and is aria-invalid while the Field is.
// Its own id and aria props win.
function Textarea({
  className,
  id,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...props
}: React.ComponentProps<"textarea">) {
  const field = useFieldControl({
    id,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
  })
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "cn-textarea flex field-sizing-content min-h-16 w-full outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-hover disabled:text-muted-foreground",
        className
      )}
      {...field}
      {...props}
    />
  )
}

export { Textarea }
