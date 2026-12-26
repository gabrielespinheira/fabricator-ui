"use client"

import * as React from "react"

import { AuthAlert } from "@/registry/bases/__base__/blocks/auth-01/components/auth-alert"
import { AuthEmailField } from "@/registry/bases/__base__/blocks/auth-01/components/auth-email-field"
import { AUTH_TITLE_ID } from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import {
  type AuthFailure,
  type AuthResult,
  getAuthFailure,
  getEmailError,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { FieldGroup } from "@/registry/bases/__base__/ui/field"

export function AuthResetForm({
  email,
  isPending,
  onEmailChange,
  onSubmit,
}: {
  email: string
  isPending: boolean
  onEmailChange: (email: string) => void
  onSubmit: () => Promise<AuthResult>
}) {
  const [error, setError] = React.useState<string>()
  const [failure, setFailure] = React.useState<AuthFailure>()
  const inputRef = React.useRef<HTMLInputElement>(null)

  // Runs once the field is enabled again, so it can take the focus.
  React.useEffect(() => {
    if (failure) inputRef.current?.focus()
  }, [failure])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextError = getEmailError(email)
    setError(nextError)
    setFailure(undefined)
    if (nextError) {
      inputRef.current?.focus()
      return
    }
    const result = await onSubmit()
    if (!result.ok) setFailure(getAuthFailure(result.error))
  }

  return (
    <form noValidate aria-labelledby={AUTH_TITLE_ID} onSubmit={handleSubmit}>
      <fieldset disabled={isPending} className="contents">
        <FieldGroup className="gap-(--density-8)">
          <AuthEmailField
            inputRef={inputRef}
            enterKeyHint="send"
            isArrival
            value={email}
            error={error}
            failure={failure}
            onChange={(value) => {
              onEmailChange(value)
              if (failure?.place === "email") setFailure(undefined)
            }}
            onError={setError}
          />
          {failure && failure.place !== "email" && (
            <AuthAlert className="mb-(--density-12)">
              {failure.message}
            </AuthAlert>
          )}
          <Button type="submit" className="w-full" loading={isPending}>
            Send code
          </Button>
        </FieldGroup>
      </fieldset>
    </form>
  )
}
