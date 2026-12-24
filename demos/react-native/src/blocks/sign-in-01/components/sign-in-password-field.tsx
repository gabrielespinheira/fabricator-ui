import * as React from "react"
import { EyeIcon, EyeOffIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { Field, FieldError, FieldLabel } from "@/registry/native/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/native/ui/input-group"

import { TextLink } from "./sign-in-frame"

export function SignInPasswordField({
  inputRef,
  value,
  error,
  editable,
  onForgotPassword,
  onChange,
  onSubmit,
}: {
  inputRef?: React.Ref<React.ComponentRef<typeof InputGroupInput>>
  value: string
  error?: string
  editable: boolean
  onForgotPassword: () => void
  onChange: (value: string) => void
  onSubmit: () => void
}) {
  const [isVisible, setVisible] = React.useState(false)

  return (
    <Field data-invalid={error ? true : undefined}>
      <View className="flex-row items-center justify-between gap-(--density-8)">
        <FieldLabel>Password</FieldLabel>
        <TextLink
          tone="muted"
          className="text-(length:--density-text-12)"
          onPress={onForgotPassword}
        >
          Forgot password?
        </TextLink>
      </View>
      <InputGroup>
        <InputGroupInput
          ref={inputRef}
          accessibilityLabel="Password"
          value={value}
          editable={editable}
          secureTextEntry={!isVisible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          aria-invalid={error ? true : undefined}
          onChangeText={onChange}
          onSubmitEditing={onSubmit}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            disabled={!editable}
            accessibilityLabel={isVisible ? "Hide password" : "Show password"}
            onPress={() => setVisible((visible) => !visible)}
          >
            {isVisible ? <EyeOffIcon /> : <EyeIcon />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {/* Keeps a line for the message, so nothing moves. */}
      <View className="min-h-(--type-sm-leading)">
        {error ? <FieldError>{error}</FieldError> : null}
      </View>
    </Field>
  )
}
