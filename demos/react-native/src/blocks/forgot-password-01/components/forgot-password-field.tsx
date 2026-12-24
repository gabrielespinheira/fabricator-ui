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

import { getPasswordChecks } from "@/registry/bases/__base__/blocks/forgot-password-01/lib/forgot-password-model"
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
export function ForgotPasswordField({
  inputRef,
  value,
  error,
  editable,
  onChange,
  onSubmit,
}: {
  inputRef?: React.Ref<React.ComponentRef<typeof InputGroupInput>>
  value: string
  error?: string
  editable: boolean
  onChange: (value: string) => void
  onSubmit: () => void
}) {
  const [isVisible, setVisible] = React.useState(false)
  const iconSize = parseNumber(useCSSVariable("--density-icon-14"), 14)

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel>New password</FieldLabel>
      <InputGroup>
        <InputGroupInput
          ref={inputRef}
          accessibilityLabel="New password"
          value={value}
          editable={editable}
          secureTextEntry={!isVisible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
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
      {/* Always here, so nothing moves when a rule is met or missed. */}
      <View
        role="list"
        accessibilityLabel="Password rules"
        className="min-h-(--type-sm-leading) flex-row flex-wrap gap-x-(--density-16) gap-y-(--density-4)"
      >
        {getPasswordChecks(value).map((check) => (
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
                  : error
                    ? "text-destructive-text"
                    : "text-muted-foreground"
              }
            >
              {check.isMet ? (
                <CircleCheckIcon size={iconSize} />
              ) : error ? (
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
      {/* Seen as the rules above turning red; read out as the field's hint. */}
      <FieldError className="hidden">{error}</FieldError>
    </Field>
  )
}
