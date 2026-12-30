import * as React from "react"
import { CircleCheckIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  getAddressState,
  ONBOARDING_COLORS,
  type OnboardingAnswers,
  toAddress,
  toAddressDraft,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { OnboardingColorPalette } from "@/registry/native/blocks/onboarding-01/components/onboarding-controls"
import { OnboardingMark } from "@/registry/native/blocks/onboarding-01/components/onboarding-mark"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Button } from "@/registry/native/ui/button"
import { ColorPickerPopover } from "@/registry/native/ui/color-picker"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/registry/native/ui/field"
import type { Input } from "@/registry/native/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/registry/native/ui/input-group"
import { Text, TextStyle } from "@/registry/native/ui/text"

export type OnboardingInputRef = React.RefObject<React.ComponentRef<
  typeof Input
> | null>

/** The name, the color and the address, all filled in from the email. */
export function OnboardingStepWorkspace({
  answers,
  hasTried,
  nameRef,
  addressRef,
  onChange,
}: {
  answers: OnboardingAnswers
  /** A first try to continue shows what is missing. */
  hasTried: boolean
  nameRef: OnboardingInputRef
  addressRef: OnboardingInputRef
  onChange: (answers: OnboardingAnswers) => void
}) {
  const [isAddressOwn, setAddressOwn] = React.useState(
    answers.address !== toAddress(answers.name)
  )
  const checkSize = parseNumber(useCSSVariable("--density-icon-14"), 14)
  const state = getAddressState(answers.address)
  const isNameMissing = hasTried && answers.name.trim() === ""
  const isAddressWrong =
    state.status !== "free" && (state.status === "taken" || hasTried)

  return (
    <FieldGroup>
      <Field data-invalid={isNameMissing}>
        <FieldLabel>Name</FieldLabel>
        <InputGroup>
          <InputGroupInput
            ref={nameRef}
            accessibilityLabel="Name"
            autoComplete="organization"
            returnKeyType="done"
            placeholder="Acme"
            value={answers.name}
            onChangeText={(name) =>
              onChange({
                ...answers,
                name,
                ...(!isAddressOwn && { address: toAddress(name) }),
              })
            }
          />
          <InputGroupAddon className="ps-(--density-4)">
            <OnboardingMark
              isSmall
              name={answers.name || "A"}
              color={answers.color}
            />
          </InputGroupAddon>
        </InputGroup>
        {isNameMissing ? (
          <FieldError>Name the workspace.</FieldError>
        ) : (
          <FieldDescription>From your email, ada@acme.com.</FieldDescription>
        )}
      </Field>
      <Field>
        <FieldTitle>Color</FieldTitle>
        <View className="flex-row flex-wrap items-center gap-(--density-8)">
          <OnboardingColorPalette
            label="Color"
            value={answers.color}
            colors={ONBOARDING_COLORS}
            onValueChange={(color) => onChange({ ...answers, color })}
          />
          <ColorPickerPopover
            triggerLabel="Custom"
            triggerLabelPosition="right"
            triggerShowValue={false}
            value={answers.color}
            swatches={ONBOARDING_COLORS.map(({ value, label }) => ({
              color: value,
              label,
            }))}
            onValueChange={(_text, color) =>
              onChange({ ...answers, color: color.hex })
            }
          />
        </View>
      </Field>
      <Field data-invalid={isAddressWrong}>
        <FieldLabel>Address</FieldLabel>
        <InputGroup>
          <InputGroupInput
            ref={addressRef}
            accessibilityLabel="Address"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect={false}
            spellCheck={false}
            returnKeyType="done"
            value={answers.address}
            onChangeText={(text) => {
              setAddressOwn(true)
              onChange({ ...answers, address: toAddressDraft(text) })
            }}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupText>.example.com</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
        {isAddressWrong ? (
          <FieldError className="flex-row flex-wrap items-center justify-between gap-(--density-8)">
            <Text className="shrink">
              {state.status === "taken"
                ? `${answers.address} is taken.`
                : state.message}
            </Text>
            {state.status === "taken" ? (
              <Button
                variant="outline"
                size="sm"
                onPress={() => {
                  setAddressOwn(true)
                  onChange({ ...answers, address: state.suggestion })
                }}
              >
                Use {state.suggestion}
              </Button>
            ) : null}
          </FieldError>
        ) : (
          <View className="flex-row items-center gap-(--density-6)">
            {state.status === "free" ? (
              <TextStyle className="text-success-mark">
                <CircleCheckIcon aria-hidden size={checkSize} />
              </TextStyle>
            ) : null}
            <FieldDescription className="shrink">
              {state.status === "free"
                ? "Free to use. You can change it later."
                : state.message}
            </FieldDescription>
          </View>
        )}
      </Field>
    </FieldGroup>
  )
}
