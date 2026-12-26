"use client"

import * as React from "react"

import { AuthLink } from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import {
  type AuthFailure,
  getEmailError,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import {
  Field,
  FieldError,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import { Input } from "@/registry/bases/__base__/ui/input"

export function AuthEmailField({
  inputRef,
  label = "Email",
  autoComplete = "username",
  enterKeyHint = "next",
  isArrival,
  value,
  error,
  failure,
  onChange,
  onError,
}: {
  inputRef: React.Ref<HTMLInputElement>
  label?: string
  autoComplete?: "username" | "email"
  enterKeyHint?: "next" | "send"
  /** Takes the focus when its screen opens. */
  isArrival?: boolean
  value: string
  error?: string
  failure?: AuthFailure
  onChange: (value: string) => void
  onError: (error: string | undefined) => void
}) {
  const refusal = failure?.place === "email" ? failure : undefined
  const message = error ?? refusal?.message

  return (
    <Field data-invalid={message ? true : undefined}>
      <FieldLabel htmlFor="auth-email">{label}</FieldLabel>
      <Input
        ref={inputRef}
        id="auth-email"
        name="email"
        type="email"
        autoComplete={autoComplete}
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint={enterKeyHint}
        placeholder="ada@acme.com"
        value={value}
        data-auth-arrival={isArrival || undefined}
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? "auth-email-error" : undefined}
        onChange={(event) => {
          onChange(event.target.value)
          if (error) onError(undefined)
        }}
        onBlur={() => {
          // Only a typed address is checked on leaving; an empty field waits
          // for submit.
          if (value) onError(getEmailError(value))
        }}
      />
      {/* Always a line high, so nothing moves when a message comes or goes. */}
      <div className="-mt-(--density-4) min-h-lh text-(length:--type-sm-size) leading-(--type-sm-leading)">
        {message && (
          <FieldError id="auth-email-error">
            {message}
            {!error && refusal?.link && (
              <>
                {" "}
                <AuthLink
                  view={refusal.link.view}
                  className="rounded-(--radius-mark) underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {refusal.link.label}
                </AuthLink>
              </>
            )}
          </FieldError>
        )}
      </div>
    </Field>
  )
}
