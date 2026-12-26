import type * as React from "react"
import { View } from "react-native"

import {
  type AuthFailure,
  type AuthView,
  getEmailError,
} from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { TextLink } from "@/registry/native/blocks/auth-01/components/auth-frame"
import { Field, FieldError, FieldLabel } from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"

export function AuthEmailField({
  inputRef,
  label = "Email",
  autoComplete = "username",
  returnKeyType = "next",
  isReturning,
  editable,
  value,
  error,
  failure,
  onChange,
  onError,
  onOpen,
  onSubmit,
}: {
  inputRef: React.Ref<React.ComponentRef<typeof Input>>
  label?: string
  autoComplete?: "username" | "email"
  returnKeyType?: "next" | "send"
  /** Back to change the address: the old one is selected to replace. */
  isReturning?: boolean
  editable: boolean
  value: string
  error?: string
  failure?: AuthFailure
  onChange: (value: string) => void
  onError: (error: string | undefined) => void
  onOpen: (view: AuthView) => void
  onSubmit: () => void
}) {
  const refusal = failure?.place === "email" ? failure : undefined
  const message = error ?? refusal?.message
  const link = error ? undefined : refusal?.link

  return (
    <Field data-invalid={message ? true : undefined}>
      <FieldLabel>{label}</FieldLabel>
      <Input
        ref={inputRef}
        accessibilityLabel={label}
        placeholder="ada@acme.com"
        value={value}
        editable={editable}
        type="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={autoComplete}
        textContentType={autoComplete === "email" ? "emailAddress" : "username"}
        returnKeyType={returnKeyType}
        submitBehavior="submit"
        selectTextOnFocus={isReturning}
        aria-invalid={message ? true : undefined}
        onChangeText={(text) => {
          onChange(text)
          if (error) onError(undefined)
        }}
        onSubmitEditing={onSubmit}
        onBlur={() => {
          // Only a typed address is checked on leaving; an empty field waits
          // for submit.
          if (value) onError(getEmailError(value))
        }}
      />
      {/* Always a line high, so nothing moves when a message comes or goes. */}
      <View className="-mt-(--density-4) min-h-(--type-sm-leading) flex-row flex-wrap items-baseline gap-x-1">
        {message ? <FieldError>{message}</FieldError> : null}
        {link ? (
          <TextLink
            className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-destructive-text underline"
            onPress={() => onOpen(link.view)}
          >
            {link.label}
          </TextLink>
        ) : null}
      </View>
    </Field>
  )
}
