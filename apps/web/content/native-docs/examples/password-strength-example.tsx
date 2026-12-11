import * as React from "react"

import { Field, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  PasswordStrength,
  PasswordToggle,
} from "@/components/ui/password-strength"

function PasswordField({ defaultValue = "" }: { defaultValue?: string }) {
  const [password, setPassword] = React.useState(defaultValue)
  const [isVisible, setIsVisible] = React.useState(false)
  return (
    <Field orientation="vertical">
      <FieldLabel>New password</FieldLabel>
      <InputGroup>
        <InputGroupInput
          secureTextEntry={!isVisible}
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          value={password}
          onChangeText={setPassword}
        />
        <InputGroupAddon align="inline-end">
          <PasswordToggle visible={isVisible} onVisibleChange={setIsVisible} />
        </InputGroupAddon>
      </InputGroup>
      <PasswordStrength value={password} />
    </Field>
  )
}

function PasswordStrengthExample() {
  return (
    <ExampleWrapper fit>
      <Example title="New password">
        <PasswordField />
      </Example>
      <Example title="Filled in">
        <PasswordField defaultValue="Fabricator-2026!" />
      </Example>
    </ExampleWrapper>
  )
}

export { PasswordStrengthExample }
