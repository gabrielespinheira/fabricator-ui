"use client"

import * as React from "react"
import { REGEXP_ONLY_DIGITS } from "input-otp"

import {
  AUTH_TITLE_ID,
  AuthLink,
  captionLinkClassName,
} from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import { AuthInboxLink } from "@/registry/bases/__base__/blocks/auth-01/components/auth-inbox-link"
import { useAuthResend } from "@/registry/bases/__base__/blocks/auth-01/hooks/use-auth-resend"
import {
  type AuthFailure,
  type AuthResult,
  type AuthView,
  CODE_LENGTH,
  formatCountdown,
  getAuthFailure,
  getCodeError,
  normalizeCode,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/registry/bases/__base__/ui/input-otp"

const SLOT_GROUPS = [
  [0, 1, 2],
  [3, 4, 5],
]

// The one code screen: a new account, a sign-in whose address was never
// confirmed and a password reset all pass through it.
export function AuthCodeForm({
  email,
  changeView,
  defaultFailure,
  isPending,
  onResend,
  onVerify,
}: {
  email: string
  /** Where the address was typed. */
  changeView: AuthView
  /** Why someone was sent back here, such as a code that expired. */
  defaultFailure?: AuthFailure
  isPending: boolean
  onResend: () => Promise<AuthResult>
  onVerify: (code: string) => Promise<AuthResult>
}) {
  const [code, setCode] = React.useState("")
  const [error, setError] = React.useState(defaultFailure?.message)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const { secondsLeft, isSending, hasResent, resend, skipWait } = useAuthResend(
    { isReady: defaultFailure?.canResendNow ?? false, onResend }
  )
  const isBusy = isPending || isSending

  // On arrival, and each time the slots are ready for another try.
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
    <form
      noValidate
      aria-labelledby={AUTH_TITLE_ID}
      onSubmit={(event) => {
        event.preventDefault()
        void verify(code)
      }}
    >
      <fieldset disabled={isBusy} className="contents">
        <FieldGroup>
          <Field data-invalid={error ? true : undefined}>
            <div className="flex items-center justify-between gap-(--density-8)">
              <FieldLabel htmlFor="auth-code">Code</FieldLabel>
              <span className="text-(length:--type-sm-size) leading-none text-muted-foreground tabular-nums">
                {isSending && "Sending…"}
                {!isSending &&
                  secondsLeft > 0 &&
                  `Resend in ${formatCountdown(secondsLeft)}`}
                {!isSending && secondsLeft === 0 && (
                  <button
                    type="button"
                    className={`font-medium text-foreground ${captionLinkClassName}`}
                    onClick={() => void sendAgain()}
                  >
                    Resend code
                  </button>
                )}
              </span>
            </div>
            <InputOTP
              ref={inputRef}
              id="auth-code"
              name="code"
              containerClassName="w-full"
              maxLength={CODE_LENGTH}
              pattern={REGEXP_ONLY_DIGITS}
              pasteTransformer={normalizeCode}
              autoComplete="one-time-code"
              enterKeyHint="go"
              value={code}
              data-auth-arrival=""
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "auth-code-error" : "auth-code-sent"}
              onChange={(value) => {
                setCode(value)
                if (error) setError(undefined)
              }}
              // A full code verifies itself; the button is for keyboards and
              // for a second try.
              onComplete={(value: string) => void verify(value)}
            >
              {SLOT_GROUPS.map((slots, group) => (
                <React.Fragment key={group}>
                  {group > 0 && <InputOTPSeparator />}
                  <InputOTPGroup className="flex-1">
                    {slots.map((index) => (
                      <InputOTPSlot
                        key={index}
                        index={index}
                        className="h-(--density-48) w-0 flex-1 text-(length:--type-h3-size) leading-(--type-h3-leading)"
                        aria-invalid={error ? true : undefined}
                      />
                    ))}
                  </InputOTPGroup>
                </React.Fragment>
              ))}
            </InputOTP>
            <div className="min-h-lh text-(length:--type-sm-size) leading-(--type-sm-leading)">
              {error ? (
                <FieldError id="auth-code-error">{error}</FieldError>
              ) : (
                <FieldDescription id="auth-code-sent" role="status">
                  {hasResent ? "New code sent to" : "Sent to"}{" "}
                  <span className="wrap-anywhere text-foreground">{email}</span>
                  {". "}
                  <AuthLink
                    view={changeView}
                    className={`underline ${captionLinkClassName}`}
                  >
                    Change
                  </AuthLink>
                </FieldDescription>
              )}
            </div>
          </Field>
          <div className="flex flex-col gap-(--density-8)">
            <Button type="submit" className="w-full" loading={isPending}>
              Verify code
            </Button>
            <AuthInboxLink email={email} />
          </div>
        </FieldGroup>
      </fieldset>
    </form>
  )
}
