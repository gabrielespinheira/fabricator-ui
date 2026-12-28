"use client"

import * as React from "react"

import { AuthAlert } from "@/registry/bases/__base__/blocks/auth-01/components/auth-alert"
import {
  AuthLink,
  captionLinkClassName,
} from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import { AuthInboxLink } from "@/registry/bases/__base__/blocks/auth-01/components/auth-inbox-link"
import { useAuthResend } from "@/registry/bases/__base__/blocks/auth-01/hooks/use-auth-resend"
import {
  type AuthResult,
  type AuthView,
  formatCountdown,
  getAuthFailure,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldTitle,
} from "@/registry/bases/__base__/ui/field"

// Stands where the code screen does, when the email holds a link. The page
// that link opens is AuthLinkScreen.
export function AuthLinkSent({
  email,
  changeView,
  onResend,
}: {
  email: string
  /** Where the address was typed. */
  changeView: AuthView
  onResend: () => Promise<AuthResult>
}) {
  const [error, setError] = React.useState<string>()
  const { secondsLeft, isSending, hasResent, resend } = useAuthResend({
    isReady: false,
    onResend,
  })

  const sendAgain = async () => {
    setError(undefined)
    const result = await resend()
    if (!result.ok) setError(getAuthFailure(result.error).message)
  }

  return (
    <FieldGroup>
      <Field>
        <div className="flex items-center justify-between gap-(--density-8)">
          <FieldTitle>{hasResent ? "New link sent to" : "Sent to"}</FieldTitle>
          <AuthLink
            view={changeView}
            className={`text-(length:--type-sm-size) leading-none text-muted-foreground ${captionLinkClassName}`}
          >
            Change
          </AuthLink>
        </div>
        <p className="min-h-(--density-36) rounded-(--radius-control) bg-hover px-(--density-10) py-(--density-8) text-(length:--type-base-size) leading-(--type-base-leading) wrap-anywhere">
          {email}
        </p>
        <FieldDescription>
          The link works only in the browser you started in.
        </FieldDescription>
      </Field>
      {error && <AuthAlert>{error}</AuthAlert>}
      <div className="flex flex-col gap-(--density-8)">
        <AuthInboxLink email={email} />
        <Button
          variant="outline"
          className="w-full tabular-nums"
          loading={isSending}
          disabled={secondsLeft > 0}
          onClick={() => void sendAgain()}
        >
          {secondsLeft > 0
            ? `Resend in ${formatCountdown(secondsLeft)}`
            : "Resend link"}
        </Button>
      </div>
    </FieldGroup>
  )
}
