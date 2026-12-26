"use client"

import * as React from "react"

import { AuthAlert } from "@/registry/bases/__base__/blocks/auth-01/components/auth-alert"
import { AuthEmailField } from "@/registry/bases/__base__/blocks/auth-01/components/auth-email-field"
import { AUTH_TITLE_ID } from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import { AuthPasswordField } from "@/registry/bases/__base__/blocks/auth-01/components/auth-password-field"
import {
  type AuthFailure,
  type AuthMethod,
  type AuthResult,
  getAuthFailure,
  getEmailError,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { FieldGroup } from "@/registry/bases/__base__/ui/field"

export function AuthSignInForm({
  email,
  pending,
  onEmailChange,
  onSubmit,
}: {
  email: string
  /** The method under way; the others wait for it. */
  pending?: AuthMethod
  onEmailChange: (email: string) => void
  onSubmit: (password: string) => Promise<AuthResult>
}) {
  const [password, setPassword] = React.useState("")
  const [emailError, setEmailError] = React.useState<string>()
  const [passwordError, setPasswordError] = React.useState<string>()
  const [failure, setFailure] = React.useState<AuthFailure>()
  // An address brought from another screen leaves only the password to type.
  const [hadEmail] = React.useState(email !== "")
  const emailRef = React.useRef<HTMLInputElement>(null)
  const passwordRef = React.useRef<HTMLInputElement>(null)

  // Runs once the fields are enabled again, so they can take the focus.
  React.useEffect(() => {
    if (!failure) return
    const field = failure.place === "email" ? emailRef : passwordRef
    field.current?.focus()
    field.current?.select()
  }, [failure])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextEmailError = getEmailError(email)
    const nextPasswordError = password ? undefined : "Enter your password."
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    setFailure(undefined)
    if (nextEmailError || nextPasswordError) {
      const firstInvalid = nextEmailError ? emailRef : passwordRef
      firstInvalid.current?.focus()
      return
    }
    const result = await onSubmit(password)
    if (!result.ok) setFailure(getAuthFailure(result.error))
  }

  return (
    <form noValidate aria-labelledby={AUTH_TITLE_ID} onSubmit={handleSubmit}>
      {/* A disabled fieldset disables every control while signing in. */}
      <fieldset disabled={pending !== undefined} className="contents">
        <FieldGroup className="gap-(--density-8)">
          <AuthEmailField
            inputRef={emailRef}
            isArrival={!hadEmail}
            value={email}
            error={emailError}
            failure={failure}
            onChange={(value) => {
              onEmailChange(value)
              if (failure?.place === "email") setFailure(undefined)
            }}
            onError={setEmailError}
          />
          <AuthPasswordField
            inputRef={passwordRef}
            kind="current"
            isArrival={hadEmail}
            value={password}
            error={passwordError}
            onChange={(value) => {
              setPassword(value)
              setPasswordError(undefined)
            }}
          />
          {failure && failure.place !== "email" && (
            <AuthAlert className="mb-(--density-12)">
              {failure.message}
            </AuthAlert>
          )}
          <Button
            type="submit"
            className="w-full"
            loading={pending === "email"}
          >
            Sign in
          </Button>
        </FieldGroup>
      </fieldset>
    </form>
  )
}
