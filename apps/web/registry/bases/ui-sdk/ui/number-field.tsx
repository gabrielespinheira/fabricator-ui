"use client"

// Number Field: a number input with decrement and increment steppers, built on
// UI SDK's NumberInput and drawn by the Input Group, so its frame, focus,
// hover, invalid and disabled states are the input's. Each stepper sits in its
// own addon: at both ends by default, or both at the end with
// align="inline-end" on the decrement.
import * as React from "react"
import {
  NumberInput as NumberInputPrimitive,
  NumberInputControl as NumberInputControlPrimitive,
  NumberInputDecrement as NumberInputDecrementPrimitive,
  NumberInputGroup as NumberInputGroupPrimitive,
  NumberInputIncrement as NumberInputIncrementPrimitive,
} from "@ui-sdk/react/number-input"
import { cn } from "cn"

import { useNumberRoll } from "@/registry/bases/ui-sdk/hooks/use-number-roll"
import { useMergedRef } from "@/registry/bases/ui-sdk/lib/fluid-hover"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/bases/ui-sdk/ui/input-group"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type NumberFieldStepperProps = React.ComponentProps<
  typeof NumberInputDecrementPrimitive
> & {
  align?: "inline-start" | "inline-end"
}

function NumberField({
  className,
  onValueCommitted,
  onValueCommit,
  ...props
}: React.ComponentProps<typeof NumberInputPrimitive> & {
  /** Base UI's name for `onValueCommit` (contract 1). */
  onValueCommitted?: React.ComponentProps<
    typeof NumberInputPrimitive
  >["onValueCommit"]
}) {
  return (
    <NumberInputPrimitive
      onValueCommit={onValueCommit ?? onValueCommitted}
      className={cn("cn-number-field flex w-full min-w-0 flex-col", className)}
      {...props}
    />
  )
}

function NumberFieldGroup({
  className,
  ...props
}: React.ComponentProps<typeof NumberInputGroupPrimitive>) {
  return (
    <NumberInputGroupPrimitive
      render={<InputGroup />}
      className={cn("cn-number-field-group", className)}
      {...props}
    />
  )
}

// The value rolls into place when it steps (use-number-roll).
function NumberFieldInput({
  className,
  ref,
  ...props
}: React.ComponentProps<typeof NumberInputControlPrimitive>) {
  const rollRef = useNumberRoll()
  const mergedRef = useMergedRef(rollRef, ref)
  return (
    <NumberInputControlPrimitive
      ref={mergedRef}
      data-slot="number-field-input"
      render={<InputGroupInput />}
      className={cn(
        "cn-number-field-input [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
        className
      )}
      {...props}
    />
  )
}

function NumberFieldDecrement({
  className,
  align = "inline-start",
  children,
  ...props
}: NumberFieldStepperProps) {
  return (
    <InputGroupAddon
      align={align}
      data-stepper="decrement"
      className="cn-number-field-addon"
    >
      <NumberInputDecrementPrimitive
        aria-label="Decrease"
        render={<InputGroupButton size="icon-xs" variant="ghost" />}
        className={cn("cn-number-field-decrement", className)}
        {...props}
      >
        {children ?? (
          <IconPlaceholder
            lucide="MinusIcon"
            tabler="IconMinus"
            hugeicons="MinusSignIcon"
            phosphor="MinusIcon"
            remixicon="RiSubtractLine"
          />
        )}
      </NumberInputDecrementPrimitive>
    </InputGroupAddon>
  )
}

function NumberFieldIncrement({
  className,
  align = "inline-end",
  children,
  ...props
}: NumberFieldStepperProps) {
  return (
    <InputGroupAddon
      align={align}
      data-stepper="increment"
      className="cn-number-field-addon"
    >
      <NumberInputIncrementPrimitive
        aria-label="Increase"
        render={<InputGroupButton size="icon-xs" variant="ghost" />}
        className={cn("cn-number-field-increment", className)}
        {...props}
      >
        {children ?? (
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
        )}
      </NumberInputIncrementPrimitive>
    </InputGroupAddon>
  )
}

export {
  NumberField,
  NumberFieldGroup,
  NumberFieldInput,
  NumberFieldDecrement,
  NumberFieldIncrement,
}
