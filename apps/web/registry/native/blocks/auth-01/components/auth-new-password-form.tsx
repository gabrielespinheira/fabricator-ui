import * as React from "react"

import {
  type AuthFailure,
  getNewPasswordError,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { AuthAlert } from "@/registry/native/blocks/auth-01/components/auth-alert"
import { AuthPasswordField } from "@/registry/native/blocks/auth-01/components/auth-password-field"
import { Button } from "@/registry/native/ui/button"
import { FieldGroup } from "@/registry/native/ui/field"
import type { InputGroupInput } from "@/registry/native/ui/input-group"
import { Text } from "@/registry/native/ui/text"

export function AuthNewPasswordForm({
  isPending,
  minPasswordLength,
  onSubmit,
}: {
  isPending: boolean
  minPasswordLength?: number
  /** Resolves to a refusal to show here, if there is one. */
  onSubmit: (password: string) => Promise<AuthFailure | undefined>
}) {
  const [password, setPassword] = React.useState("")
  const [error, setError] = React.useState<string>()
  const [failure, setFailure] = React.useState<AuthFailure>()
  const inputRef =
    React.useRef<React.ComponentRef<typeof InputGroupInput>>(null)

  // On arrival, and once the field is editable again after a failure.
  React.useEffect(() => {
    if (!isPending) inputRef.current?.focus()
  }, [isPending])

  const submit = async () => {
    if (isPending) return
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
    <FieldGroup>
      <AuthPasswordField
        inputRef={inputRef}
        label="New password"
        kind="new"
        value={password}
        error={error}
        minLength={minPasswordLength}
        editable={!isPending}
        onChange={(value) => {
          setPassword(value)
          setError(undefined)
        }}
        onSubmit={() => void submit()}
      />
      {failure ? <AuthAlert>{failure.message}</AuthAlert> : null}
      <Button
        className="w-full"
        loading={isPending}
        onPress={() => void submit()}
      >
        <Text>Update password</Text>
      </Button>
    </FieldGroup>
  )
}
