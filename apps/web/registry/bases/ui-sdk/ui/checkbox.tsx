"use client"

import * as React from "react"
import {
  CheckboxIndicator,
  Checkbox as CheckboxPrimitive,
} from "@ui-sdk/react/checkbox"
import { cn } from "cn"

// Fabricator override of the upstream checkbox: the indicator stays mounted
// so the mark animates out as well as in (driven by its state attributes in
// the style map), instead of unmounting on uncheck. The mark is drawn inline,
// a check and a minus with `pathLength={1}`, so the style map can draw its
// stroke in and show the minus while indeterminate. An icon from the
// project's library has no known stroke direction or length to draw.

type CheckboxPrimitiveProps = React.ComponentProps<typeof CheckboxPrimitive>
type CheckedChangeDetails = Parameters<
  NonNullable<CheckboxPrimitiveProps["onCheckedChange"]>
>[1]

// Base UI's API (contract 1): `indeterminate` is a prop and the checked value
// a boolean. UI SDK folds both into one value, "indeterminate" included.
function Checkbox({
  className,
  checked,
  defaultChecked,
  indeterminate = false,
  onCheckedChange,
  ...props
}: Omit<
  CheckboxPrimitiveProps,
  "checked" | "defaultChecked" | "onCheckedChange"
> & {
  checked?: boolean
  defaultChecked?: boolean
  indeterminate?: boolean
  onCheckedChange?: (checked: boolean, details: CheckedChangeDetails) => void
}) {
  return (
    <CheckboxPrimitive
      checked={indeterminate ? "indeterminate" : checked}
      defaultChecked={defaultChecked}
      onCheckedChange={(next, details) =>
        onCheckedChange?.(next === true, details)
      }
      className={cn(
        "cn-checkbox peer relative shrink-0 outline-none after:absolute after:-inset-x-3 after:-inset-y-2 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <CheckboxIndicator
        keepMounted
        className="cn-checkbox-indicator group/checkbox-indicator grid place-content-center text-current"
      >
        <svg
          data-slot="checkbox-mark"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="cn-checkbox-mark"
        >
          <path
            d="M4 12l5 5L20 6"
            pathLength={1}
            className="cn-checkbox-check"
          />
          <path d="M5 12h14" pathLength={1} className="cn-checkbox-minus" />
        </svg>
      </CheckboxIndicator>
    </CheckboxPrimitive>
  )
}

export { Checkbox }
