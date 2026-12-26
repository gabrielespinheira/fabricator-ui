import * as React from "react"

import {
  type AuthFailure,
  type AuthMethod,
  type AuthResult,
  type AuthView,
  getAuthFailure,
  getEmailError,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { AuthAlert } from "@/registry/native/blocks/auth-01/components/auth-alert"
import { AuthEmailField } from "@/registry/native/blocks/auth-01/components/auth-email-field"
import { AuthPasswordField } from "@/registry/native/blocks/auth-01/components/auth-password-field"
import { Button } from "@/registry/native/ui/button"
import { FieldGroup } from "@/registry/native/ui/field"
import type { Input } from "@/registry/native/ui/input"
import { Text } from "@/registry/native/ui/text"

type InputRef = React.ComponentRef<typeof Input>

export function AuthSignInForm({
  email,
  pending,
  onEmailChange,
  onOpen,
  onSubmit,
}: {
  email: string
  /** The method under way; the others wait for it. */
  pending?: AuthMethod
  onEmailChange: (email: string) => void
  onOpen: (view: AuthView) => void
  onSubmit: (password: string) => Promise<AuthResult>
}) {
  const [password, setPassword] = React.useState("")
  const [emailError, setEmailError] = React.useState<string>()
  const [passwordError, setPasswordError] = React.useState<string>()
  const [failure, setFailure] = React.useState<AuthFailure>()
  const emailRef = React.useRef<InputRef>(null)
  const passwordRef = React.useRef<InputRef>(null)
  const isPending = pending !== undefined

  // A phone's keyboard would cover the page, so nothing takes the focus on
  // arrival. After a wrong answer, the field to fix does, once it's editable.
  React.useEffect(() => {
    if (!failure) return
    const field = failure.place === "email" ? emailRef : passwordRef
    field.current?.focus()
  }, [failure])

  const submit = async () => {
    if (isPending) return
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
    <FieldGroup className="gap-(--density-8)">
      <AuthEmailField
        inputRef={emailRef}
        editable={!isPending}
        value={email}
        error={emailError}
        failure={failure}
        onChange={(value) => {
          onEmailChange(value)
          if (failure?.place === "email") setFailure(undefined)
        }}
        onError={setEmailError}
        onOpen={onOpen}
        onSubmit={() => passwordRef.current?.focus()}
      />
      <AuthPasswordField
        inputRef={passwordRef}
        value={password}
        error={passwordError}
        editable={!isPending}
        onForgotPassword={() => onOpen("forgot-password")}
        onChange={(value) => {
          setPassword(value)
          setPasswordError(undefined)
        }}
        onSubmit={() => void submit()}
      />
      {failure && failure.place !== "email" ? (
        <AuthAlert className="mb-(--density-12)">{failure.message}</AuthAlert>
      ) : null}
      <Button
        className="w-full"
        loading={pending === "email"}
        disabled={isPending}
        onPress={() => void submit()}
      >
        <Text>Sign in</Text>
      </Button>
    </FieldGroup>
  )
}
