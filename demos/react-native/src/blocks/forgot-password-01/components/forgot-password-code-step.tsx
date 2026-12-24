import * as React from "react"
import { View } from "react-native"

import { useResetResend } from "@/registry/bases/__base__/blocks/forgot-password-01/hooks/use-reset-resend"
import {
  CODE_LENGTH,
  formatCountdown,
  getCodeError,
  getResetFailure,
  normalizeCode,
  type ResetFailure,
  type ResetResult,
} from "@/registry/bases/__base__/blocks/forgot-password-01/lib/forgot-password-model"
import { Button } from "@/registry/native/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/native/ui/field"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
  REGEXP_ONLY_DIGITS,
} from "@/registry/native/ui/input-otp"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

import { TextLink } from "./forgot-password-frame"

const SLOT_GROUPS = [
  [0, 1, 2],
  [3, 4, 5],
]

export function ForgotPasswordCodeStep({
  email,
  defaultFailure,
  onSendCode,
  onVerifyCode,
  onVerified,
  onChangeEmail,
}: {
  email: string
  /** Why someone was sent back here, such as a code that expired. */
  defaultFailure?: ResetFailure
  onSendCode: () => Promise<ResetResult>
  onVerifyCode: (code: string) => Promise<ResetResult>
  onVerified: (code: string) => void
  onChangeEmail: () => void
}) {
  const [code, setCode] = React.useState("")
  const [error, setError] = React.useState(defaultFailure?.message)
  const [isVerifying, setVerifying] = React.useState(false)
  const inputRef = React.useRef<React.ComponentRef<typeof InputOTP>>(null)
  const { secondsLeft, isSending, hasResent, resend, skipWait } =
    useResetResend({
      isReady: defaultFailure?.canResendNow ?? false,
      onResend: onSendCode,
    })
  const isBusy = isVerifying || isSending

  // On arrival, and each time the slots are ready for another try. The code
  // is what this step is for, so the keyboard opens for it, with the system's
  // suggestion from Messages or Mail on top.
  React.useEffect(() => {
    if (!isBusy) inputRef.current?.focus()
  }, [isBusy])

  const verify = async (value: string) => {
    if (isBusy) return
    const nextError = getCodeError(value)
    setError(nextError)
    if (nextError) {
      inputRef.current?.focus()
      return
    }
    setVerifying(true)
    const result = await onVerifyCode(value)
    setVerifying(false)
    if (result.ok) {
      onVerified(value)
      return
    }
    const failure = getResetFailure("code", result.error)
    setError(failure.message)
    if (failure.canResendNow) skipWait()
    // A code that couldn't be checked may still be right.
    if (failure.place === "code") setCode("")
  }

  const sendAgain = async () => {
    setError(undefined)
    setCode("")
    const result = await resend()
    if (!result.ok) setError(getResetFailure("code", result.error).message)
  }

  return (
    <FieldGroup>
      <Field data-invalid={error ? true : undefined}>
        <View className="flex-row items-center justify-between gap-(--density-8)">
          <FieldLabel>Code</FieldLabel>
          {!isSending && secondsLeft === 0 ? (
            <TextLink
              className="text-(length:--type-sm-size)"
              onPress={() => void sendAgain()}
            >
              Resend code
            </TextLink>
          ) : (
            <Text variant="sm" tone="muted" tabular>
              {isSending
                ? "Sending…"
                : `Resend in ${formatCountdown(secondsLeft)}`}
            </Text>
          )}
        </View>
        <InputOTP
          ref={inputRef}
          accessibilityLabel="Code"
          containerClassName="self-stretch"
          maxLength={CODE_LENGTH}
          pattern={REGEXP_ONLY_DIGITS}
          pasteTransformer={normalizeCode}
          returnKeyType="go"
          disabled={isBusy}
          value={code}
          aria-invalid={error ? true : undefined}
          onChange={(value) => {
            setCode(value)
            if (error) setError(undefined)
          }}
          // A full code verifies itself; the button is for a second try.
          onComplete={(value) => void verify(value)}
          onSubmitEditing={() => void verify(code)}
        >
          {SLOT_GROUPS.map((slots, group) => (
            <React.Fragment key={group}>
              {group > 0 ? <InputOTPSeparator /> : null}
              <InputOTPGroup className="min-w-0 flex-1">
                {slots.map((index) => (
                  <InputOTPSlot
                    key={index}
                    index={index}
                    className="min-h-(--density-48) min-w-0 flex-1"
                  />
                ))}
              </InputOTPGroup>
            </React.Fragment>
          ))}
        </InputOTP>
        <View className="min-h-(--type-sm-leading)">
          {error ? (
            <FieldError>{error}</FieldError>
          ) : (
            <View className="flex-row flex-wrap items-baseline gap-x-1">
              <FieldDescription accessibilityLiveRegion="polite">
                {hasResent ? "New code sent to " : "Sent to "}
                <Text variant="sm">{email}</Text>.
              </FieldDescription>
              <TextLink
                tone="muted"
                className="text-(length:--type-sm-size) leading-(--type-sm-leading) underline"
                onPress={onChangeEmail}
              >
                Change
              </TextLink>
            </View>
          )}
        </View>
      </Field>
      <Button
        className="w-full"
        disabled={isBusy}
        accessibilityState={{ busy: isVerifying }}
        onPress={() => void verify(code)}
      >
        {isVerifying ? <Spinner /> : null}
        <Text>{isVerifying ? "Verifying…" : "Verify code"}</Text>
      </Button>
    </FieldGroup>
  )
}
