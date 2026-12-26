import * as React from "react"
import { View } from "react-native"

import {
  type AuthFailure,
  type AuthMethod,
  type AuthResult,
  type AuthView,
  getAuthFailure,
  getConfirmPasswordError,
  getEmailError,
  getNameError,
  getNewPasswordError,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { AuthAlert } from "@/registry/native/blocks/auth-01/components/auth-alert"
import { AuthEmailField } from "@/registry/native/blocks/auth-01/components/auth-email-field"
import {
  AUTH_LINKS,
  TextLink,
} from "@/registry/native/blocks/auth-01/components/auth-frame"
import { AuthPasswordField } from "@/registry/native/blocks/auth-01/components/auth-password-field"
import { Button } from "@/registry/native/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import { Text } from "@/registry/native/ui/text"

type InputRef = React.ComponentRef<typeof Input>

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
  onOpen,
  onSubmit,
}: {
  email: string
  /** What was sent, when someone comes back to change the address. */
  draft?: { name: string; password: string }
  /** The method under way; the others wait for it. */
  pending?: AuthMethod
  minPasswordLength?: number
  onEmailChange: (email: string) => void
  onOpen: (view: AuthView) => void
  onSubmit: (values: { name: string; password: string }) => Promise<AuthResult>
}) {
  const [name, setName] = React.useState(draft?.name ?? "")
  const [password, setPassword] = React.useState(draft?.password ?? "")
  const [confirmation, setConfirmation] = React.useState(draft?.password ?? "")
  const [errors, setErrors] = React.useState<Errors>({})
  const [failure, setFailure] = React.useState<AuthFailure>()
  const [isReturning] = React.useState(draft !== undefined)
  const nameRef = React.useRef<InputRef>(null)
  const emailRef = React.useRef<InputRef>(null)
  const passwordRef = React.useRef<InputRef>(null)
  const confirmationRef = React.useRef<InputRef>(null)
  const isPending = pending !== undefined

  // A phone's keyboard would cover the page, so nothing takes the focus on
  // arrival. Coming back to change the address, the keyboard is what they
  // asked for.
  React.useEffect(() => {
    if (isReturning) emailRef.current?.focus()
  }, [isReturning])

  // Runs once the fields are editable again, so they can take the focus.
  React.useEffect(() => {
    if (!failure) return
    const field = failure.place === "email" ? emailRef : passwordRef
    field.current?.focus()
  }, [failure])

  const setError = (field: keyof Errors, error: string | undefined) =>
    setErrors((current) => ({ ...current, [field]: error }))

  // Once both are typed and one is left, so nobody is corrected mid-word.
  const checkMatch = () => {
    if (!password || !confirmation) return
    setError("confirmation", getConfirmPasswordError(password, confirmation))
  }

  const submit = async () => {
    if (isPending) return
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
    <FieldGroup>
      <Field data-invalid={errors.name ? true : undefined}>
        <FieldLabel>Full name</FieldLabel>
        <Input
          ref={nameRef}
          accessibilityLabel="Full name"
          placeholder="Ada Lovelace"
          value={name}
          editable={!isPending}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          aria-invalid={errors.name ? true : undefined}
          onChangeText={(text) => {
            setName(text)
            if (errors.name) setError("name", undefined)
          }}
          onSubmitEditing={() => emailRef.current?.focus()}
        />
        {errors.name ? <FieldError>{errors.name}</FieldError> : null}
      </Field>
      <AuthEmailField
        inputRef={emailRef}
        label="Work email"
        autoComplete="email"
        isReturning={isReturning}
        editable={!isPending}
        value={email}
        error={errors.email}
        failure={failure}
        onChange={(value) => {
          onEmailChange(value)
          if (errors.email) setError("email", undefined)
          if (failure?.place === "email") setFailure(undefined)
        }}
        onOpen={onOpen}
        onSubmit={() => passwordRef.current?.focus()}
      />
      <AuthPasswordField
        inputRef={passwordRef}
        kind="new"
        value={password}
        error={errors.password}
        minLength={minPasswordLength}
        editable={!isPending}
        returnKeyType="next"
        onChange={(value) => {
          setPassword(value)
          setErrors((current) => ({
            ...current,
            password: undefined,
            confirmation: undefined,
          }))
        }}
        onBlur={checkMatch}
        onSubmit={() => confirmationRef.current?.focus()}
      />
      <AuthPasswordField
        inputRef={confirmationRef}
        label="Confirm password"
        kind="confirm"
        value={confirmation}
        error={errors.confirmation}
        isMatch={confirmation !== "" && confirmation === password}
        editable={!isPending}
        onChange={(value) => {
          setConfirmation(value)
          if (errors.confirmation) setError("confirmation", undefined)
        }}
        onBlur={checkMatch}
        onSubmit={() => void submit()}
      />
      {failure && failure.place !== "email" ? (
        <AuthAlert>{failure.message}</AuthAlert>
      ) : null}
      <Button
        className="w-full"
        loading={pending === "email"}
        disabled={isPending}
        onPress={() => void submit()}
      >
        <Text>Create account</Text>
      </Button>
    </FieldGroup>
  )
}

export function AuthTerms({ onOpenURL }: { onOpenURL: (url: string) => void }) {
  return (
    <View className="flex-row flex-wrap items-baseline justify-center">
      <Text variant="sm" tone="muted">
        By continuing you agree to the{" "}
      </Text>
      <TextLink
        tone="muted"
        className="text-(length:--type-sm-size) leading-(--type-sm-leading) underline"
        onPress={() => onOpenURL(AUTH_LINKS.terms)}
      >
        Terms
      </TextLink>
      <Text variant="sm" tone="muted">
        {" and "}
      </Text>
      <TextLink
        tone="muted"
        className="text-(length:--type-sm-size) leading-(--type-sm-leading) underline"
        onPress={() => onOpenURL(AUTH_LINKS.privacy)}
      >
        Privacy Policy
      </TextLink>
      <Text variant="sm" tone="muted">
        .
      </Text>
    </View>
  )
}
