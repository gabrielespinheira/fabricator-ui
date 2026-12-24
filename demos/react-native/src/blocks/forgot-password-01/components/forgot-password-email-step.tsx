import * as React from "react"
import { CircleAlertIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  getEmailError,
  getResetFailure,
  type ResetFailure,
  type ResetResult,
} from "@/registry/bases/__base__/blocks/forgot-password-01/lib/forgot-password-model"
import { Alert, AlertDescription } from "@/registry/native/ui/alert"
import { Button } from "@/registry/native/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

export function ForgotPasswordEmailStep({
  defaultEmail,
  onSendCode,
  onSent,
}: {
  defaultEmail: string
  onSendCode: (email: string) => Promise<ResetResult>
  onSent: (email: string) => void
}) {
  const [email, setEmail] = React.useState(defaultEmail)
  const [error, setError] = React.useState<string>()
  const [failure, setFailure] = React.useState<ResetFailure>()
  const [isSending, setSending] = React.useState(false)
  const inputRef = React.useRef<React.ComponentRef<typeof Input>>(null)
  const isReturning = defaultEmail !== ""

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
    if (isSending) return
    const nextError = getEmailError(email)
    setError(nextError)
    setFailure(undefined)
    if (nextError) {
      inputRef.current?.focus()
      return
    }
    setSending(true)
    const result = await onSendCode(email.trim())
    setSending(false)
    if (result.ok) {
      onSent(email.trim())
      return
    }
    setFailure(getResetFailure("email", result.error))
  }

  return (
    // The field keeps a line for its message, so nothing moves.
    <FieldGroup className="gap-(--density-8)">
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel>Email</FieldLabel>
        <Input
          ref={inputRef}
          accessibilityLabel="Email"
          placeholder="ada@acme.com"
          value={email}
          editable={!isSending}
          type="email"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="send"
          submitBehavior="submit"
          // Back to change the address, the old one is selected to replace.
          selectTextOnFocus={isReturning}
          aria-invalid={error ? true : undefined}
          onChangeText={(text) => {
            setEmail(text)
            if (error) setError(undefined)
          }}
          onSubmitEditing={() => void submit()}
          onBlur={() => {
            // Only a typed address is checked on leaving; an empty field
            // waits for submit.
            if (email) setError(getEmailError(email))
          }}
        />
        <View className="min-h-(--type-sm-leading)">
          {error ? <FieldError>{error}</FieldError> : null}
        </View>
      </Field>
      {failure ? (
        <Alert variant="error" className="mb-(--density-12)">
          <CircleAlertIcon />
          <AlertDescription>{failure.message}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        className="w-full"
        disabled={isSending}
        accessibilityState={{ busy: isSending }}
        onPress={() => void submit()}
      >
        {isSending ? <Spinner /> : null}
        <Text>{isSending ? "Sending code…" : "Send code"}</Text>
      </Button>
    </FieldGroup>
  )
}
