"use client"

import * as React from "react"

import { AuthAlert } from "@/registry/bases/__base__/blocks/auth-01/components/auth-alert"
import { AuthEmailField } from "@/registry/bases/__base__/blocks/auth-01/components/auth-email-field"
import { AUTH_TITLE_ID } from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import { AuthPasswordField } from "@/registry/bases/__base__/blocks/auth-01/components/auth-password-field"
import {
  type AuthFailure,
  type AuthMethod,
  type AuthResult,
  getAuthFailure,
  getConfirmPasswordError,
  getEmailError,
  getNameError,
  getNewPasswordError,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import { Input } from "@/registry/bases/__base__/ui/input"

type Errors = {
  name?: string
  email?: string
  password?: string
  confirmation?: string
}

export function AuthSignUpForm({
  email,
  draft,
  pending,
  minPasswordLength,
  onEmailChange,
  onSubmit,
}: {
  email: string
  /** What was sent, when someone comes back to change the address. */
  draft?: { name: string; password: string }
  /** The method under way; the others wait for it. */
  pending?: AuthMethod
  minPasswordLength?: number
  onEmailChange: (email: string) => void
  onSubmit: (values: { name: string; password: string }) => Promise<AuthResult>
}) {
  const [name, setName] = React.useState(draft?.name ?? "")
  const [password, setPassword] = React.useState(draft?.password ?? "")
  const [confirmation, setConfirmation] = React.useState(draft?.password ?? "")
  const [errors, setErrors] = React.useState<Errors>({})
  const [failure, setFailure] = React.useState<AuthFailure>()
  const [isReturning] = React.useState(draft !== undefined)
  const nameRef = React.useRef<HTMLInputElement>(null)
  const emailRef = React.useRef<HTMLInputElement>(null)
  const passwordRef = React.useRef<HTMLInputElement>(null)
  const confirmationRef = React.useRef<HTMLInputElement>(null)

  // Runs once the fields are enabled again, so they can take the focus.
  React.useEffect(() => {
    if (!failure) return
    const field = failure.place === "email" ? emailRef : passwordRef
    field.current?.focus()
    field.current?.select()
  }, [failure])

  const setError = (field: keyof Errors, error: string | undefined) =>
    setErrors((current) => ({ ...current, [field]: error }))

  // Once both are typed and one is left, so nobody is corrected mid-word.
  const checkMatch = () => {
    if (!password || !confirmation) return
    setError("confirmation", getConfirmPasswordError(password, confirmation))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors = {
      name: getNameError(name),
      email: getEmailError(email),
      password: getNewPasswordError(password, minPasswordLength),
      confirmation: getConfirmPasswordError(password, confirmation),
    }
    setErrors(nextErrors)
    setFailure(undefined)
    const firstInvalid =
      (nextErrors.name && nameRef) ||
      (nextErrors.email && emailRef) ||
      (nextErrors.password && passwordRef) ||
      (nextErrors.confirmation && confirmationRef)
    if (firstInvalid) {
      firstInvalid.current?.focus()
      return
    }
    const result = await onSubmit({ name: name.trim(), password })
    if (!result.ok) setFailure(getAuthFailure(result.error))
  }

  return (
    <form noValidate aria-labelledby={AUTH_TITLE_ID} onSubmit={handleSubmit}>
      {/* A disabled fieldset disables every control while signing up. */}
      <fieldset disabled={pending !== undefined} className="contents">
        <FieldGroup>
          <Field data-invalid={errors.name ? true : undefined}>
            <FieldLabel htmlFor="auth-name">Full name</FieldLabel>
            <Input
              ref={nameRef}
              id="auth-name"
              name="name"
              autoComplete="name"
              enterKeyHint="next"
              placeholder="Ada Lovelace"
              value={name}
              data-auth-arrival={!isReturning || undefined}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "auth-name-error" : undefined}
              onChange={(event) => {
                setName(event.target.value)
                if (errors.name) setError("name", undefined)
              }}
            />
            <FieldError id="auth-name-error">{errors.name}</FieldError>
          </Field>
          <AuthEmailField
            inputRef={emailRef}
            label="Work email"
            autoComplete="email"
            isArrival={isReturning}
            value={email}
            error={errors.email}
            failure={failure}
            onChange={(value) => {
              onEmailChange(value)
              if (errors.email) setError("email", undefined)
              if (failure?.place === "email") setFailure(undefined)
            }}
          />
          <AuthPasswordField
            inputRef={passwordRef}
            kind="new"
            value={password}
            error={errors.password}
            minLength={minPasswordLength}
            enterKeyHint="next"
            onChange={(value) => {
              setPassword(value)
              setErrors((current) => ({
                ...current,
                password: undefined,
                confirmation: undefined,
              }))
            }}
            onBlur={checkMatch}
          />
          <AuthPasswordField
            inputRef={confirmationRef}
            label="Confirm password"
            kind="confirm"
            value={confirmation}
            error={errors.confirmation}
            isMatch={confirmation !== "" && confirmation === password}
            onChange={(value) => {
              setConfirmation(value)
              if (errors.confirmation) setError("confirmation", undefined)
            }}
            onBlur={checkMatch}
          />
          {failure && failure.place !== "email" && (
            <AuthAlert>{failure.message}</AuthAlert>
          )}
          <Button
            type="submit"
            className="w-full"
            loading={pending === "email"}
          >
            Create account
          </Button>
        </FieldGroup>
      </fieldset>
    </form>
  )
}

const legalLinkClassName =
  "rounded-(--radius-mark) underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"

export function AuthTerms() {
  return (
    <p className="text-center text-(length:--type-sm-size) leading-(--type-sm-leading) text-balance text-muted-foreground">
      By continuing you agree to the{" "}
      <a href="/terms" className={legalLinkClassName}>
        Terms
      </a>{" "}
      and{" "}
      <a href="/privacy" className={legalLinkClassName}>
        Privacy Policy
      </a>
      .
    </p>
  )
}
