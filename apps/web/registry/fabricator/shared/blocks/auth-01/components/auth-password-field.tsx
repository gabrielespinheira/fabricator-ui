"use client"

import * as React from "react"

import {
  AuthLink,
  captionLinkClassName,
} from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import { getPasswordHint } from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import {
  Field,
  FieldError,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/registry/bases/__base__/ui/input-group"
import {
  PasswordStrength,
  PasswordToggle,
} from "@/registry/bases/__base__/ui/password-strength"

export function AuthPasswordField({
  inputRef,
  label = "Password",
  kind,
  isArrival,
  value,
  error,
  minLength,
  isMatch,
  enterKeyHint = "go",
  onChange,
  onBlur,
}: {
  inputRef: React.Ref<HTMLInputElement>
  label?: string
  /**
   * "current" links to the reset, "new" shows how strong it is, and "confirm"
   * takes the new one again.
   */
  kind: "current" | "new" | "confirm"
  /** Takes the focus when its screen opens. */
  isArrival?: boolean
  value: string
  error?: string
  /** The shortest new password, for the hint. */
  minLength?: number
  /** Says that a "confirm" is the same as the new password. */
  isMatch?: boolean
  enterKeyHint?: "go" | "next"
  onChange: (value: string) => void
  onBlur?: () => void
}) {
  const [isVisible, setVisible] = React.useState(false)
  const [isCapsLockOn, setCapsLockOn] = React.useState(false)
  const id = kind === "confirm" ? "auth-confirm-password" : "auth-password"
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const descriptions = [error && errorId, kind === "new" && hintId]

  return (
    <Field data-invalid={error ? true : undefined}>
      {kind === "current" ? (
        <div className="flex items-center justify-between gap-(--density-8)">
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <AuthLink
            view="forgot-password"
            className={`inline-flex min-h-6 items-center text-(length:--density-text-12) text-muted-foreground pointer-coarse:min-h-11 ${captionLinkClassName}`}
          >
            Forgot password?
          </AuthLink>
        </div>
      ) : (
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
      )}
      <InputGroup>
        <InputGroupInput
          ref={inputRef}
          id={id}
          name={kind === "confirm" ? "confirm-password" : "password"}
          type={isVisible ? "text" : "password"}
          autoComplete={
            kind === "current" ? "current-password" : "new-password"
          }
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint={enterKeyHint}
          value={value}
          data-auth-arrival={isArrival || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={descriptions.filter(Boolean).join(" ") || undefined}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) =>
            setCapsLockOn(event.getModifierState("CapsLock"))
          }
          onKeyUp={(event) => setCapsLockOn(event.getModifierState("CapsLock"))}
          onBlur={() => {
            setCapsLockOn(false)
            onBlur?.()
          }}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupText
            role="status"
            className="text-(length:--type-sm-size) leading-(--type-sm-leading)"
          >
            {isCapsLockOn && "Caps Lock is on"}
          </InputGroupText>
          {/* The overlay gives a thumb the field's full height. */}
          <PasswordToggle
            visible={isVisible}
            onVisibleChange={setVisible}
            aria-label={`${isVisible ? "Hide" : "Show"} ${kind === "confirm" ? "confirmed password" : "password"}`}
            className="relative after:absolute after:-inset-(--density-6)"
          />
        </InputGroupAddon>
      </InputGroup>
      {kind === "confirm" ? (
        // Its line is always here, in the gap above the button, so nothing
        // moves when it has words.
        <div
          role="status"
          className="-mt-(--density-4) -mb-(--density-8) min-h-lh text-(length:--type-sm-size) leading-(--type-sm-leading) text-success-text"
        >
          {error ? (
            <FieldError id={errorId}>{error}</FieldError>
          ) : (
            isMatch && "Passwords match."
          )}
        </div>
      ) : (
        <FieldError id={errorId}>{error}</FieldError>
      )}
      {kind === "new" && (
        <div className="relative">
          <PasswordStrength value={value} />
          {/* On the line of the strength's word, at its other end. */}
          <p
            id={hintId}
            className="absolute end-0 bottom-0 text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground"
          >
            {getPasswordHint(minLength)}
          </p>
        </div>
      )}
    </Field>
  )
}
