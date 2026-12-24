import * as React from "react"
import { CircleAlertIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  getEmailError,
  getNameError,
  getSignUpErrors,
  getSignUpFailure,
  type SignUpErrors,
  type SignUpFailure,
  type SignUpMethod,
  type SignUpResult,
  type SignUpValues,
} from "@/registry/bases/__base__/blocks/sign-up-01/lib/sign-up-form-model"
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

import { TextLink } from "./sign-up-frame"
import { SignUpPasswordField } from "./sign-up-password-field"

type InputRef = React.ComponentRef<typeof Input>

const FIELDS = ["name", "email", "password"] as const

const EMPTY: SignUpValues = { name: "", email: "", password: "" }

export function SignUpForm({
  defaultValues,
  pending,
  onSignIn,
  onSubmit,
}: {
  /** What was sent, when someone comes back to change the address. */
  defaultValues?: SignUpValues
  /** The method under way; the others wait for it. */
  pending?: SignUpMethod
  onSignIn: () => void
  onSubmit: (values: SignUpValues) => Promise<SignUpResult>
}) {
  const [values, setValues] = React.useState(defaultValues ?? EMPTY)
  const [errors, setErrors] = React.useState<SignUpErrors>({})
  const [failure, setFailure] = React.useState<SignUpFailure>()
  const nameRef = React.useRef<InputRef>(null)
  const emailRef = React.useRef<InputRef>(null)
  const passwordRef = React.useRef<InputRef>(null)
  const isPending = pending !== undefined
  const isReturning = defaultValues !== undefined

  // A phone's keyboard would cover the page, so nothing takes the focus on
  // arrival. Coming back to change the address, the keyboard is what they
  // asked for.
  React.useEffect(() => {
    if (isReturning) emailRef.current?.focus()
  }, [isReturning])

  // Runs once the fields are editable again, so they can take the focus.
  React.useEffect(() => {
    if (!failure) return
    const ref = failure.place === "email" ? emailRef : passwordRef
    ref.current?.focus()
  }, [failure])

  const update = (field: keyof SignUpValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    // A message stays until the field is fixed, then goes as they type.
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: undefined }))
    }
    if (failure?.place === "email" && field === "email") setFailure(undefined)
  }

  // Checks a field once the person leaves it with something typed.
  const checkOnBlur = (field: "name" | "email") => {
    if (!values[field]) return
    const getError = field === "name" ? getNameError : getEmailError
    setErrors((current) => ({ ...current, [field]: getError(values[field]) }))
  }

  const submit = async () => {
    if (isPending) return
    const nextErrors = getSignUpErrors(values)
    setErrors(nextErrors)
    setFailure(undefined)
    const firstInvalid = FIELDS.find((field) => nextErrors[field])
    if (firstInvalid) {
      const refs = { name: nameRef, email: emailRef, password: passwordRef }
      refs[firstInvalid].current?.focus()
      return
    }
    const result = await onSubmit({
      ...values,
      name: values.name.trim(),
      email: values.email.trim(),
    })
    if (!result.ok) setFailure(getSignUpFailure(result.error))
  }

  const isTaken = failure?.place === "email"
  const isEmailInvalid = isTaken || errors.email !== undefined

  return (
    // Each field keeps a line for its message, so nothing moves.
    <FieldGroup className="gap-(--density-8)">
      <Field data-invalid={errors.name ? true : undefined}>
        <FieldLabel>Full name</FieldLabel>
        <Input
          ref={nameRef}
          accessibilityLabel="Full name"
          placeholder="Ada Lovelace"
          value={values.name}
          editable={!isPending}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          aria-invalid={errors.name ? true : undefined}
          onChangeText={(text) => update("name", text)}
          onSubmitEditing={() => emailRef.current?.focus()}
          onBlur={() => checkOnBlur("name")}
        />
        <View className="min-h-(--type-sm-leading)">
          {errors.name ? <FieldError>{errors.name}</FieldError> : null}
        </View>
      </Field>
      <Field data-invalid={isEmailInvalid || undefined}>
        <FieldLabel>Work email</FieldLabel>
        <Input
          ref={emailRef}
          accessibilityLabel="Work email"
          placeholder="ada@acme.com"
          value={values.email}
          editable={!isPending}
          type="email"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          // Back to change the address, the old one is selected to replace.
          selectTextOnFocus={isReturning}
          aria-invalid={isEmailInvalid || undefined}
          onChangeText={(text) => update("email", text)}
          onSubmitEditing={() => passwordRef.current?.focus()}
          onBlur={() => checkOnBlur("email")}
        />
        <View className="min-h-(--type-sm-leading)">
          {errors.email ? (
            <FieldError>{errors.email}</FieldError>
          ) : isTaken ? (
            <View className="flex-row flex-wrap items-baseline gap-x-1">
              <FieldError>{failure.message}</FieldError>
              <TextLink
                className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-destructive-text underline"
                onPress={onSignIn}
              >
                Sign in
              </TextLink>
            </View>
          ) : null}
        </View>
      </Field>
      <SignUpPasswordField
        inputRef={passwordRef}
        value={values.password}
        error={errors.password}
        editable={!isPending}
        onChange={(value) => update("password", value)}
        onSubmit={() => void submit()}
      />
      {failure?.place === "form" ? (
        <Alert variant="error" className="mt-(--density-12)">
          <CircleAlertIcon />
          <AlertDescription>{failure.message}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        className="mt-(--density-16) w-full"
        disabled={isPending}
        accessibilityState={{ busy: pending === "email" }}
        onPress={() => void submit()}
      >
        {pending === "email" ? <Spinner /> : null}
        <Text>
          {pending === "email" ? "Creating account…" : "Create account"}
        </Text>
      </Button>
    </FieldGroup>
  )
}
