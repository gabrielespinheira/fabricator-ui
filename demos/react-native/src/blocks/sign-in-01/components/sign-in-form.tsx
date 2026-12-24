import * as React from "react"
import { CircleAlertIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  getEmailError,
  getSignInErrors,
  getSignInFailure,
  hasSignInErrors,
  type SignInErrors,
  type SignInFailure,
  type SignInMethod,
  type SignInResult,
  type SignInValues,
} from "@/registry/bases/__base__/blocks/sign-in-01/lib/sign-in-form-model"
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

import { TextLink } from "./sign-in-frame"
import { SignInPasswordField } from "./sign-in-password-field"

type InputRef = React.ComponentRef<typeof Input>

export function SignInForm({
  pending,
  onForgotPassword,
  onSignUp,
  onSubmit,
}: {
  /** The method under way; the others wait for it. */
  pending?: SignInMethod
  onForgotPassword: () => void
  onSignUp: () => void
  onSubmit: (values: SignInValues) => Promise<SignInResult>
}) {
  const [values, setValues] = React.useState<SignInValues>({
    email: "",
    password: "",
  })
  const [errors, setErrors] = React.useState<SignInErrors>({})
  const [failure, setFailure] = React.useState<SignInFailure>()
  const emailRef = React.useRef<InputRef>(null)
  const passwordRef = React.useRef<InputRef>(null)
  const isPending = pending !== undefined

  // A phone's keyboard would cover the page, so nothing takes the focus on
  // arrival. After a wrong answer, the field to fix does, once it's editable.
  React.useEffect(() => {
    if (!failure) return
    const ref = failure.focus === "email" ? emailRef : passwordRef
    ref.current?.focus()
  }, [failure])

  const update = (field: keyof SignInValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    // A message stays until the field is fixed, then goes as they type.
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: undefined }))
    }
    if (failure?.place === "email" && field === "email") setFailure(undefined)
  }

  const submit = async () => {
    if (isPending) return
    const nextErrors = getSignInErrors(values)
    setErrors(nextErrors)
    setFailure(undefined)
    if (hasSignInErrors(nextErrors)) {
      const firstInvalid = nextErrors.email ? emailRef : passwordRef
      firstInvalid.current?.focus()
      return
    }
    const result = await onSubmit({ ...values, email: values.email.trim() })
    if (!result.ok) setFailure(getSignInFailure(result.error))
  }

  const isUnknown = failure?.place === "email"
  const isEmailInvalid = isUnknown || errors.email !== undefined

  return (
    // Each field keeps a line for its message, so nothing moves.
    <FieldGroup className="gap-(--density-8)">
      <Field data-invalid={isEmailInvalid || undefined}>
        <FieldLabel>Email</FieldLabel>
        <Input
          ref={emailRef}
          accessibilityLabel="Email"
          placeholder="ada@acme.com"
          value={values.email}
          editable={!isPending}
          type="email"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          aria-invalid={isEmailInvalid || undefined}
          onChangeText={(text) => update("email", text)}
          onSubmitEditing={() => passwordRef.current?.focus()}
          onBlur={() => {
            // Only a typed address is checked on leaving; an empty field
            // waits for submit.
            if (!values.email) return
            setErrors((current) => ({
              ...current,
              email: getEmailError(values.email),
            }))
          }}
        />
        <View className="min-h-(--type-sm-leading)">
          {isEmailInvalid ? (
            errors.email ? (
              <FieldError>{errors.email}</FieldError>
            ) : isUnknown ? (
              <View className="flex-row flex-wrap items-baseline gap-x-1">
                <FieldError>{failure.message}</FieldError>
                <TextLink
                  className="text-(length:--type-sm-size) text-destructive-text underline"
                  onPress={onSignUp}
                >
                  Create an account
                </TextLink>
              </View>
            ) : null
          ) : null}
        </View>
      </Field>
      <SignInPasswordField
        inputRef={passwordRef}
        value={values.password}
        error={errors.password}
        editable={!isPending}
        onForgotPassword={onForgotPassword}
        onChange={(value) => update("password", value)}
        onSubmit={() => void submit()}
      />
      {failure?.place === "form" ? (
        <Alert variant="error" className="mb-(--density-12)">
          <CircleAlertIcon />
          <AlertDescription>{failure.message}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        className="w-full"
        disabled={isPending}
        accessibilityState={{ busy: pending === "email" }}
        onPress={() => void submit()}
      >
        {pending === "email" ? <Spinner /> : null}
        <Text>{pending === "email" ? "Signing in…" : "Sign in"}</Text>
      </Button>
    </FieldGroup>
  )
}
