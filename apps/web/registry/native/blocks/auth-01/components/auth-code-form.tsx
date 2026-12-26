import * as React from "react"
import { ArrowUpRightIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { useAuthResend } from "@/registry/bases/__base__/blocks/auth-01/hooks/use-auth-resend"
import {
  type AuthFailure,
  type AuthResult,
  CODE_LENGTH,
  formatCountdown,
  getAuthFailure,
  getCodeError,
  getInbox,
  normalizeCode,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { TextLink } from "@/registry/native/blocks/auth-01/components/auth-frame"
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
import { Text } from "@/registry/native/ui/text"

const SLOT_GROUPS = [
  [0, 1, 2],
  [3, 4, 5],
]

// The one code screen: a new account, a sign-in whose address was never
// confirmed and a password reset all pass through it.
export function AuthCodeForm({
  email,
  defaultFailure,
  isPending,
  onResend,
  onVerify,
  onChangeEmail,
  onOpenURL,
}: {
  email: string
  /** Why someone was sent back here, such as a code that expired. */
  defaultFailure?: AuthFailure
  isPending: boolean
  onResend: () => Promise<AuthResult>
  onVerify: (code: string) => Promise<AuthResult>
  onChangeEmail: () => void
  onOpenURL: (url: string) => void
}) {
  const [code, setCode] = React.useState("")
  const [error, setError] = React.useState(defaultFailure?.message)
  const inputRef = React.useRef<React.ComponentRef<typeof InputOTP>>(null)
  const { secondsLeft, isSending, hasResent, resend, skipWait } = useAuthResend(
    { isReady: defaultFailure?.canResendNow ?? false, onResend }
  )
  const isBusy = isPending || isSending
  const inbox = getInbox(email)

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
    const result = await onVerify(value)
    if (result.ok) return
    const failure = getAuthFailure(result.error)
    setError(failure.message)
    if (failure.canResendNow) skipWait()
    // A code that couldn't be checked may still be right.
    if (failure.place === "code") setCode("")
  }

  const sendAgain = async () => {
    setError(undefined)
    setCode("")
    const result = await resend()
    if (!result.ok) setError(getAuthFailure(result.error).message)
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
      <View className="gap-(--density-8)">
        <Button
          className="w-full"
          loading={isPending}
          disabled={isBusy}
          onPress={() => void verify(code)}
        >
          <Text>Verify code</Text>
        </Button>
        {inbox ? (
          <Button
            role="link"
            variant="outline"
            className="w-full"
            onPress={() => onOpenURL(inbox.href)}
          >
            <Text>Open {inbox.name}</Text>
            <ArrowUpRightIcon />
          </Button>
        ) : null}
      </View>
    </FieldGroup>
  )
}
