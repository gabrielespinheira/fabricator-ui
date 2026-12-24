import * as React from "react"
import { CircleAlertIcon } from "@fabricator-ui/icons-react-native"

import {
  getNewPasswordError,
  getResetFailure,
  type ResetFailure,
  type ResetResult,
} from "@/registry/bases/__base__/blocks/forgot-password-01/lib/forgot-password-model"
import { Alert, AlertDescription } from "@/registry/native/ui/alert"
import { Button } from "@/registry/native/ui/button"
import { FieldGroup } from "@/registry/native/ui/field"
import type { InputGroupInput } from "@/registry/native/ui/input-group"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

import { ForgotPasswordField } from "./forgot-password-field"

export function ForgotPasswordNewStep({
  onSubmit,
  onCodeFailure,
  onDone,
}: {
  onSubmit: (password: string) => Promise<ResetResult>
  /** The code expired while they were choosing. */
  onCodeFailure: (failure: ResetFailure) => void
  onDone: () => void
}) {
  const [password, setPassword] = React.useState("")
  const [error, setError] = React.useState<string>()
  const [failure, setFailure] = React.useState<ResetFailure>()
  const [isSaving, setSaving] = React.useState(false)
  const inputRef =
    React.useRef<React.ComponentRef<typeof InputGroupInput>>(null)

  // On arrival, and once the field is editable again after a failure.
  React.useEffect(() => {
    if (!isSaving) inputRef.current?.focus()
  }, [isSaving])

  const submit = async () => {
    if (isSaving) return
    const nextError = getNewPasswordError(password)
    setError(nextError)
    setFailure(undefined)
    if (nextError) {
      inputRef.current?.focus()
      return
    }
    setSaving(true)
    const result = await onSubmit(password)
    setSaving(false)
    if (result.ok) {
      onDone()
      return
    }
    const nextFailure = getResetFailure("password", result.error)
    if (nextFailure.step === "code") {
      onCodeFailure(nextFailure)
      return
    }
    setFailure(nextFailure)
  }

  return (
    <FieldGroup>
      <ForgotPasswordField
        inputRef={inputRef}
        value={password}
        error={error}
        editable={!isSaving}
        onChange={(value) => {
          setPassword(value)
          if (error) setError(undefined)
        }}
        onSubmit={() => void submit()}
      />
      {failure ? (
        <Alert variant="error">
          <CircleAlertIcon />
          <AlertDescription>{failure.message}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        className="w-full"
        disabled={isSaving}
        accessibilityState={{ busy: isSaving }}
        onPress={() => void submit()}
      >
        {isSaving ? <Spinner /> : null}
        <Text>{isSaving ? "Updating password…" : "Update password"}</Text>
      </Button>
    </FieldGroup>
  )
}
