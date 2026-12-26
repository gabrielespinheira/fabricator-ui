"use client"

import * as React from "react"

import { AuthAlert } from "@/registry/bases/__base__/blocks/auth-01/components/auth-alert"
import { AUTH_TITLE_ID } from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import { AuthPasswordField } from "@/registry/bases/__base__/blocks/auth-01/components/auth-password-field"
import {
  type AuthFailure,
  getNewPasswordError,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { FieldGroup } from "@/registry/bases/__base__/ui/field"

export function AuthNewPasswordForm({
  email,
  isPending,
  minPasswordLength,
  onSubmit,
}: {
  /** Unknown to a link; the password manager then asks. */
  email?: string
  isPending: boolean
  minPasswordLength?: number
  /** Resolves to a refusal to show here, if there is one. */
  onSubmit: (password: string) => Promise<AuthFailure | undefined>
}) {
  const [password, setPassword] = React.useState("")
  const [error, setError] = React.useState<string>()
  const [failure, setFailure] = React.useState<AuthFailure>()
  const inputRef = React.useRef<HTMLInputElement>(null)

  // Runs once the field is enabled again, so it can take the focus.
  React.useEffect(() => {
    if (failure) inputRef.current?.focus()
  }, [failure])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextError = getNewPasswordError(password, minPasswordLength)
    setError(nextError)
    setFailure(undefined)
    if (nextError) {
      inputRef.current?.focus()
      return
    }
    setFailure(await onSubmit(password))
  }

  return (
    <form noValidate aria-labelledby={AUTH_TITLE_ID} onSubmit={handleSubmit}>
      {/* Tells a password manager whose password it is saving. */}
      {email && (
        <input
          hidden
          readOnly
          name="username"
          autoComplete="username"
          value={email}
        />
      )}
      <fieldset disabled={isPending} className="contents">
        <FieldGroup>
          <AuthPasswordField
            inputRef={inputRef}
            label="New password"
            kind="new"
            isArrival
            value={password}
            error={error}
            minLength={minPasswordLength}
            onChange={(value) => {
              setPassword(value)
              setError(undefined)
            }}
          />
          {failure && <AuthAlert>{failure.message}</AuthAlert>}
          <Button type="submit" className="w-full" loading={isPending}>
            Update password
          </Button>
        </FieldGroup>
      </fieldset>
    </form>
  )
}
