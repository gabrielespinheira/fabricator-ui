import * as React from "react"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleIcon,
  EyeIcon,
  EyeOffIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { getPasswordChecks } from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { TextLink } from "@/registry/native/blocks/auth-01/components/auth-frame"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Field, FieldError, FieldLabel } from "@/registry/native/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import { Text, TextStyle } from "@/registry/native/ui/text"

// A touch keyboard has no Caps Lock state to read, so the website's "Caps Lock
// is on" hint is left out.
export function AuthPasswordField({
  inputRef,
  label = "Password",
  value,
  error,
  editable,
  minLength,
  onForgotPassword,
  onChange,
  onSubmit,
}: {
  inputRef?: React.Ref<React.ComponentRef<typeof InputGroupInput>>
  label?: string
  value: string
  error?: string
  editable: boolean
  /** The shortest new password, for the rules. */
  minLength?: number
  /** Links to the reset. Without it, this is a new password with its rules. */
  onForgotPassword?: () => void
  onChange: (value: string) => void
  onSubmit: () => void
}) {
  const [isVisible, setVisible] = React.useState(false)
  const isNew = onForgotPassword === undefined

  return (
    <Field data-invalid={error ? true : undefined}>
      {onForgotPassword ? (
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
          autoComplete={isNew ? "new-password" : "current-password"}
          textContentType={isNew ? "newPassword" : "password"}
          returnKeyType="go"
          submitBehavior="submit"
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
      {isNew ? (
        <>
          <AuthPasswordRules
            value={value}
            minLength={minLength}
            isRefused={Boolean(error)}
          />
          {/* Seen as the rules above turning red; read as the field's hint. */}
          <FieldError className="hidden">{error}</FieldError>
        </>
      ) : (
        <View className="-mt-(--density-4) min-h-(--type-sm-leading)">
          {error ? <FieldError>{error}</FieldError> : null}
        </View>
      )}
    </Field>
  )
}

// Always here, so nothing moves when a rule is met or missed.
function AuthPasswordRules({
  value,
  minLength,
  isRefused,
}: {
  value: string
  minLength?: number
  isRefused: boolean
}) {
  const iconSize = parseNumber(useCSSVariable("--density-icon-14"), 14)

  return (
    <View
      role="list"
      accessibilityLabel="Password rules"
      className="-mt-(--density-4) min-h-(--type-sm-leading) flex-row flex-wrap gap-x-(--density-16) gap-y-(--density-4)"
    >
      {getPasswordChecks(value, minLength).map((check) => (
        <View
          key={check.id}
          accessible
          accessibilityLabel={`${check.label}, ${check.isMet ? "done" : "not yet"}`}
          className="flex-row items-center gap-(--density-6)"
        >
          <TextStyle
            className={
              check.isMet
                ? "text-success-text"
                : isRefused
                  ? "text-destructive-text"
                  : "text-muted-foreground"
            }
          >
            {check.isMet ? (
              <CircleCheckIcon size={iconSize} />
            ) : isRefused ? (
              <CircleAlertIcon size={iconSize} />
            ) : (
              <CircleIcon size={iconSize} />
            )}
            <Text variant="sm" tone="inherit">
              {check.label}
            </Text>
          </TextStyle>
        </View>
      ))}
    </View>
  )
}
