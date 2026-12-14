"use client"

import * as React from "react"

import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/styles/base-fabricator/ui/input-group"
import {
  PasswordStrength,
  PasswordToggle,
} from "@/styles/base-fabricator/ui/password-strength"

// Starts with a fair password, so the meter and its label show; type to
// watch it change.
export function PasswordStrengthShowcase() {
  const [password, setPassword] = React.useState("lisbon2026")
  const [isVisible, setIsVisible] = React.useState(true)

  return (
    <Field className="w-full max-w-xs">
      <FieldLabel htmlFor="password-showcase">New password</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id="password-showcase"
          type={isVisible ? "text" : "password"}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <InputGroupAddon align="inline-end">
          <PasswordToggle visible={isVisible} onVisibleChange={setIsVisible} />
        </InputGroupAddon>
      </InputGroup>
      <PasswordStrength value={password} />
    </Field>
  )
}
