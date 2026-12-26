import * as React from "react"

import {
  type AuthFailure,
  type AuthResult,
  type AuthView,
  getAuthFailure,
  getEmailError,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { AuthAlert } from "@/registry/native/blocks/auth-01/components/auth-alert"
import { AuthEmailField } from "@/registry/native/blocks/auth-01/components/auth-email-field"
import { Button } from "@/registry/native/ui/button"
import { FieldGroup } from "@/registry/native/ui/field"
import type { Input } from "@/registry/native/ui/input"
import { Text } from "@/registry/native/ui/text"

export function AuthResetForm({
  email,
  isReturning,
  isPending,
  onEmailChange,
  onOpen,
  onSubmit,
}: {
  email: string
  /** Back from the code to change the address. */
  isReturning: boolean
  isPending: boolean
  onEmailChange: (email: string) => void
  onOpen: (view: AuthView) => void
  onSubmit: () => Promise<AuthResult>
}) {
  const [error, setError] = React.useState<string>()
  const [failure, setFailure] = React.useState<AuthFailure>()
  const inputRef = React.useRef<React.ComponentRef<typeof Input>>(null)

  // A phone's keyboard would cover the page, so nothing takes the focus on
  // arrival. Coming back to change the address, the keyboard is what they
  // asked for.
  React.useEffect(() => {
    if (isReturning) inputRef.current?.focus()
  }, [isReturning])

  // Runs once the field is editable again, so it can take the focus.
  React.useEffect(() => {
    if (failure) inputRef.current?.focus()
  }, [failure])

  const submit = async () => {
    if (isPending) return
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
    <FieldGroup className="gap-(--density-8)">
      <AuthEmailField
        inputRef={inputRef}
        returnKeyType="send"
        isReturning={isReturning}
        editable={!isPending}
        value={email}
        error={error}
        failure={failure}
        onChange={(value) => {
          onEmailChange(value)
          if (failure?.place === "email") setFailure(undefined)
        }}
        onError={setError}
        onOpen={onOpen}
        onSubmit={() => void submit()}
      />
      {failure && failure.place !== "email" ? (
        <AuthAlert className="mb-(--density-12)">{failure.message}</AuthAlert>
      ) : null}
      <Button
        className="w-full"
        loading={isPending}
        onPress={() => void submit()}
      >
        <Text>Send code</Text>
      </Button>
    </FieldGroup>
  )
}
