"use client"

import * as React from "react"
import {
  Radio,
  RadioGroup as RadioGroupPrimitive,
  RadioIndicator,
} from "@ui-sdk/react/radio"
import { cn } from "cn"

import { useRadioGlide } from "@/registry/bases/ui-sdk/hooks/use-radio-glide"

// Fabricator override of the upstream radio group: the indicator stays
// mounted, and the checked dot glides from the radio it leaves to the one
// picked. A first pick scales the dot in (state attributes in the style map).

type RadioGroupProps = React.ComponentProps<typeof RadioGroupPrimitive>
type RadioGroupValueChangeDetails = Parameters<
  NonNullable<RadioGroupProps["onValueChange"]>
>[1]

// Base UI's API (contract 1): a change reports the picked value, never null.
function RadioGroup({
  className,
  ref,
  onValueChange,
  ...props
}: Omit<RadioGroupProps, "onValueChange"> & {
  onValueChange?: (value: string, details: RadioGroupValueChangeDetails) => void
}) {
  const glideRef = useRadioGlide<HTMLDivElement>("[data-checked]", ref)
  return (
    <RadioGroupPrimitive
      ref={glideRef}
      onValueChange={(value, details) => {
        if (value !== null) onValueChange?.(value, details)
      }}
      className={cn("cn-radio-group w-full", className)}
      {...props}
    />
  )
}

function RadioGroupItem({
  className,
  ...props
}: React.ComponentProps<typeof Radio>) {
  return (
    <Radio
      className={cn(
        "cn-radio-group-item group/radio-group-item peer relative aspect-square shrink-0 border outline-none after:absolute after:-inset-x-3 after:-inset-y-2 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <RadioIndicator keepMounted className="cn-radio-group-indicator">
        <span className="cn-radio-group-indicator-icon" />
      </RadioIndicator>
    </Radio>
  )
}

export { RadioGroup, RadioGroupItem }
