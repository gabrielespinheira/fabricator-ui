import * as React from "react"
import { View } from "react-native"

import { getPasswordHint } from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { TextLink } from "@/registry/native/blocks/auth-01/components/auth-frame"
import { Field, FieldError, FieldLabel } from "@/registry/native/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import {
  PasswordStrength,
  PasswordToggle,
} from "@/registry/native/ui/password-strength"
import { Text } from "@/registry/native/ui/text"

// A touch keyboard has no Caps Lock state to read, so the website's "Caps Lock
// is on" hint is left out.
export function AuthPasswordField({
  inputRef,
  label = "Password",
  kind,
  value,
  error,
  editable,
  minLength,
  isMatch,
  returnKeyType = "go",
  onForgotPassword,
  onChange,
  onBlur,
  onSubmit,
}: {
  inputRef?: React.Ref<React.ComponentRef<typeof InputGroupInput>>
  label?: string
  /**
   * "current" links to the reset, "new" shows how strong it is, and "confirm"
   * takes the new one again.
   */
  kind: "current" | "new" | "confirm"
  value: string
  error?: string
  editable: boolean
  /** The shortest new password, for the hint. */
  minLength?: number
  /** Says that a "confirm" is the same as the new password. */
  isMatch?: boolean
  returnKeyType?: "go" | "next"
  /** Opens the reset, for a "current" password. */
  onForgotPassword?: () => void
  onChange: (value: string) => void
  onBlur?: () => void
  onSubmit: () => void
}) {
  const [isVisible, setVisible] = React.useState(false)

  return (
    <Field data-invalid={error ? true : undefined}>
      {kind === "current" && onForgotPassword ? (
        <View className="flex-row items-center justify-between gap-(--density-8)">
          <FieldLabel>{label}</FieldLabel>
          <TextLink
            tone="muted"
            className="text-(length:--density-text-12)"
            onPress={onForgotPassword}
          >
            Forgot password?
          </TextLink>
        </View>
      ) : (
        <FieldLabel>{label}</FieldLabel>
      )}
      <InputGroup>
        <InputGroupInput
          ref={inputRef}
          accessibilityLabel={label}
          value={value}
          editable={editable}
          secureTextEntry={!isVisible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={
            kind === "current" ? "current-password" : "new-password"
          }
          textContentType={kind === "current" ? "password" : "newPassword"}
          returnKeyType={returnKeyType}
          submitBehavior="submit"
          aria-invalid={error ? true : undefined}
          onChangeText={onChange}
          onBlur={onBlur}
          onSubmitEditing={onSubmit}
        />
        <InputGroupAddon align="inline-end">
          <PasswordToggle
            visible={isVisible}
            onVisibleChange={setVisible}
            disabled={!editable}
            accessibilityLabel={`${isVisible ? "Hide" : "Show"} ${kind === "confirm" ? "confirmed password" : "password"}`}
          />
        </InputGroupAddon>
      </InputGroup>
      {kind === "confirm" ? (
        // Its line is always here, in the gap above the button, so nothing
        // moves when it has words.
        <View
          accessibilityLiveRegion="polite"
          className="-mt-(--density-4) -mb-(--density-8) min-h-(--type-sm-leading)"
        >
          {error ? (
            <FieldError>{error}</FieldError>
          ) : isMatch ? (
            <Text variant="sm" className="text-success-text">
              Passwords match.
            </Text>
          ) : null}
        </View>
      ) : error ? (
        <FieldError>{error}</FieldError>
      ) : null}
      {kind === "new" ? (
        <View>
          <PasswordStrength value={value} />
          {/* On the line of the strength's word, at its other end. */}
          <Text variant="sm" tone="muted" className="absolute right-0 bottom-0">
            {getPasswordHint(minLength)}
          </Text>
        </View>
      ) : null}
    </Field>
  )
}
